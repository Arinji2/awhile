# Awhile — Stitch 1-to-1 Design Audit & Fix Plan (`design-fix.md`)

> **Goal:** Bring the React Native UI (`src/`) into 1-to-1 visual fidelity with the Stitch HTML references (`new-design-system/*/code.html` and `new-design-system/awhile_design_system.md`).
>
> **CRITICAL DO-NOT-TOUCH GUARDRAIL (`TimerScreen.tsx`):**
> On the Focus Active Timer screen (`src/features/focus/TimerScreen.tsx`), **DO NOT change or remove**:
>
> 1. **The focus timer title** (`{session?.label || 'Focus session'}` and its layout/typography).
> 2. **The focus chip** (`FOCUS` / `PAUSED` pill with the dot and `surfaceVariant` styling).
> 3. **The `<BrandMark />` logo** in the top bar of the Focus Timer screen (and keep `"Stay a little longer."` intact).
>
> **Engineering rules:**
>
> - Preserve all existing timer, persistence, notification, and controller behavior.
> - Keep `NativeWind` `className` for static layout/spacing/radius/size and pass all theme colors through `style` via `useTheme().t` (and `cssInterop` on `PressableScale`).
> - Gate every new animation behind `useReducedMotionPref()`.
> - Gates before every commit: `pnpm format && pnpm typecheck && pnpm lint && pnpm check:core`.

---

## 1. Audit Summary: Where Code Diverges from Stitch

| Screen / Component                                                                               | Stitch Reference                                     | Key Divergences Found                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Onboarding Intro** (`OnboardingScreen.tsx`)                                                    | `onboarding_intro/code.html`                         | `IntroHero` clips at `height: 148`, arc `r=19.5` crowds `25:00`, missing dashed orbits & 2nd mint dot, `FloatingChip` uses broken `left: 188`, wrong colors/borders, & ignores `delay`; `GuardRail` ignores `bars` heights (flat 6px instead of equalizer) & misaligns header; `"How a block works"` header sits outside card; page isn't vertically scrollable on small phones. |
| **Onboarding Look** (`OnboardingScreen.tsx`)                                                     | `onboarding_pick_a_look/code.html`                   | Header 3-dot swatch uses `-space-x-2` (no-op in RN); `System` & `Colorful` preview tiles look nearly identical to `Light`.                                                                                                                                                                                                                                                       |
| **Focus Home** (`HomeScreen.tsx`, `BrandMark.tsx`, `TimerRing.tsx`)                              | `focus_home/code.html`                               | `HomeScreen` duplicates `BrandMark` with slightly shifted dot coords; Surprise card lacks the `36×36` apricot icon circle, detaches the `info` icon outside the card, and dims `"Surprise on"` to grey; `TimerRing` spark dot floats slightly too far outside the track.                                                                                                         |
| **Active Timer** (`TimerScreen.tsx`)                                                             | `focus_active_timer/code.html`                       | **Title, `FOCUS` chip, and `<BrandMark />` are intentionally preserved (DO NOT CHANGE).** Only the background aura (single flat unblurred circle vs 2-layer breathing aura) and `Surprise on` chip color (pale green vs warm apricot tint) diverge.                                                                                                                              |
| **Block Result** (`ResultScreen.tsx`)                                                            | `focus_block_result/code.html`                       | Missing pulsing ripple ring & celebration burst; ledger displays `29m` instead of `29:00` (`useCountUp` jumps coarsely); `Tracked focus` is stacked instead of horizontal; `Extra` is left-aligned; `Skip` sits at bottom-left instead of top-right of the feedback card.                                                                                                        |
| **Break** (`BreakScreen.tsx`)                                                                    | `focus_break/code.html`                              | Breathing circle border is harsh 100% solid `accent` instead of soft 30% border; badge icon uses apricot instead of pine.                                                                                                                                                                                                                                                        |
| **Session Summary** (`SummaryScreen.tsx`)                                                        | `focus_session_summary/code.html`                    | Header is centered instead of left-aligned; top glow is a single hard-edged circle instead of two soft aurora glows; ledger has divider at the very top and stacks all 5 rows vertically instead of horizontal `justify-between` rows with divider under `Actual focus`.                                                                                                         |
| **Insights** (`InsightsScreen.tsx`, `WeekChart.tsx`, `RecordsCard.tsx`, `stats.ts`)              | `insights/code.html`                                 | Title and week nav are stacked instead of 1 inline header; `WeekChart` adds floating dots, legend row, and 2nd duration row instead of Stitch's clean pill bars + top card summary; missing **Peak focus window**, **Block sweet spot**, and **Where your time went** cards; `RecordsCard` uses `w-[46%]` leaving an uneven right gap.                                           |
| **Settings** (`SettingsScreen.tsx`)                                                              | `settings/code.html`                                 | `Surprise Extension` toggle sits outside the card instead of inside at the top; Alerts double-nests bordered cards; Data buttons float outside a grouped hairline-divided card.                                                                                                                                                                                                  |
| **Sheets** (`Sheet.tsx`, `CustomDurationSheet.tsx`, `ExtensionInfoSheet.tsx`, `FinishSheet.tsx`) | `sheet_*`                                            | Sheets lack top-right `X` close button & header icon slot; `CustomDurationSheet` stacks `min` below `35`, wraps `Quick add` in grey instead of a 4-col apricot grid, and wraps `Quick set` instead of a 3×2 mono grid; `FinishSheet` lays icon side-by-side instead of stacked above the title inside the card.                                                                  |
| **Dark & Colorful Themes** (`tokens.ts`, `Screen.tsx`)                                           | `onboarding_intro_dark`, `onboarding_intro_colorful` | Dark uses `#111412` background & bright `#90D4B9` buttons instead of Obsidian `#0B0F0D` canvas + `#246A54` primary-container buttons; Colorful uses flat `#FFF8F4` instead of the warm 3-stop gradient.                                                                                                                                                                          |

---

## 2. Detailed Implementation Fixes

### Phase A — Onboarding Graphic, Intro & Look (`src/features/onboarding/OnboardingScreen.tsx`)

#### A1. Fix `IntroHero` (1-to-1 with `onboarding_intro/code.html`)

1. Remove the fixed `height: 148` with `py-5` that clips the `120px` orbit ring. Instead, render a centered fixed-coordinate stage `<View style={{ width: 260, height: 148 }}>` inside the `rounded-3xl border py-5 px-4` card (`overflow: 'hidden'` stays on the outer card for corner blurs only).
2. Add soft decorative corner glow circles (`top: -32, right: -32` apricot at ~20% opacity; `bottom: -32, left: -32` pine at ~15% opacity).
3. Render the concentric ring system inside the `260×148` stage:
   - **Outer dashed orbit (`r=60`, centered at `130, 74`):** `<Animated.View>` rotating `0 → 360deg` over `14000ms` linear infinite, wrapping an `<Svg width={140} height={140}>` containing:
     - `<Circle cx={70} cy={70} r={60} stroke={t.outlineVariant} strokeWidth={1.5} strokeDasharray="5 6" fill="none" />`
     - Apricot dot `<Circle cx={112} cy={27} r={5.5} fill={t.brandApricot} />`
     - Mint dot `<Circle cx={28} cy={113} r={4} fill="#90D4B9" />`
   - **Inner counter-rotating dashed orbit (`r=46`):** `<Animated.View>` rotating `360 → 0deg` over `20000ms` linear infinite, wrapping `<Svg width={104} height={104}>` with `<Circle cx={52} cy={52} r={46} stroke={t.surfaceVariant} strokeWidth={1.5} strokeDasharray="10 8" fill="none" />`.
   - **Breathing center timepiece (`r=36` / `72×72`):** `<Animated.View>` scaling `1 ↔ 1.05` over `3400ms` ease-in-out infinite, wrapping `<Svg width={72} height={72} viewBox="0 0 72 72">`:
     - `<Circle cx={36} cy={36} r={35} fill={t.surfaceLowest} stroke={t.surfaceVariant} strokeWidth={1.5} />`
     - `<Path d="M64 36A28 28 0 1 1 49 11.2" stroke={t.accent} strokeWidth={5} strokeLinecap="round" fill="none" />` (exact `r=28` so `"25:00"` sits cleanly inside!)
     - `<Circle cx={57} cy={16} r={3.5} fill={t.brandApricot} />`
     - Centered `<Text variant="mono" style={{ fontSize: 13, fontFamily: 'SplineSansMono-600' }}>25:00</Text>`.
4. Fix `FloatingChip` inside the `260×148` stage:
   - Actually apply `delay` via `withDelay(delay, withRepeat(withTiming(5, { duration: 3000, easing: Easing.inOut(Easing.sin) }), -1, true))`.
   - Use 3 explicit variants matching Stitch:
     - `+5s?`: `top: 24, left: 14`, `width: 58, height: 26, borderRadius: 13`, `backgroundColor: t.secondaryContainer` (`#FD844A` in light), **no border**, `SplineSansMono-600` `11px` text in `t.onSecondaryContainer` (`#6A2600`), `delay: 0`.
     - `No buzz`: `top: 92, left: 188`, `width: 60, height: 26, borderRadius: 13`, `backgroundColor: t.surfaceVariant`, **no border**, `InstrumentSans-600` `11px` text in `t.accent`, `delay: 800`.
     - `Local`: `top: 96, left: 20`, `width: 48, height: 24, borderRadius: 12`, `backgroundColor: t.surfaceLowest` (`#FFFFFF`), `borderWidth: 1, borderColor: t.outlineVariant`, `InstrumentSans-600` `10px` text in `t.text`, `delay: 1400`.

#### A2. Fix Page 1 Cards, Header & Scrolling

1. Header `"Focus timer"` pill: use `backgroundColor: 'rgba(253, 132, 74, 0.25)'` (or `t.accentSoft` in dark) and `color: t.onSecondaryContainer` (`t.accentSecondary` in dark).
2. Subtitle: tighten to Stitch's single calm line: `"A calm timer that quietly stretches your streak—revealed only at the end."`
3. `"How a block works"` card: move the `"HOW A BLOCK WORKS"` / `"1 cue at true end"` header row **inside** the top of the `surfaceLowest` card, and use `award` (or `star`) icon for step 3 (`29:00` / `Revealed`).
4. Fix `GuardRail`:
   - Header row: `flex-row items-center justify-between` (icon on left, `Capped` / `Adapts` on right).
   - Caption: `variant="meta"` with `color={t.text}` (not `t.textSecondary`).
   - Bars:
     - `Capped`: horizontal pill segments `[1, 1, 0]` (`height: 6`, active `t.accent`, inactive `t.outlineVariant`).
     - `Adapts`: vertical equalizer bars (`items-end h-2.5 gap-1`) with heights `[6, 10, 8, 4]` and colors `[t.accentSecondary, t.accent, t.accentSecondary, t.outlineVariant]`!
5. Wrap Page 1 and Page 2 content inside vertical `<ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24 }}>` so nothing ever clips on `360×640` screens or `1.3x` font scale.

#### A3. Fix Onboarding Page 2 (`onboarding_pick_a_look/code.html`)

1. Header 3-dot swatch: replace Tailwind `-space-x-2` with `style={{ marginLeft: index === 0 ? 0 : -8 }}` on each circle.
2. `ThemePreview`:
   - `system`: use `TOKENS.light.surfaceContainer` (`#ECEFEB`) background, `TOKENS.light.outlineVariant` border, `TOKENS.light.accent` ring & pill.
   - `light`: use `TOKENS.light.surfaceLowest` (`#FFFFFF`) background, `TOKENS.light.outlineVariant` border, `TOKENS.light.accent` ring & pill.
   - `dark`: use `TOKENS.dark.surfaceContainer` (`#1D201E`) background, `TOKENS.dark.outlineVariant` border, `TOKENS.dark.accent` ring & pill, `TOKENS.dark.brandApricot` dot.
   - `colorful`: use `TOKENS.colorful.accentSoft` (`#FCE0CF`) background, `TOKENS.colorful.border` (`#F3C5AE`) border, `TOKENS.colorful.accent` (`#A14005`) ring & pill, `TOKENS.colorful.brandPine` (`#00513D`) dot.

---

### Phase B — Focus Home & Ring (`HomeScreen.tsx`, `BrandMark.tsx`, `TimerRing.tsx`)

1. **`src/ui/BrandMark.tsx` & `HomeScreen.tsx`:**
   - Update `BrandMark.tsx` apricot dot to `cx={21.5} cy={7.5} r={2.5}` (matching Stitch SVG).
   - Delete the duplicate `BrandMark` function in `HomeScreen.tsx` and import `BrandMark` from `@/ui/BrandMark`.
   - _(Note: `TimerScreen.tsx` also uses `@/ui/BrandMark` — keep `<BrandMark />` on `TimerScreen.tsx` untouched!)_
2. **`src/ui/TimerRing.tsx`:**
   - Set `sparkRadius = radius + stroke * 0.12` (so the apricot spark sits right inside the stroke arc path as in Stitch) and `pad = stroke * 1.1 + 4` so the ring doesn't reserve unnecessary extra transparent margin.
3. **`src/features/focus/HomeScreen.tsx` — Unified Surprise Card:**
   - Replace the split `ToggleRow` + detached external `info` circle with a single unified `PressableScale` card (`min-h-14 rounded-2xl border px-4 py-3`, `backgroundColor: t.surfaceLowest`, `borderColor: t.outlineVariant`):
     - Left: `36×36` circle (`backgroundColor: t.isDark ? 'rgba(155, 59, 0, 0.25)' : 'rgba(253, 132, 74, 0.25)'`) with `star` icon (`size={18}`, `color={t.accentSecondary}`).
     - Middle: Row with `"Surprise Extension"` (`variant="label"`) + inline `info` `<PressableScale hitSlop={12}>` button (`size={16}`, `color={t.outline}`); underneath, sublabel `"Surprise on"` in `t.accentSecondary` (when enabled) or `"Surprise off"` in `t.textSecondary`.
     - Right: Animated `52×32` switch track & thumb (reuse the spring animation from `ToggleRow`).

---

### Phase C — Active Timer (`TimerScreen.tsx` — Protected Elements Preserved!)

**STOP & VERIFY BEFORE EDITING `TimerScreen.tsx`:**

- **DO NOT CHANGE** `<BrandMark />` in the top row.
- **DO NOT CHANGE** the centered session title `{session?.label || 'Focus session'}`.
- **DO NOT CHANGE** the `FOCUS` / `PAUSED` chip (keep its dot, `surfaceVariant` background, label, and placement).
- **DO NOT CHANGE** `"Stay a little longer."` under the ring.

**Allowed Stitch visual upgrades in `TimerScreen.tsx`:**

1. **Two-layer breathing ambient aura behind `TimerRing`:**
   - Replace the single static `opacity: 0.16` circle with two centered `Animated.View` circles (`width: ringSize * 0.88`, `backgroundColor: t.secondaryContainer`, `opacity: 0.18`, plus inner `width: ringSize * 0.72`, `backgroundColor: t.brandPine`, `opacity: 0.14`) gently pulsing scale `0.95 ↔ 1.06` over `4000ms` (pinned static when `reduced` is true).
2. **`Surprise on` / `Surprise off` pill above `Pause`:**
   - Style with Stitch's warm apricot pill when `block.extensionEnabled`: `backgroundColor: t.isDark ? 'rgba(155, 59, 0, 0.25)' : 'rgba(253, 132, 74, 0.22)'`, `borderColor: t.isDark ? 'rgba(255, 181, 150, 0.30)' : 'rgba(253, 132, 74, 0.45)'`, text `color={t.onSecondaryContainer}` (or `t.accentSecondary` in dark), and subtle pulse on the `star` icon (`reduced ? static : pulse`). Keep `t.surfaceContainer` / `t.textSecondary` when Surprise is off.

---

### Phase D — Result, Break & Summary (`ResultScreen.tsx`, `BreakScreen.tsx`, `SummaryScreen.tsx`)

#### D1. `src/features/focus/ResultScreen.tsx`

1. **Pulsing completion ripple:** Add an `Animated.View` ripple ring behind the 120px `TimerRing` scaling `0.85 → 1.45` and fading `0.65 → 0` over `1400ms` (omitted when `reduced` is true).
2. **Smooth `mm:ss` ledger formatting:**
   - Format `Tracked focus` (`trackedMs`), `Planned` (`block.plannedMs`), and `Extra` (`extraMs`) with `formatClock(...)` (`29:00`, `25:00`, `+4:00`) so the 600ms `useCountUp` animation ticks smoothly across seconds instead of jumping only once per minute.
3. **Ledger row layout:**
   - Top row: `flex-row items-center justify-between` with `"Tracked focus"` left (`variant="meta"`, `t.textSecondary`) and `formatClock(trackedMs)` right (`variant="monoLarge"`, `t.accent`).
   - Bottom row: `flex-row justify-between` with `Planned` left-aligned (`items-start`) and `Extra` right-aligned (`items-end`).
4. **Feedback card `Skip` placement:**
   - Move `Skip` to the **top-right** inline with `"How did the extra time feel?"` (`flex-row items-center justify-between`), removing the extra bottom-left `Skip` row so the card stays compact.

#### D2. `src/features/focus/BreakScreen.tsx`

1. Soften the breathing circle border from solid 100% `t.accent` to `borderColor: t.isDark ? 'rgba(144, 212, 185, 0.30)' : 'rgba(0, 81, 61, 0.28)'`.
2. Use `color={t.accent}` on the top `"RESTING"` badge icon.

#### D3. `src/features/focus/SummaryScreen.tsx`

1. **Left-align the header:** Change `<View className="items-center gap-2">` to `<View className="items-start gap-2">` and remove `text-center` on title and subtitle.
2. **Soft two-tone aurora glow:** Replace the single flat `t.secondaryContainer` circle with an `<Svg>` radial gradient backdrop (soft apricot glow top-right + soft pine glow top-left fading smoothly to `opacity={0}`).
3. **Horizontal ledger rows & divider placement:**
   - Render `Actual focus` (with `useCountUp(totals.actualMs, reduced)` formatted via `formatClock` / `formatDuration`—use `formatClock` for `< 1h` or `formatDuration` consistently; Stitch uses `54:00`, i.e., `formatClock`!) **above** the `h-px` divider as a `flex-row items-center justify-between` row.
   - Render `Planned`, `Extra`, `Breaks`, and `Blocks` **below** the `h-px` divider as clean horizontal `flex-row items-center justify-between` rows (`Actual focus` in `monoLarge` `t.accent`, `Extra` with `+` prefix in `t.accentSecondary`).

---

### Phase E — Insights (`src/core/stats.ts`, `InsightsScreen.tsx`, `WeekChart.tsx`, `RecordsCard.tsx`)

1. **Inline header (`InsightsScreen.tsx`):**
   - Put `"Insights"` (`variant="title"`) on the left and `< This week >` chevrons + label inline on the right in one header row.
2. **Clean pill-bar `WeekChart.tsx`:**
   - Move the selected-day caption (`Sat · 54m · 2 blocks`) to top-left and weekly total (`3h 42m total`) to top-right **inside** the chart card above the bars.
   - Render wider rounded-full bars (`rx={barWidth / 2}`, `barWidth = 30`) with `t.accent` + `t.secondaryContainer` `2px` border on today/selected, `t.surfaceVariant` on active days, `t.surfaceHighest` thin stub (`height: 8`) on rest days.
   - Keep only the single `Mon..Sun` label row below the bars (remove the floating peak/selected dots, the 2nd duration row, and the `Selected / Peak / Rest` legend row).
3. **3-row summary card (`InsightsScreen.tsx`):**
   - Show `Typical block`, `Planned vs actual`, and `Extra time` (`+22 min` in `t.accentSecondary`) separated by `1px` `t.outlineVariant` hairlines.
4. **Equal 2×2 `RecordsCard.tsx`:**
   - Replace `w-[46%]` flex-wrap with two `flex-row gap-3` rows where each tile has `flex-1`, so all 4 tiles align flush with the card edges.
5. **Add the 3 missing Stitch Insight cards (100% pure local math in `src/core/stats.ts`):**
   - `focusWindows(blocks)`: groups finished blocks by local hour (`Morning` 5–11, `Afternoon` 12–16, `Evening` 17–20, `Night` 21–4), returning completion rate (`endReason !== 'early'`), count, and average `activeMs`. Render the **Peak focus window** 2×2 interactive grid (tap a window to inspect its summary line).
   - `durationSweetSpot(blocks)`: evaluates preset durations (`15, 25, 45, 60`, or top 3 most-used planned minutes) with completion % and `'liked'` rating counts. Render the **Block sweet spot** card + 3 comparison tiles.
   - `labelBreakdown(blocks, sessions)`: aggregates `activeMs` by `session.label || 'Focus session'` (top 3 labels) and renders **Where your time went** with proportional horizontal progress bars in `t.accent`, `t.accentSecondary`, and `t.tertiary`.
   - Hide or show a calm empty note inside those cards when `blocks.length === 0`.

---

### Phase F — Settings & Sheets (`SettingsScreen.tsx`, `Sheet.tsx`, `SheetHost.tsx`, `CustomDurationSheet.tsx`, `ExtensionInfoSheet.tsx`, `FinishSheet.tsx`)

1. **`SettingsScreen.tsx`:**
   - Move the `Surprise Extension` toggle **inside** the top of the Surprise `surfaceLowest` card, with `"Intense is the default. Every level has a firm limit."` as its sublabel.
   - Create a local `GroupedCard` + `FlatSwitchRow` / `FlatActionRow` helper with `1px` `t.outlineVariant` dividers (`opacity: 0.6`) so **Alerts** (`Completion sound`, `Haptics`, `Keep screen on while timing`, `Send test alert in 5 seconds`) and **Data** (`Export data`, `Import data`, `Reset personalisation`, `Delete all data`) render inside unified cards without double nested borders or floating text buttons.
2. **`Sheet.tsx` & `SheetHost.tsx`:**
   - Add `showClose?: boolean` (default `!centered`) and `headerIcon?: ReactNode` to `Sheet.tsx`. When `!centered`, render a header row with optional `headerIcon` + `title` on the left and a `36×36` circular `x` close button (`surfaceContainer`, `hitSlop={8}`) on the right.
3. **`CustomDurationSheet.tsx`:**
   - Place the numeric `TextInput` (`35`) and `"min"` **side-by-side** (`flex-row items-baseline justify-center gap-2`).
   - Replace wrapped `Quick add` chips with a **4-column equal-width row** (`flex-row gap-2`, each `flex-1`) in warm apricot (`t.isDark ? 'rgba(155, 59, 0, 0.25)' : 'rgba(253, 132, 74, 0.25)'`, `borderColor: t.accentSecondary` at 40%, `t.onSecondaryContainer` mono text).
   - Replace wrapped `Quick set` chips with a **3×2 equal grid** (`2` rows of `3` `flex-1` pills) using `SplineSansMono-500` numerals.
4. **`ExtensionInfoSheet.tsx`:**
   - Pass `headerIcon` (`36×36` apricot circle with `star` icon) via `SheetHost` for `extensionInfo`.
5. **`FinishSheet.tsx`:**
   - Omit `title` on `Sheet` when `sheet.id === 'finish'` in `SheetHost.tsx` and render the `44×44` error-container icon stacked **above** `"End this block now?"` (`variant="heading"`) and body copy inside `FinishSheet.tsx`.

---

### Phase G — Theme Polish (`src/theme/tokens.ts`, `src/ui/Screen.tsx`)

1. **Dark theme alignment (`tokens.ts`):**
   - Match Stitch's Obsidian Dark surface hierarchy (`background: '#0B0F0D'`, `surface: '#111412'`, `surfaceLowest: '#111412'`, `surfaceLow: '#191C1A'`, `accent: '#246A54'`, `onAccent: '#A2E7CB'`, or keep `#90D4B9` for text/icons via a dedicated `primaryText` token if needed so mint text stays ≥ 4.5:1 on `#0B0F0D` while primary button fill uses `#246A54`!).
   - Verify every text/surface pair stays ≥ 4.5:1 contrast and `applyHighContrast()` continues to work cleanly.
2. **Colorful theme gradient (`Screen.tsx`):**
   - When `themeName === 'colorful'`, render a soft `<Svg pointerEvents="none" style={StyleSheet.absoluteFill}>` vertical `<LinearGradient>` (`#FCE8DC` → `#FCE3DF` → `#DBE5DE`) behind screen children so all screens in Colorful mode match `onboarding_intro_colorful/code.html`.

---

## 3. Recommended Commit Sequence

1. `fix(onboarding): rebuild intro hero rings, floating chips, equalizer bars and theme previews` (Phase A)
2. `fix(focus): unify home surprise card, tighten ring spark, preserve timer header and update result/break/summary` (Phases B, C, D — verifying `TimerScreen` title, `FOCUS` chip, and `<BrandMark />` are untouched)
3. `feat(insights): match stitch week chart, inline header, and add local focus window/sweet-spot/label cards` (Phase E)
4. `fix(settings,ui): grouped hairline cards, sheet close buttons and custom duration grid` (Phase F)
5. `polish(theme): align obsidian dark surfaces and colorful screen gradient` (Phase G)
