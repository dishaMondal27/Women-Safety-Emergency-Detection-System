"use client";

import React from "react";

export interface ChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "neutral" | "safe" | "warning" | "danger" | "purple";
  icon?: string;
  dot?: boolean;
}

export function Chip({
  children,
  variant = "neutral",
  icon,
  dot = false,
  className = "",
  ...props
}: ChipProps) {
  const variantStyles = {
    neutral: "bg-surface-container text-on-surface-variant border border-outline-variant/30",
    safe: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20",
    warning: "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-500/20",
    danger: "bg-error-container/40 text-on-error-container border border-error/20",
    purple: "bg-primary-fixed/50 text-on-primary-fixed-variant border border-primary/10",
  }[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold select-none ${variantStyles} ${className}`}
      {...props}
    >
      {dot && (
        <span
          className={`w-2 h-2 rounded-full ${
            variant === "safe"
              ? "bg-emerald-500 animate-pulse"
              : variant === "danger"
              ? "bg-tertiary animate-ping"
              : "bg-primary"
          }`}
        />
      )}
      {icon && (
        <span className="material-symbols-outlined text-[15px] leading-none">{icon}</span>
      )}
      <span>{children}</span>
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  disabled = false,
  label,
  id,
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  disabled?: boolean;
  label?: string;
  id?: string;
}) {
  return (
    <label
      htmlFor={id}
      className={`inline-flex items-center justify-between gap-3 cursor-pointer select-none min-h-[44px] ${
        disabled ? "opacity-50 pointer-events-none" : ""
      }`}
    >
      {label && <span className="text-sm font-medium text-on-surface">{label}</span>}
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/40 ${
          checked ? "bg-primary-container" : "bg-surface-container-highest"
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </label>
  );
}

export function Avatar({
  src,
  alt,
  size = "md",
  status,
  className = "",
}: {
  src: string;
  alt: string;
  size?: "sm" | "md" | "lg" | "xl";
  status?: "available" | "busy" | "offline";
  className?: string;
}) {
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-11 h-11",
    lg: "w-14 h-14",
    xl: "w-20 h-20",
  }[size];

  return (
    <div className={`relative inline-block ${sizeClasses} ${className}`}>
      <img
        src={src}
        alt={alt}
        className="w-full h-full rounded-full object-cover ring-2 ring-primary/10"
      />
      {status && (
        <span
          className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-surface-container-lowest ${
            status === "available"
              ? "bg-emerald-500"
              : status === "busy"
              ? "bg-amber-500"
              : "bg-gray-400"
          }`}
        />
      )}
    </div>
  );
}

export function Input({
  label,
  error,
  leftIcon,
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  leftIcon?: string;
}) {
  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">{label}</label>}
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="material-symbols-outlined absolute left-3.5 text-primary text-[20px] pointer-events-none">
            {leftIcon}
          </span>
        )}
        <input
          className={`w-full min-h-[48px] rounded-lg bg-surface-container-low/70 dark:bg-[#1E1329] border border-outline-variant/50 px-4 ${
            leftIcon ? "pl-11" : ""
          } text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary/20 transition-all ${
            error ? "border-error focus:border-error focus:ring-error/20" : ""
          } ${className}`}
          {...props}
        />
      </div>
      {error && <span className="text-xs text-error font-medium">{error}</span>}
    </div>
  );
}
