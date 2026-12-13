---
version: alpha
name: CapitalCraft Studios Flagship
description: Precision tactile studio, Linear dark-surface discipline, Stripe fintech authority, and City Broadsheet Ledger inside Capitalcraft Books.
---

# CapitalCraft Studios — Design System (`DESIGN.md`)

> Synthesized from Linear (`linear.app`), Stripe (`stripe`), and the Capitalcraft Books **City Broadsheet Ledger** specification, while preserving every bespoke studio system: WebGL2 guilloche plate, Domino Reactor 3D physics, playable Money Tycoon turntable phones, Orchestration Hub constellation, sticky-sheet stack, and UV blacklight proof layer.

## Overview

CapitalCraft Studios presents software as crafted physical instruments—engraved security plates, calibrated domino hardware, air-gapped signal boxes, and broadsheet financial ledgers—set inside an editorial showcase with strict zero-tracker, zero-inline-script Content Security Policy (`default-src 'none'`).

- **Primary Daylight canvas (the Banknote palette, chosen 13 Dec 2026)**: Green intaglio on cotton, the way a banknote is printed. Cotton paper (`#f3f1e7`), raised cotton (`#fbfaf4`) and green-black ink (`#0d2319`). Every edition's plate is engraved in one green at five depths, dealt from eight green ink pairs (`js/edition.js`), and its pens draw in serial-number red (`#de3f20`).
- **Secondary UV light mode**: A blue-black stage (`#070817` / `#13152a`). The plate glows the yellow-green to cyan of security ink (accent `#cff846`), and the hidden lettering (edition metadata, the proof beside each principle) glows red-orange (`#ff7b52`). The lamp's own light stays violet on the seal's black stone. The edition's number and the count round the plate print only once the reader switches the lamp on, so a page that opens in UV (a phone in dark mode) shows neither on its first view.
- **Product sheet worlds**: Each flagship work keeps its sovereign chromatic room (`#08090a` obsidian + `#e9bd55` gold for Money Tycoon; `#0b0a14` + `#ff4d9a` reactor pink for Domino Reactor; `#0b1f2a` + `#8fd3e8`/`#ffb547` signal cyan/amber for Orchestration Hub; `#fbf2ea` bisque / `#fffdfb` broadsheet alabaster + `#0e241b` racing green / `#0e5c3e` solvency emerald / `#2747d8` cobalt accent for Capitalcraft Books).

## Colors

```yaml
colors:
  primary: "#0d2319"
  daylight:
    surface: "#f3f1e7"
    surface-raised: "#fbfaf4"
    ink-soft: "#4c5d53"
    desk: "#08150f"
    focus: "#005c41"
    accent: "#0b5d45"
  uv:
    surface: "#070817"
    surface-raised: "#13152a"
    ink: "#eeeffa"
    ink-soft: "#b1b5d1"
    proof: "#ff7b52"
  broadsheet:
    ground: "#fbf2ea"
    plate: "#fffdfb"
    ink: "#181615"
    ink-muted: "#574f48"
    rail: "#0e241b"
    solvency: "#0e5c3e"
    claret: "#9e2a2b"
    cobalt: "#2747d8"
    leader: "#d4c2b2"
    uv-ground: "#121626"
    uv-plate: "#191f35"
    uv-ink: "#f3f1ec"
  product:
    mt-ground: "#08090a"
    mt-gold: "#e9bd55"
    mt-cream: "#f6f1e4"
    dr-ground: "#0b0a14"
    dr-pink: "#ff4d9a"
    hub-ground: "#0b1f2a"
    hub-calm: "#8fd3e8"
    hub-held: "#ffb547"
```

## Typography

Display titles carry tight negative tracking and wide Mona Sans stretch (`125%`) paired with crisp `tabular-nums lining-nums` across every ledger cell, invoice amount, timestamp, trial balance, and domino counter. Body text stays at readable scale (`>= 17px` body / `14px` UI controls), while mobile and card labels maintain WCAG AA `>= 4.5:1` contrast without dimmed element-level `opacity` traps.

```yaml
typography:
  display:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: 64px
    fontWeight: 800
    lineHeight: 0.94
    letterSpacing: -0.035em
    fontVariation: '"wdth" 125'
  statement:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: 44px
    fontWeight: 800
    lineHeight: 0.96
    letterSpacing: -0.035em
    fontVariation: '"wdth" 125'
  tagline:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: 30px
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: -0.022em
    fontVariation: '"wdth" 114'
  eyebrow:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: 0.08em
    fontVariation: '"wdth" 110'
  body:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: 17px
    fontWeight: 450
    lineHeight: 1.5
    letterSpacing: 0em
  ledger-figure:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: 0em
    fontFeature: '"tnum" 1, "lnum" 1'
```

## Layout

Sticky sheets (`position: sticky`) ride over a unified desktop/mobile `1360px` container grid (`12` columns on desktop, single-column flow below `900px`). Every stacked sheet carries an explicit ascending `z-index`, GPU-isolated layer (`will-change: transform; transform: translateZ(0)`), and `visibility: hidden` when `[data-covered]` is active so covered layers never bleed through later Chromium compositor frames. On viewports `<= 760px`, navigation fits comfortably inside the dock without truncating `Principles`, the hero clears above `844px`, and sheet interiors reserve bottom clearance above the floating `.onward` dial.

```yaml
spacing:
  xs: 6px
  sm: 12px
  md: 18px
  lg: 28px
  xl: 44px
  gutter: 24px
  dock-clearance: 60px
  onward-clearance-mobile: 108px
```

## Elevation & Depth

Surfaces follow a Linear + Stripe two-stop hierarchy: sharp `1px` perimeter hairlines, top-edge inner specular rims (`inset 0 1px 0 rgb(255 255 255 / 0.14)` on dark surfaces / `rgb(255 255 255 / 0.72)` on frosted light glass), and directional drop shadows anchored to the sheet's ground color. Capitalcraft Books uses architectural broadsheet contrast—minimal `2px` card radius, `3px solid` top bar rules, `#d4c2b2` dotted dot-leaders, and `3px double` net totals—instead of puffy floating gradients.

## Shapes

```yaml
rounded:
  none: 0px
  ledger: 2px
  xs: 6px
  sm: 8px
  md: 15px
  lg: 20px
  sheet: 28px
  pill: 999px
```

## Motion & Micro-interaction

Interactions use crisp `cubic-bezier(0.23, 1, 0.32, 1)` deceleration (`--ease-out`) and subtle `:active { transform: scale(0.97); }` press compression (`160ms`). Interactive specimens (rosettes, domino swatches, Books mode tabs, copy-to-clipboard actions, UV lamp toggle) acknowledge hover, focus-visible, and selection state immediately, while dock light clips glide across chapters in `460ms`. Under `@media (prefers-reduced-motion: reduce)`, transitions remain exact `0s !important` with zero transition delay so synchronous layout measurement reads settled bounds immediately.

## Voice & Content Strategy

Write plain, verifiable, concrete British English without marketing inflation or emojis. Every claim links directly to live mechanisms in the page: playable dual-phone finances in Money Tycoon, real-time 10,000-domino GPU wave propagation in Domino Reactor, live stage/gate orchestration in Orchestration Hub, and deterministic whole-pence True Solvency / P&L provenance / Trial Balance / PseudonymVault AI explanation inside Capitalcraft Books (Mac, Windows & Self-Hosted Cloud + read-only Signal over SAP, Oracle & Odoo).

## Components

```yaml
components:
  dock:
    backgroundColor: "{colors.daylight.surface-raised}"
    textColor: "{colors.primary}"
    typography: "{typography.eyebrow}"
    rounded: "{rounded.pill}"
    padding: 3px
  editorial-muted:
    backgroundColor: "{colors.daylight.surface}"
    textColor: "{colors.daylight.ink-soft}"
    typography: "{typography.body}"
  sheet-name:
    backgroundColor: "{colors.daylight.surface}"
    textColor: "{colors.daylight.accent}"
  focus-ring-trigger:
    backgroundColor: "{colors.daylight.surface-raised}"
    textColor: "{colors.daylight.focus}"
    typography: "{typography.eyebrow}"
  footer-desk:
    backgroundColor: "{colors.daylight.desk}"
    textColor: "{colors.daylight.surface}"
    typography: "{typography.body}"
  uv-banner:
    backgroundColor: "{colors.uv.surface-raised}"
    textColor: "{colors.uv.ink}"
    typography: "{typography.eyebrow}"
    rounded: "{rounded.pill}"
  uv-proof-row:
    backgroundColor: "{colors.uv.surface}"
    textColor: "{colors.uv.proof}"
    typography: "{typography.body}"
  uv-muted-note:
    backgroundColor: "{colors.uv.surface}"
    textColor: "{colors.uv.ink-soft}"
    typography: "{typography.body}"
  broadsheet-sheet:
    backgroundColor: "{colors.broadsheet.ground}"
    textColor: "{colors.broadsheet.ink}"
    typography: "{typography.body}"
  broadsheet-card:
    backgroundColor: "{colors.broadsheet.plate}"
    textColor: "{colors.broadsheet.ink}"
    typography: "{typography.ledger-figure}"
    rounded: "{rounded.ledger}"
    padding: 0px
  broadsheet-rail:
    backgroundColor: "{colors.broadsheet.rail}"
    textColor: "{colors.broadsheet.plate}"
    typography: "{typography.eyebrow}"
  broadsheet-filter:
    backgroundColor: "{colors.broadsheet.ground}"
    textColor: "{colors.broadsheet.ink-muted}"
    typography: "{typography.eyebrow}"
    rounded: "{rounded.pill}"
  broadsheet-crumb:
    backgroundColor: "{colors.broadsheet.plate}"
    textColor: "{colors.broadsheet.cobalt}"
    typography: "{typography.eyebrow}"
  broadsheet-rule-leader:
    backgroundColor: "{colors.broadsheet.leader}"
    textColor: "{colors.broadsheet.ink}"
    typography: "{typography.ledger-figure}"
  broadsheet-solvency:
    backgroundColor: "{colors.broadsheet.ground}"
    textColor: "{colors.broadsheet.solvency}"
    typography: "{typography.ledger-figure}"
  broadsheet-claret:
    backgroundColor: "{colors.broadsheet.ground}"
    textColor: "{colors.broadsheet.claret}"
    typography: "{typography.ledger-figure}"
  broadsheet-uv-sheet:
    backgroundColor: "{colors.broadsheet.uv-ground}"
    textColor: "{colors.broadsheet.uv-ink}"
    typography: "{typography.body}"
  broadsheet-uv-card:
    backgroundColor: "{colors.broadsheet.uv-plate}"
    textColor: "{colors.broadsheet.uv-ink}"
    typography: "{typography.ledger-figure}"
  pill-button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.daylight.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: 50px
    padding: 0 24px
  mt-showcase:
    backgroundColor: "{colors.product.mt-ground}"
    textColor: "{colors.product.mt-cream}"
    typography: "{typography.tagline}"
  mt-tab-active:
    backgroundColor: "{colors.product.mt-ground}"
    textColor: "{colors.product.mt-gold}"
    typography: "{typography.tagline}"
  dr-showcase:
    backgroundColor: "{colors.product.dr-ground}"
    textColor: "{colors.product.dr-pink}"
    typography: "{typography.tagline}"
  hub-node-card:
    backgroundColor: "{colors.product.hub-ground}"
    textColor: "{colors.product.hub-calm}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: 16px
  hub-approve-armed:
    backgroundColor: "{colors.product.hub-held}"
    textColor: "{colors.primary}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
```

## Do's and Don'ts

- **Do** preserve every bespoke WebGL/Canvas/audio-free interactive specimen (`hero__plate`, `dr__canvas`, `hub__layer`, `mt__phone` / `mt__app`, SVG guilloche rosettes, `.onward` progress dial).
- **Do** preserve strict self-only CSP (`default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'`), avoiding inline scripts, inline `style="..."` attributes, external hosts, or emojis.
- **Do** keep `data-figure="income|cost|overheads|profit"` in `index.html` synchronized verbatim with `js/books.js` `statement()`.
- **Do not** dim interactive tabs or status badges via whole-element `opacity < 0.7` where text falls below `4.5:1` WCAG AA.
- **Do not** place arbitrary `transition-duration: 0.01ms` inside `@media (prefers-reduced-motion: reduce)` or split `sheet.js` dynamic class contracts.
