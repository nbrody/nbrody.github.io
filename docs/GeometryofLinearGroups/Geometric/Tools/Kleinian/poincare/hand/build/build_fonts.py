#!/usr/bin/env python3
"""Turn strokes.json (sample-strokes.cjs) into the Nic Hand web fonts.

    python build_fonts.py strokes.json <vendor/mathjax/…/woff-v2> <out dir>      needs: fonttools brotli shapely

NicHand-*.woff2   the text faces. Three samples of every glyph, rotated by `calt`.
NicTeX-*.woff2    the same ink fitted to the boxes of MathJax's own fonts, so that MathJax's
                  layout (which hard-codes its metrics) stays correct. Alternates are ss01/ss02.
"""
import json, sys
from pathlib import Path
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from shapely.geometry import LineString, Point
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

EM, UNIT = 1000, 480            # font units per em, and per letter unit (the x-height)
BEARING, SPACE = 50, 380
TEXT = {'Regular': (400, 66), 'Bold': (700, 100)}        # weight, pen width
variants = json.loads(Path(sys.argv[1]).read_text())
mathjax, out = Path(sys.argv[2]), Path(sys.argv[3])


def smooth(s):
    for _ in range(2):          # Chaikin: the short hand-made strokes need it, the model's lose nothing
        if 2 < len(s) < 30:
            s = [s[0]] + [q for a, b in zip(s, s[1:]) for q in
                          ((.75*a[0]+.25*b[0], .75*a[1]+.25*b[1]), (.25*a[0]+.75*b[0], .25*a[1]+.75*b[1]))] + [s[-1]]
    return s


def outline(strokes, pen_width):
    """Strokes in font units (y up) to a glyph."""
    shapes = []
    for s in strokes:
        s = smooth(s)
        x0, y0, x1, y1 = box([s])
        if max(x1 - x0, y1 - y0) < 60:      # a dot: press harder, or decimal points vanish at 13px
            shapes.append(Point((x0 + x1)/2, (y0 + y1)/2).buffer(pen_width, quad_segs=5))
        else:
            shapes.append(LineString(s).buffer(pen_width/2, quad_segs=5))
    shape = unary_union(shapes).simplify(1.6)
    pen = TTGlyphPen(None)
    for poly in getattr(shape, 'geoms', [shape]):
        poly = orient(poly, -1)
        for ring in (poly.exterior, *poly.interiors):
            pts = [(round(x), round(y)) for x, y in ring.coords[:-1]]
            pen.moveTo(pts[0])
            for p in pts[1:]:
                pen.lineTo(p)
            pen.closePath()
    return pen.glyph()


def up(strokes, k=UNIT):
    return [[(x*k, -y*k) for x, y in s] for s in strokes]


def box(strokes):
    xs, ys = zip(*(p for s in strokes for p in s))
    return min(xs), min(ys), max(xs), max(ys)


def save(name, family, weight, glyphs, cmap, metrics, features, ascent=900, descent=-300):
    order = ['.notdef', *[g for g in glyphs if g != '.notdef']]
    empty = TTGlyphPen(None).glyph()
    fb = FontBuilder(EM, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf({g: glyphs.get(g, empty) for g in order})
    glyf = fb.font['glyf']
    fb.setupHorizontalMetrics({g: (metrics.get(g, 500), getattr(glyf[g], 'xMin', 0) or 0) for g in order})
    fb.setupHorizontalHeader(ascent=ascent, descent=descent)
    fb.setupNameTable({'familyName': family, 'styleName': 'Regular' if weight == 400 else 'Bold'})
    fb.setupOS2(sTypoAscender=ascent, sTypoDescender=descent, usWinAscent=1100, usWinDescent=500,
                usWeightClass=weight, sxHeight=UNIT, sCapHeight=int(1.8*UNIT))
    fb.setupPost()
    addOpenTypeFeaturesFromString(fb.font, features)
    fb.font.flavor = 'woff2'
    fb.save(out/name)
    print(name, len(cmap), 'chars', (out/name).stat().st_size//1024, 'KB')


def classes(names):
    return '\n'.join(f'@v{v} = [{" ".join(n + (f".{v}" if v else "") for n in names)}];' for v in range(len(variants)))


STYLISTIC = 'feature ss01 { sub @v0 by @v1; } ss01;\nfeature ss02 { sub @v0 by @v2; } ss02;\n'
for style, (weight, pen_width) in TEXT.items():
    glyphs, cmap, metrics = {'space': TTGlyphPen(None).glyph()}, {32: 'space', 160: 'space'}, {'space': SPACE}
    names = []
    for ch in variants[0]:
        if ch == '\ue000':             # the radical for running text; see sample-strokes.cjs
            continue
        base = f'u{ord(ch):04X}'
        names.append(base)
        cmap[ord(ch)] = base
        for v, chars in enumerate(variants):
            name, s = base + (f'.{v}' if v else ''), up(chars['\ue000' if ch == '√' else ch])
            combining = ch == '\u0304'
            s = s if combining else [[(x + BEARING, y) for x, y in t] for t in s]
            glyphs[name] = outline(s, pen_width)
            metrics[name] = 0 if combining else round(box(s)[2] + BEARING)
    calt = "feature calt {\n sub @v0 @v0' by @v1;\n sub @v1 @v0' by @v2;\n} calt;\n"
    save(f'NicHand-{style}.woff2', 'Nic Hand', weight, glyphs, cmap, metrics, classes(names) + STYLISTIC + calt)

DELIMITERS = set('()[]{}|∣∥/\\√⟨⟩')
FACES = {'Main': 'Main-Regular', 'Bold': 'Main-Bold', 'Italic': 'Math-Italic', 'AMS': 'AMS-Regular',
         **{f'Size{i}': f'Size{i}-Regular' for i in range(1, 5)}}
BLACKBOARD = dict(zip('RZQNCH', 'ℝℤℚℕℂℍ'))
for face, source in FACES.items():
    tex = TTFont(mathjax/f'MathJax_{source}.woff')
    glyph_set, k = tex.getGlyphSet(), EM/tex['head'].unitsPerEm
    glyphs, cmap, metrics, names = {}, {}, {}, []
    for code, tex_name in tex.getBestCmap().items():
        ch = chr(code)
        if face == 'AMS':
            ch = BLACKBOARD.get(ch, ch if not ch.isascii() else None)
        if ch not in variants[0]:
            continue
        pen = BoundsPen(glyph_set)
        glyph_set[tex_name].draw(pen)
        if not pen.bounds:
            continue
        x0, y0, x1, y1 = (c*k for c in pen.bounds)
        advance = glyph_set[tex_name].width*k
        base = f'u{code:04X}'
        names.append(base)
        cmap[code] = base
        for v, chars in enumerate(variants):
            s = up(chars[ch], 455)
            a0, b0, a1, b1 = box(s)
            w, h = max(a1 - a0, 1), max(b1 - b0, 1)
            if face.startswith('Size') or ch in DELIMITERS:
                if ch in DELIMITERS:                        # stretch to the delimiter MathJax chose
                    kx, ky = max(x1 - x0 - 40, 20)/w if w > 25 else 1, (y1 - y0 - 40)/h
                else:
                    kx = ky = min((x1 - x0)/w, (y1 - y0)/h)
            elif ch.isalnum() or 0x370 <= ord(ch) < 0x400 or ch in ".,:;!?'":
                ky = {'d': .8, 'u': .88}.get('d' if ch.isdigit() else 'u' if ch.isupper() else '', 1)    # his capitals are taller than TeX's
                kx = min(ky, max(advance - 40, 60)/w)
            elif h < .25*w or y1 - y0 < 120:                # dashes and dots
                kx = ky = min(1.2, max(x1 - x0, 60)/w)
            else:
                kx = ky = min((x1 - x0)*1.05/w, (y1 - y0)*1.15/h)
            letter = (ch.isalnum() or 0x370 <= ord(ch) < 0x400 or ch in ".,:;!?'") and not face.startswith('Size')
            cx = advance/2 if not (face.startswith('Size') or ch in DELIMITERS) else (x0 + x1)/2
            dy = 0 if letter else (y0 + y1)/2 - ky*(b0 + b1)/2
            s = [[(cx + kx*(x - (a0 + a1)/2), dy + ky*y) for x, y in t] for t in s]
            name = base + (f'.{v}' if v else '')
            glyphs[name] = outline(s, 88 if face == 'Bold' else 60)
            metrics[name] = round(advance)
    save(f'NicTeX-{face}.woff2', f'Nic TeX {face}', 400, glyphs, cmap, metrics, classes(names) + STYLISTIC)
