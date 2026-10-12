"use client";

import React from "react";

interface LogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  showTagline?: boolean;
  showWordmark?: boolean;
  className?: string;
  horizontal?: boolean;
}

export function Logo({
  size = "md",
  showTagline = true,
  showWordmark = true,
  className = "",
  horizontal = false,
}: LogoProps) {
  const iconDimensions = {
    sm: "w-8 h-8",
    md: "w-16 h-16",
    lg: "w-24 h-24",
    xl: "w-32 h-32",
  };

  const titleSizes = {
    sm: "text-base",
    md: "text-2xl",
    lg: "text-3xl",
    xl: "text-4xl",
  };

  return (
    <div
      className={`flex ${
        horizontal ? "flex-row items-center space-x-3" : "flex-col items-center text-center"
      } ${className}`}
    >
      {/* Stylized 'S' formed by woman's flowing-hair silhouette + two leaves at base */}
      <div className={`relative ${iconDimensions[size]} flex-shrink-0 flex items-center justify-center`}>
        <svg
          viewBox="0 0 200 220"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-md"
        >
          <defs>
            <linearGradient id="saathGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#5B2A86" />
              <stop offset="60%" stopColor="#8C42A5" />
              <stop offset="100%" stopColor="#B15CBE" />
            </linearGradient>
            <linearGradient id="leafGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#B15CBE" />
              <stop offset="100%" stopColor="#F6DCFB" />
            </linearGradient>
            <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7A3DAF" />
              <stop offset="100%" stopColor="#B15CBE" />
            </linearGradient>
          </defs>

          {/* Flowing hair forming the upper loop of 'S' */}
          <path
            d="M 125 15 C 80 15, 60 45, 65 75 C 68 90, 78 105, 95 115 C 120 130, 150 140, 145 170 C 140 195, 105 205, 80 190 C 70 185, 65 175, 60 165 C 58 178, 68 202, 95 206 C 135 212, 165 185, 160 148 C 155 118, 125 106, 105 92 C 85 78, 80 58, 92 40 C 104 22, 126 24, 138 28 C 145 18, 138 15, 125 15 Z"
            fill="url(#saathGradient)"
          />

          {/* Serene woman face profile embedded within inner curve */}
          <path
            d="M 98 48 C 98 48, 112 55, 114 68 C 115 74, 111 78, 114 83 C 116 86, 120 87, 118 90 C 115 94, 107 96, 103 98 C 101 92, 100 85, 99 77 C 98 68, 97 58, 98 48 Z"
            fill="#FFF5FB"
            className="dark:fill-[#E8D4F5]"
          />
          {/* Closed peaceful eye stroke */}
          <path
            d="M 106 68 Q 110 71 113 69"
            stroke="#5B2A86"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />

          {/* Left Leaf at base */}
          <path
            d="M 52 188 C 42 165, 55 140, 72 135 C 75 150, 70 175, 52 188 Z"
            fill="url(#leafGrad)"
          />
          <path
            d="M 58 178 Q 65 155 70 140"
            stroke="#5B2A86"
            strokeWidth="1"
            strokeLinecap="round"
            opacity="0.6"
          />

          {/* Center-right Upright Leaf at base */}
          <path
            d="M 88 198 C 80 180, 85 160, 96 150 C 105 160, 104 185, 88 198 Z"
            fill="url(#accentGrad)"
          />
        </svg>
      </div>

      {/* Wordmark and Tagline */}
      {(showWordmark || showTagline) && (
        <div className={horizontal ? "text-left" : "mt-2"}>
          {showWordmark && (
            <h1
              className={`font-serif font-extrabold tracking-tight text-[#5B2A86] dark:text-[#EADDF5] ${titleSizes[size]}`}
            >
              Saath<span className="text-[#B15CBE] dark:text-[#DC96E6]">Sure</span>
            </h1>
          )}
          {showTagline && (
            <p className="text-[11px] text-[#73648B] dark:text-[#B6A6CE] tracking-wider uppercase font-semibold mt-0.5">
              Your Safety, Always With You.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
