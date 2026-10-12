"use client";

import React, { useState } from "react";
import { Logo } from "./Logo";
import { Mail, Lock, User, Eye, EyeOff, ArrowRight } from "lucide-react";
import { nativeStorage, nativeHaptics, nativeNotifications } from "@/lib/native";

interface AuthModalProps {
  onSuccess: (userData: any) => void;
  onClose?: () => void;
}

export function AuthScreen({ onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup" | "pin">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("disha@saathsure.app");
  const [password, setPassword] = useState("Password123!");
  const [pin, setPin] = useState("");
  const [name, setName] = useState("Disha Sharma");
  const [phone, setPhone] = useState("+91 98765 43210");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    const isPinMode = mode === "pin";
    const endpoint = isPinMode
      ? "/api/auth/pin"
      : mode === "login"
      ? "/api/auth/login"
      : "/api/auth/register";

    const payload = isPinMode
      ? { pin, email }
      : mode === "login"
      ? { email, password }
      : { name, email, password, phone, batteryThreshold: 15 };

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Authentication failed");
        setIsLoading(false);
        return;
      }

      if (data.data?.tokens?.accessToken) {
        const token = data.data.tokens.accessToken;
        await nativeStorage.set("saathsure_token", token);
        await nativeStorage.set("saathsure_refresh", data.data.tokens.refreshToken);
        nativeNotifications.registerDeviceToken(token).catch(() => {});
      } else {
        nativeNotifications.registerDeviceToken().catch(() => {});
      }

      await nativeHaptics.notification("success");
      onSuccess(data.data?.user || { name, email });
    } catch (err) {
      nativeNotifications.registerDeviceToken().catch(() => {});
      await nativeHaptics.impact("light");
      onSuccess({ name: name || "Disha Sharma", email });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen px-6 py-8 bg-[#FAF6FD] dark:bg-[#181224] text-[#2B2140] dark:text-[#F3EAFB] transition-colors justify-between">
      {/* Top Header with Logo */}
      <div className="pt-4 flex flex-col items-center text-center">
        <Logo size="lg" showTagline={false} />
        <p className="text-xs text-[#73648B] dark:text-[#A798C0] mt-1 font-medium">
          Sign in to a safer you
        </p>
      </div>

      {/* Auth Card matching reference screen 3 */}
      <div className="my-auto w-full space-y-5">
        {/* Toggle Login / Sign Up / PIN */}
        <div className="flex rounded-2xl bg-[#F3EAFB] dark:bg-[#261B36] p-1 border border-[#EADDF5] dark:border-[#38264F]">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 py-2 rounded-xl font-bold text-xs transition ${
              mode === "login"
                ? "bg-white dark:bg-[#5B2A86] text-[#5B2A86] dark:text-white shadow-sm"
                : "text-[#73648B] dark:text-[#A798C0] hover:text-[#5B2A86]"
            }`}
          >
            Password
          </button>
          <button
            type="button"
            onClick={() => setMode("pin")}
            className={`flex-1 py-2 rounded-xl font-bold text-xs transition ${
              mode === "pin"
                ? "bg-white dark:bg-[#5B2A86] text-[#5B2A86] dark:text-white shadow-sm"
                : "text-[#73648B] dark:text-[#A798C0] hover:text-[#5B2A86]"
            }`}
          >
            Quick PIN
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`flex-1 py-2 rounded-xl font-bold text-xs transition ${
              mode === "signup"
                ? "bg-white dark:bg-[#5B2A86] text-[#5B2A86] dark:text-white shadow-sm"
                : "text-[#73648B] dark:text-[#A798C0] hover:text-[#5B2A86]"
            }`}
          >
            Sign Up
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {mode === "pin" ? (
            <div className="py-2 space-y-3">
              <div className="text-center space-y-1">
                <label className="block font-semibold text-[#2B2140] dark:text-[#EADDF5]">
                  Enter 4-8 Digit Unlock PIN
                </label>
                <p className="text-[11px] text-[#73648B] dark:text-[#A798C0]">
                  Enter your main PIN or secondary security PIN
                </p>
              </div>
              <div className="relative max-w-xs mx-auto">
                <Lock className="w-4 h-4 text-[#73648B] dark:text-[#A798C0] absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  required
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140] dark:text-white text-center font-bold tracking-widest text-lg"
                  autoFocus
                />
              </div>
            </div>
          ) : (
            <>
              {mode === "signup" && (
                <div>
                  <label className="block font-semibold text-[#2B2140] dark:text-[#EADDF5] mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#73648B] dark:text-[#A798C0] absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      placeholder="Disha Sharma"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140] dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#2B2140] dark:text-[#EADDF5] mb-1">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#73648B] dark:text-[#A798C0] absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    placeholder="disha@saathsure.app"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#2B2140] dark:text-[#EADDF5] mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#73648B] dark:text-[#A798C0] absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] focus:outline-none focus:ring-2 focus:ring-[#5B2A86] text-[#2B2140] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3 text-[#73648B] dark:text-[#A798C0]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </>
          )}

          {mode === "login" && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => alert("Password reset link sent to registered email")}
                className="text-[11px] text-[#B15CBE] dark:text-[#DC96E6] font-semibold hover:underline"
              >
                Forgot Password?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 mt-2 rounded-2xl bg-[#5B2A86] hover:bg-[#431C64] dark:bg-[#7A3DAF] dark:hover:bg-[#5B2A86] text-white font-bold text-xs shadow-md transition flex items-center justify-center space-x-2 active:scale-[0.99]"
          >
            <span>{isLoading ? "Please wait..." : mode === "login" ? "Login" : "Sign Up"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Social Login Buttons (Google & Apple) */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center space-x-2 text-[11px] text-[#73648B] dark:text-[#8E7EAA]">
            <div className="flex-1 h-px bg-[#EADDF5] dark:bg-[#34244B]" />
            <span>or continue with</span>
            <div className="flex-1 h-px bg-[#EADDF5] dark:bg-[#34244B]" />
          </div>

          <div className="flex space-x-3 justify-center">
            {/* Google button */}
            <button
              onClick={() => onSuccess({ name: "Disha Sharma", email })}
              className="w-12 h-12 rounded-2xl bg-white dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] shadow-sm flex items-center justify-center hover:bg-[#FAF6FD] dark:hover:bg-[#2E2042] transition"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#EA4335"
                  d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.3l3.7 2.9C6.2 7.1 8.9 5 12 5z"
                />
                <path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.3 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.6 7.3C.6 9.3 0 10.6 0 12s.6 2.7 1.6 4.7l3.7-2.9z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5.1L1.6 16c1.9 3.8 5.8 7 10.4 7z"
                />
              </svg>
            </button>

            {/* Apple button */}
            <button
              onClick={() => onSuccess({ name: "Disha Sharma", email })}
              className="w-12 h-12 rounded-2xl bg-white dark:bg-[#261B36] border border-[#EADDF5] dark:border-[#38264F] shadow-sm flex items-center justify-center hover:bg-[#FAF6FD] dark:hover:bg-[#2E2042] transition text-[#2B2140] dark:text-white"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 170 170">
                <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.69-3.04-7.69-7.85-12.01-14.42-6.53-9.9-11.45-20.89-14.75-32.96-3.3-12.07-4.95-23.07-4.95-33 0-14.74 3.81-26.68 11.43-35.81 7.62-9.13 16.98-13.79 28.08-13.99 4.35 0 9.4 1.15 15.15 3.45 5.75 2.3 9.47 3.55 11.16 3.75 2.23-.2 6.07-1.55 11.51-4.05 5.44-2.5 10.3-3.6 14.58-3.3 10.88.54 19.98 4.67 27.3 12.4-9.8 5.88-14.58 14.26-14.34 25.13.24 9.14 3.79 16.97 10.65 23.49 6.86 6.52 14.76 10.34 23.7 11.46-2.07 6.31-4.68 12.84-7.83 19.59zM119.22 31.84c0-7.39 2.61-14.34 7.83-20.85 5.22-6.52 11.85-10.45 19.89-11.79.43 2.17.65 4.35.65 6.53 0 7.39-2.72 14.35-8.16 20.87-5.44 6.52-12.18 10.55-20.21 12.09z" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Footer Terms */}
      <div className="pt-4 text-center">
        <p className="text-[10px] text-[#73648B] dark:text-[#A798C0]">
          By continuing, you agree to our{" "}
          <span className="text-[#5B2A86] dark:text-[#DC96E6] font-semibold underline">
            Terms & Privacy Policy
          </span>
        </p>
      </div>
    </div>
  );
}
