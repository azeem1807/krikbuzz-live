import { useEffect, useRef, useState } from "react";
import { Bot, Mic, MicOff, Send, Volume2, VolumeX } from "lucide-react";
import { api } from "../lib/api.js";

const SAMPLE_QUESTIONS = [
  "Who is the top scorer?",
  "What is the current run rate?",
  "Who has taken the most wickets?",
  "What is the weather at the stadium?",
];

export default function AskMatchPanel({ matchId }) {
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [readAloud, setReadAloud] = useState(false);
  const recognitionRef = useRef(null);

  const SpeechRecognitionImpl =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;
  const speechSupported = Boolean(SpeechRecognitionImpl);
  const ttsSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
      if (ttsSupported) window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  const speakAnswer = (text) => {
    if (!readAloud || !ttsSupported || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05;
    window.speechSynthesis.speak(utterance);
  };

  const ask = async (rawQuestion) => {
    const trimmed = String(rawQuestion ?? question).trim();
    if (!trimmed) return;

    setAsking(true);
    setError("");
    try {
      const { answer } = await api.askMatch(matchId, trimmed);
      setHistory((prev) => [
        { id: `${Date.now()}`, question: trimmed, answer },
        ...prev.slice(0, 7),
      ]);
      setQuestion("");
      speakAnswer(answer);
    } catch (err) {
      setError(err.message || "Could not get an answer right now");
    } finally {
      setAsking(false);
    }
  };

  const handleToggleVoice = () => {
    setVoiceError("");

    if (!speechSupported) {
      setVoiceError(
        "Voice input is not supported in this browser. Try Chrome or Edge, or type your question."
      );
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionImpl();
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);
      recognition.onerror = (event) => {
        setListening(false);
        setVoiceError(`Voice error: ${event.error || "unable to transcribe"}`);
      };
      recognition.onend = () => setListening(false);
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setQuestion(transcript);
          void ask(transcript);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setListening(false);
      setVoiceError(err.message || "Failed to start voice recognition");
    }
  };

  return (
    <section
      aria-label="Ask the Match AI Q&A"
      className="card-surface flex flex-col gap-3 rounded-2xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-indigo-accent" />
          <h2 className="text-sm font-semibold text-white">Ask the Match</h2>
          <span className="rounded-full bg-indigo-accent/15 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-indigo-300 ring-1 ring-indigo-accent/30">
            Grounded AI
          </span>
        </div>

        {ttsSupported && (
          <button
            type="button"
            onClick={() => {
              const next = !readAloud;
              setReadAloud(next);
              if (!next) window.speechSynthesis.cancel();
            }}
            aria-pressed={readAloud}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
              readAloud
                ? "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-300"
                : "border-slate-700/80 bg-obsidian text-slate-400 hover:text-slate-200"
            }`}
          >
            {readAloud ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            Read aloud
          </button>
        )}
      </div>

      {/* Quick sample chips */}
      <div className="flex flex-wrap gap-1.5">
        {SAMPLE_QUESTIONS.map((sample) => (
          <button
            key={sample}
            type="button"
            disabled={asking}
            onClick={() => void ask(sample)}
            className="rounded-full border border-slate-700/80 bg-obsidian/70 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-indigo-accent/60 hover:text-white disabled:opacity-50"
          >
            {sample}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={500}
          placeholder="Ask strictly from live match stats..."
          aria-label="Ask a question about the match"
          className="flex-1 rounded-xl border border-slate-700/80 bg-obsidian px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-accent focus:outline-none focus:ring-1 focus:ring-indigo-accent"
        />
        <button
          type="button"
          onClick={handleToggleVoice}
          aria-label={listening ? "Stop voice question" : "Ask with voice"}
          title={speechSupported ? "Voice Ask the Match" : "Voice not supported"}
          className={`inline-flex shrink-0 items-center justify-center rounded-xl border px-3 py-2 transition focus:outline-none focus:ring-2 focus:ring-indigo-accent ${
            listening
              ? "animate-pulse border-rose-500/60 bg-rose-500/20 text-rose-300"
              : speechSupported
                ? "border-slate-700/80 bg-obsidian text-slate-200 hover:border-indigo-accent/60"
                : "border-slate-800 bg-obsidian/50 text-slate-500"
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button
          type="submit"
          disabled={asking || !question.trim()}
          aria-label="Submit match question"
          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-indigo-accent px-3.5 py-2 text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-accent"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {voiceError && (
        <p role="status" className="text-[11px] text-amber-300">
          {voiceError}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}

      {asking && (
        <div className="animate-pulse rounded-xl border border-indigo-accent/30 bg-indigo-accent/10 px-3 py-2.5 text-xs text-indigo-200">
          Checking live match stats snapshot...
        </div>
      )}

      <div className="subtle-scroll max-h-60 space-y-2.5 overflow-y-auto pr-1">
        {history.length === 0 && !asking ? (
          <p className="rounded-xl border border-dashed border-slate-800 bg-obsidian/40 px-3 py-5 text-center text-xs text-slate-500">
            Ask anything about the live scorecard — out-of-scope questions are politely refused.
          </p>
        ) : (
          history.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-800/80 bg-obsidian/60 p-3 text-xs"
            >
              <p className="font-medium text-indigo-300">Q: {item.question}</p>
              <p className="mt-1.5 leading-relaxed text-slate-200">{item.answer}</p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
