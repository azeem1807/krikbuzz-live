import { useEffect, useState } from "react";
import { LogOut, ShieldCheck, User, X } from "lucide-react";
import { api } from "../lib/api.js";

export default function AuthModal({ isOpen, onClose, user, onAuthSuccess, onLogout }) {
  const [tab, setTab] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    setError("");
  }, [tab, isOpen]);

  if (!isOpen) return null;

  const fillDemo = (kind) => {
    setTab("login");
    setError("");
    if (kind === "admin") {
      setEmail("admin@krikbuzz.live");
      setPassword("Admin@123");
    } else {
      setEmail("fan@krikbuzz.live");
      setPassword("Fan@123");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const result =
        tab === "signup"
          ? await api.signup({ name: name.trim(), email: email.trim(), password })
          : await api.login({ email: email.trim(), password });
      onAuthSuccess(result.token, result.user);
      setPassword("");
      onClose();
    } catch (err) {
      setError(err.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="card-surface relative w-full max-w-md rounded-2xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-emerald-accent"
        >
          <X className="h-5 w-5" />
        </button>

        {user ? (
          <div>
            <h2 id="auth-modal-title" className="text-xl font-semibold text-white">
              Account
            </h2>
            <div className="mt-5 flex items-center gap-4 rounded-xl border border-slate-800 bg-obsidian/70 p-4">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                  user.role === "admin"
                    ? "bg-indigo-accent/20 text-indigo-accent ring-1 ring-indigo-accent/40"
                    : "bg-emerald-accent/15 text-emerald-accent ring-1 ring-emerald-accent/30"
                }`}
              >
                {user.role === "admin" ? (
                  <ShieldCheck className="h-6 w-6" />
                ) : (
                  <User className="h-6 w-6" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-white">{user.name}</p>
                <p className="truncate font-mono text-xs text-slate-400">{user.email}</p>
                <span
                  className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider ${
                    user.role === "admin"
                      ? "bg-indigo-accent/20 text-indigo-300 ring-1 ring-indigo-accent/30"
                      : "bg-emerald-accent/15 text-emerald-300 ring-1 ring-emerald-accent/30"
                  }`}
                >
                  {user.role}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-300 transition hover:bg-rose-500/20 focus:outline-none focus:ring-2 focus:ring-rose-500"
            >
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>
        ) : (
          <div>
            <h2 id="auth-modal-title" className="text-xl font-semibold text-white">
              Join Krikbuzz Live
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Sign in to lock over predictions, chat live, or simulate deliveries as admin.
            </p>

            <div className="mt-4 grid grid-cols-2 rounded-xl bg-obsidian p-1" role="tablist">
              {[
                { id: "login", label: "Log in" },
                { id: "signup", label: "Sign up" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => setTab(item.id)}
                  className={`rounded-lg py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-emerald-accent ${
                    tab === item.id
                      ? "bg-surface text-white shadow"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {tab === "signup" && (
                <div>
                  <label htmlFor="auth-name" className="mb-1 block text-xs font-medium text-slate-300">
                    Display name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Rohit Fan"
                    className="w-full rounded-xl border border-slate-700/80 bg-obsidian px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-accent focus:outline-none focus:ring-1 focus:ring-emerald-accent"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-slate-300">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-700/80 bg-obsidian px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-accent focus:outline-none focus:ring-1 focus:ring-emerald-accent"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-slate-300">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={tab === "signup" ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tab === "signup" ? "Min 6 characters" : "Enter password"}
                  className="w-full rounded-xl border border-slate-700/80 bg-obsidian px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-accent focus:outline-none focus:ring-1 focus:ring-emerald-accent"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-emerald-accent px-4 py-2.5 text-sm font-semibold text-obsidian transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-accent focus:ring-offset-2 focus:ring-offset-surface"
              >
                {submitting
                  ? "Please wait..."
                  : tab === "signup"
                    ? "Create fan account"
                    : "Sign in"}
              </button>
            </form>

            <div className="mt-5 rounded-xl border border-slate-800/80 bg-obsidian/60 p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Local Demo Credentials
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo("fan")}
                  className="rounded-lg border border-slate-700/80 bg-surface px-2.5 py-1.5 text-left transition hover:border-emerald-accent/50"
                >
                  <span className="block text-xs font-medium text-emerald-accent">Demo Fan</span>
                  <span className="block truncate font-mono text-[10px] text-slate-400">
                    fan@krikbuzz.live
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("admin")}
                  className="rounded-lg border border-slate-700/80 bg-surface px-2.5 py-1.5 text-left transition hover:border-indigo-accent/50"
                >
                  <span className="block text-xs font-medium text-indigo-300">Demo Admin</span>
                  <span className="block truncate font-mono text-[10px] text-slate-400">
                    admin@krikbuzz.live
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
