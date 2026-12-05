"use client";

import React, { useState, useRef } from "react";

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

export default function UltronPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [statusText, setStatusText] = useState("ULTRON ONLINE");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const speakText = async (text: string) => {
    try {
      setIsSpeaking(true);
      setStatusText("SPEAKING...");

      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!res.ok) {
        setIsSpeaking(false);
        setStatusText("VOICE UNAVAILABLE");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      if (audioRef.current) {
        audioRef.current.pause();
      }

      const audio = new Audio(url);
      audioRef.current = audio;

      audio.onended = () => {
        setIsSpeaking(false);
        setStatusText("READY");
        URL.revokeObjectURL(url);
      };

      audio.onerror = () => {
        setIsSpeaking(false);
        setStatusText("READY");
      };

      await audio.play();
    } catch {
      setIsSpeaking(false);
      setStatusText("READY");
    }
  };

  const sendMessage = async (textToSend: string) => {
    const cleanText = textToSend.trim();
    if (!cleanText || isThinking) return;

    const updatedHistory: ChatMessage[] = [
      ...messages,
      { role: "user", text: cleanText },
    ];
    setMessages(updatedHistory);
    setInput("");
    setIsThinking(true);
    setStatusText("THINKING...");

    try {
      const res = await fetch("/api/ultron", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: cleanText,
          history: updatedHistory.slice(-10),
        }),
      });

      const data = await res.json();
      const replyText =
        data?.reply || data?.error || "No response received from Ultron.";

      const withReply: ChatMessage[] = [
        ...updatedHistory,
        { role: "assistant", text: replyText },
      ];
      setMessages(withReply);
      setIsThinking(false);

      if (res.ok && data?.reply) {
        await speakText(replyText);
      } else {
        setStatusText("ERROR");
      }
    } catch {
      setIsThinking(false);
      setStatusText("CONNECTION ERROR");
    }
  };

  const startVoiceInput = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setStatusText("MIC NOT SUPPORTED IN BROWSER");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "hi-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setIsListening(true);
    setStatusText("LISTENING...");

    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setIsListening(false);
      if (transcript) {
        sendMessage(transcript);
      } else {
        setStatusText("READY");
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
      setStatusText("MIC ERROR");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  const activePulse = isListening || isThinking || isSpeaking;

  return (
    <main className="min-h-screen bg-black text-white flex flex-col justify-between p-4 select-none">
      <header className="flex items-center justify-between border-b border-red-900/50 pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-widest text-red-500">
            ULTRON AI
          </h1>
          <p className="text-xs text-red-300/80 tracking-wider">{statusText}</p>
        </div>
        <span className="h-3 w-3 rounded-full bg-red-500 animate-ping" />
      </header>

      <section className="flex-1 flex flex-col items-center justify-center my-4 gap-6">
        <button
          type="button"
          onClick={startVoiceInput}
          className={`w-36 h-36 rounded-full border-2 border-red-500 flex items-center justify-center transition-all duration-300 ${
            activePulse
              ? "bg-red-600/30 scale-105 shadow-[0_0_45px_rgba(239,68,68,0.8)]"
              : "bg-red-950/30 shadow-[0_0_20px_rgba(239,68,68,0.35)]"
          }`}
        >
          <span className="text-sm font-semibold tracking-widest text-red-200">
            {isListening ? "LISTENING" : isSpeaking ? "SPEAKING" : "TAP TO TALK"}
          </span>
        </button>

        <div className="w-full max-w-xl max-h-64 overflow-y-auto space-y-2 px-1">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`p-3 rounded-xl text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-zinc-900 text-zinc-100 ml-8 border border-zinc-800"
                  : "bg-red-950/40 text-red-100 mr-8 border border-red-800/50"
              }`}
            >
              <div className="text-[10px] uppercase tracking-wider opacity-60 mb-1">
                {msg.role === "user" ? "You" : "Ultron"}
              </div>
              {msg.text}
            </div>
          ))}
        </div>
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex items-center gap-2 pt-2 border-t border-red-900/50"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type command for Ultron..."
          className="flex-1 bg-zinc-950 border border-red-900/60 rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
        />
        <button
          type="submit"
          disabled={isThinking}
          className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold px-4 py-3 rounded-xl text-sm"
        >
          Send
        </button>
      </form>
    </main>
  );
}
