"use client";

import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "glass" | "solid" | "elevated" | "accent";
  interactive?: boolean;
}

export function Card({
  children,
  variant = "glass",
  interactive = false,
  className = "",
  ...props
}: CardProps) {
  const baseStyles = "rounded-xl p-4 transition-all duration-200 relative overflow-hidden";

  const variantStyles = {
    glass:
      "bg-surface-container-lowest/80 dark:bg-[#1E1329]/80 backdrop-blur-xl border border-primary/10 dark:border-primary-fixed/10 shadow-glass",
    solid:
      "bg-surface-container-lowest dark:bg-[#1E1329] border border-outline-variant/30 shadow-sm",
    elevated:
      "bg-surface-container-lowest dark:bg-[#261A33] border border-primary/15 shadow-modal",
    accent:
      "bg-gradient-to-br from-primary-container to-secondary text-white shadow-md",
  }[variant];

  const interactiveStyles = interactive
    ? "cursor-pointer hover:shadow-md hover:scale-[1.01] active:scale-[0.99]"
    : "";

  return (
    <div className={`${baseStyles} ${variantStyles} ${interactiveStyles} ${className}`} {...props}>
      {children}
    </div>
  );
}
