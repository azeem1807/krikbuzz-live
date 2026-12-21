import { useEffect, useState } from "react";
import { LogOut, ShieldCheck, User, X } from "lucide-react";
import { api } from "../lib/api.js";

export default function AuthModal({
  isOpen,
  onClose,
  user,
  promptReason,
  onAuthSuccess,
  onLogout,
}) {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="kb-sheet relative w-full max-w-md p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center border border-[#111418]/25 bg-white text-[#111418] transition hover:border-[#111418] hover:bg-[#111418] hover:text-white focus:outline-none focus:ring-2 focus:ring-[#D92D20]"
        >
          <X className="h-4 w-4" />
        </button>

        {user ? (
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#525866]">
              Active Session
            </p>
            <h2
              id="auth-modal-title"
              className="mt-1 font-display text-3xl font-extrabold uppercase leading-none text-[#111418]"
            >
              {user.name}
            </h2>

            <div className="kb-sheet-divider mt-5 flex items-center gap-3 border-y py-4">
              <div
                className={`flex h-10 w-10 items-center justify-center border ${
                  user.role === "admin"
                    ? "kb-amber-solid"
                    : "border-[#111418] bg-[#111418] text-white"
                }`}
              >
                {user.role === "admin" ? (
                  <ShieldCheck className="h-5 w-5" />
                ) : (
                  <User className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-xs font-medium text-[#111418]">
                  {user.email}
                </p>
                <p className="mt-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#B42318]">
                  Role: {user.role}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="kb-crimson-solid mt-5 flex w-full items-center justify-center gap-2 border px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider transition hover:bg-[#B42318] focus:outline-none focus:ring-2 focus:ring-[#D92D20] focus:ring-offset-2"
            >
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>
        ) : (
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#B42318]">
              Krikkbuzz Desk
            </p>
            <h2
              id="auth-modal-title"
              className="mt-1 font-display text-3xl font-extrabold uppercase leading-none text-[#111418]"
            >
              Sign In
            </h2>
            <p className="mt-1.5 text-xs text-[#4B5563]">
              {promptReason
                ? `Sign in to ${promptReason}.`
                : "Browsing matches is always open. Sign in to submit over calls, chat, or run admin controls."}
            </p>

            {/* Explicit high-contrast tabs */}
            <div className="mt-4 grid grid-cols-2 gap-2" role="tablist">
              {[
                { id: "login", label: "Log in" },
                { id: "signup", label: "Sign up" },
              ].map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={`border py-2 font-mono text-xs font-bold uppercase tracking-wider transition focus:outline-none focus:ring-2 focus:ring-[#D92D20] ${
                      active
                        ? "border-[#111418] bg-[#111418] text-white"
                        : "border-[#111418]/25 bg-white text-[#111418] hover:border-[#111418]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 border-l-4 border-[#D92D20] bg-[#FEE4E2] px-3 py-2 text-xs font-medium text-[#7A271A]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {tab === "signup" && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-[#374151]"
                  >
                    Display name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Fan name"
                    className="w-full border border-[#111418]/30 bg-white px-3 py-2 text-sm text-[#111418] placeholder-[#6B7280] focus:border-[#111418] focus:outline-none focus:ring-1 focus:ring-[#111418]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-[#374151]"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full border border-[#111418]/30 bg-white px-3 py-2 text-sm text-[#111418] placeholder-[#6B7280] focus:border-[#111418] focus:outline-none focus:ring-1 focus:ring-[#111418]"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-[#374151]"
                >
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
                  className="w-full border border-[#111418]/30 bg-white px-3 py-2 text-sm text-[#111418] placeholder-[#6B7280] focus:border-[#111418] focus:outline-none focus:ring-1 focus:ring-[#111418]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full border border-[#111418] bg-[#111418] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition hover:border-[#D92D20] hover:bg-[#D92D20] disabled:cursor-not-allowed disabled:opacity-55 focus:outline-none focus:ring-2 focus:ring-[#D92D20] focus:ring-offset-2"
              >
                {submitting
                  ? "Working..."
                  : tab === "signup"
                    ? "Create fan account"
                    : "Continue"}
              </button>
            </form>

            <div className="kb-sheet-divider mt-5 border-t pt-4">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4B5563]">
                Local Test Accounts
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo("fan")}
                  className="border border-[#111418]/30 bg-white px-3 py-2 text-left text-[#111418] transition hover:border-[#111418] hover:bg-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#111418]"
                >
                  <span className="block font-mono text-[11px] font-bold uppercase text-[#111418]">
                    Demo Fan
                  </span>
                  <span className="block truncate font-mono text-[10px] text-[#4B5563]">
                    fan@krikbuzz.live
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("admin")}
                  className="border border-[#D92D20]/45 bg-white px-3 py-2 text-left text-[#111418] transition hover:border-[#D92D20] hover:bg-[#FEF3F2] focus:outline-none focus:ring-2 focus:ring-[#D92D20]"
                >
                  <span className="block font-mono text-[11px] font-bold uppercase text-[#B42318]">
                    Demo Admin
                  </span>
                  <span className="block truncate font-mono text-[10px] text-[#4B5563]">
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
