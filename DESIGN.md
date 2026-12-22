# Design

A text index with product stories behind it.
The home page is restrained; each project article carries its own art direction.

## Home
- Text only: introduction, selected work, experience, writing, links.
- No images, cards, badges, header, footer, nav bar or dock. Links live in the sentences.
- Covers travel in a `<template>` per project row and load only for the hover preview or Quick Look.

## Project articles (`src/pages/work/[slug].astro`, `content/projects/*.mdx`)
- One campaign cover per product (`src/components/Cover.astro`), then the story with real screens and diagrams. Where no honest capture exists (Mochi), show engine output and say so.
- Images that stop being readable on phones get a `narrow` variant (close-up crop or re-laid diagram) switched at 40rem.
- Spillway diagrams: `.excalidraw` sources and SVG exports live together in `src/assets/diagrams/spillway/`; they follow the theme.
- Claims come from the project's repository. Screenshots are real captures with sample data. No invented users or metrics.

## Tokens (`src/styles/global.css`)
- Background `#fdfcfa` / `#121110`, ink `#171614` / `#ece9e3`, muted `#6f6a62` / `#99948b`. No accent colour outside project artwork.
- Theme: `color-scheme` + `light-dark()`. `data-theme` on `<html>` overrides; saved in `localStorage.theme`, applied before first paint.
- Type: system sans for the site, Geist Mono for code and dates; cover artwork may set its own face (Georgia for Wobbl). Muted is for metadata, not body text.
- Layout: `--measure` 32rem reading column, `--wide` 60rem.

## Status
Shape plus text, never colour alone: filled dot = shipped, half dot = in progress, dashed ring = experiment.

## Motion and interaction
- `--ease: cubic-bezier(0.23, 1, 0.32, 1)`, UI under 300ms, transform and opacity.
- Discoveries, not features: pointer lens, hover preview, Quick Look (Space or context menu), command menu.
- Pointer effects only under `(hover: hover) and (pointer: fine)`. Keyboard actions do not animate.
- Reduced motion, contrast and transparency preferences are honoured.
