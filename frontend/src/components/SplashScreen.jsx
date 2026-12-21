import { useEffect, useRef, useState } from "react";

// Ball arc starts at 0.62s and lasts 0.92s (lands at 1.54s).
// Hold ~700ms after landing so the full KRIKKBUZZ title is clearly read.
const HOLD_UNTIL_EXIT_MS = 2240;
const EXIT_DURATION_MS = 380;

export function shouldShowSplash() {
  if (typeof window === "undefined") return false;
  try {
    return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return true;
  }
}

export default function SplashScreen({ onComplete }) {
  const [exiting, setExiting] = useState(false);
  const finishedRef = useRef(false);
  const timersRef = useRef([]);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearTimers();
    setExiting(true);
    const doneId = window.setTimeout(() => {
      onComplete();
    }, EXIT_DURATION_MS);
    timersRef.current.push(doneId);
  };

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      onComplete();
      return undefined;
    }

    const exitId = window.setTimeout(() => {
      finish();
    }, HOLD_UNTIL_EXIT_MS);
    timersRef.current.push(exitId);

    return clearTimers;
  }, [onComplete]);

  return (
    <div
      role="presentation"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-carbon px-6 text-bone ${
        exiting ? "kb-splash-exiting" : ""
      }`}
    >
      <button
        type="button"
        onClick={finish}
        className="absolute right-6 top-6 rounded-sm border border-hairline bg-slate-rail px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-bone transition hover:border-crimson hover:text-crimson focus:outline-none focus:ring-2 focus:ring-crimson"
      >
        Skip
      </button>

      <div className="w-full max-w-xl">
        <svg
          viewBox="0 0 640 240"
          className="h-auto w-full overflow-visible"
          aria-label="Krikkbuzz"
        >
          <defs>
            <path
              id="kb-flight-path"
              d="M 138 160 C 176 34, 260 32, 300 112"
            />
          </defs>

          {/* Subtle pitch crease line */}
          <line
            x1="44"
            y1="186"
            x2="596"
            y2="186"
            stroke="rgb(var(--kb-hairline))"
            strokeWidth="1.5"
          />

          {/* Minimal stumps */}
          <g stroke="currentColor" strokeOpacity="0.4" strokeWidth="2.5" strokeLinecap="round">
            <line x1="56" y1="142" x2="56" y2="186" />
            <line x1="63" y1="142" x2="63" y2="186" />
            <line x1="70" y1="142" x2="70" y2="186" />
            <line x1="54" y1="141" x2="72" y2="141" strokeWidth="2" />
          </g>

          {/* Minimal stroke batsman */}
          <g
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          >
            {/* Helmet */}
            <circle cx="106" cy="96" r="11" fill="rgb(var(--kb-carbon))" />
            <path d="M 114 98 L 122 100" strokeWidth="2.5" />
            {/* Torso */}
            <line x1="106" y1="108" x2="108" y2="144" />
            {/* Legs */}
            <polyline points="108,144 96,164 92,185" />
            <polyline points="108,144 122,163 130,185" />
            {/* Bat swinging */}
            <g className="kb-bat">
              <line x1="108" y1="120" x2="112" y2="138" stroke="#EAB308" strokeWidth="3" />
              <path
                d="M 109 138 L 116 137 L 124 176 L 112 178 Z"
                fill="currentColor"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </g>
          </g>

          {/* Curved flight trail */}
          <use
            href="#kb-flight-path"
            fill="none"
            stroke="#D92D20"
            strokeWidth="2"
            strokeDasharray="6 6"
            className="kb-arc"
          />

          {/* Wordmark anchored precisely around the custom i stem */}
          <g className="kb-wordmark">
            <text
              x="286"
              y="174"
              textAnchor="end"
              fill="currentColor"
              style={{
                fontFamily: '"Barlow Condensed", sans-serif',
                fontWeight: 800,
                fontSize: "68px",
                letterSpacing: "0.02em",
              }}
            >
              KR
            </text>

            {/* Dotless i stem */}
            <rect x="293" y="126" width="14" height="48" fill="currentColor" rx="1" />

            <text
              x="317"
              y="174"
              textAnchor="start"
              fill="currentColor"
              style={{
                fontFamily: '"Barlow Condensed", sans-serif',
                fontWeight: 800,
                fontSize: "68px",
                letterSpacing: "0.02em",
              }}
            >
              KKBUZZ
            </text>
          </g>

          {/* Animated cricket ball that becomes the dot of the "i" at (300, 112) */}
          <g className="kb-ball">
            <circle cx="0" cy="0" r="8" fill="#D92D20" />
            <path
              d="M -5.5 -2 Q 0 1 5.5 -2"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.4"
              strokeDasharray="2 1.8"
            />
            <animateMotion
              dur="0.92s"
              begin="0.62s"
              fill="freeze"
              keyTimes="0;1"
              keySplines="0.22 1 0.36 1"
              calcMode="spline"
            >
              <mpath href="#kb-flight-path" />
            </animateMotion>
          </g>
        </svg>

        <p className="mt-2 text-center font-mono text-[11px] uppercase tracking-[0.28em] text-bone/50">
          Live Broadcast Desk
        </p>
      </div>
    </div>
  );
}
