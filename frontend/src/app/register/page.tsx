"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { setToken } from "@/lib/auth";
import AuthShell from "@/components/AuthShell";
import DemoButtons from "@/components/DemoButtons";

type RegisterMode = "CREATE_MESS" | "JOIN_MESS";
type RegisterStep = "FORM" | "VERIFY";

interface RegisterResponse {
  mode: RegisterMode;
  token: string | null;
}

export default function RegisterPage() {
  const router = useRouter();
  const [mode, setMode] = useState<RegisterMode>("CREATE_MESS");
  const [step, setStep] = useState<RegisterStep>("FORM");
  const [form, setForm] = useState({
    name: "",
    email: "",
    otp: "",
    password: "",
    messName: "",
    inviteCode: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCooldown]);

  async function handleStartVerification(e: React.FormEvent) {
    e.preventDefault();
    setSendingOtp(true);
    setError(null);
    setOtpNotice(null);
    try {
      await api.post("/auth/send-otp", { email: form.email.trim() });
      setOtpCooldown(60);
      setOtpNotice(`We sent a 6-digit verification code to ${form.email.trim()}.`);
      setStep("VERIFY");
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : "Could not send verification code."
      );
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleResendOtp() {
    if (otpCooldown > 0) return;
    setSendingOtp(true);
    setError(null);
    setOtpNotice(null);
    try {
      await api.post("/auth/send-otp", { email: form.email.trim() });
      setOtpCooldown(60);
      setOtpNotice(`A new 6-digit code was sent to ${form.email.trim()}.`);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : "Could not resend verification code."
      );
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleVerifyAndRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload =
        mode === "CREATE_MESS"
          ? {
              mode,
              name: form.name,
              email: form.email,
              otp: form.otp,
              password: form.password,
              messName: form.messName,
            }
          : {
              mode,
              name: form.name,
              email: form.email,
              otp: form.otp,
              password: form.password,
              inviteCode: form.inviteCode,
            };

      const res = await api.post<RegisterResponse>("/auth/register", payload);
      if (res.token) {
        setToken(res.token);
        router.push("/dashboard");
        return;
      }
      setSuccess(true);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <AuthShell
        eyebrow="2nd Home"
        title="Request sent"
        subtitle="One more step before you're in."
      >
        <div className="text-center py-4">
          <div className="w-12 h-12 rounded-full bg-turmeric-soft/50 border border-turmeric-deep/30 mx-auto mb-4 flex items-center justify-center text-turmeric-deep font-display text-2xl">
            ✓
          </div>
          <p className="text-ink">
            Your email is verified and your account is waiting on the Manager&apos;s approval.
            You&apos;ll be able to log in as soon as they accept your request.
          </p>
          <Link
            href="/login"
            className="inline-block mt-6 text-teal font-medium hover:underline"
          >
            Back to login
          </Link>
        </div>
      </AuthShell>
    );
  }

  if (step === "VERIFY") {
    return (
      <AuthShell
        eyebrow="Email verification"
        title="Verify your email"
        subtitle={`Enter the 6-digit code sent to ${form.email.trim()}.`}
      >
        <form onSubmit={handleVerifyAndRegister} className="space-y-4">
          {otpNotice && (
            <div className="rounded-card bg-teal/10 border border-teal/30 text-teal-deep text-sm px-3.5 py-2.5">
              {otpNotice}
            </div>
          )}

          <div>
            <label htmlFor="otp" className="block text-sm font-medium text-ink mb-1.5">
              6-digit verification code
            </label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              autoFocus
              value={form.otp}
              onChange={(e) => setForm({ ...form, otp: e.target.value.replace(/\D/g, "") })}
              className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-3 text-center font-mono text-xl tracking-[0.4em] text-ink placeholder:text-muted focus:border-teal outline-hidden"
              placeholder="000000"
            />
          </div>

          {error && <p className="text-sm text-brick">{error}</p>}

          <button
            type="submit"
            disabled={loading || form.otp.length !== 6}
            className="w-full rounded-card bg-ink text-paper py-2.5 font-medium hover:bg-ink-soft transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading
              ? "Verifying…"
              : mode === "CREATE_MESS"
                ? "Verify & create mess"
                : "Verify & send join request"}
          </button>

          <div className="flex items-center justify-between pt-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setStep("FORM");
                setError(null);
              }}
              className="text-muted hover:text-ink cursor-pointer"
            >
              ← Edit details
            </button>
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={sendingOtp || otpCooldown > 0}
              className="text-teal-deep font-medium hover:underline disabled:opacity-50 cursor-pointer"
            >
              {sendingOtp
                ? "Sending…"
                : otpCooldown > 0
                  ? `Resend code (${otpCooldown}s)`
                  : "Resend code"}
            </button>
          </div>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="2nd Home"
      title={mode === "CREATE_MESS" ? "Start a new mess" : "Join an existing mess"}
      subtitle={
        mode === "CREATE_MESS"
          ? "Create your mess workspace and get an invite code for members."
          : "Enter your mess invite code and wait for the Manager to approve you."
      }
    >
      <div className="grid grid-cols-2 gap-2 p-1 rounded-card bg-paper-line/50 mb-5">
        <button
          type="button"
          onClick={() => {
            setMode("CREATE_MESS");
            setError(null);
          }}
          className={`rounded-card py-2 text-sm font-medium transition-colors cursor-pointer ${
            mode === "CREATE_MESS"
              ? "bg-white text-ink shadow-xs"
              : "text-muted hover:text-ink"
          }`}
        >
          Create a mess
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("JOIN_MESS");
            setError(null);
          }}
          className={`rounded-card py-2 text-sm font-medium transition-colors cursor-pointer ${
            mode === "JOIN_MESS"
              ? "bg-white text-ink shadow-xs"
              : "text-muted hover:text-ink"
          }`}
        >
          Join a mess
        </button>
      </div>

      <form onSubmit={handleStartVerification} className="space-y-4">
        {mode === "CREATE_MESS" ? (
          <div>
            <label htmlFor="messName" className="block text-sm font-medium text-ink mb-1.5">
              Mess name
            </label>
            <input
              id="messName"
              required
              value={form.messName}
              onChange={(e) => setForm({ ...form, messName: e.target.value })}
              className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-teal outline-hidden"
              placeholder="Green Villa Mess"
            />
          </div>
        ) : (
          <div>
            <label htmlFor="inviteCode" className="block text-sm font-medium text-ink mb-1.5">
              Mess invite code
            </label>
            <input
              id="inviteCode"
              required
              value={form.inviteCode}
              onChange={(e) => setForm({ ...form, inviteCode: e.target.value })}
              className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 font-mono uppercase text-ink placeholder:text-muted focus:border-teal outline-hidden"
              placeholder="MESS-A1B2C3"
            />
          </div>
        )}

        <div>
          <label htmlFor="name" className="block text-sm font-medium text-ink mb-1.5">
            Full name
          </label>
          <input
            id="name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-teal outline-hidden"
            placeholder="Rafi Ahmed"
          />
        </div>
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-ink mb-1.5">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-teal outline-hidden"
            placeholder="you@mess.com"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-ink mb-1.5">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-teal outline-hidden"
            placeholder="At least 6 characters"
          />
        </div>

        {error && <p className="text-sm text-brick">{error}</p>}

        <button
          type="submit"
          disabled={sendingOtp}
          className="w-full rounded-card bg-ink text-paper py-2.5 font-medium hover:bg-ink-soft transition-colors disabled:opacity-60 cursor-pointer"
        >
          {sendingOtp
            ? "Sending verification code…"
            : mode === "CREATE_MESS"
              ? "Register & verify email"
              : "Continue & verify email"}
        </button>
      </form>

      <DemoButtons />

      <p className="mt-6 text-center text-sm text-muted">
        Already in a mess?{" "}
        <Link href="/login" className="text-teal font-medium hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
