"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { nativeHaptics } from "@/lib/native";
import { FirstRunDisclaimerModal } from "@/components/FirstRunDisclaimerModal";

export default function SignUpPage() {
  const router = useRouter();
  const { signUp, isLoading: authLoading } = useAuth();

  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isAdult, setIsAdult] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    nativeHaptics.medium();

    if (!name.trim()) {
      setError("Please enter your full name (at least 2 characters)");
      return;
    }
    if (!identifier.trim()) {
      setError("Please enter your phone number or email");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (!isAdult) {
      setError("You must confirm you are 18 years of age or older to register");
      return;
    }

    setSubmitting(true);
    const trimmedId = identifier.trim();
    const isEmail = trimmedId.includes("@");
    const normalizedEmail = isEmail
      ? trimmedId.toLowerCase()
      : `${trimmedId.replace(/\D/g, "")}@saathsure.app`;
    const phone = isEmail ? undefined : trimmedId;

    const res = await signUp({
      name: name.trim(),
      email: normalizedEmail,
      phone,
      password,
      isAdult,
    });

    setSubmitting(false);

    if (res.success) {
      const hasSeenDisclaimer = typeof document !== "undefined" && document.cookie.includes("saathsure_disclaimer_accepted=true");
      if (!hasSeenDisclaimer) {
        setShowDisclaimer(true);
      } else {
        router.replace("/home");
      }
    } else {
      setError(res.error || "Registration failed. Please check your credentials.");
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
      <div className="flex flex-col items-center text-center pt-2 space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 dark:bg-primary-container/20 flex items-center justify-center p-2.5 shadow-sm">
          <img src="/brand/logo.svg" alt="SaathSure" className="w-full h-full object-contain" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-[#241339] dark:text-[#F8EDFF] tracking-tight">
            Create Your Account
          </h1>
          <p className="text-xs text-on-surface-variant mt-1 max-w-xs">
            Join SaathSure to protect yourself and your loved ones with rapid-response guardian telemetry.
          </p>
        </div>
      </div>

      {/* Main Sign Up Form */}
      <div className="w-full max-w-xs mx-auto my-auto py-2">
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-error-container/40 border border-error/30 text-error text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
              Full Name
            </label>
            <input
              type="text"
              id="signup-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Disha Sharma"
              className="w-full h-11 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 px-3.5 text-sm text-on-surface focus:outline-none focus:border-primary-container"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
              Phone Number or Email
            </label>
            <input
              type="text"
              id="signup-identifier"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="disha@saathsure.app or +91 9876543210"
              className="w-full h-11 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 px-3.5 text-sm text-on-surface focus:outline-none focus:border-primary-container"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
              Password (min. 8 characters)
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                id="signup-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full h-11 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 pl-3.5 pr-10 text-sm text-on-surface focus:outline-none focus:border-primary-container"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {showPassword ? "visibility_off" : "visibility"}
                </span>
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
              Confirm Password
            </label>
            <input
              type={showPassword ? "text" : "password"}
              id="signup-confirm-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full h-11 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 px-3.5 text-sm text-on-surface focus:outline-none focus:border-primary-container"
            />
          </div>

          {/* 18+ Checkbox */}
          <div className="pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs select-none">
              <input
                type="checkbox"
                id="signup-adult-check"
                checked={isAdult}
                onChange={(e) => setIsAdult(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-primary accent-primary cursor-pointer"
              />
              <span className="text-on-surface">
                I confirm that I am <strong>18 years of age or older</strong> and agree to encrypted telemetry usage.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting || authLoading}
            id="signup-submit-btn"
            className="w-full h-12 rounded-full bg-primary-container disabled:opacity-50 text-white font-bold text-sm shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 mt-4"
          >
            <span>{submitting ? "Creating account..." : "Sign Up"}</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </form>

        <div className="text-center pt-4">
          <p className="text-xs text-on-surface-variant">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-bold text-primary dark:text-primary-fixed hover:underline"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>

      {/* Footer info */}
      <div className="text-center space-y-1 text-[11px] text-on-surface-variant">
        <p>Zero advertising. Zero spyware. Peer-to-peer safety only.</p>
        <div className="flex justify-center gap-3">
          <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
          <span>&bull;</span>
          <Link href="/terms" className="hover:underline">Terms of Service</Link>
        </div>
      </div>

      {/* First run limit disclaimer modal */}
      {showDisclaimer && <FirstRunDisclaimerModal onAccept={handleAcceptDisclaimer} />}
    </div>
  );
}
