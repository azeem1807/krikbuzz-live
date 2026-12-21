import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Volume2, VolumeX } from "lucide-react";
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
        "Voice input is unavailable in this browser. Try Chrome or Edge, or type your question."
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
      setVoiceError(err.message || "Failed to start voice input");
    }
  };

  return (
    <section aria-label="Ask the Match Desk">
      <div className="flex items-center justify-between gap-2 border-b border-hairline pb-2.5">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-bone">
            Ask
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone/50">
            Stored Stats Only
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
            className={`inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition ${
              readAloud
                ? "kb-amber-solid"
                : "border-hairline bg-slate-rail text-bone/75 hover:border-bone/50 hover:text-bone"
            }`}
          >
            {readAloud ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            Read aloud
          </button>
        )}
      </div>

      {/* Quick sample prompts */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {SAMPLE_QUESTIONS.map((sample) => (
          <button
            key={sample}
            type="button"
            disabled={asking}
            onClick={() => void ask(sample)}
            className="border border-hairline bg-slate-rail px-2.5 py-1 text-[11px] text-bone/85 transition hover:border-bone/50 hover:text-bone disabled:opacity-50"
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
        className="mt-3 flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={500}
          placeholder="Ask about scores, wickets, run rate..."
          aria-label="Ask a question about the match"
          className="kb-input flex-1 px-3 py-2 text-xs focus:border-bone/60 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleToggleVoice}
          aria-label={listening ? "Stop voice question" : "Ask with voice"}
          title={speechSupported ? "Voice question" : "Voice not supported"}
          className={`inline-flex shrink-0 items-center justify-center border px-3 py-2 transition focus:outline-none focus:ring-2 focus:ring-crimson ${
            listening
              ? "kb-crimson-solid animate-pulse"
              : speechSupported
                ? "border-hairline bg-slate-rail text-bone hover:border-bone/50"
                : "border-hairline bg-carbon text-bone/40"
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button
          type="submit"
          disabled={asking || !question.trim()}
          aria-label="Submit match question"
          className="inline-flex shrink-0 items-center justify-center border border-bone bg-bone px-3.5 py-2 text-ink transition hover:border-crimson hover:bg-crimson hover:text-white disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus:ring-2 focus:ring-crimson"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {voiceError && (
        <p role="status" className="mt-2 text-[11px] font-medium text-amber-flood">
          {voiceError}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-crimson">
          {error}
        </p>
      )}

      {asking && (
        <p className="mt-3 font-mono text-[11px] uppercase tracking-wider text-bone/55">
          Checking match record...
        </p>
      )}

      <div className="subtle-scroll mt-3 max-h-60 divide-y divide-hairline overflow-y-auto pr-1">
        {history.length === 0 && !asking ? (
          <p className="py-6 text-center text-xs text-bone/50">
            Answers strictly cite the live scorecard. Out-of-scope questions are refused.
          </p>
        ) : (
          history.map((item) => (
            <div key={item.id} className="py-3 text-xs">
              <p className="font-semibold text-amber-flood">{item.question}</p>
              <p className="mt-1 leading-relaxed text-bone/85">{item.answer}</p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
