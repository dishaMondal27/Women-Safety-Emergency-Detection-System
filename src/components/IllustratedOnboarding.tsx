"use client";

import React, { useState } from "react";
import { ArrowRight, ShieldCheck, HeartHandshake, ChevronRight } from "lucide-react";

interface IllustratedOnboardingProps {
  onFinish: () => void;
  onSkip: () => void;
}

export function IllustratedOnboarding({ onFinish, onSkip }: IllustratedOnboardingProps) {
  const [slide, setSlide] = useState<0 | 1>(0);

  const slides = [
    {
      title: "Your Safety\nOur Priority",
      description: "Real-time protection, quick help and a supportive community — all in one place.",
      badge: "Real-Time Protection",
      illustration: (
        <div className="relative w-64 h-64 mx-auto flex items-center justify-center">
          {/* Circular pastel backdrop */}
          <div className="absolute w-56 h-56 rounded-full bg-gradient-to-tr from-[#EADDF5] to-[#F3EAFB] dark:from-[#261B36] dark:to-[#1B1327]" />
          <div className="absolute w-40 h-40 rounded-full border-2 border-dashed border-[#B15CBE]/30 animate-spin-slow" />
          
          {/* Confident walking woman silhouette & skyline representation */}
          <div className="relative z-10 flex flex-col items-center">
            <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-[#5B2A86] to-[#B15CBE] text-white flex items-center justify-center shadow-purpleGlow text-3xl">
              👩‍🦰
            </div>
            <div className="mt-3 px-3 py-1 rounded-full bg-white/90 dark:bg-[#2C1F3D]/90 shadow text-[10px] font-bold text-[#5B2A86] dark:text-[#EADDF5] flex items-center space-x-1">
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              <span>Safe Everywhere</span>
            </div>
          </div>

          {/* Plant branch motif */}
          <div className="absolute bottom-2 left-6 text-2xl">🌿</div>
          <div className="absolute top-4 right-8 text-2xl">✨</div>
        </div>
      ),
    },
    {
      title: "Instant SOS &\nSafety Circle",
      description: "Trigger distress alerts with 3-second hold or shake, immediately notifying your trusted circle.",
      badge: "One-Touch Emergency",
      illustration: (
        <div className="relative w-64 h-64 mx-auto flex items-center justify-center">
          <div className="absolute w-56 h-56 rounded-full bg-gradient-to-tr from-[#FFE5E5] to-[#F3EAFB] dark:from-[#3A141A] dark:to-[#1B1327]" />
          <div className="absolute w-44 h-44 rounded-full border-4 border-[#E63946]/20 animate-pulse" />

          <div className="relative z-10 flex flex-col items-center">
            <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-[#E63946] to-[#FF6B6B] text-white flex items-center justify-center shadow-glow text-3xl font-extrabold tracking-wider">
              SOS
            </div>
            <div className="mt-3 px-3 py-1 rounded-full bg-white/90 dark:bg-[#2C1F3D]/90 shadow text-[10px] font-bold text-[#2B2140] dark:text-[#EADDF5] flex items-center space-x-1">
              <HeartHandshake className="w-3 h-3 text-[#B15CBE]" />
              <span>Connected Guardians</span>
            </div>
          </div>

          <div className="absolute top-6 left-8 text-2xl">📍</div>
          <div className="absolute bottom-4 right-8 text-2xl">🛡️</div>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col justify-between min-h-screen px-6 py-8 bg-[#FAF6FD] dark:bg-[#181224] text-[#2B2140] dark:text-[#F3EAFB] transition-colors">
      {/* Header Skip */}
      <div className="flex justify-end">
        <button
          onClick={onSkip}
          className="text-xs font-bold text-[#73648B] dark:text-[#A798C0] hover:text-[#5B2A86] dark:hover:text-[#DC96E6] transition"
        >
          Skip
        </button>
      </div>

      {/* Slide Illustration */}
      <div className="my-auto space-y-6 text-center">
        {slides[slide].illustration}

        <div className="space-y-2 max-w-xs mx-auto">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#B15CBE] bg-[#B15CBE]/10 dark:bg-[#B15CBE]/20 px-3 py-0.5 rounded-full">
            {slides[slide].badge}
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-[#5B2A86] dark:text-[#EADDF5] whitespace-pre-line leading-tight">
            {slides[slide].title}
          </h2>
          <p className="text-xs text-[#73648B] dark:text-[#B6A6CE] leading-relaxed">
            {slides[slide].description}
          </p>
        </div>
      </div>

      {/* Slide Indicators & Navigation Controls */}
      <div className="w-full space-y-6">
        <div className="flex justify-center space-x-2">
          <button
            onClick={() => setSlide(0)}
            className={`h-2 rounded-full transition-all duration-300 ${
              slide === 0 ? "w-6 bg-[#5B2A86] dark:bg-[#B15CBE]" : "w-2 bg-[#EADDF5] dark:bg-[#34244B]"
            }`}
          />
          <button
            onClick={() => setSlide(1)}
            className={`h-2 rounded-full transition-all duration-300 ${
              slide === 1 ? "w-6 bg-[#5B2A86] dark:bg-[#B15CBE]" : "w-2 bg-[#EADDF5] dark:bg-[#34244B]"
            }`}
          />
        </div>

        <button
          onClick={() => {
            if (slide === 0) {
              setSlide(1);
            } else {
              onFinish();
            }
          }}
          className="w-full py-4 rounded-2xl bg-[#5B2A86] hover:bg-[#431C64] dark:bg-[#7A3DAF] dark:hover:bg-[#5B2A86] text-white font-bold text-sm shadow-md transition flex items-center justify-center space-x-2 active:scale-[0.99]"
        >
          <span>{slide === 0 ? "Next" : "Get Started"}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
