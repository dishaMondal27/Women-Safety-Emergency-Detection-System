"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/auth/index";
import { nativeHaptics } from "@/lib/native";
import { Logo } from "@/components/Logo";
import { FirstRunDisclaimerModal } from "@/components/FirstRunDisclaimerModal";

interface AuthPortalProps {
  initialMode?: "signin" | "signup";
}

export function AuthPortal({ initialMode = "signin" }: AuthPortalProps) {
  const router = useRouter();
  const { signIn, signUp, isAuthenticated } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">(initialMode);

  // Sign-In state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showForgotNotice, setShowForgotNotice] = useState(false);

  // Sign-Up state
  const [name, setName] = useState("");
  const [signUpIdentifier, setSignUpIdentifier] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isAdult, setIsAdult] = useState(false);

  // Shared UI state
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const isSubmittingRef = useRef(false);

  // Dev quick-fill state
  const isDev = process.env.NODE_ENV !== "production";
  const [devUsers, setDevUsers] = useState<
    Array<{ id: string; name: string; email: string; phone?: string | null }>
  >([]);
  const [fillingDemo, setFillingDemo] = useState(false);

  const redirectToHome = useCallback(() => {
    if (typeof window !== "undefined") {
      window.location.replace("/home");
    } else {
      router.replace("/home");
    }
  }, [router]);

  useEffect(() => {
    if (!isAuthenticated || showDisclaimer || isSubmittingRef.current) return;
    const hasSeenDisclaimer =
      typeof document !== "undefined" &&
      document.cookie.includes("saathsure_disclaimer_accepted=true");
    if (hasSeenDisclaimer) {
      redirectToHome();
    }
  }, [isAuthenticated, showDisclaimer, redirectToHome]);

  useEffect(() => {
    if (!isDev) return;
    fetch("/api/auth/dev-users")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          setDevUsers(json.data);
        }
      })
      .catch(() => {});
  }, [isDev]);

  const switchMode = (nextMode: "signin" | "signup") => {
    if (submitting) return;
    nativeHaptics.light();
    setError(null);
    setShowForgotNotice(false);
    setMode(nextMode);
  };

  const completeAuthNavigation = () => {
    const hasSeenDisclaimer =
      typeof document !== "undefined" &&
      document.cookie.includes("saathsure_disclaimer_accepted=true");
    if (!hasSeenDisclaimer) {
      setShowDisclaimer(true);
    } else {
      redirectToHome();
    }
  };

  const handleAcceptDisclaimer = () => {
    if (typeof document !== "undefined") {
      document.cookie =
        "saathsure_disclaimer_accepted=true; Path=/; Max-Age=31536000; SameSite=Lax";
    }
    setShowDisclaimer(false);
    redirectToHome();
  };

  const handleFillDemoUser = async () => {
    if (fillingDemo || submitting) return;
    setError(null);
    setFillingDemo(true);
    try {
      const res = await fetch("/api/auth/dev-users", { method: "POST" });
      const json = await res.json();
      if (res.ok && json?.success && json?.data) {
        setMode("signin");
        setIdentifier(json.data.email);
        setPassword(json.data.password);
        if (
          json.data.user &&
          !devUsers.some((u) => u.email === json.data.user.email)
        ) {
          setDevUsers((prev) => [json.data.user, ...prev]);
        }
      } else {
        setError(json?.message || "Could not prepare demo account");
      }
    } catch {
      setError("Failed to prepare demo user");
    } finally {
      setFillingDemo(false);
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || submitting) return;

    setError(null);
    nativeHaptics.medium();

    const trimmedId = identifier.trim();
    if (!trimmedId) {
      setError("Please enter your phone number or email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);

    try {
      const isEmail = trimmedId.includes("@");
      const res = await signIn({
        email: isEmail ? trimmedId.toLowerCase() : undefined,
        phone: isEmail ? undefined : trimmedId,
        password,
      });

      if (res.success) {
        completeAuthNavigation();
      } else {
        setError(res.error || "Invalid email/phone or password.");
      }
    } catch {
      setError("An unexpected error occurred during sign in.");
    } finally {
      setSubmitting(false);
      isSubmittingRef.current = false;
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || submitting) return;

    setError(null);
    nativeHaptics.medium();

    if (name.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    const trimmedId = signUpIdentifier.trim();
    if (!trimmedId) {
      setError("Please enter your phone number or email address.");
      return;
    }
    if (signUpPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (signUpPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!isAdult) {
      setError("You must confirm you are 18 years of age or older.");
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);

    try {
      const isEmail = trimmedId.includes("@");
      const normalizedEmail = isEmail
        ? trimmedId.toLowerCase()
        : `${trimmedId.replace(/\D/g, "")}@saathsure.app`;
      const phone = isEmail ? undefined : trimmedId;

      const res = await signUp({
        name: name.trim(),
        email: normalizedEmail,
        phone,
        password: signUpPassword,
        isAdult,
      });

      if (res.success) {
        completeAuthNavigation();
      } else {
        setError(res.error || "Registration failed. Please check your details.");
      }
    } catch {
      setError("An unexpected error occurred during registration.");
    } finally {
      setSubmitting(false);
      isSubmittingRef.current = false;
    }
  };

  return (
    <div className="relative min-h-screen bg-[#FFF7FF] dark:bg-[#150D1E] flex flex-col justify-between py-8 px-5 overflow-hidden">
      {/* Subtle ambient background accents */}
      <div className="pointer-events-none absolute -top-24 -right-20 w-64 h-64 rounded-full bg-secondary-fixed/40 dark:bg-secondary/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-20 w-64 h-64 rounded-full bg-primary-fixed/50 dark:bg-primary-container/20 blur-3xl" />

      {/* Brand Header */}
      <div className="relative z-10 flex flex-col items-center text-center pt-1 space-y-2">
        <Logo size="md" showTagline={false} />
        <p className="text-xs text-on-surface-variant max-w-[280px] leading-relaxed">
          Your personal emergency shield, live guardian escort, and rapid 112 response network.
        </p>
      </div>

      {/* Main Auth Card */}
      <div className="relative z-10 w-full max-w-sm mx-auto my-auto py-4">
        <div className="bg-white/95 dark:bg-[#1E1329]/95 backdrop-blur-xl rounded-3xl p-5 sm:p-6 shadow-glass border border-primary/10 space-y-4">
          {/* Segmented Sign In / Sign Up Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-surface-container-low dark:bg-[#150D1E] border border-primary/10">
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === "signin"
                  ? "bg-primary-container text-white shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === "signup"
                  ? "bg-primary-container text-white shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-error-container/50 border border-error/30 text-error text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {mode === "signin" ? (
            <form onSubmit={handleSignInSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="login-identifier"
                  className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block mb-1.5"
                >
                  Email or Phone Number
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    id="login-identifier"
                    required
                    disabled={submitting}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@example.com or +91 9876543210"
                    className="w-full h-11 rounded-xl bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/40 pl-10 pr-3.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container disabled:opacity-60 transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setShowForgotNotice((prev) => !prev)}
                    className="text-[11px] font-semibold text-primary dark:text-primary-fixed hover:underline disabled:opacity-50"
                  >
                    Forgot password?
                  </button>
                </div>

                {showForgotNotice && (
                  <div className="mb-2 p-2.5 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 text-[11px] text-on-surface-variant">
                    Automated password recovery is not configured yet. Create a new account or contact your administrator to reset credentials.
                  </div>
                )}

                <div className="relative">
                  <Lock className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    id="login-password"
                    required
                    disabled={submitting}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-11 rounded-xl bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/40 pl-10 pr-10 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container disabled:opacity-60 transition-all"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    disabled={submitting}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface disabled:opacity-50"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                id="login-submit-btn"
                className="w-full h-12 rounded-xl bg-gradient-to-r from-primary-container to-secondary text-white font-bold text-sm shadow-md hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition-all flex items-center justify-center gap-2 mt-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignUpSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="signup-name"
                  className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block mb-1"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    id="signup-name"
                    required
                    disabled={submitting}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full h-11 rounded-xl bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/40 pl-10 pr-3.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-identifier"
                  className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block mb-1"
                >
                  Email or Phone Number
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    id="signup-identifier"
                    required
                    disabled={submitting}
                    value={signUpIdentifier}
                    onChange={(e) => setSignUpIdentifier(e.target.value)}
                    placeholder="name@example.com or +91 9876543210"
                    className="w-full h-11 rounded-xl bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/40 pl-10 pr-3.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-password"
                  className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block mb-1"
                >
                  Password (min. 8 chars)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    id="signup-password"
                    required
                    disabled={submitting}
                    value={signUpPassword}
                    onChange={(e) => setSignUpPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full h-11 rounded-xl bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/40 pl-10 pr-10 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container disabled:opacity-60"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    disabled={submitting}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-confirm-password"
                  className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block mb-1"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    id="signup-confirm-password"
                    required
                    disabled={submitting}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full h-11 rounded-xl bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/40 pl-10 pr-3.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container/30 focus:border-primary-container disabled:opacity-60"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-1 cursor-pointer text-xs select-none">
                <input
                  type="checkbox"
                  id="signup-adult-check"
                  checked={isAdult}
                  onChange={(e) => setIsAdult(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-primary accent-primary cursor-pointer"
                />
                <span className="text-on-surface-variant leading-snug">
                  I confirm I am <strong className="text-on-surface">18+ years old</strong> and consent to encrypted safety telemetry.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                id="signup-submit-btn"
                className="w-full h-12 rounded-xl bg-gradient-to-r from-primary-container to-secondary text-white font-bold text-sm shadow-md hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition-all flex items-center justify-center gap-2 mt-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <>
                    <span>Create Account</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* Dev-only quick-fill helper */}
          {isDev && mode === "signin" && (
            <div className="pt-3 border-t border-primary/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                  <Sparkles className="w-3 h-3 text-primary" />
                  Quick Fill (Dev)
                </span>
                <button
                  type="button"
                  onClick={handleFillDemoUser}
                  disabled={fillingDemo || submitting}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-primary/10 text-primary dark:bg-primary-container/30 dark:text-primary-fixed hover:bg-primary/20 disabled:opacity-50 transition-colors"
                >
                  {fillingDemo ? "Preparing..." : "Fill Demo User"}
                </button>
              </div>

              {devUsers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {devUsers.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setError(null);
                        setIdentifier(u.email);
                      }}
                      title={u.phone ? `${u.email} • ${u.phone}` : u.email}
                      className="text-left px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-[#150D1E] border border-outline-variant/30 hover:border-primary/50 text-[11px] transition-colors"
                    >
                      <span className="font-semibold text-on-surface block leading-tight">
                        {u.name}
                      </span>
                      <span className="text-[10px] text-on-surface-variant block leading-tight">
                        {u.email}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Security & Legal Footer */}
      <div className="relative z-10 text-center space-y-1.5 text-[11px] text-on-surface-variant">
        <div className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-semibold">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>AES-256 Encrypted • Zero Spyware • Instant 112 Dispatch</span>
        </div>
        <div className="flex justify-center gap-3">
          <Link href="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
          <span>&bull;</span>
          <Link href="/terms" className="hover:underline">
            Terms of Service
          </Link>
        </div>
      </div>

      {showDisclaimer && <FirstRunDisclaimerModal onAccept={handleAcceptDisclaimer} />}
    </div>
  );
}
