import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { message, history = [], memory = {} } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY missing in environment variables" },
        { status: 500 }
      );
    }

    const systemInstruction = `You are Ultron, a sharp, confident, helpful personal AI voice assistant.
Keep spoken responses clear, natural, and concise so they sound great when read aloud.
Known user memory: ${JSON.stringify(memory)}`;

    const contents = [
      ...history.map((item: { role: string; text: string }) => ({
        role: item.role === "assistant" ? "model" : "user",
        parts: [{ text: item.text }],
      })),
      {
        role: "user",
        parts: [{ text: message }],
      },
    ];

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents,
        }),
      }
    );

    const data = await geminiRes.json();

    if (!geminiRes.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "Gemini API error" },
        { status: geminiRes.status }
      );
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "I didn't catch that. Could you repeat?";

    return NextResponse.json({ reply });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Ultron route failed" },
      { status: 500 }
    );
  }
}
