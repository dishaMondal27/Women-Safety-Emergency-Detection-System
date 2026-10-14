"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { nativeHaptics } from "@/lib/native";
import { FirstRunDisclaimerModal } from "@/components/FirstRunDisclaimerModal";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { signIn, isLoading: authLoading } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const isSubmittingRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Prevent double submission synchronously at event level
    if (isSubmittingRef.current || submitting || authLoading) {
      return;
    }

    setError(null);
    nativeHaptics.medium();

    if (!identifier.trim()) {
      setError("Please enter your phone number or email address");
      return;
    }
    if (!password) {
      setError("Please enter your password");
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);

    try {
      const trimmedId = identifier.trim();
      const isEmail = trimmedId.includes("@");
      const normalizedEmail = isEmail
        ? trimmedId.toLowerCase()
        : `${trimmedId.replace(/\D/g, "")}@saathsure.app`;

      const res = await signIn({
        email: normalizedEmail,
        phone: trimmedId,
        password,
      });

      if (res.success) {
        // Check if disclaimer was already seen
        const hasSeenDisclaimer =
          typeof document !== "undefined" &&
          document.cookie.includes("saathsure_disclaimer_accepted=true");
        if (!hasSeenDisclaimer) {
          setShowDisclaimer(true);
        } else {
          router.replace("/home");
        }
      } else {
        setError(res.error || "Invalid phone/email or password");
      }
    } catch {
      setError("An unexpected error occurred during login. Please try again.");
    } finally {
      setSubmitting(false);
      isSubmittingRef.current = false;
    }
  };

  const handleAcceptDisclaimer = () => {
    if (typeof document !== "undefined") {
      document.cookie = "saathsure_disclaimer_accepted=true; Path=/; Max-Age=31536000; SameSite=Lax";
    }
    setShowDisclaimer(false);
    router.replace("/home");
  };

  return (
    <div className="min-h-screen bg-[#FFF7FF] dark:bg-[#150D1E] flex flex-col justify-between py-10 px-6">
      {/* Brand Header */}
      <div className="flex flex-col items-center text-center pt-2 space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 dark:bg-primary-container/20 flex items-center justify-center p-2.5 shadow-sm">
          <img src="/brand/logo.svg" alt="SaathSure" className="w-full h-full object-contain" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-[#241339] dark:text-[#F8EDFF] tracking-tight">
            Sign In to SaathSure
          </h1>
          <p className="text-xs text-on-surface-variant mt-1 max-w-xs">
            Enter your credentials to unlock your emergency guardian protection network.
          </p>
        </div>
      </div>

      {/* Main Login Form */}
      <div className="w-full max-w-xs mx-auto my-auto">
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-error-container/40 border border-error/30 text-error text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1.5">
              Phone Number or Email
            </label>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                person
              </span>
              <input
                type="text"
                id="login-identifier"
                required
                disabled={submitting || authLoading}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="ananya@saathsure.app or +91 9876543210"
                className="w-full h-12 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 pl-11 pr-4 text-sm text-on-surface focus:outline-none focus:border-primary-container disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                Password
              </label>
              <button
                type="button"
                disabled={submitting || authLoading}
                onClick={() => alert("Password reset link will be sent to your registered contact.")}
                className="text-[11px] font-semibold text-primary dark:text-primary-fixed hover:underline disabled:opacity-50"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                lock
              </span>
              <input
                type={showPassword ? "text" : "password"}
                id="login-password"
                required
                disabled={submitting || authLoading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full h-12 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 pl-11 pr-11 text-sm text-on-surface focus:outline-none focus:border-primary-container disabled:opacity-60"
              />
              <button
                type="button"
                disabled={submitting || authLoading}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {showPassword ? "visibility_off" : "visibility"}
                </span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || authLoading}
            id="login-submit-btn"
            className="w-full h-12 rounded-full bg-primary-container disabled:opacity-50 text-white font-bold text-sm shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 mt-4"
          >
            {submitting || authLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </>
            )}
          </button>
        </form>

        <div className="text-center pt-5">
          <p className="text-xs text-on-surface-variant">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              className="font-bold text-primary dark:text-primary-fixed hover:underline"
            >
              Sign Up
            </Link>
          </p>
        </div>
      </div>

      {/* Footer Info */}
      <div className="text-center space-y-1 text-[11px] text-on-surface-variant">
        <p>AES-256 encrypted peer-to-peer personal guardian shield.</p>
        <div className="flex justify-center gap-3">
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <span>&bull;</span>
          <Link href="/terms" className="hover:underline">Terms</Link>
        </div>
      </div>

      {/* First run limit disclaimer modal */}
      {showDisclaimer && <FirstRunDisclaimerModal onAccept={handleAcceptDisclaimer} />}
    </div>
  );
}
