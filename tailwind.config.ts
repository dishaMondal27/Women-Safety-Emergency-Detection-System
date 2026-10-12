import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Serene Guardian Design Tokens
        primary: {
          DEFAULT: "var(--color-primary)", // #430d6e
          container: "var(--color-primary-container)", // #5b2a86
          fixed: "var(--color-primary-fixed)", // #f1daff
          "fixed-dim": "var(--color-primary-fixed-dim)", // #dfb7ff"
        },
        "on-primary": {
          DEFAULT: "var(--color-on-primary)", // #ffffff
          container: "var(--color-on-primary-container)", // #cf9afd
          fixed: "var(--color-on-primary-fixed)", // #2d004f
          "fixed-variant": "var(--color-on-primary-fixed-variant)", // #5f2e8a
        },
        "inverse-primary": "var(--color-inverse-primary)",

        secondary: {
          DEFAULT: "var(--color-secondary)", // #8d3b9c
          container: "var(--color-secondary-container)", // #f397fe
          fixed: "var(--color-secondary-fixed)", // #ffd5ff
          "fixed-dim": "var(--color-secondary-fixed-dim)", // #f8acff
        },
        "on-secondary": {
          DEFAULT: "var(--color-on-secondary)", // #ffffff
          container: "var(--color-on-secondary-container)", // #752384
          fixed: "var(--color-on-secondary-fixed)", // #350040
          "fixed-variant": "var(--color-on-secondary-fixed-variant)", // #722082
        },

        tertiary: {
          DEFAULT: "var(--color-tertiary)", // #61000f
          container: "var(--color-tertiary-container)", // #8b001a
          fixed: "var(--color-tertiary-fixed)", // #ffdad8
          "fixed-dim": "var(--color-tertiary-fixed-dim)", // #ffb3b1
        },
        "on-tertiary": {
          DEFAULT: "var(--color-on-tertiary)",
          container: "var(--color-on-tertiary-container)", // #ff908f
          fixed: "var(--color-on-tertiary-fixed)",
          "fixed-variant": "var(--color-on-tertiary-fixed-variant)",
        },

        error: {
          DEFAULT: "var(--color-error)", // #ba1a1a
          container: "var(--color-error-container)", // #ffdad6
        },
        "on-error": {
          DEFAULT: "var(--color-on-error)",
          container: "var(--color-on-error-container)", // #93000a
        },

        surface: {
          DEFAULT: "var(--color-surface)", // #fff7ff
          dim: "var(--color-surface-dim)", // #e8d1ff
          bright: "var(--color-surface-bright)",
          variant: "var(--color-surface-variant)",
          tint: "var(--color-surface-tint)",
        },
        "surface-container": {
          lowest: "var(--color-surface-container-lowest)", // #ffffff
          low: "var(--color-surface-container-low)", // #fbf0ff
          DEFAULT: "var(--color-surface-container)", // #f6e9ff
          high: "var(--color-surface-container-high)", // #f2e2ff
          highest: "var(--color-surface-container-highest)", // #eedbff
        },
        "on-surface": {
          DEFAULT: "var(--color-on-surface)", // #241339
          variant: "var(--color-on-surface-variant)", // #4c4450
        },
        "inverse-surface": "var(--color-inverse-surface)",
        "inverse-on-surface": "var(--color-inverse-on-surface)",
        outline: {
          DEFAULT: "var(--color-outline)", // #7d7481
          variant: "var(--color-outline-variant)", // #cec3d2
        },
        background: "var(--color-background)",
        "on-background": "var(--color-on-background)",

        // Legacy / Brand namespace aliases for compatibility
        saath: {
          primary: "#5B2A86",
          "primary-dark": "#430D6E",
          "primary-light": "#7847A4",
          accent: "#8D3B9C",
          "accent-light": "#B15CBE",
          "accent-soft": "#F397FE",
          bg: "#FFF7FF",
          "bg-light": "#FBF0FF",
          dark: "#241339",
          muted: "#4C4450",
          emergency: "#8B001A",
          "emergency-glow": "#E63946",
          safe: "#10B981",
          "safe-light": "#D1FAE5",
        },
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "system-ui", "-apple-system", "sans-serif"],
        display: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "sans-serif"],
        headline: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "sans-serif"],
        body: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "sans-serif"],
        label: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "sans-serif"],
      },
      borderRadius: {
        DEFAULT: "0.5rem",
        sm: "0.25rem",
        md: "0.75rem",
        lg: "1rem",
        xl: "1.5rem",
        full: "9999px",
      },
      spacing: {
        "space-xs": "0.25rem",
        "space-sm": "0.5rem",
        "space-md": "1rem",
        "space-lg": "1.5rem",
        "space-xl": "2rem",
        gutter: "1rem",
        "gutter-md": "1.5rem",
        "gutter-lg": "2rem",
        margin: "1rem",
        "margin-md": "2rem",
        "margin-lg": "3rem",
      },
      boxShadow: {
        glass: "0 10px 30px -10px rgba(91, 42, 134, 0.08)",
        modal: "0 20px 40px -15px rgba(35, 18, 56, 0.12)",
        sos: "0 0 40px rgba(230, 57, 70, 0.35)",
        pill: "0 2px 8px rgba(91, 42, 134, 0.06)",
        header: "0 1px 8px rgba(0, 0, 0, 0.04)",
        bottomNav: "0 -4px 20px rgba(91, 42, 134, 0.08)",
      },
      keyframes: {
        pulseSos: {
          "0%, 100%": { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(230, 57, 70, 0.6)" },
          "50%": { transform: "scale(1.05)", boxShadow: "0 0 0 22px rgba(230, 57, 70, 0)" },
        },
        ripple: {
          "0%": { transform: "scale(0.8)", opacity: "1" },
          "100%": { transform: "scale(2.2)", opacity: "0" },
        },
        breathing: {
          "0%, 100%": { opacity: "0.4", transform: "scale(0.98)" },
          "50%": { opacity: "0.8", transform: "scale(1.02)" },
        },
      },
      animation: {
        "pulse-sos": "pulseSos 2s infinite cubic-bezier(0.4, 0, 0.6, 1)",
        ripple: "ripple 2.5s infinite cubic-bezier(0.2, 0.8, 0.2, 1)",
        breathing: "breathing 3s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
