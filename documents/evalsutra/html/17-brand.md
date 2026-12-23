# Brand

EvalSutra AI uses the Drive amber brand kit v1.0. Paper `#FDF9EF`, ink `#1D1608`, ochre `#8A5300`.

## Idea

A big E (Eval). A dotted thread (the sutra) runs from the middle arm to three rising score bars. The thread stays joined: every score comes from a test you can see. Same family as the other Sutra marks. Own colour: amber.

## Logos

- Light lockup: `assets/brand/svg/logo-horizontal-light.svg`
- Dark lockup: `assets/brand/svg/logo-horizontal-dark.svg`
- Mark: `assets/brand/svg/logo-mark.svg`
- Small drawing under 24 px: `assets/brand/svg/favicon.svg`
- Kit zip: `assets/evalsutra-brand-kit.zip`

Header logo is inline SVG. Light lockup on Light and on the Mix reading area. Dark lockup on Dark and on the Mix header. Width 150 px on a phone, 180 px on a desktop. Alt text: EvalSutra AI. The logo stays visible with JavaScript off.

## Sizes

Mark is shown at 16, 32, 64 and 256 px. Under 24 px the small drawing is only the big E: no seam, no thread, no bars.

## Colours

| Token | Hex | Contrast |
|---|---|---|
| Eval Ochre | `#8A5300` | white on Ochre 6.33:1; Ochre on Paper 6.02:1 |
| Thread Amber | `#B56C00` | white on Amber 4.11:1; large graphics only |
| Score Cream | `#FFE6A3` | Cream on Deep 15.51:1 |
| Glow | `#FFC94D` | Glow on Deep 12.44:1 |
| Ink | `#1D1608` | Ink on Paper 17.06:1 |
| Paper | `#FDF9EF` | light background |
| Deep | `#150F05` | dark background, Mix header |
| Fog | `#F8F0DD` | Fog on Deep 16.78:1 |

Never use Ochre text on Deep (3.01:1); use Glow. Severity colours stay separate from the logo.

## Geometry

Frame 64x64, radius 15, gradient 135 degrees `#8A5300` to `#B56C00`. Seam inset 4.5. E path `M24 15 H14 V49 H24 M14 32 H26`. Thread `M30.5 32 H34.2`. Bars rise at x 38, 44.5 and 51. Small drawing E path `M44 17 H20 V47 H44 M20 32 H40`.

## Wordmark

Eval Inter Bold 700. Sutra Inter Regular 400. AI Inter SemiBold. Text is outlines in every SVG. Write EvalSutra AI in text, never Evalsutra or EVALSUTRA.

## Themes

Pages support Auto, Light, Dark, and Mix. Mix keeps a paper reading area and a deep header. Choice is saved in `localStorage` inside try/catch. Auto follows the device.

## Usage

- Keep clear space of one quarter of the mark height.
- Minimum mark 16 px. Horizontal logo 96 px wide.
- Allowed on Paper, white, Ink, Deep and Ochre (white version).
- Do not rotate, stretch, recolour, break the thread, move the bars, or remove the seam except on the small drawing.
- Forks should use their own name and logo.
- Amber `#B56C00` is for large graphics, not body text.

## Downloads

SVG, PNG, JPEG, ICO and tokens live in `assets/brand/` (67 files from the Drive kit). Download the zip: [evalsutra-brand-kit.zip](assets/evalsutra-brand-kit.zip). Social preview: `assets/brand/png/github-social-preview-1280x640.png`. Share card: `assets/brand/png/social-card-1200x630.png`. Pages ships `site.webmanifest` with 192 and 512 icons. Live kit page: `/brand/`.

Honest limits: exact on the 64 grid and at 16/32/48/64 px; no hand kerning; small drawing is simplified by design; no trademark search was done.
