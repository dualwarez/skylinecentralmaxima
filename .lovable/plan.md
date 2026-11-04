# Central Maxima — Cinematic Web Presentation

A premium, web-based presentation of the Central Maxima brochure (Shil–Mumbra | Residential & Retail), replacing the flat PPTX with a living, animated experience — plus one-click PDF and PPTX downloads.

## Experience (at `/`)

Cinematic 1920×1080 slide deck, scaled to fit any screen, with:

- **Rich slide transitions** — crossfade + slow zoom between slides, staggered text reveals, Ken Burns drift on photos, light "shine" sweeps across the tower renders, gold particle/gradient accents.
- **Navigation** — arrow keys, swipe on touch, on-screen arrows, slide counter, thin progress bar, dot strip.
- **Fullscreen present mode** — Present button / F5, black surround, keyboard navigation, auto-hiding cursor; syncs slide number to the URL (`?slide=N`) so refresh keeps the slide.
- **Grid overview** — thumbnail strip (G key) to jump to any slide.
- **Auto-advance option** — a play/pause control that advances slides like a film, with per-slide timing.

## Slide list (11 slides)

1. **Cover** — full-bleed tower render, animated title "CENTRAL MAXIMA — Live the Upgrade", Shil–Mumbra | Residential & Retail.
2. **One address. Multiple possibilities.** — 2 towers, 1 & 2 BHK, retail, jodi-flat options as animated stat blocks.
3. **At the Shil–Thane crossroads** — travel-time rows (Kalyan–Shilphata Rd 1 min, Diva Jn 12 min, Mahape 18 min, Airoli 22 min) with animated counters + Metro Line 12 corridor note.
4. **The homes** — Efficient 1BHK vs Spacious 2BHK feature cards with interior photography.
5. **1BHK floor plan** — unit plan from the brochure with dimensions.
6. **2BHK floor plans** — two unit plans with dimensions.
7. **A better rhythm to everyday life** — amenity gallery (gym, kids play, landscaped garden, gazebo, jogging track) with parallax photos.
8. **A place for business to be seen** — street-level commercial render, 25ft+60ft meter road positioning, professional services.
9. **Maximum Growth. Invest in the future.** — investment angle, Grade A destination, RERA approved badge.
10. **Gallery** — additional renders/interiors in a cinematic mosaic.
11. **Make your next move Central** — closing slide, address (Shilphata, Navi Mumbai), RERA status, disclaimer.

## Imagery (mix of both)

- Extract the actual tower renders, amenity photos, interiors, floor plans and cover art from the uploaded PPTX (`/ppt/media`) and PDF (`pdfimages`); pick the best-res versions.
- Upload them via `lovable-assets` and reference the CDN pointers in the slides.
- Generate 2–3 new cinematic images (golden-hour hero shot, dusk closing shot) matching the burgundy/gold brand for the cover and closing.
- Use the brand palette throughout: burgundy `#6E2639`, cream `#FCFBF8`, gold `#C9A06A`; serif display headings (Cormorant/Playfair via link tag) paired with a clean sans body.

## Downloads

- **PDF** — a print route (`/?print`) rendering every slide stacked at 1920×1080 with `@page` rules; "Download PDF" button opens it and calls print. User saves as PDF from the browser dialog.
- **PPTX** — a "Download PPTX" button that builds the deck client-side with pptxgenjs from the same slide data (matching backgrounds, text, stat blocks, images), then post-processes the file to inject a **fade transition on every slide** so it plays smoothly in PowerPoint. Delivered via the standard download flow (share sheet on iOS).

## Technical notes

- TanStack Start single-page app; no backend/database needed — everything is client-side.
- Slide scaling via the fixed 1920×1080 wrapper + `transform: scale()`; absolute-centered, overflow-hidden container.
- All images loaded through lovable-assets CDN pointers; floor-plan and render assets exported at full resolution from the source files.
- Head metadata on `/` gets a real title/description/OG set for Central Maxima.
- No real-time content; static brochure data — no Lovable Cloud required.

## Verification

- Render the print route to PDF and inspect every page image for layout breaks, clipped text and wrong colors.
- Generate the PPTX, validate it with the office validator, and render it to images to confirm the design carried over.
- Playwright pass: navigate slides by keyboard and swipe, confirm transitions, present mode, grid view and both download buttons produce non-empty files.
