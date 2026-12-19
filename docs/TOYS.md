# Toy art guide

128 capsule toys, 16 per series, all drawn in code as SVG fragments. `game/js/toys/sushi.js` is the reference
series: read it before drawing. `node tools/toysheet.mjs <series>` renders `build/toys-<series>.png`; look at it
after every change (big, small on dark, HOLO, silhouette). A toy is done when it reads at 32 px.

## The look: vinyl capsule toys, anime sticker style
- A 100x100 box. The figure fills about x 14..86, y 18..92, and stands on `ground()` (shadow at y 92.5).
- Thick ink outline on every part: `o()` (3.2 wide, color `INK`). Smaller details may use `o(2)` to `o(2.6)`.
- Flat colors with one cel-shaded rim: use `cel(shape, fill)` for every main part. No gradients, no blur, no filters.
- A white `gloss()` streak on shiny things. `sparkle()` twinkles only on UR and SECRET toys.
- A face on everything, even food and machines: `face(cx, cy, { eye, mouth, gap })`. Big sparkly anime eyes,
  small mouth, pink blush. Give each toy its own mood (eye styles: sparkle, dot, happy, sleepy, wink, angry, star, cross, wide, one).
- Saturated candy colors. Each toy needs its own silhouette or color so two toys never look the same at 32 px.

## One base figure per series
Real capsule lines reuse one body with different costumes. Write the base once (like `neko()` in sushi.js),
then make every toy a variation: costume, color, accessory, expression. Keep the base about the same size and
position in all 16, so the set looks like one product line.

## Rarity should show
- N (5): simple, plain colors. R (4): one extra accessory or a bolder pattern.
- SR (3): a clear prop or costume. SSR (2): the most detailed regular designs, a real "wow" costume.
- UR (1): gold or jewel colors, a crown or aura, 2 or 3 outlined sparkles.
- SECRET (1): the showpiece. A glow or rays behind it (a low-opacity circle is fine), extra sparkles, something
  no other toy in the series has. It must still read as the same product line. Its silhouette is shown to players
  as a teaser, so give it a distinctive outline.

## Rules
- Only `toykit.js` helpers and plain SVG (path, ellipse, circle, rect, polygon, line, g, clipPath). No `<text>`, no `<image>`,
  no external references, no `<style>`, no ids that are not from `uid()` (the same SVG is inlined many times in one page).
- `cel()` and `inside()` take ONE self-closed element without fill or stroke (`<path d="..."/>`). They add the clip id themselves.
- No real brands, logos, or characters from existing games, anime or toys. These are original designs.
- Keep each file under about 250 lines: share parts through small helper functions.
- Do not edit `toykit.js` or `toyart.js` (other series are drawn against them at the same time). If the kit lacks
  something, write a local helper in your series file.
- Keep the export shape: `export default { <toy_id>: () => string, ... }` with exactly the 16 ids of the series in `data.js`.
