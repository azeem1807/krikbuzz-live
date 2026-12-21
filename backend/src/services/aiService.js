import { GoogleGenAI } from "@google/genai";

const MODEL = "gemini-2.5-flash";
const AI_TIMEOUT_MS = 8000;

let cachedClient = null;
let cachedApiKey = null;

// Fast local abuse/profanity/threat filter that works even without GEMINI_API_KEY.
const LOCAL_BLOCK_PATTERNS = [
  {
    pattern: /\b(nigger|nigga|faggot|fag|kike|chink|spic|retard|retarded|cunt|bitch|motherfucker|fuck\s+you|fucker|asshole|slut|whore)\b/i,
    reason: "Contains abusive or offensive language",
  },
  {
    pattern: /\b(kill\s+yourself|kys|i(?:'ll|\s+will)\s+kill\s+you|hope\s+you\s+die|go\s+die|murder\s+you|bomb\s+the)\b/i,
    reason: "Contains explicit threat or harassment",
  },
];

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  if (cachedClient && cachedApiKey === apiKey) {
    return cachedClient;
  }

  cachedApiKey = apiKey;
  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}

function withTimeout(promise, ms = AI_TIMEOUT_MS) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`AI request timed out after ${ms}ms`));
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function buildFallbackCommentary(ball, scorecard) {
  const score =
    scorecard && Number.isFinite(scorecard.runs) && Number.isFinite(scorecard.wickets)
      ? ` (${scorecard.runs}/${scorecard.wickets} in ${scorecard.oversText ?? "0.0"})`
      : "";

  const batter = ball.batterName || "The batter";
  const bowler = ball.bowlerName || "the bowler";
  const event = ball.eventText || `${ball.totalRuns ?? 0} run(s)`;

  if (ball.isWicket) {
    return `${event}! ${bowler} strikes as ${batter} heads back${score}.`;
  }
  if (ball.runsBat === 6) {
    return `SIX! ${batter} launches ${bowler} into the stands${score}.`;
  }
  if (ball.runsBat === 4) {
    return `FOUR! ${batter} dispatches ${bowler} to the boundary${score}.`;
  }
  if (ball.extraType === "wide" || ball.extraType === "noball") {
    return `${event} from ${bowler} — bonus run gifted to the batting side${score}.`;
  }
  if (ball.totalRuns === 0) {
    return `Dot ball — ${bowler} keeps it tight against ${batter}${score}.`;
  }
  return `${event} — ${batter} works ${bowler} for ${ball.totalRuns}${score}.`;
}

export async function generateBallCommentary(ball, scorecard) {
  const fallback = buildFallbackCommentary(ball, scorecard);
  const ai = getClient();
  if (!ai) return fallback;

  try {
    const context = {
      innings: ball.innings,
      over: ball.over,
      ballInOver: ball.ballInOver,
      batterName: ball.batterName,
      bowlerName: ball.bowlerName,
      runsBat: ball.runsBat,
      extras: ball.extras,
      extraType: ball.extraType,
      totalRuns: ball.totalRuns,
      isWicket: ball.isWicket,
      wicketType: ball.wicketType,
      eventText: ball.eventText,
      scorecard: scorecard
        ? {
            runs: scorecard.runs,
            wickets: scorecard.wickets,
            oversText: scorecard.oversText,
            runRate: scorecard.runRate,
            target: scorecard.target,
          }
        : null,
    };

    const response = await withTimeout(
      ai.models.generateContent({
        model: MODEL,
        contents: `Generate one crisp, exciting broadcast commentary line (max 22 words) for this delivery:\n${JSON.stringify(context)}`,
        config: {
          systemInstruction:
            "You are a live cricket commentator. Write exactly ONE punchy sentence strictly grounded in the JSON delivery and scorecard data. Never invent shots, fielding locations, stadium details, or facts not present in the JSON. No quotes or hashtags.",
          temperature: 0.6,
          maxOutputTokens: 80,
        },
      })
    );

    const text = response?.text?.replace(/\s+/g, " ").trim();
    return text || fallback;
  } catch (err) {
    console.warn("[aiService] generateBallCommentary fallback:", err.message);
    return fallback;
  }
}

export async function moderateChatMessage(text) {
  const content = String(text ?? "").trim();

  // Local keyword/pattern check runs first regardless of GEMINI_API_KEY.
  for (const rule of LOCAL_BLOCK_PATTERNS) {
    if (rule.pattern.test(content)) {
      return { allowed: false, reason: rule.reason };
    }
  }

  const ai = getClient();
  if (!ai) {
    return { allowed: true };
  }

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: MODEL,
        contents: `Moderate this live cricket fan chat message:\n${JSON.stringify({ message: content })}`,
        config: {
          systemInstruction:
            'You are a strict chat moderator for a live cricket match. Block abuse, hate speech, slurs, harassment, or explicit threats. Allow enthusiastic sports banter, cricket reactions, and friendly team rivalry. Return JSON with keys "allowed" (boolean) and "reason" (short string explaining why if blocked, empty string if allowed).',
          responseMimeType: "application/json",
          temperature: 0,
          maxOutputTokens: 80,
        },
      })
    );

    const raw = response?.text?.trim();
    if (!raw) return { allowed: true };

    const parsed = JSON.parse(raw);
    if (parsed && parsed.allowed === false) {
      return {
        allowed: false,
        reason:
          typeof parsed.reason === "string" && parsed.reason.trim()
            ? parsed.reason.trim()
            : "Message violates community guidelines",
      };
    }

    return { allowed: true };
  } catch (err) {
    console.warn("[aiService] moderateChatMessage fallback (allowing):", err.message);
    return { allowed: true };
  }
}

function buildFallbackAnswer(statsSnapshot) {
  const topScorerText = statsSnapshot?.topScorer
    ? `${statsSnapshot.topScorer.name} (${statsSnapshot.topScorer.runs} off ${statsSnapshot.topScorer.balls})`
    : "none recorded yet";
  const topBowlerText = statsSnapshot?.topWicketTaker
    ? `${statsSnapshot.topWicketTaker.name} (${statsSnapshot.topWicketTaker.wickets} wkts)`
    : "none recorded yet";

  return `AI Q&A is currently unavailable (check GEMINI_API_KEY). Stored snapshot for ${statsSnapshot?.title ?? "this match"}: ${statsSnapshot?.runs ?? 0}/${statsSnapshot?.wickets ?? 0} in ${statsSnapshot?.overs ?? "0.0"} overs (RR ${statsSnapshot?.runRate ?? 0}). Top scorer: ${topScorerText}. Top wicket-taker: ${topBowlerText}.`;
}

export async function answerMatchQuestion(question, statsSnapshot) {
  const ai = getClient();
  if (!ai) {
    return { answer: buildFallbackAnswer(statsSnapshot) };
  }

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: MODEL,
        contents: `Match data JSON:\n${JSON.stringify(statsSnapshot)}\n\nUser question: ${question}`,
        config: {
          systemInstruction:
            "Answer strictly using ONLY the JSON match data provided. NEVER invent numbers, players, or facts. If the data cannot answer the question (e.g. weather, stadium crowd, future predictions, historical records), politely refuse and state what the stored data does not include.",
          temperature: 0.2,
          maxOutputTokens: 250,
        },
      })
    );

    const answer = response?.text?.trim();
    if (!answer) {
      return { answer: buildFallbackAnswer(statsSnapshot) };
    }

    return { answer };
  } catch (err) {
    console.warn("[aiService] answerMatchQuestion fallback:", err.message);
    return { answer: buildFallbackAnswer(statsSnapshot) };
  }
}
