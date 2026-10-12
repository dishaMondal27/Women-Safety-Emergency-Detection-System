"use client";

import React, { useEffect } from "react";
import { Logo } from "./Logo";
import { ArrowRight, Sparkles } from "lucide-react";

interface SplashScreenProps {
  onContinue: () => void;
}

export function SplashScreen({ onContinue }: SplashScreenProps) {
  useEffect(() => {
    // Auto advance after 2.5s or click
    const timer = setTimeout(() => {
      onContinue();
    }, 2800);
    return () => clearTimeout(timer);
  }, [onContinue]);

  return (
    <div
      onClick={onContinue}
      className="flex flex-col items-center justify-between min-h-screen px-6 py-12 bg-gradient-to-b from-[#FAF6FD] via-[#F3EAFB] to-[#FAF6FD] dark:from-[#181224] dark:via-[#120D1C] dark:to-[#181224] text-[#2B2140] dark:text-[#F3EAFB] cursor-pointer selection:bg-transparent"
    >
      <div className="w-full flex justify-end">
        <span className="text-[10px] font-bold uppercase tracking-widest text-[#B15CBE] bg-[#5B2A86]/10 dark:bg-[#B15CBE]/20 px-3 py-1 rounded-full">
          PWA Safety Shield
        </span>
      </div>

      <div className="flex flex-col items-center text-center space-y-6 my-auto animate-in fade-in zoom-in duration-700">
        <Logo size="xl" showTagline={true} />

        {/* Illustrated decorative backdrop matching reference screen 1 */}
        <div className="relative w-48 h-48 mt-4 flex items-center justify-center">
          <div className="absolute w-44 h-44 rounded-full bg-[#B15CBE]/10 dark:bg-[#B15CBE]/5 animate-pulse" />
          <div className="absolute w-32 h-32 rounded-full border border-[#5B2A86]/20 dark:border-[#B15CBE]/20" />
          
          {/* Subtle leaves decoration */}
          <div className="relative flex items-center justify-center p-4">
            <span className="text-3xl">🌸</span>
          </div>
        </div>

        <p className="text-xs text-[#73648B] dark:text-[#A798C0] max-w-xs font-medium">
          Always with you, for a safer tomorrow.
        </p>
      </div>

      <div className="w-full flex flex-col items-center space-y-3">
        <div className="flex space-x-1.5">
          <span className="w-5 h-1.5 rounded-full bg-[#5B2A86] dark:bg-[#B15CBE]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#EADDF5] dark:bg-[#34244B]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#EADDF5] dark:bg-[#34244B]" />
        </div>
        <button
          onClick={onContinue}
          className="text-xs font-bold text-[#5B2A86] dark:text-[#DC96E6] flex items-center space-x-1 hover:underline pt-2"
        >
          <span>Tap anywhere to start</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
