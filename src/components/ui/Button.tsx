"use client";

import React, { forwardRef } from "react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "glass" | "outline";
  size?: "sm" | "md" | "lg" | "xl";
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = "primary",
      size = "md",
      loading = false,
      leftIcon,
      rightIcon,
      className = "",
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "inline-flex items-center justify-center font-bold tracking-tight rounded-full transition-all duration-200 select-none active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus:outline-none focus:ring-2 focus:ring-primary/40";

    const sizeStyles = {
      sm: "h-9 px-3 text-xs gap-1.5 min-w-[36px]",
      md: "min-h-[48px] px-5 text-sm gap-2",
      lg: "min-h-[52px] px-6 text-base gap-2.5 shadow-md",
      xl: "min-h-[60px] px-8 text-lg gap-3 shadow-lg",
    }[size];

    const variantStyles = {
      primary:
        "bg-primary-container text-white hover:bg-primary shadow-sm hover:shadow-md active:bg-[#48206C]",
      secondary:
        "bg-surface-container-high text-primary hover:bg-surface-container-highest border border-primary/10",
      danger:
        "bg-tertiary-container text-white hover:bg-tertiary shadow-sos active:bg-[#61000F]",
      ghost:
        "bg-transparent text-primary hover:bg-surface-container-low active:bg-surface-container",
      glass:
        "bg-surface-container-lowest/80 backdrop-blur-md text-primary border border-primary/15 shadow-sm hover:bg-surface-container-lowest",
      outline:
        "bg-transparent border border-primary/25 text-primary hover:bg-primary/5 active:bg-primary/10",
    }[variant];

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
        {...props}
      >
        {loading ? (
          <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
        ) : (
          leftIcon
        )}
        <span>{children}</span>
        {!loading && rightIcon}
      </button>
    );
  }
);
Button.displayName = "Button";
