---
name: Serene Guardian
colors:
  surface: '#fff7ff'
  surface-dim: '#e8d1ff'
  surface-bright: '#fff7ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fbf0ff'
  surface-container: '#f6e9ff'
  surface-container-high: '#f2e2ff'
  surface-container-highest: '#eedbff'
  on-surface: '#241339'
  on-surface-variant: '#4c4450'
  inverse-surface: '#3a284f'
  inverse-on-surface: '#f8edff'
  outline: '#7d7481'
  outline-variant: '#cec3d2'
  surface-tint: '#7847a4'
  primary: '#430d6e'
  on-primary: '#ffffff'
  primary-container: '#5b2a86'
  on-primary-container: '#cf9afd'
  inverse-primary: '#dfb7ff'
  secondary: '#8d3b9c'
  on-secondary: '#ffffff'
  secondary-container: '#f397fe'
  on-secondary-container: '#752384'
  tertiary: '#61000f'
  on-tertiary: '#ffffff'
  tertiary-container: '#8b001a'
  on-tertiary-container: '#ff908f'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#f1daff'
  primary-fixed-dim: '#dfb7ff'
  on-primary-fixed: '#2d004f'
  on-primary-fixed-variant: '#5f2e8a'
  secondary-fixed: '#ffd5ff'
  secondary-fixed-dim: '#f8acff'
  on-secondary-fixed: '#350040'
  on-secondary-fixed-variant: '#722082'
  tertiary-fixed: '#ffdad8'
  tertiary-fixed-dim: '#ffb3b1'
  on-tertiary-fixed: '#410007'
  on-tertiary-fixed-variant: '#92001c'
  background: '#fff7ff'
  on-background: '#241339'
  surface-variant: '#eedbff'
typography:
  display:
    fontFamily: Plus Jakarta Sans
    fontSize: 3.5rem
    fontWeight: '800'
    lineHeight: 4rem
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 2.25rem
    fontWeight: '700'
    lineHeight: 2.75rem
    letterSpacing: -0.025em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.75rem
    fontWeight: '700'
    lineHeight: 2.25rem
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.5rem
    fontWeight: '600'
    lineHeight: 2rem
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.75rem
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.125rem
    fontWeight: '400'
    lineHeight: 1.75rem
    letterSpacing: -0.005em
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 1rem
    fontWeight: '400'
    lineHeight: 1.5rem
    letterSpacing: 0em
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.25rem
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: '600'
    lineHeight: 1.25rem
    letterSpacing: 0.01em
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: 1rem
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.6875rem
    fontWeight: '700'
    lineHeight: 0.875rem
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-md: 1.5rem
  gutter-lg: 2rem
  margin: 1rem
  margin-md: 2rem
  margin-lg: 3rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system establishes an atmosphere of composed vigilance, quiet confidence, and medical-grade precision. Bridging the gap between cutting-edge proactive SaaS and empathetic wellness support, the aesthetic rejects frantic or high-anxiety emergency tropes in favor of stabilizing, translucent depth, intuitive ergonomics, and unshakeable structural clarity.

### Visual Style
The aesthetic is rooted in **Precision Glassmorphism and Modern Healthcare Calm**. Key principles include:
- **Calm Under Pressure:** Default states are soothing, clean, and spacious, actively lowering the user's cognitive load and heart rate during high-stress scenarios.
- **Controlled Hierarchy of Intent:** Vivid alarm indicators are structurally isolated and reserved strictly for authentic crises, eliminating false-alarm fatigue.
- **Tactile Softness meets Optical Precision:** Frosted glass panels, delicate specular reflections, and velvety micro-gradients convey an authentic sense of physical safety, high technical reliability, and discretion.

## Colors

The palette establishes an immediate sense of quiet authority, trust, and premium reassurance, anchored by majestic deep violets and balanced with warm, humanizing rose-orchid accents.

### Application Guidelines
- **Primary (`#5B2A86`):** The steadfast anchor. Used for primary interactive actions, permanent navigational framing, confident typography highlights, and key brand anchors.
- **Secondary (`#B15CBE`):** The kinetic accent. Highlights active tracking states, audio wave monitors, non-critical notifications, progress meters, and dynamic status badges.
- **Tertiary (`#E63946`):** The emergency pulse. Strictly reserved for life-safety triggers, immediate SOS countdowns, danger alerts, and critical hardware disconnection states. Never used decoratively or for standard destructive actions (e.g., "Cancel" or "Delete Draft").
- **Neutral (`#231238`):** Deep plum-tinted charcoal. Delivers maximum optical contrast against light backgrounds while avoiding the harsh clinical coldness of pure `#000000`. Secondary body copy defaults to `#6E5D81`.
- **Canvas & Containers:** Base canvas is soft lavender-tinted mist (`#F9F7FC`), contrasted with pristine glass white (`#FFFFFF` with 70% opacity and 16px blur) and outlined with subtle plum borders (`rgba(91, 42, 134, 0.12)`).

## Typography

The typography relies entirely on Plus Jakarta Sans, chosen for its friendly geometric architecture, balanced counters, and unmistakable readability at all distances. 

- **Display & Large Headlines:** Leverage tight negative letter spacing to project modernity, composure, and definitive impact.
- **Labels & Micro-data:** Modestly tracked outwards to maintain immediate legibility on emergency counters, quick-glance status chips, and live metric feeds.
- **Numerical Hierarchy:** All emergency time counters, safe-arrival countdowns, and battery/signal status indicators must employ tabular lining numbers (`font-variant-numeric: tabular-nums`) to prevent optical jitter during dynamic state recalculations.

## Layout & Spacing

The layout adopts an adaptable **Bento Grid Architecture** that categorizes disparate emergency, biometric, telemetry, and contact data into high-affinity scannable modules.

### Grid & Breakpoints
- **Mobile (Base to 639px):** 4-column fluid layout with `1rem` (16px) margins and `1rem` gutters. All primary interactive touch points are optimized for one-handed thumb-zone reach within the bottom 60% of the screen viewport.
- **Tablet (640px to 1023px):** 8-column fluid layout with `2rem` (32px) margins and `1.5rem` gutters. Bento modules split into companion tiles (e.g., Live Route Tracking alongside Emergency Dispatch Status).
- **Desktop / Web Monitor (1024px+):** 12-column fixed/fluid hybrid with `3rem` margins and `2rem` gutters, maxing out at a structural width of `1280px` to maintain focused operator attention during active incident dispatch.

### Spatial Rhythm
All margins, paddings, and heights adhere strictly to an 8px base rhythm (`0.5rem` / `1rem` / `1.5rem` / `2rem`). Micro-spacers (`0.25rem` / 4px) are reserved for label-to-icon pairings and embedded alert status tags.

## Elevation & Depth

Visual hierarchy is communicated via layered translucent strata, specular highlights, and chromatic ambient drop shadows rather than opaque heavy layering.

### Surface Tiers
- **Tier 0 (Base Canvas):** Solid soft lavender mist (`#F9F7FC`). Completely matte with zero blur.
- **Tier 1 (Resting Glass Cards & Bento Tiles):** `rgba(255, 255, 255, 0.72)` paired with `backdrop-filter: blur(16px)` and an ambient shadow of `0 10px 30px -10px rgba(91, 42, 134, 0.08)`. Topped with a pristine 1px inner rim highlight of `rgba(255, 255, 255, 0.8)`.
- **Tier 2 (Elevated Modals & Floating Action Controls):** `rgba(255, 255, 255, 0.88)` with `backdrop-filter: blur(24px)`, bounded by a structural boundary `1px solid rgba(91, 42, 134, 0.12)`, and supported by `0 20px 40px -15px rgba(35, 18, 56, 0.12)`.
- **Tier 3 (Active Emergency / Alert Overlay):** Tinted emergency glow overlaying the root container. The SOS module utilizes an ambient pulsing aura: `0 0 40px rgba(230, 57, 70, 0.35)` to command focus without obscuring vital navigation controls.

## Shapes

The geometric framework balances human comfort with technological order:
- **Cards, Bento Modules, and Panels:** Standardize on `rounded-xl` (`1.5rem` / 24px) for outer container bounds and `rounded-lg` (`1rem` / 16px) for embedded sub-cards.
- **Buttons, Badges, and Status Chips:** Embody fully rounded, ergonomic pill structures (`border-radius: 9999px`) to invite confident, friction-free tactile engagement.
- **Inputs & Field Enclosures:** Calibrated to `rounded-lg` (`1rem` / 16px) to maintain a cohesive visual dialogue with adjacent glass surfaces.

## Components

### Buttons & Interactive Triggers
- **Primary Safe Action:** Solid deep violet fill (`#5B2A86`) with white text, pill-shaped, minimum touch target height of 52px (never below 48px). Incorporates a subtle pressed state: `scale(0.98)` with deepened purple background (`#48206C`).
- **Secondary / Assistive Action:** Frosted pill with border `1px solid rgba(91, 42, 134, 0.2)`, text in `#5B2A86`, transparent surface hovering to `rgba(91, 42, 134, 0.06)`.
- **Emergency SOS Trigger (Specialty Hero):** High-prominence, circular or heavy pill form factor. Vivid Coral Red (`#E63946`) background, bold white typography, persistent layered breathing pulse animation. Designed with hold-to-activate logic (3-second tactile hold or multi-tap trigger) paired with haptic feedback to prevent accidental dispatches.

### Frosted Status Cards & Bento Tiles
- Built with translucent glass backdrop (`rgba(255, 255, 255, 0.7)`), 16px blur, framed by `1px solid rgba(91, 42, 134, 0.12)`.
- Features an interior padding of `1.25rem` (20px). Top right of every tile is reserved for state indicators: safe check (soft emerald `#10B981`), monitoring (soft violet/pink `#B15CBE`), or active alert (`#E63946`).

### Chips & Pill Badges
- Compact indicators (height 28px–32px) styled with gentle tinted backgrounds: `rgba(91, 42, 134, 0.08)` for informational tags; `rgba(230, 57, 70, 0.12)` for hazard warnings.
- Always prefixed with a 6px solid dot indicator or specialized micro-icon (e.g., GPS locked, Mic active, Guardian connected).

### Lists & Activity Feeds
- Transparent row separators using `rgba(91, 42, 134, 0.06)` with alternating hover states on desktop.
- Touch target rows on mobile maintain a minimum vertical height of 56px with generous horizontal thumb clearance.

### Form Inputs & Checkboxes
- **Input Fields:** Minimum height 48px, padded `1rem` horizontally, background `rgba(255, 255, 255, 0.6)`, border `1px solid rgba(91, 42, 134, 0.16)`. Focus states smoothly transition border color to `#5B2A86` with a soft purple focus ring `0 0 0 3px rgba(91, 42, 134, 0.15)`.
- **Checkboxes & Radios:** Curved profiles with deep violet checked fills and custom smooth checkmark transitions. Accessible hit bounds expanded via an invisible 48px interactive wrapper.

### Emergency Incident Strip (Specialty Component)
- A persistent, high-visibility status banner fixed above the bottom tab bar. Highlights live route tracking, escort audio status, and one-tap access to cancel with PIN or escalate to emergency services immediately.