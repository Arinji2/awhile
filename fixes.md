# Awhile — Bug Report & Fix Plan (round 2)

> Same rules as `implementation.md` §0 apply: complete files, no stubs, `pnpm typecheck && pnpm lint && pnpm check:core` green before every commit, Conventional Commits, read installed library types before using any API. Work through the sections **in order** and commit after each section.
>
> This review was done by reading the source (not by running the app). Items marked **[VERIFY]** are very likely but should be confirmed on device while fixing. Everything else is confirmed from the code.

---

## SECTION A — Product direction change (do this first: it changes defaults and core logic)

The people downloading this app want the surprise-extension mechanic. It must be **on by default (opt-out), noticeably longer, and less cautious**. This **overrides** PRD §8.1–8.4 and `implementation.md` §6.4/§6.5 where they conflict.

**A1. Default ON, no opt-in step.**

- `store/defaults.ts`: `extensionEnabled: true`.
- Remove the "Turn it on / Keep it off" choice from onboarding. Disclosure becomes one short line (see C1). Turning it off lives in Settings and the Home toggle.
- Users who already have saved data with `extensionEnabled:false` and `onboarded:true`: add a `schemaVersion` 2 migration that sets `extensionEnabled:true` **only if** the user never changed it (no way to tell → just do it once, it's a pre-release app).

**A2. Replace Gentle / Standard / More with intensity levels. Default = Intense.**
Rewrite `core/extension.ts` + `core/constants.ts`. Ceiling is a fraction of the planned time with a hard max; the distribution is fraction-of-ceiling tiers.

| Level                 | Ceiling (fraction of planned) | Absolute max | Chance of no extension | Tier weights (of the remainder) |
| --------------------- | ----------------------------- | ------------ | ---------------------- | ------------------------------- |
| Standard              | 50%                           | 30 min       | 15%                    | 25 / 30 / 25 / 15 / 5           |
| **Intense (default)** | **100%**                      | **60 min**   | **5%**                 | 10 / 20 / 30 / 25 / 15          |
| Extreme               | 150%                          | 90 min       | 0%                     | 5 / 15 / 30 / 30 / 20           |

- Tier fractions of the ceiling: `[0.15, 0.30, 0.50, 0.75, 1.00]`; minutes = `max(1, round(ceiling × fraction))`, merge duplicates.
- Example, Intense, 25-min block: ceiling 25 → outcomes ≈ +4 / +8 / +13 / +19 / +25 min.
- Example, Intense, 60-min block: ceiling 60 → +9 / +18 / +30 / +45 / +60.
- Remove the old "user cap" chips (3/5/10/15/20). Replace with an optional **"Never go past"** setting: Off (default) / 15 / 30 / 60 / 90 min that clamps the ceiling. Remove the "Also limited to 25%" copy.
- Keep hard stop (time-of-day) as an **optional** setting, default off. Keep `noExtend` mode.
- Update `scripts/check-core.ts` to the new table (ceilings, sums to 100, zero-chance per level, hard-stop clamping).

**A3. Adaptation must not neuter the feature.**

- Keep rating-based learning but narrow it: `step ∈ [-1, +1]` around the chosen level (one level lower / one higher max). "Too much" can drop at most one notch, never to zero extensions. Min 3 ratings before any change (unchanged). Keep "Reset personalisation".

**A4. Stop revealing the cap.**

- Remove every "up to X min" string: Home extension row sublabel, Timer helper line (`Extensions on · up to …`), `ExtensionInfoSheet`. Show only `Surprise on` / `Surprise off`.
- `ActiveBlock.ceilingMs` stays in the data model but is never rendered.

**A5. Fewer restrictions.**

- `MAX_DURATION_MIN` 240 → 720 (12 h).
- Remove the extra confirmation friction: Finish in the focus phase should still confirm (accidental-tap protection) but make the confirm a small centered dialog with **End block** as the default focus, not a full bottom sheet. Android back during a block should open that same dialog.
- Settings is currently 6 long sections. Collapse to: **Look**, **Surprise** (toggle, intensity, never-go-past, hard stop), **Alerts** (sound, haptics, keep awake, test alert), **Data** (export, import, reset, delete). Move Reduce motion / High contrast into a single "Accessibility" row group at the bottom.

---

## SECTION B — Critical UI bugs (P0)

### B1. Every bottom sheet is rendered in the wrong place → "can't set a custom timer"

**Root cause:** `ui/Sheet.tsx` is an `absoluteFill` overlay rendered **inside the screen's own tree**. `HomeScreen`, `ResultScreen`, `SettingsScreen` render their sheets as children of `<Screen scroll>`, i.e. **inside a ScrollView's content container**. The overlay therefore fills the _scroll content_ (taller than the viewport) and `justify-end` pins the panel to the bottom of that content — **below the visible screen**. The scrim doesn't cover the viewport, the panel is off-screen until you scroll. This breaks: Custom duration, Extension info, Break chooser, Hard stop, Import, Confirm (reset/delete).
Even in non-scroll screens the sheet sits inside the safe-area padding and under/over the tab bar incorrectly.

**Fix (do exactly this):**

1. Create a **root-level sheet host**: `ui/SheetHost.tsx` rendered once in `AppGate`/`Root` **above** `Shell` and `TabBar`, absolutely filling the whole window (including under status/navigation bars).
2. Add `store/sheetStore.ts` (zustand): `open(id: SheetId, props?)`, `close()`, one sheet at a time. Screens call `useSheet().open('customDuration', { value, onSet })`. Sheet content components are registered in the host's switch.
3. Rewrite `Sheet` visuals: bottom-anchored panel, **measures its own height with `onLayout`**, enters with `translateY` from `height → 0` (`withSpring` or 220 ms `EASE_OUT`), scrim fades, exit reverses, then unmounts. **No `requestAnimationFrame` delay before mount** (the current code mounts one frame late and animates opacity only, with a 40 px offset — this is why sheets "pop" instead of sliding).
4. Panel content in a `ScrollView` (bounces off, `keyboardShouldPersistTaps="handled"`) with `maxHeight: windowHeight * 0.9` so tall content (Hard stop, Import) can never be clipped.
5. Keyboard: keep `useKeyboardHeight` but lift the panel with an animated `translateY` rather than changing padding (changing padding re-layouts and jumps).
6. Back button: register **one** handler in the host. See B6.

### B2. Custom duration is unusable

Beyond B1, the editor itself is poor: a stepper that increments by 1 (hold-to-repeat) and ±5 buttons. Reaching 90 min = 65 taps.
**Replace `CustomDurationSheet` with:**

- Large numeric `TextInput` (`keyboardType="number-pad"`, `autoFocus`, selects all on focus) showing minutes, plus live preview `1h 30m`.
- Quick-add chips: `+5  +10  +15  +30`, and quick-set chips: `10  20  30  50  90  120`.
- Valid range 1–720; clamp on blur; invalid input disables **Set**; **Set** and **Set & Start** buttons.
- Also make the **big numerals on the Home ring tappable** to open this sheet.

### B3. Timer numerals flicker every second

`TimerScreen.tsx`: `<Animated.View key={text} entering={FadeIn.duration(200)}>` — `text` changes every second, so the numerals **unmount/remount with a fade-in every second** (visible pulsing). The design spec allows a crossfade only at the planned→overtime switch.
**Fix:** render one stable `Text`; only run a 200 ms crossfade when `phase` changes (focus ↔ overtime), keyed on `phase`, not `text`.

### B4. Numerals clip / overflow the ring (e.g. 60 min shows `1:00:00`)

`ui/Text.tsx` timer variant is a fixed 64 sp, and callers pass `adjustsFontSizeToFit` **without `numberOfLines={1}`** — on Android `adjustsFontSizeToFit` does nothing without it. `1:00:00` and `+12:34` at 64 sp are wider than the ring's inner width, so digits overflow the ring (Home preview for the 60-min preset, Timer screen on long blocks, Custom sheet).
**Fix:** the ring owns a fixed-width inner box (`size * 0.72`) containing the `Text` with `numberOfLines={1}`, `adjustsFontSizeToFit`, `minimumFontScale={0.5}`; compute `fontSize` from ring size and character count (≈ `size*0.24` for ≤5 chars, `size*0.18` for 7+). Keep `tabular-nums`.

### B5. Onboarding visual bugs

`OnboardingScreen.tsx`:

1. **Next/previous pages peek into the side gutters.** The 3 pages are laid in a `3×width` row inside a container that has no `overflow: 'hidden'`, and the whole screen has `px-5`. Page 2's left 20 px shows in the right gutter of page 1, and vice-versa.
2. **First-frame garbage.** `width` starts at `0`, so every page renders 0-wide (text wraps one letter per line) until `onLayout` fires.
3. **Hand-rolled swipe on JS thread.** `onTouchStart/Move/End` + `setDrag` state + writing a shared value from JS → laggy, drops frames, and touches that begin on buttons start drags.
4. **Buttons float at different heights** per page (content-height layout); dots sit at the bottom. Looks unaligned.
5. Swiping past page 2 silently skips the extension choice.

**Fix:** rebuild as a horizontal `Animated.ScrollView` with `pagingEnabled`, `horizontal`, `showsHorizontalScrollIndicator={false}`, each page exactly `windowWidth` wide with its own `px-6`, `useWindowDimensions()` for width (no onLayout dependency), page index/dots driven by `useAnimatedScrollHandler`. Pin the primary button and dots in a footer **outside** the pager so they never move. Reduce to **2 pages** after A1: (1) welcome + one-line mechanic + privacy, (2) pick a look + "Start" (and ask notification permission here — see D1). Keep copy short.

### B6. Android back button can't dismiss sheets while a block runs

`TimerScreen` calls `useBackHandler(true, () => {...})` with a **new function every render**, and the screen re-renders every second (ticker). The hook re-subscribes each render, so its handler is always the **last registered → highest priority**, above the open sheet's own handler. Result: with the Finish/Label sheet open, Back re-opens Finish instead of closing the sheet.
**Fix:** one central back-handler stack in `app/useBackHandler.ts` (array of handlers, LIFO, stable ids), handlers stored in refs so they're registered once per mount; Sheet host registers on open and wins. Also memoise handlers with `useCallback`.

### B7. Tab/screen transitions double-lay-out (jump + jank) **[VERIFY]**

`Shell.tsx` (`key={tab}`) and `FocusFlow.tsx` (`key={flow.kind}`) wrap screens in `<Animated.View className="flex-1" entering=FadeIn exiting=FadeOut>`. While the old keyed view plays its exit, both old and new `flex-1` views exist in the same column, so each gets ~50% height for ~150 ms, then the new one snaps to full height. That is the "janky" feel on every tab switch and every Timer→Result→Break change.
**Fix:** remove `exiting`; use `entering` only (opacity 0→1, 160 ms) or render the outgoing view `position:absolute` over the incoming one. Same for any other keyed Animated wrappers.

### B8. `className` on animated wrappers **[VERIFY — highest-impact check]**

`ui/PressableScale.tsx` is `Animated.createAnimatedComponent(Pressable)` and **every button, chip, tab, row, stepper uses `className` on it** (`h-14 rounded-full px-5 flex-row gap-2 …`). `implementation.md` rule 8 said animated views take `style`, not `className`; it was broken in `PressableScale`, `Chip`, `ToggleRow`, `Segmented`, `Sheet`, `Shell`, `FocusFlow`. A custom `createAnimatedComponent` isn't guaranteed to be wired into NativeWind's interop, in which case those classes are **silently ignored** (no height, no radius, no padding, row layout lost).

- **Check:** if buttons render with square corners / no padding / stacked icon+text, this is the cause.
- **Fix (do regardless, it's safe):** in `ui/PressableScale.tsx` call `cssInterop(AnimatedPressable, { className: 'style' })` from `nativewind`; and in all Animated wrappers convert layout classes to `style` objects (or register `cssInterop`). Add a tiny `ui/styles.ts` of shared layout styles if helpful.

---

## SECTION C — Visual / layout bugs (P1)

**C1. Home screen layout.** (`HomeScreen.tsx`)

- Ring is hard-coded `size={232}` (+padding ≈ 260 px) → not responsive; on ≤ 700 dp tall phones the **Start button is below the fold** and must be scrolled to. Make ring size `min(windowWidth*0.62, windowHeight*0.30)` and **pin Start at the bottom** (outside the ScrollView, above the tab bar). Only the label input/extension row scroll if needed.
- Idle ring is an empty static circle → feels dead. On mount and on duration change, animate the arc sweeping to a decorative ~75% (or full) with a 400 ms ease-out so the Home screen feels alive; digits do the existing pulse.
- `now` is set once on mount (`useState(0)` + rAF) and never updates → the "Today" total and hard-stop info go stale. Use a minute ticker or compute at start.
- Duration chips wrap onto a second line on narrow screens; use a single horizontally scrollable row or equal-width grid.

**C2. Chip visual bugs** (`ui/Chip.tsx`)

- The check icon always occupies space (only its opacity animates) → unselected chips have an invisible left gap, label looks off-centre, chips are wider than needed. Animate width/mount the icon only when selected.
- The border/fill lives on an outer `Animated.View` while the scale-on-press lives on the inner Pressable → on press the label shrinks inside a **non-shrinking** pill. Put fill, border and scale on the same element.

**C3. Double bottom inset above the tab bar.** `ui/Screen.tsx` always adds `paddingBottom: insets.bottom`, and `TabBar.tsx` adds `insets.bottom` again → dead strip of 24–34 dp above the tab bar on Home/Insights/Settings. Add `edges` prop to `Screen` (`['top']` when a tab bar is shown, `['top','bottom']` for full-screen flow screens).

**C4. Settings feedback banner shifts the whole page** (`SettingsScreen.tsx` inserts a `Banner` at the top, pushing content down for 2 s). Replace with a bottom **toast** overlay (`ui/Toast.tsx`, absolute, above tab bar, fades in/out).

**C5. Hard-stop sheet content can be clipped** (3 options + 2 steppers + Apply, no scroll). Covered by B1.4; also replace the two `Stepper`s with a compact time picker (hour/minute number inputs or two small vertical selectors).

**C6. Stepper** (`ui/Stepper.tsx`): hold-to-repeat fires an `onChange` every 60 ms and sets state each time → fine functionally but the numeric display has `min-w-24` and jumps width (`9 min` → `10 min`). Use tabular numerals and a fixed width. (Mostly replaced by B2.)

**C7. Secondary-text contrast** is borderline: Light `#69756E` on `#F7F8F5` ≈ 4.4:1, Colorful `#77718A` on `#F4F1FA` ≈ 4.4:1 at 13 sp. Darken to `#5B675F` and `#6A647D`.

**C8. Result screen:** small `TimerRing` replays its draw from 0 every time the screen mounts (internal progress starts at 0). Start it full (`progress` initial = 1, animate only the colour to `success`). Extra: reduce vertical stacking — put the three next-action buttons in a tighter group and make "Take a break" row less tall.

**C9. Insights/History** — not reviewed in depth; after A–C are done, run through the screen at 1.3× font scale and on a 360×640 emulator and fix any clipping.

---

## SECTION D — Logic / reliability bugs (P2)

**D1. Start is delayed and can start with a wrong clock.** `controller/focusController.ts → startBlock()` does `const now = Date.now()` **then** `await notifications.ensurePermission()` (which can show the OS permission dialog and wait seconds). The block is created with the **stale `now`** → on first launch the timer starts already N seconds elapsed. It also awaits a permission lookup on every Start, adding latency.
**Fix:** (a) ask notification permission **once, at the end of onboarding** (alerts are core to the feature now), never inside Start; (b) in `startBlock`, take `now = Date.now()` **after** all awaits, begin the block immediately (optimistic), schedule the alert after state is set; (c) add an in-flight guard so double-tapping Start cannot create two blocks/sessions.

**D2. Timer display stutter.** `features/focus/useTicker.ts` updates state on **wall-clock** second boundaries, but the shown value uses `ceil(remainingMs/1000)` relative to the **block's own** start offset. The two are unaligned, so the digits change late/uneven (sometimes appear to hold ~1.0 s then jump) and the overtime switch can lag up to a second.
**Fix:** schedule the next UI update at the next **block-relative** boundary (`setTimeout(remaining % 1000 || 1000)`) or trigger on `Math.floor(activeMs/1000)` change; also initialise state with `useState(() => Date.now())` (currently `0`, which renders one frame of stale time on mount/resume).

**D3. Ring replays from zero on resume.** `ui/TimerRing.tsx` internal progress starts at `0` and `withTiming(target, 1000)`s up, so returning to the Timer screen mid-block sweeps the arc from empty. Initialise the shared value to the current target; animate only subsequent ticks.

**D4. Reanimated 4 deprecation.** `ui/Sheet.tsx` (and any other file) uses `runOnJS`; with worklets 0.8 use `scheduleOnRN` from `react-native-worklets` (check installed exports). Search the repo for `runOnJS`.

**D5. `reconcile(now, 'tick')` is used by every controller action** (pause, finish, startBreak, updateLabel…), and `'tick'` plays the completion cue. If a block ended while the app was backgrounded and the user's first tap is Pause/Finish, the cue plays late. Use a `'action'` source (no cue) for user-initiated calls; only the foreground ticker uses `'tick'`.

**D6. Cue is delayed by persistence.** `finalize()` awaits `flushPersist()` and `cancelPending()` **before** playing the chime/haptic, so the cue lags the visual end. Play the cue first, then persist.

**D7. Persistence / first-run polish:** after "Delete all data" the app returns to onboarding — fine, but also reset `uiStore` (`draftLabel`, `draftDurationMin`, `tab`). After the A1 default change, make sure `normalizeRuntime` + migration don't resurrect `extensionEnabled:false`.

---

## SECTION E — "Satisfying feel" pass (do last)

- Sheets slide up with a spring (B1). Buttons: scale to 0.97 + light haptic already exist — ensure the haptic is **on press-in** only (currently chips/rows also fire on every drag-off).
- Start: ring fills into the Timer screen — shared-element-style: ring scales 1.0 → 1.04 → 1.0 (150 ms) when the block starts (no sound at planned expiry still holds).
- Pause: numerals dim 100% → 60% over 150 ms (no layout change). Resume: back to 100%.
- Duration change on Home: ring arc sweeps + digits scale-pulse (140 ms) + `selection` haptic.
- Result screen: numerals count up from 0 to tracked time over 600 ms; staggered fade-up of metrics (60 ms).
- All motion respects `reduceMotion`.

---

## Verification checklist (run on an Android device/emulator before final commit)

1. First launch → 2-page onboarding: no content peeking at the edges, buttons don't move between pages, swipe is smooth, notification permission asked once at the end.
2. Home: Start button visible without scrolling on a 360×640 screen; tap numerals → custom sheet slides up from the bottom, full-screen scrim, type `90`, **Set** → ring shows `1:30:00` **inside** the ring.
3. Surprise is **on** by default; Settings shows Intense selected; no "up to X min" text anywhere.
4. Start a 1-min block: digits don't flicker, tick evenly each second; ring doesn't sweep from empty when you leave/return.
5. Open Finish dialog, press Android Back → dialog closes (does not reopen).
6. Switch tabs 10× quickly: no half-height flashes.
7. Open every sheet/dialog from Home, Result, Settings: all appear at the bottom of the **screen**, not the scroll content.
8. Buttons/chips have rounded corners, padding, correct heights (if not → B8).
9. `grep -R "up to" src` and `grep -R "runOnJS" src` return nothing relevant.
10. `pnpm typecheck && pnpm lint && pnpm check:core` all green; `git status` clean; every section committed.

**Commit plan:** `feat!: opt-out surprise extension with intensity levels` (A) · `fix(ui): root sheet host, custom duration editor and back handling` (B1,B2,B6) · `fix(ui): timer numerals, ring and animated wrapper styling` (B3,B4,B7,B8) · `fix(onboarding): paged onboarding without clipping` (B5) · `fix(ui): home layout, chips, insets, toast` (C) · `fix(timer): start flow, ticker alignment and cue ordering` (D) · `polish: motion and haptics pass` (E)
