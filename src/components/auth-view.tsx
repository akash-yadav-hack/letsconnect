"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/components/auth-context";

type AuthMode = "signin" | "signup" | "forgot";

interface AlertState {
  type: "success" | "error";
  text: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function OtpInput({ value, onChange }: { value: string; onChange: (val: string) => void }) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  function handleChange(index: number, char: string) {
    const clean = char.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      onChange(next.join(""));
      return;
    }
    const next = [...digits];
    next[index] = clean[clean.length - 1];
    onChange(next.join(""));
    if (index < 5) inputsRef.current[index + 1]?.focus();
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) inputsRef.current[index - 1]?.focus();
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted) {
      onChange(pasted);
      inputsRef.current[Math.min(pasted.length, 5)]?.focus();
    }
  }

  return (
    <div className="flex items-center justify-between gap-2">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={digit}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className="h-11 w-11 rounded-lg bg-[#111113] border border-[#27272A] text-center text-base font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#FF5A5F]/40 focus:border-[#FF5A5F]/60"
          aria-label={`OTP digit ${idx + 1}`}
        />
      ))}
    </div>
  );
}

export function AuthView({ initialMode = "signin" }: { initialMode?: AuthMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const rawCallbackUrl = searchParams.get("callbackUrl");
  const callbackUrl =
    rawCallbackUrl?.startsWith("/") && !rawCallbackUrl.startsWith("//")
      ? rawCallbackUrl
      : "/chat";

  const [authMode, setAuthMode] = useState<AuthMode>(initialMode);
  const [alert, setAlert] = useState<AlertState | null>(null);
  const [loading, setLoading] = useState(false);

  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);

  const [signupStep, setSignupStep] = useState<1 | 2>(1);
  const [signupEmail, setSignupEmail] = useState("");
  const [signupOtp, setSignupOtp] = useState("");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [showSignupPw, setShowSignupPw] = useState(false);

  const [forgotStep, setForgotStep] = useState<1 | 2 | 3>(1);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotOtp, setForgotOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setTimeout(() => setResendTimer((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [resendTimer]);

  function switchMode(mode: AuthMode, nextAlert: AlertState | null = null) {
    setAuthMode(mode);
    setAlert(nextAlert);
    setLoading(false);
    if (mode === "signup") {
      setSignupStep(1);
      setSignupOtp("");
    } else if (mode === "forgot") {
      setForgotStep(1);
      setForgotOtp("");
      setNewPassword("");
      setConfirmPassword("");
    }
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setAlert(null);
    if (!identifier.trim() || !loginPassword) {
      setAlert({ type: "error", text: "Please enter your email/username and password." });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password: loginPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAlert({ type: "error", text: data.error || "Invalid credentials." });
        return;
      }
      if (data.token) {
        try {
          localStorage.setItem("baatcheet_token", data.token);
        } catch {}
      }
      await login(data.user);
      router.replace(callbackUrl);
      router.refresh();
    } catch {
      setAlert({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  async function handleSendSignupOtp(e?: React.FormEvent) {
    e?.preventDefault();
    setAlert(null);
    if (!EMAIL_REGEX.test(signupEmail.trim())) {
      setAlert({ type: "error", text: "Please enter a valid email address." });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: signupEmail.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAlert({ type: "error", text: data.error || "Failed to send OTP." });
        return;
      }
      setSignupStep(2);
      setResendTimer(30);
      setAlert({ type: "success", text: data.message || "OTP sent to your email." });
    } catch {
      setAlert({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifySignup(e: React.FormEvent) {
    e.preventDefault();
    setAlert(null);
    if (!/^\d{6}$/.test(signupOtp)) {
      setAlert({ type: "error", text: "Please enter the 6-digit OTP." });
      return;
    }
    if (fullName.trim().length < 2) {
      setAlert({ type: "error", text: "Full name must be at least 2 characters." });
      return;
    }
    if (username.trim().length < 3) {
      setAlert({ type: "error", text: "Username must be at least 3 characters." });
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username.trim())) {
      setAlert({ type: "error", text: "Username can only contain letters, numbers, and underscores." });
      return;
    }
    if (signupPassword.length < 8) {
      setAlert({ type: "error", text: "Password must be at least 8 characters." });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup/verify", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: signupEmail.trim(),
          otp: signupOtp,
          fullName: fullName.trim(),
          username: username.trim().toLowerCase(),
          password: signupPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAlert({ type: "error", text: data.error || "Failed to create account." });
        return;
      }
      if (data.token) {
        try {
          localStorage.setItem("baatcheet_token", data.token);
        } catch {}
      }
      await login(data.user);
      router.replace(callbackUrl);
      router.refresh();
    } catch {
      setAlert({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  async function handleSendResetOtp(e?: React.FormEvent) {
    e?.preventDefault();
    setAlert(null);
    if (!EMAIL_REGEX.test(forgotEmail.trim())) {
      setAlert({ type: "error", text: "Please enter a valid email address." });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAlert({ type: "error", text: data.error || "Failed to send reset OTP." });
        return;
      }
      setForgotStep(2);
      setResendTimer(30);
      setAlert({ type: "success", text: data.message || "Reset OTP sent to your email." });
    } catch {
      setAlert({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyResetOtp(e: React.FormEvent) {
    e.preventDefault();
    setAlert(null);
    if (!/^\d{6}$/.test(forgotOtp)) {
      setAlert({ type: "error", text: "Please enter the 6-digit OTP." });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail.trim(), otp: forgotOtp }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAlert({ type: "error", text: data.error || "Invalid or expired OTP." });
        return;
      }
      setForgotStep(3);
      setAlert({ type: "success", text: "OTP verified. Set your new password." });
    } catch {
      setAlert({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setAlert(null);
    if (newPassword.length < 8) {
      setAlert({ type: "error", text: "Password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setAlert({ type: "error", text: "Passwords do not match." });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail.trim(), otp: forgotOtp, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAlert({ type: "error", text: data.error || "Failed to reset password." });
        return;
      }
      setAlert({ type: "success", text: "Password reset successfully! Redirecting to sign in..." });
      setTimeout(() => {
        switchMode("signin", {
          type: "success",
          text: "Password reset successfully! Please sign in.",
        });
      }, 1200);
    } catch {
      setAlert({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  const titleMap: Record<AuthMode, { title: string; subtitle: string }> = {
    signin: { title: "Welcome back", subtitle: "Sign in to continue to BaatCheet" },
    signup: {
      title: signupStep === 1 ? "Create your account" : "Verify your email",
      subtitle:
        signupStep === 1
          ? "Enter your email to get started"
          : "Enter the 6-digit OTP and complete your profile",
    },
    forgot: {
      title: forgotStep === 1 ? "Forgot password" : forgotStep === 2 ? "Verify reset OTP" : "Set new password",
      subtitle:
        forgotStep === 1
          ? "Enter your registered email to receive an OTP"
          : forgotStep === 2
          ? `Enter the 6-digit OTP sent to ${forgotEmail}`
          : "Choose a strong new password",
    },
  };

  const inputClass =
    "w-full rounded-lg bg-[#111113] border border-[#27272A] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FF5A5F]/40 focus:border-[#FF5A5F]/60";
  const labelClass = "block text-sm font-medium text-zinc-300 mb-1.5";
  const primaryBtnClass =
    "w-full flex items-center justify-center gap-2 rounded-lg bg-[#FF5A5F] hover:bg-[#ff4a50] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-2.5 text-sm transition-colors";

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#111113] text-zinc-100 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl bg-[#18181B] border border-[#27272A] p-8 shadow-lg">
        <div className="text-center mb-6">
          <div className="text-2xl font-bold tracking-tight mb-2">
            <span className="text-white">Baat</span>
            <span className="text-[#FF5A5F]">Cheet</span>
          </div>
          <h1 className="text-xl font-semibold text-white">{titleMap[authMode].title}</h1>
          <p className="text-sm text-zinc-400 mt-1">{titleMap[authMode].subtitle}</p>
        </div>

        {alert && (
          <div
            className={`mb-5 flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm border ${
              alert.type === "error"
                ? "bg-red-950/30 border-red-900/60 text-red-400"
                : "bg-emerald-950/30 border-emerald-900/60 text-emerald-400"
            }`}
          >
            {alert.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{alert.text}</span>
          </div>
        )}

        {authMode === "signin" && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label className={labelClass}>Email or Username</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or username"
                className={inputClass}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-zinc-300">Password</label>
                <button type="button" onClick={() => switchMode("forgot")} className="text-xs text-[#FF5A5F] hover:underline">
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showLoginPw ? "text" : "password"}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((v) => !v)}
                  className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-200"
                  aria-label={showLoginPw ? "Hide password" : "Show password"}
                >
                  {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className={primaryBtnClass}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In
            </button>
            <p className="pt-2 text-center text-sm text-zinc-400">
              Don&apos;t have an account?{" "}
              <button type="button" onClick={() => switchMode("signup")} className="font-medium text-[#FF5A5F] hover:underline">
                Sign Up
              </button>
            </p>
          </form>
        )}

        {authMode === "signup" && signupStep === 1 && (
          <form onSubmit={handleSendSignupOtp} className="space-y-4">
            <div>
              <label className={labelClass}>Email Address</label>
              <input type="email" required value={signupEmail} onChange={(e) => setSignupEmail(e.target.value)} placeholder="you@example.com" className={inputClass} />
            </div>
            <button type="submit" disabled={loading} className={primaryBtnClass}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Send OTP
            </button>
            <p className="pt-2 text-center text-sm text-zinc-400">
              Already have an account?{" "}
              <button type="button" onClick={() => switchMode("signin")} className="font-medium text-[#FF5A5F] hover:underline">
                Sign In
              </button>
            </p>
          </form>
        )}

        {authMode === "signup" && signupStep === 2 && (
          <form onSubmit={handleVerifySignup} className="space-y-4">
            <div className="flex items-center justify-between rounded-lg bg-[#111113] border border-[#27272A] px-3.5 py-2 text-xs">
              <span className="text-zinc-300 truncate">{signupEmail}</span>
              <button type="button" onClick={() => { setSignupStep(1); setAlert(null); }} className="text-[#FF5A5F] hover:underline shrink-0 ml-2">
                Change
              </button>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-zinc-300">6-Digit OTP</label>
                <button
                  type="button"
                  disabled={resendTimer > 0 || loading}
                  onClick={() => handleSendSignupOtp()}
                  className="text-xs text-[#FF5A5F] disabled:text-zinc-500 hover:underline disabled:no-underline"
                >
                  {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : "Resend OTP"}
                </button>
              </div>
              <OtpInput value={signupOtp} onChange={setSignupOtp} />
            </div>
            <div>
              <label className={labelClass}>Full Name</label>
              <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Username</label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-sm text-zinc-500">@</span>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ""))}
                  placeholder="username"
                  className={`${inputClass} pl-8`}
                />
              </div>
            </div>
            <div>
              <label className={labelClass}>Password</label>
              <div className="relative">
                <input
                  type={showSignupPw ? "text" : "password"}
                  required
                  minLength={8}
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className={`${inputClass} pr-10`}
                />
                <button type="button" onClick={() => setShowSignupPw((v) => !v)} className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-200" aria-label={showSignupPw ? "Hide password" : "Show password"}>
                  {showSignupPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className={primaryBtnClass}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Verify &amp; Create Account
            </button>
            <p className="pt-2 text-center text-sm text-zinc-400">
              Already have an account?{" "}
              <button type="button" onClick={() => switchMode("signin")} className="font-medium text-[#FF5A5F] hover:underline">
                Sign In
              </button>
            </p>
          </form>
        )}

        {authMode === "forgot" && forgotStep === 1 && (
          <form onSubmit={handleSendResetOtp} className="space-y-4">
            <div>
              <label className={labelClass}>Email Address</label>
              <input type="email" required value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="you@example.com" className={inputClass} />
            </div>
            <button type="submit" disabled={loading} className={primaryBtnClass}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Send OTP
            </button>
            <button type="button" onClick={() => switchMode("signin")} className="w-full flex items-center justify-center gap-1.5 pt-2 text-sm text-zinc-400 hover:text-white">
              <ArrowLeft className="h-4 w-4" /> Back to Sign In
            </button>
          </form>
        )}

        {authMode === "forgot" && forgotStep === 2 && (
          <form onSubmit={handleVerifyResetOtp} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-zinc-300">6-Digit OTP</label>
                <button type="button" disabled={resendTimer > 0 || loading} onClick={() => handleSendResetOtp()} className="text-xs text-[#FF5A5F] disabled:text-zinc-500 hover:underline disabled:no-underline">
                  {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : "Resend OTP"}
                </button>
              </div>
              <OtpInput value={forgotOtp} onChange={setForgotOtp} />
            </div>
            <button type="submit" disabled={loading} className={primaryBtnClass}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Verify OTP
            </button>
            <button type="button" onClick={() => switchMode("signin")} className="w-full flex items-center justify-center gap-1.5 pt-2 text-sm text-zinc-400 hover:text-white">
              <ArrowLeft className="h-4 w-4" /> Back to Sign In
            </button>
          </form>
        )}

        {authMode === "forgot" && forgotStep === 3 && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className={labelClass}>New Password</label>
              <div className="relative">
                <input type={showNewPw ? "text" : "password"} required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Min. 8 characters" className={`${inputClass} pr-10`} />
                <button type="button" onClick={() => setShowNewPw((v) => !v)} className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-200" aria-label={showNewPw ? "Hide password" : "Show password"}>
                  {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className={labelClass}>Confirm New Password</label>
              <div className="relative">
                <input type={showConfirmPw ? "text" : "password"} required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter new password" className={`${inputClass} pr-10`} />
                <button type="button" onClick={() => setShowConfirmPw((v) => !v)} className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-200" aria-label={showConfirmPw ? "Hide password" : "Show password"}>
                  {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className={primaryBtnClass}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Reset Password
            </button>
            <button type="button" onClick={() => switchMode("signin")} className="w-full flex items-center justify-center gap-1.5 pt-2 text-sm text-zinc-400 hover:text-white">
              <ArrowLeft className="h-4 w-4" /> Back to Sign In
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
