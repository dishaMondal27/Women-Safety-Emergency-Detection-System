"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { nativeHaptics } from "@/lib/native";

export function SplashScreen({ onFinish }: { onFinish: () => void }) {
  const [navigating, setNavigating] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-[#FFF7FF] dark:bg-[#150D1E] flex flex-col items-center justify-between py-16 px-6">
      <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
        {/* Animated Brand Logo */}
        <div className="w-24 h-24 rounded-full bg-surface-container-high/80 dark:bg-surface-container flex items-center justify-center shadow-glass animate-bounce">
          <img src="/brand/logo.svg" alt="SaathSure Logo" className="w-16 h-16 object-contain" />
        </div>
        <h1 className="text-3xl font-extrabold text-primary dark:text-primary-fixed tracking-tight">
          Saath<span className="text-secondary">Sure</span>
        </h1>
        <p className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
          Your Safety, Always With You
        </p>
      </div>

      <div className="w-full max-w-xs space-y-3 text-center">
        <button
          disabled={navigating}
          onClick={() => {
            if (navigating) return;
            setNavigating(true);
            nativeHaptics.medium();
            onFinish();
          }}
          className="w-full h-13 py-3.5 rounded-full bg-primary-container text-white font-bold text-sm shadow-md hover:bg-primary active:scale-95 disabled:opacity-75 transition-all flex items-center justify-center gap-2"
        >
          {navigating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Opening...</span>
            </>
          ) : (
            <>
              <span>Get Started</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </>
          )}
        </button>
        <p className="text-[11px] text-on-surface-variant">Version 2.0 • Peer-to-Peer Encryption</p>
      </div>
    </div>
  );
}

export function IllustratedOnboarding({ onFinish }: { onFinish: () => void }) {
  const [step, setStep] = useState(0);

  const steps = [
    {
      title: "Tactile Hold-to-SOS",
      subtitle: "Prevent accidental alarms with an ergonomic 1.5-second hold and a 5-second cancel window.",
      icon: "sos",
      highlight: "Emergency Ready",
    },
    {
      title: "Real-time Guardian Escort",
      subtitle: "Share continuous live walking or transit telemetry with trusted family and friends.",
      icon: "near_me",
      highlight: "Zero Spyware",
    },
    {
      title: "Discreet Situational Arsenal",
      subtitle: "Fake phone calls, 110dB sonic alarm, and 24/7 verified Safe Havens at your fingertips.",
      icon: "health_and_safety",
      highlight: "Complete Peace of Mind",
    },
  ];

  const handleNext = () => {
    nativeHaptics.light();
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      onFinish();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#FFF7FF] dark:bg-[#150D1E] flex flex-col justify-between py-12 px-6">
      {/* Top indicator dots */}
      <div className="flex items-center justify-between w-full max-w-xs mx-auto">
        <div className="flex items-center gap-1.5">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-2 rounded-full transition-all ${
                step === i
                  ? "w-8 bg-primary-container"
                  : "w-2 bg-surface-container-highest"
              }`}
            />
          ))}
        </div>
        <button
          onClick={onFinish}
          className="text-xs font-bold text-on-surface-variant hover:text-primary"
        >
          Skip
        </button>
      </div>

      {/* Center Illustrated Content */}
      <div className="flex flex-col items-center text-center space-y-4 max-w-xs mx-auto">
        <div className="w-28 h-28 rounded-full bg-surface-container-high dark:bg-surface-container flex items-center justify-center text-primary dark:text-primary-fixed shadow-glass">
          <span className="material-symbols-outlined text-[52px]">{steps[step].icon}</span>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-secondary bg-secondary-fixed/50 dark:bg-secondary-container/30 px-3 py-1 rounded-full">
          {steps[step].highlight}
        </span>
        <h2 className="text-2xl font-bold text-on-surface">{steps[step].title}</h2>
        <p className="text-xs text-on-surface-variant leading-relaxed">{steps[step].subtitle}</p>
      </div>

      {/* Bottom Button */}
      <div className="w-full max-w-xs mx-auto">
        <button
          onClick={handleNext}
          className="w-full h-13 py-3.5 rounded-full bg-primary-container text-white font-bold text-sm shadow-md hover:bg-primary active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          <span>{step === steps.length - 1 ? "Enter SaathSure" : "Next"}</span>
          <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
        </button>
      </div>
    </div>
  );
}

export function AuthScreen({ onAuthSuccess }: { onAuthSuccess: () => void }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    nativeHaptics.medium();
    onAuthSuccess();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#FFF7FF] dark:bg-[#150D1E] flex flex-col justify-between py-12 px-6">
      <div className="flex flex-col items-center text-center pt-4 space-y-2">
        <img src="/brand/logo.svg" alt="SaathSure" className="h-10 w-auto object-contain" />
        <h2 className="text-xl font-bold text-on-surface">
          {mode === "login" ? "Welcome Back to SaathSure" : "Create Guardian Account"}
        </h2>
        <p className="text-xs text-on-surface-variant max-w-xs">
          Your personal safety shield is encrypted and attached directly to your device.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="w-full max-w-xs mx-auto space-y-3.5">
        <div>
          <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
            Mobile Number
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full h-12 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 px-4 text-sm text-on-surface focus:outline-none focus:border-primary-container"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider block mb-1">
            4-Digit Safety PIN
          </label>
          <input
            type="password"
            maxLength={4}
            required
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••"
            className="w-full h-12 rounded-xl bg-surface-container-low dark:bg-surface-container border border-outline-variant/40 px-4 text-sm text-center text-on-surface tracking-widest font-mono text-lg focus:outline-none focus:border-primary-container"
          />
        </div>

        <button
          type="submit"
          className="w-full h-12 rounded-full bg-primary-container text-white font-bold text-xs shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5 mt-2"
        >
          <span>{mode === "login" ? "Verify & Unlock" : "Register Protected Device"}</span>
          <span className="material-symbols-outlined text-[18px]">verified</span>
        </button>

        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setMode(mode === "login" ? "signup" : "login")}
            className="text-xs font-semibold text-primary dark:text-primary-fixed hover:underline"
          >
            {mode === "login"
              ? "New to SaathSure? Create Account"
              : "Already registered? Sign In"}
          </button>
        </div>
      </form>

      <div className="text-center text-[10px] text-on-surface-variant max-w-xs mx-auto">
        By proceeding you agree to AES-256 end-to-end encrypted device authorization.
      </div>
    </div>
  );
}
