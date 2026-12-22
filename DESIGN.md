# Design

Warm monochrome. One ink on one paper, three greys, no accent colour.

## Tokens (`src/styles/global.css`)
- Paper `#f5f2ec` / `#141210`, ink `#1b1916` / `#ece7df`, muted `#625d54` / `#a39d92`, line `#dcd7cc` / `#2c2925`.
- Theme: `color-scheme` + `light-dark()`. `data-theme` on `<html>` overrides; saved in `localStorage.theme`, applied before first paint.
- Type: Geist and Geist Mono, self-hosted. Display tracking is negative, small text is near zero.
- Layout: 40rem reading column, 56rem wide column.

## Status
Shape plus text, never colour alone: filled dot = shipped, half dot = in progress, dashed ring = experiment.

## Motion
- Ease `cubic-bezier(0.23, 1, 0.32, 1)`, UI under 300ms, transform/opacity/clip-path only.
- `:active` scales to 0.97-0.98. Hover effects only under `(hover: hover) and (pointer: fine)`.
- Keyboard-initiated actions (command menu) do not animate.
- Reduced motion, contrast and transparency preferences are honoured.

## Rules
- No tech badges, stats widgets or decorative imagery. Screenshots are real product captures.
- Client JS: one inline script (menu, theme); `/lab` adds one of its own.
