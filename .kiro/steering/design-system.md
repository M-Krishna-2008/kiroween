---
inclusion: always
---

# Design system

Verified against `src/index.css` and the section CSS files. All styling is plain CSS.

## Colour tokens (`:root` in `src/index.css`)
| Token | Value | Use |
|---|---|---|
| `--void` | `#090909` | Page background, deepest layer |
| `--ink` | `#191216` | Skip link, 404 taunt bubbles, About fallback card. Pumpkin cutouts fade into this colour. |
| `--oxblood` | `#3B101C` | Dark red grades and washes |
| `--wine` | `#741C32` | Borders, secondary red |
| `--rose` | `#C2A3A7` | Secondary text, focus rings on custom controls |
| `--blood` | `#A10F1F` | Primary red: gradient starts, hover and active borders |
| `--blood-glow` | `#E0182D` | Glows, highlights, active states |
| `--text` | `#EFE4E6` | Body text, default focus outline |

Other `:root` values: `--w-main: 400`, `--coffin-clip` (hexagon `clip-path` that matches the coffin art), `--in-oklab` (empty, or `in oklab` when supported, used inside gradients).

Alpha variants are written as `rgba()` with the same RGB as the token. `--oxblood` has no `var(--oxblood)` references, only `rgba(59, 16, 28, a)`.

## Typography
- `--f-main` is `'Kiroween Text'` (Metal Mania, weight 400) with `system-ui, sans-serif`. Use it for all text.
- `--f-brand` is `'Kiroween Display'` (Needleteeth). Use it only for the "Kiroween" wordmark, through the `.wordmark` class: navbar logo, hero title, footer wordmark, 404 home link.
- Navbar link labels use `--f-main`. `NAV_LABEL_FONT` in `Navbar.tsx` can switch them to `--f-brand`. Keep it on `'main'`.
- Fonts are self-hosted from `public/fonts/` (woff2 with ttf fallback, `font-display: swap`). `index.html` preloads both woff2 files.
- Canvas text (arcade score popups) uses `"Kiroween Text"`.

## Shared `<Button>` (`src/components/Button.tsx`)
- Props: `size="sm" | "md" | "lg"` (default `md`), `href` (renders `<a>`) or none (renders `<button>`), `disabled`, `className`.
- Look: a 3-slice skull-and-cat banner. `.btn::before` uses `border-image` with `public/img/button-frame.webp` (slice `0 21.35% 0 29.96%`). Height comes from `--h`: sm 56px, md 76px, lg 104px (84px at max-width 640px).
- `href` values that start with `#` scroll with `scrollToSectionById`, which accounts for the navbar height and reduced motion.
- Hover lift and scale apply only with `prefers-reduced-motion: no-preference`. A `forced-colors` fallback drops the banner image.
- Use sizes consistently: `lg` for the main CTA of a screen (hero CTA, registration submit, 404 "Back home"), `md` for section CTAs (About, Dates deadline card, registration success), `sm` for chrome (navbar CTA, footer 404 button, hero "Skip intro").
- Do not build new banner-style buttons. Reuse `<Button>`. Plain `<button>` elements are for game controls, chips, segmented controls and the coffin cards.

### Navbar CTA exception
The navbar "Register" CTA is a `<Button size="sm" className="nav-cta-btn">`. `Navbar.css` overrides its height so it scales with the capsule: `--h: clamp(42px, nav-h * 0.67, 56px)`, `clamp(40px, nav-h * 0.55, 48px)` at max-width 1024px, and `44px` at max-width 820px.

## Focus and accessibility
- Global focus ring: `2px solid var(--text)`, offset 3px. Buttons and navbar controls use `var(--rose)`.
- `.visually-hidden` and `.skip-link` utilities live in `index.css`.
- CSS ships `forced-colors: active` fallbacks in each section file. Keep adding them for new components.

## As-built exceptions (do not copy into new work)
- The security monitor (`.monitor-id`, `.monitor-status`, `.monitor-nosignal span`, `.monitor-hud`, `.monitor-cam-btn` in `Footer.css`) uses a system monospace stack for the terminal look.
- About 120 literal hex colours sit outside the tokens (Footer 42, Registration 25, Navbar 19, Hero 15, Rules 15, NotFound 3, Dates 1). Examples: pure `#000` for blackout seams, ember orange `#ff7a18`, navbar capsule reds and bone greys. New colours should use a token first.
