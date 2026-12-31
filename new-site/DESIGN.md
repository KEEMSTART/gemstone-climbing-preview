# Design

The site is built from the gym itself: gray textured wall panels, the royal blue floor, lime trim, and the holds.

## Colors
Wall `#c5c9cc`, light panel `#e8eaec`, blue panel `#1d4fc4`, floor `#173a9c`, charcoal `#2f323a`, lime trim `#86c417`, ink `#15171c`.
Hold colors: yellow `#ffc20e`, orange `#ff6a3a`, pink `#ff6fa9`, purple `#5f3aa8`, white `#f7f5ee`.
Each page follows one hold color, like a route on the wall. It is set by the `r-…` class on `<body>`.

## Type
Dela Gothic One for headlines, prices and names. Atkinson Hyperlegible Next for everything else; it was made for low-vision readers. Both are in `assets/fonts`.

## Parts
- Panels (`.p` plus `p-light`, `p-wall`, `p-blue`, `p-char`, `p-route`), joined by lime seams (`.seam`).
- Buttons (`.btn`) are bolted-on holds. The bolt turns on hover and press.
- Holds are rendered images in `assets/holds`. They mark things; they never stand in for words.
- One rope runs down every page to the belayer in the footer.

## Motion
Ease-out `cubic-bezier(.23,1,.32,1)`. Presses 160ms, menus and FAQs about 240–340ms. Holds bolt on once per section. Signature moments: the climbable wall (home), the headlamp (community), the gift card tilt, the burst of holds (parties). Everything has a reduced-motion version, and every page works with JavaScript off.

## Avoid
Purple gradients, rows of identical icon cards, small labels above headings, glow, centered body text.
