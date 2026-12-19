#!/usr/bin/env python3
"""Subsets the two Japanese fonts to the characters the game really uses.

The full fonts (art_sources/fonts, 2 MB each) hold thousands of kanji. This keeps ASCII, Latin-1, common
punctuation, all hiragana and katakana, plus every other character found in game/ (html, css, js), and
writes small .woff2 files to game/assets/fonts.

Run after adding Japanese text:  python3 tools/fonts.py        (needs: pip install fonttools brotli)
Check only (used by verify.sh):  python3 tools/fonts.py --check
"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = {"DelaGothicOne-Regular": "DelaGothicOne", "DotGothic16-Regular": "DotGothic16"}
USED = ROOT / "game/assets/fonts/glyphs.txt"

def wanted():
    chars = set(chr(c) for c in range(0x20, 0x7F)) | set(chr(c) for c in range(0xA0, 0x100))
    chars |= set(chr(c) for c in range(0x3040, 0x3100))  # hiragana + katakana
    chars |= set("、。「」『』・ー〜！？％＋×÷…→←↑↓★☆♪♥●○◎▲▼■□◆◇※〒¥￥–—‘’“”•∞✓✕")
    for path in list((ROOT / "game").rglob("*.html")) + list((ROOT / "game").rglob("*.css")) + list((ROOT / "game").rglob("*.js")) + [ROOT / "tools/cover.html"]:
        if path.exists():
            chars |= set(c for c in path.read_text(encoding="utf-8") if ord(c) > 0x7F and not c.isspace())
    return chars

def respace(font):
    """DotGothic16 sets every Latin character in the same half-width cell, so thin letters float in wide gaps
    ("fi l l s"). This gives the narrow letters and punctuation marks a cell of their own width, and a narrower
    word space. Digits keep their cell, so numbers that change do not jiggle."""
    px = font["head"].unitsPerEm / 16  # the font is drawn on a 16-pixel grid
    cmap, glyf, hmtx = font.getBestCmap(), font["glyf"], font["hmtx"]
    side = round(0.72 * px)
    for code in range(0x21, 0x7F):
        name = cmap.get(code)
        if not name or chr(code).isdigit():
            continue
        g = glyf[name]
        if g.isComposite() or g.numberOfContours <= 0:
            continue
        width = g.xMax - g.xMin
        if width >= 5.6 * px:
            continue
        g.coordinates.translate((side - g.xMin, 0))
        g.recalcBounds(glyf)
        hmtx[name] = (width + 2 * side, side)
    if cmap.get(0x20):
        hmtx[cmap[0x20]] = (round(5 * px), 0)
    font["post"].isFixedPitch = 0


def main():
    chars = wanted()
    text = "".join(sorted(chars))
    if "--check" in sys.argv:
        have = set(USED.read_text(encoding="utf-8")) if USED.exists() else set()
        missing = sorted(c for c in chars if c not in have)
        if missing:
            print("fonts: characters used in game/ but not in the subset fonts: " + "".join(missing))
            print("run: python3 tools/fonts.py")
            sys.exit(1)
        print(f"fonts: ok ({len(have)} characters in the subset)")
        return
    from fontTools import subset
    from fontTools.ttLib import TTFont
    for src, out in FONTS.items():
        font = TTFont(ROOT / f"art_sources/fonts/{src}.ttf")
        cmap = font.getBestCmap()
        opts = subset.Options()
        opts.flavor = "woff2"
        opts.layout_features = ["*"]
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=[ord(c) for c in chars if ord(c) in cmap])
        sub.subset(font)
        if out == "DotGothic16":
            respace(font)
        dest = ROOT / f"game/assets/fonts/{out}.woff2"
        font.flavor = "woff2"
        font.save(dest)
        lacking = "".join(sorted(c for c in chars if ord(c) not in cmap and ord(c) > 0xFF))
        print(f"{dest.name}: {dest.stat().st_size // 1024} KB" + (f"  (not in this font: {lacking})" if lacking else ""))
    USED.write_text(text, encoding="utf-8")

if __name__ == "__main__":
    main()
