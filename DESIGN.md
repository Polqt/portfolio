# Design

A text index with product stories behind it.
The home page is restrained; each project article carries its own art direction.

## Home
- Text only: introduction, selected work, experience, writing, links.
- No images, cards, badges, header, footer, nav bar or dock. Links live in the sentences.
- Covers travel in a `<template>` per project row and load only for the hover preview, Quick Look or the phone sheet.

## Project articles (`src/pages/work/[slug].astro`, `content/projects/*.mdx`)
- One campaign cover per product (`src/components/Cover.astro`), then the story with real screens and diagrams. Where no honest capture exists (Mochi), show engine output and say so.
- Images that stop being readable on phones get a `narrow` variant (close-up crop or re-laid diagram) switched at 40rem.
- Spillway diagrams: `.excalidraw` sources and SVG exports live together in `src/assets/diagrams/spillway/`; they follow the theme.
- Claims come from the project's repository. Screenshots are real captures with sample data. No invented users or metrics.
- `/work` is a bento of the projects that have a cover, one large and four smaller, each cover at its own 3:2. Projects without a cover stay as text rows below it.

## Tokens (`src/styles/global.css`)
- Background `#fdfcfa` / `#121110`, ink `#171614` / `#ece9e3`, muted `#6f6a62` / `#99948b`. No accent colour outside project artwork.
- Theme: `color-scheme` + `light-dark()`. `data-theme` on `<html>` overrides; saved in `localStorage.theme`, applied before first paint.
- Type: system sans for the site, Geist Mono for code and dates; cover artwork may set its own face (Georgia for Wobbl). Muted is for metadata, not body text.
- Layout: `--measure` 32rem reading column, `--wide` 60rem.

## Status
Shape plus text, never colour alone: filled dot = shipped, half dot = in progress, dashed ring = experiment.

## Motion and interaction
- `--ease: cubic-bezier(0.23, 1, 0.32, 1)`, UI under 300ms, transform and opacity.
- Discoveries, not features: pointer lens, hover preview, Quick Look (Space or context menu), command menu, the phone sheet, and "200 milliseconds" in the bio, which answers late and then on time.
- One cover, one object: the hover preview grows into the story's cover, and shrinks back on return.
- Touch has no hover, so a tap on a project row (also on a laptop with a touch screen) opens Quick Look as a bottom sheet: drag or flick down, Escape, or tap above to close.
- The command menu opens and moves without animation. Section headings show only for the full list; a search is one filtered list.
- Scroll stories (`src/scripts/story.ts`, `.scrolly`; `RequestStory.astro` for Spillway, `SessionStory.astro` for Tallyo): the page scrolls normally and a sticky drawing shows the step being read. Reversible, finished without script, no pinning library. Only where a sequence needs explaining.
- The ghost pointer is one recurring character, labelled `agent`, and lives only inside demos.
- Light (`[data-light]`) is white, never a hue, and falls only on artwork: bento cells and story covers. It follows a mouse and is off for touch, keyboard and reduced motion.
- The story tagline arrives word by word once, on load. Nothing else on the site reveals text.
- One orbit, on Spillway, because three APIs really do share one address. It turns once in 48s, pauses under the pointer and has a "Hold still" switch.
- Every story ends on "Next side quest".
- Pointer effects only under `(hover: hover) and (pointer: fine)`. Keyboard actions do not animate.
- Reduced motion, contrast and transparency preferences are honoured.

## Ported components (`src/components/ui/`)
- Taken from Magic UI and Motion Primitives (both MIT) and ported to Astro and CSS, so the site ships no React, Tailwind or animation library. Notices are in `LICENSES.md` beside them.
- Port only what explains or presents real work. Keep the source name and list what changed in the file's header.
