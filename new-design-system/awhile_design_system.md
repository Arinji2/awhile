---
name: "Awhile"
description: "A warm, tactile, playfully calm design system for Awhile — a private, portrait-first focus timer with a hidden surprise extension."
---

## Overview

Awhile is a calm, local-first focus timer with a quiet twist: you pick a planned duration, and Awhile counts down while secretly slipping in small, five-second surprise slices—revealing the true ledger only when the block ends. There are no accounts, no analytics, no streaks, and no planned-end interruptions.

This reimagined design system transforms Awhile from a clinical utility into a **tactile, playfully calm botanical studio**. Drawing from **Tactile Minimalism** and **Soft Pebble UI**, it pairs grounded pine-green and warm apricot-terracotta accents with creamy oat-paper surfaces, squishy pill controls, and a living **open-ring timepiece** (with its signature upper-right gap). The interface stays dead-simple for a single-thumb portrait flow while feeling genuinely delightful to tap, drag, and watch.

## Colors

The palette pairs a grounded **Botanical Pine** primary (`#00513D` / `#246A54` in light, `#90D4B9` in dark) with a joyful **Warm Apricot** secondary (`#A14005` / `#FD844A`) for playful surprise moments, feedback pills, and active highlights, anchored on warm mineral surfaces.

- **Primary (Botanical Pine):** Drives primary actions ("Start focus"), the active timer ring arc, selected duration chips, and tab highlights.
- **Secondary (Warm Apricot):** Marks surprise-extension accents, rating feedback warmth, and playful onboarding sparkles.
- **Tertiary (Terracotta Clay):** Used sparingly for personal records, weekly chart highlights, and gentle status badges.
- **Error (Muted Coral):** Reserved for destructive confirmations ("End block", "Delete all data") and alert-denied banners.

```yaml
colors:
  brand-pine: "#246A54"
  brand-apricot: "#E8743B"
  light:
    primary: "#00513D"
    on-primary: "#FFFFFF"
    primary-container: "#246A54"
    on-primary-container: "#A2E7CB"
    secondary: "#A14005"
    on-secondary: "#FFFFFF"
    secondary-container: "#FD844A"
    on-secondary-container: "#6A2600"
    tertiary: "#703530"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#8D4C46"
    on-tertiary-container: "#FFCDC7"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F8FAF6"
    on-background: "#191C1A"
    surface: "#F8FAF6"
    surface-dim: "#D8DBD7"
    surface-bright: "#F8FAF6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F2F4F1"
    surface-container: "#ECEFEB"
    surface-container-high: "#E6E9E5"
    surface-container-highest: "#E0E3E0"
    on-surface: "#191C1A"
    surface-variant: "#DBE5DE"
    on-surface-variant: "#3F4944"
    outline: "#6F7974"
    outline-variant: "#BFC9C3"
    inverse-surface: "#2E312F"
    inverse-on-surface: "#EFF1EE"
    inverse-primary: "#90D4B9"
    shadow: "#000000"
    scrim: "#000000"
  dark:
    primary: "#90D4B9"
    on-primary: "#003829"
    primary-container: "#246A54"
    on-primary-container: "#A2E7CB"
    secondary: "#FFB596"
    on-secondary: "#581E00"
    secondary-container: "#9B3B00"
    on-secondary-container: "#FFC4AB"
    tertiary: "#FFB4AC"
    on-tertiary: "#541F1C"
    tertiary-container: "#8D4C46"
    on-tertiary-container: "#FFCDC7"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#111412"
    on-background: "#E0E3E0"
    surface: "#111412"
    surface-dim: "#111412"
    surface-bright: "#363A38"
    surface-container-lowest: "#0B0F0D"
    surface-container-low: "#191C1A"
    surface-container: "#1D201E"
    surface-container-high: "#272B29"
    surface-container-highest: "#323633"
    on-surface: "#E0E3E0"
    surface-variant: "#3F4944"
    on-surface-variant: "#BFC9C3"
    outline: "#89938D"
    outline-variant: "#3F4944"
    inverse-surface: "#E0E3E0"
    inverse-on-surface: "#2E312F"
    inverse-primary: "#246A54"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

Awhile pairs **Alatsi** for warm, expressive display headings and onboarding moments, **Instrument Sans** for crisp, legible UI copy and controls, and **Spline Sans Mono** with `tabular-nums` for timer numerals and ledger metrics so digits never shift or jitter when hidden five-second slices are added.

```yaml
typography:
  timer-display:
    fontFamily: "Spline Sans Mono"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 64px
    letterSpacing: -1.5px
  timer-display-mobile:
    fontFamily: "Spline Sans Mono"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.75px
  display-lg:
    fontFamily: "Alatsi"
    fontSize: 40px
    fontWeight: 400
    lineHeight: 46px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Alatsi"
    fontSize: 30px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: -0.3px
  headline-lg:
    fontFamily: "Alatsi"
    fontSize: 34px
    fontWeight: 400
    lineHeight: 40px
    letterSpacing: -0.3px
  headline-lg-mobile:
    fontFamily: "Alatsi"
    fontSize: 26px
    fontWeight: 400
    lineHeight: 32px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 17px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.8px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

Awhile is strictly **portrait-first** (`390px` mobile frame) with a single-column flow. Tab screens (`Focus`, `Insights`, `Settings`) use `20px` horizontal page margins and reserve `88px` at the bottom for the floating pill tab bar and safe area. Onboarding and full-screen focus flows (`Timer`, `Result`, `Break`, `Ready`, `Summary`) use `24px` horizontal margins and pin primary actions to the bottom thumb zone.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 20px
  gutter-2xl: 24px
  section: 32px
  page-margin: 20px
```

## Elevation & Depth

Hierarchy relies on **tonal pebble layering** rather than heavy drop shadows. Cards and grouped controls sit on `surface-container-low` or `surface-container-lowest` with `1px` `outline-variant` ghost borders. To make controls feel tactile and fun to press, primary pill buttons and selected duration chips feature a crisp `2px` darker bottom lip (`border-b-2`) that depresses on active press. Modal sheets and floating toasts use a soft ambient shadow over a `40%` scrim.

## Shapes

Every surface feels approachable and touch-friendly. Interactive actions, duration chips, segmented toggles, and tab indicators use full pill radii (`9999px`). Pebble cards, metric ledgers, and bottom-sheet top corners use `24px`, while inner preview tiles and text inputs use `16px`.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  2xl: 32px
  full: 9999px
```

## Motion & Micro-interaction

Motion is **springy yet unhurried**, giving tactile feedback without ever feeling frantic. Interactive taps scale to `0.97` with an immediate `90ms` response. The hero open-ring sweeps smoothly to full over `400ms` on duration changes, while the Break screen circle breathes on a calm `3000ms` loop. Every animation—including staggered metric fade-ups (`60ms` per row) and sheet slides (`220ms`)—is gated by `prefers-reduced-motion`.

```yaml
motion:
  press-feedback:
    duration: 90ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  ring-sweep:
    duration: 400ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
  breathe-loop:
    duration: 3000ms
    delay: 0ms
    timingFunction: ease-in-out
```

## Voice & Content Strategy

- **Tone:** Calm, warm, and non-judgmental—never pushy, gamified, or clinical. Signature sign-off: *"Stay a little longer."*
- **Capitalisation:** Sentence case for all headings, labels, chips, and buttons (*"Start focus"*, *"Take a break"*, *"End block"*).
- **Terminology:** Always refer to **blocks** and **sessions** (never "tasks" or "pomodoros"). On the Result and Summary ledgers, use the exact labels **Planned**, **Tracked focus**, and **Extra**.
- **Privacy & Surprise Rule:** Never display `"up to X min"` or reveal the hidden extension boundary before a block finishes. Empty states stay reassuring (*"Your sessions will show up here."*, *"Rest days are part of the rhythm."*).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Toggle** → `@components/toggle.html` — `toggle-standard`, `toggle-label`, `toggle-description`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
