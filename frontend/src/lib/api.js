const RAW_API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
export const API_URL = RAW_API_URL.replace(/\/+$/, "");

const TOKEN_KEY = "krikbuzz_token";
const USER_KEY = "krikbuzz_user";
const OFFLINE_SCORECARD_PREFIX = "krikbuzz_offline_scorecard_";

export class ApiError extends Error {
  constructor(message, { status = 0, reason = null, details = null, data = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.reason = reason;
    this.details = details;
    this.data = data;
  }
}

export function getStoredAuth() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    const user = rawUser ? JSON.parse(rawUser) : null;
    if (!token || !user) return { token: null, user: null };
    return { token, user };
  } catch {
    return { token: null, user: null };
  }
}

export function saveAuth(token, user) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function clearAuth() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function saveOfflineScorecard(matchId, snapshot) {
  try {
    localStorage.setItem(
      `${OFFLINE_SCORECARD_PREFIX}${matchId}`,
      JSON.stringify({ ...snapshot, cachedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors.
  }
}

export function loadOfflineScorecard(matchId) {
  try {
    const raw = localStorage.getItem(`${OFFLINE_SCORECARD_PREFIX}${matchId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function request(path, options = {}) {
  const { token } = getStoredAuth();
  const headers = {
    ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      body:
        options.body !== undefined && typeof options.body !== "string"
          ? JSON.stringify(options.body)
          : options.body,
    });
  } catch (err) {
    throw new ApiError("Network unavailable. Showing cached data if available.", {
      status: 0,
      details: err.message,
    });
  }

  let data = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  } else {
    const text = await res.text().catch(() => "");
    data = text ? { error: text } : null;
  }

  if (!res.ok) {
    const baseMessage =
      data?.error ||
      (res.status === 429
        ? "Rate limit exceeded. Please slow down."
        : res.status === 422
          ? "Message blocked by moderation."
          : `Request failed (${res.status})`);
    throw new ApiError(baseMessage, {
      status: res.status,
      reason: data?.reason ?? null,
      details: data?.details ?? null,
      data,
    });
  }

  return data;
}

export const api = {
  health: () => request("/api/health"),

  signup: ({ name, email, password }) =>
    request("/api/auth/signup", {
      method: "POST",
      body: { name, email, password },
    }),

  login: ({ email, password }) =>
    request("/api/auth/login", {
      method: "POST",
      body: { email, password },
    }),

  getMatches: () => request("/api/matches"),

  getBalls: (matchId, since) => {
    const qs = since !== undefined && since !== null ? `?since=${encodeURIComponent(since)}` : "";
    return request(`/api/matches/${encodeURIComponent(matchId)}/balls${qs}`);
  },

  simulateBall: (matchId, payload = {}) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
      method: "POST",
      body: payload,
    }),

  submitPrediction: (matchId, { innings, over, bucket }) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
      method: "POST",
      body: { innings, over, bucket },
    }),

  getLeaderboard: (matchId) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`),

  getChat: (matchId, limit = 50) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/chat?limit=${encodeURIComponent(limit)}`),

  sendChat: (matchId, text) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
      method: "POST",
      body: { text },
    }),

  askMatch: (matchId, question) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
      method: "POST",
      body: { question },
    }),
};
