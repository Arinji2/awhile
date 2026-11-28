# Awhile — Screens, UX and Flow

Grounded in the current source. Shared visual rules live in `designs.md`. Copy below is quoted from the code; no placeholder text is used.

## 1. Entire app flow

```text
AppEntry → Root (SafeAreaProvider + ThemeProvider)
        → AppGate (load Feather fonts, hydrate AsyncStorage, initLifecycle)
            ├─ prefs.onboarded = false → OnboardingScreen (2 paged pages)
            │     Continue → page 2 → ensurePermission() → onboarded = true
            └─ prefs.onboarded = true  → Shell
                    ├─ runtime.flow = idle → TabBar shell
                    │     Focus (HomeScreen) | Insights | Settings
                    └─ runtime.flow ≠ idle → FocusFlow (full screen, no tab bar)
                            block   → TimerScreen
                            result  → ResultScreen
                            break   → BreakScreen
                            ready   → ReadyScreen
                            summary → SummaryScreen
```

`SheetHost` is mounted once in `AppGate` **above** `Shell` and `TabBar`, so every sheet is screen-anchored regardless of which screen opened it.

### Controller flow (`src/controller/focusController.ts`)

- `startBlock()` reconciles with source `'action'`, takes `Date.now()` after awaits, selects the extension, creates the block/session, calls `beginBlock()` immediately, fires a medium haptic, then flushes persistence and schedules the completion notification for the true end. An in-flight guard prevents double-start.
- The foreground ticker (`useTicker`) calls `reconcile(now, 'tick')`; only that source plays the completion cue. Pause/Resume/Finish/UpdateLabel use `'action'` and never play it.
- `finalize()` plays chime + success haptic + `AccessibilityInfo.announceForAccessibility('Block complete')` **before** flushing persistence and cancelling pending notifications.
- `reconcile()` on launch/foreground finalises a block that ended while the app was closed, with `cue: false`, so no duplicate alert occurs.
- A block shorter than `MIN_TRACKED_MS_TO_KEEP` (5 s) finished early is discarded; if history exists the flow becomes `ready`.
- `startAnotherBlock()` / `startAnotherSession()` / `finishSession()` / `leaveSummary()` move through `Result → break/ready/summary → idle`.

### Android back (`src/app/useBackHandler.ts`)

One global LIFO stack of handler refs. `SheetHost` registers while a sheet is open and wins over the Timer screen; the Timer screen opens the Finish confirm; `Shell` returns to the Focus tab from Insights/Settings.

---

## 2. Onboarding — page 1

**File:** `src/features/onboarding/OnboardingScreen.tsx`

### Content (exact copy)
- Brand mark: `awhile` beside a clock badge.
- Heading: “Focus now. A little longer later.”
- Body: “Awhile is a personal timer. Each block secretly picks a random amount of extra time — you can't see it, and nothing happens at your planned end.”
- Body: “Only the final total is revealed when the block finishes.”
- Section label: “How it works”
  - `clock` — “Pick a time” — “15, 25, 45…”
  - `shuffle` — “Random & hidden” — “Never the same twice”
  - `check` — “See the total” — “At the end”
- Section label: “Guardrails”
  - `shield` — “Capped” — “A firm max per level”
  - `heart` — “Adapts” — “Learns from your ratings”
  - `lock` — “Private” — “Stays on this device”

### UI / UX
- Full-width page inside a horizontal pager; footer with dots + filled primary **Continue** button is outside the pager and never moves.
- Page width comes from `useWindowDimensions()`; each page has its own `px-6`, so adjacent pages never peek into the gutter.
- Hero graphic: a slowly rotating orbit ring with a travelling accent dot, a breathing timer circle with a clock icon, floating `+`, `shuffle` and `shield` badges and a star sparkle. All positions are absolute within a fixed 200×126 box.
- Section labels are a short accent rule, tracked-out `micro` text, then a hairline to the edge. Divider rules sit between the copy and sections; guardrail cards have a 1 px divider under their title row.
- All blocks enter with staggered `FadeInDown` (0/60/120/180/240 ms). `reduceMotion` disables entrances, breathing, float and orbit.

### Interaction
- Swipe or tap **Continue** → page 2. Page index is driven by `useAnimatedScrollHandler`; dots update as the pager crosses the halfway point.

---

## 3. Onboarding — page 2

### Content (exact copy)
- Heading: “Pick a look.”
- Body: “Choose how Awhile feels. Change it any time in Settings.”
- Section label: “Appearance”
- Four theme tiles: `System`, `Light`, `Dark`, `Colorful`.
- Privacy strip: “No account. No analytics. Just your timer.”
- Footer button: “Start my first block”.

### UI / UX
- 2×2 grid. Each tile is a card with `surface` fill, 1 px border, 16 px radius, `accentSoft` fill + `accent` border + corner check when selected.
- Each tile contains a miniature preview drawn from `TOKENS`: theme background, a small accent ring, and an accent pill button, plus a theme-specific icon (`monitor`, `sun`, `moon`, `star`) and label.
- Cards fade in one by one with 60 ms stagger.
- **Start my first block** calls `ensurePermission()` once, then sets `onboarded: true` and Focus tab. The button shows a spinner while permission is pending.

---

## 4. Home (Focus tab idle)

**File:** `src/features/focus/HomeScreen.tsx`

### Content
- Header: `awhile`.
- Title: “What would you like to focus on?” (25 pt override so it wraps cleanly).
- Label input placeholder: “Biology, project work…”, max 40 characters.
- Ring numerals: `formatClock(duration * MS.minute)`, tappable → Custom duration sheet. Accessibility label: `Change duration, {clock}`.
- Duration chips: `15`, `25`, `45`, `60`, plus `Custom` or `{n} min` when custom is selected.
- Toggle row: “Surprise Extension” with sublabel “Surprise on” / “Surprise off”, plus `info` button → Surprise Extension sheet.
- Optional line: “Today · {formatDuration} tracked”.
- Full-width pinned primary button: “Start focus”.

### UI / UX
- Ring size = `min(windowWidth * 0.62, windowHeight * 0.30)`. On mount and duration change the arc sweeps to a **full circle** over 400 ms with `EASE_OUT`; digits pulse 140 ms and a selection haptic fires on duration change.
- `now` is initialised with `Date.now()` and refreshed every 60 s so “Today” does not go stale.
- Chips live in one horizontal `ScrollView` so they never wrap.
- The primary button sits outside the scroll content in an opaque footer above the tab bar; its bottom padding grows with the keyboard.

### Interaction
- Tap numerals or `Custom` → `customDuration` sheet.
- Chip/toggle/info changes update `uiStore` / `prefs` immediately.
- **Start focus** → `startBlock({ durationMin, label, continueSession: false })` → FocusFlow `block`.

---

## 5. Timer (active block)

**File:** `src/features/focus/TimerScreen.tsx`

### Content
- Top bar: `more-horizontal` button → Session label sheet.
- State label: `FOCUS` / `PAUSED`; session label or “Focus session”.
- Ring (size 248) with `TimerText` countdown; sublabel “Time remaining” / “Paused”.
- Buttons: “Pause” or “Resume”, outline “Finish”, and “Surprise on” / “Surprise off”.
- If notifications are denied: Banner “Alerts are off, so you won't be notified in the background. You'll still hear the cue if Awhile is open.” with action “Open settings”.

### UI / UX
- `TimerText` renders each character in its own fixed-width slot, so digits never shift as the clock ticks or as hidden five-second slices are revealed.
- `snapshot()` has only `focus | done` phases: the countdown stays a normal clock from start to true end. Revealed slices are included in `remainingMs`.
- Ring progress is `activeMs / (plannedMs + extensionMs)`; the arc reaches full only at the true end.
- On entry the ring scales `1 → 1.04 → 1` over 150 ms. Pause dims numerals to 60% over 150 ms; Resume restores 100%. Both respect `reduceMotion`.
- `useTicker` wakes on block-relative second boundaries, on hidden-slice times, and at `scheduledEndAt`.
- `keepAwake` activates `awhile-timer` while the block runs.

### Interaction / edge cases
- **Finish** in the focus phase opens the centered Finish confirm; Android Back also opens it. Back while a sheet is open closes the sheet instead.
- When the block reaches `done`, `reconcile('tick')` finalises it and Flow switches to `result`.
- Editing the label writes through `updateLabel()`.

---

## 6. Result (block complete)

**File:** `src/features/focus/ResultScreen.tsx`

### Content
- 120 px `TimerRing` at full progress in `complete` phase with a `check` icon.
- Headline: “Focus block complete.” / “Block complete.” / “Block ended.” depending on `endReason` and whether extra time was tracked.
- Reveal line when extra ≥ 1 s: “{formatDuration(extraMs)} quietly added along the way.”
- Metrics (`MetricPair`): “Tracked focus” (primary), “Planned”, “Extra” (delta), when extra ≥ 1 s.
- Feedback panel (only when extra ≥ 1 s): “How did the extra time feel?” with pills “Liked it”, “It was okay”, “Too much”; “Skip” link; after choosing, “Noted.”
- Actions: “Take a break”, “Another {n} min block”, “Finish session”.

### UI / UX / animation
- “Tracked focus” counts up from 0 to `activeMs` over 600 ms with a cubic ease; skipped when `reduceMotion`.
- Metrics fade up with 60 ms stagger (`FadeInDown`, `DUR.base`).
- “Noted.” fades in over 200 ms.
- Feedback rating changes the learning profile through `applyRating` (min 3 ratings, step clamped to ±1); Skip records `null` and never adapts.
- Before any next action, unrated extra blocks are rated `null` via `beforeNext()`.

---

## 7. Break

**File:** `src/features/focus/BreakScreen.tsx`

### Content
- Centred breathing circle with `TimerText`: “Break” for timed, “Resting” for untimed.
- Caption: “Breaks don't count as focus time.”
- Button: “End break”.

### UI / UX / animation
- Circle scales `0.96 ↔ 1` on a 3 s loop; `reduceMotion` pins it at 1.
- Timed value = `formatClock(plannedMs - elapsed)`; untimed counts up from start.
- `useTicker` reconciles break completion with `'tick'`, producing the “Break's over” notification. Breaks never add to focus totals.

---

## 8. Ready

**File:** `src/features/focus/ReadyScreen.tsx`

### Content
- Heading: “Ready when you are.”
- Caption: “Take your time.”
- Buttons: “Start another block”, “Finish session”.

Used when a very short early block was discarded but the session still has history. No ring, no ticker.

---

## 9. Summary

**File:** `src/features/focus/SummaryScreen.tsx`

### Content
- Heading: “Session complete.”
- Rows: “Actual focus” (primary), “Planned”, “Extra” (delta), “Breaks”, “Blocks”.
- Buttons: “Done”, “View insights”, “Start another session”.

### UI / UX / animation
- Scrollable; rows fade up with 60 ms stagger. Values from `sessionTotals()`.
- **Done** → Focus tab idle; **View insights** → Insights tab idle; **Start another session** → new block with `lastDurationMin`.

---

## 10. Insights

**File:** `src/features/insights/InsightsScreen.tsx`

### Content
- Title: “Insights”.
- Week navigation: Previous/Next week chevrons; label “This week” or `{shortDate} – {shortDate}`. Next is disabled at the current week.
- Seven-column week chart (`WeekChart.tsx`), day labels `Mon…Sun`; today is an outlined bar; selecting a bar shows `{day} · {duration} · {n} blocks`.
- Caption: “Rest days are part of the rhythm.”
- Rows: “This week”, “Typical block”, “Planned vs actual” (`planned → actual`), “Extra time”.
- Optional suggestion card: “You often wrap up a little before your planned time. A shorter block, like {n} min, might fit.” with action “Try {n} min”.
- `RecordsCard`: “Personal reference” with “Longest block”, “Best day”, “Total blocks”, “Total tracked”.
- “History” → `HistoryList`: day headers “Today” / “Yesterday” / `Wwd d Mon`; empty state “Your sessions will show up here.” Expanded sessions show `{planned} planned · {active} tracked · +{extra} · {Completed|Hard stop|Ended early}` and `{duration} break`.

### UI / UX / animation
- Scroll content reserves `64 + insets.bottom + 24` so History is never hidden by the tab bar.
- Bars animate in with a 35 ms per-day delay and 250 ms duration; `reduceMotion` shows them immediately.
- `Try {n} min` sets the Home draft duration and switches to Focus.

---

## 11. Settings

**File:** `src/features/settings/SettingsScreen.tsx`

### Content by section
- **Look** — `Segmented`: `System`, `Light`, `Dark`, `Colorful`.
- **Surprise** — `Surprise Extension` toggle; copy “Intense is the default. Every level has a firm limit.”; `Segmented`: `Standard`, `Intense`, `Extreme`; label “Never go past” with chips `Off`, `15 min`, `30 min`, `60 min`, `90 min`; `ActionRow` “Hard stop” with value `Off` / `Never extend past planned time` / `Stop at HH:MM`.
- **Alerts** — `Completion sound`, `Haptics`, `Keep screen on while timing`; button “Send test alert in 5 seconds”.
- **Data** — copy “Everything stays on this device. Awhile has no account, no analytics, and doesn't monitor what you do.”; buttons “Export data”, “Import data”, “Reset personalisation”, “Delete all data”.
- **Accessibility** — `Reduce motion` (sublabel “Also follows your system setting.”), `High contrast`.
- Footer: `awhile · 1.0.0` and “Stay a little longer.”

### UI / UX / animation
- Scrollable, bottom padding reserves tab bar + 24.
- Feedback uses a bottom `Toast` (not an inline banner): e.g. “Test alert scheduled.”, “Exported”, “Imported {n} blocks”, “Personalisation reset.”, “All data deleted.”, or the exact `dataIO` error strings. Toasts fade/slide over 200 ms and disappear after 2 s.
- Persistent alert-denied state uses `Banner` with action “Open settings”.
- Confirm messages: “This restores the default extension learning. Your history stays.” and “This permanently removes every session and setting on this device.”

---

## 12. Root sheets (`src/ui/SheetHost.tsx`, `src/ui/Sheet.tsx`)

All sheets share: full-screen scrim, bottom panel (max height `windowHeight * 0.9`), scrollable content, self-measured slide from `height → 0` over 220 ms with `EASE_OUT`, keyboard lift via animated translateY, and Back-to-close.

| Sheet | Title | Content / actions |
| --- | --- | --- |
| `customDuration` | “Custom duration” | Big number input, live `formatDuration` preview, “Between 1 and 720 minutes.”, quick-add `+5 +10 +15 +30`, quick-set `10 20 30 50 90 120`, **Set**, **Set & Start** |
| `extensionInfo` | “Surprise Extension” | Explains quiet small-bit additions, no planned-end alert, reveal at end, hard limit, pause/finish/switch-off, no monitoring; action “Open settings” |
| `break` | “Take a break” | “Your break is separate from focus time.” chips `5 min`, `10 min`, `15 min`, `Untimed` |
| `finish` | “End this block now?” | Centered: “The time you've tracked will be kept. There's no need to finish early.” **End block** (danger, default focus) / **Keep going** |
| `label` | “Session label” | Input placeholder “Biology, project work…”, **Save** |
| `hardStop` | “Hard stop” | Options `Off`, `Never extend past planned time`, `Stop at a set time`; compact hour/minute inputs; **Apply** |
| `confirm` | caller title | Caller message, confirm label, **Cancel** |
| `import` | “Import data” | `Found {sessions} sessions, {blocks} blocks and {breaks} breaks.`, optional skipped-block line, **Merge with current data**, **Replace current data**, **Cancel** |

---

## 13. Cross-screen details

- **Tab bar** (`src/app/TabBar.tsx`): `Focus` (`clock`), `Insights` (`bar-chart-2`), `Settings` (`sliders`); 64 px row, absolute `accentSoft` pill behind the selected tab, `insets.bottom` padding on the bar only.
- **Press feedback**: `PressableScale` scales to 0.97 and drops opacity to 0.88 on press-in, disabled opacity 0.45, `tap()` haptic on press-in only.
- **Reduced motion**: every animation above is gated by `useReducedMotionPref()`; the pref also follows the system setting.
- **High contrast**: `applyHighContrast()` deepens `textSecondary` and reuses it for borders.
- **Accessibility**: tab/list roles and states, accessibility labels on icon buttons, `accessibilityLiveRegion="polite"` on Banner/Toast, `importantForAccessibility="no-hide-descendants"` on timer numerals, and `accessibilityViewIsModal` on sheets.
- **Portrait only**: layouts assume one column and a bottom tab bar; scroll content reserves tab-bar height where needed.
