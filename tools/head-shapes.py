"""Takes the heads of Noto Color Emoji apart and writes them to src/client/art/head-shapes.js.

Run it again only to add a haircut, a beard or an expression: pip install fonttools uharfbuzz && python tools/head-shapes.py
Shapes keep the units of the font, with y upwards. Every head is moved and scaled so that its face lies where the face of a man does.
"""
import json
from pathlib import Path

import uharfbuzz
from fontTools.misc.transform import Identity, Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONT_FILE = ROOT / 'fonts' / 'Noto-COLRv1.ttf'
TARGET = ROOT / 'src' / 'client' / 'art' / 'head-shapes.js'

font = TTFont(FONT_FILE)
glyphs = font.getGlyphSet()
table = font['COLR'].table
paints = table.LayerList.Paint
bases = {record.BaseGlyph: record.Paint for record in table.BaseGlyphList.BaseGlyphPaintRecord}
palette = font['CPAL'].palettes[0]
shaper = uharfbuzz.Font(uharfbuzz.Face(FONT_FILE.read_bytes()))

HAIR = {'#543930': 'hair', '#6d4c41': 'hairLight', '#9e9e9e': 'hair', '#e0e0e0': 'hairLight', '#e7e7e7': 'hair', '#bdbdbd': 'hairDark',
        '#ffe13b': 'hair', '#ffee58': 'hairLight', '#ffffff': 'hairLight', '#f5f5f5': 'hair', '#faf9f8': 'hairLight', '#ebeae6': 'hair',
        '#000000': 'hair', '#424242': 'hairLight', '#b0b0b0': 'hairDark'}
SKIN = {'#ffca28': 'skin', '#e59600': 'skinShade'}
BROW = {'#6d4c41': 'brow', '#422b0d': 'brow', '#3f2c13': 'brow'}
MOUTH = {'#795548': 'line', '#422b0d': 'line', '#35220b': 'line'}
OPEN_MOUTH = {'#422b0d': 'depth', '#ed7770': 'tongue', '#ffffff': 'white', '#937464': 'depth'}
PLEADING = {'#ffffff': 'white', '#422b0d': 'wideEye'}
EYE = {'#404040': 'eye'}

MAN = '👨'
FACE_LAYER = {MAN: 1, '👩': 1, '🧑': 8, '👦': 1, '👧': 7, '🧒': 5, '👵': 1, '👴': 2, '👨‍🦱': 3, '👩‍🦱': 3, '🧛‍♂️': 6, '🧝‍♂️': 17, '👱‍♀️': 4}
# Faces that are partly covered, so that their place can't be measured: the scale, then how far to move.
PLACED = {'🎅': (1.3, -192, -262), '🧙‍♂️': (1.66, -530, -281), '🧔': (1, 0, 0)}


def hex_of(index):
    colour = palette[index]
    return f'#{colour.red:02x}{colour.green:02x}{colour.blue:02x}'


def transform_of(paint):
    name = paint.getFormatName()
    if name == 'PaintTransform':
        t = paint.Transform
        return Transform(t.xx, t.yx, t.xy, t.yy, t.dx, t.dy)
    if name == 'PaintTranslate':
        return Identity.translate(paint.dx, paint.dy)
    if name.startswith('PaintScale'):
        x = getattr(paint, 'scaleX', getattr(paint, 'scale', 1))
        y = getattr(paint, 'scaleY', getattr(paint, 'scale', 1))
        cx, cy = getattr(paint, 'centerX', 0), getattr(paint, 'centerY', 0)
        return Identity.translate(cx, cy).scale(x, y).translate(-cx, -cy)
    raise ValueError(f'{name} is not supported')


def layers_of(emoji):
    buffer = uharfbuzz.Buffer()
    buffer.add_str(emoji)
    buffer.guess_segment_properties()
    uharfbuzz.shape(shaper, buffer)
    found = []

    def walk(paint, placed):
        name = paint.getFormatName()
        if name == 'PaintColrLayers':
            for index in range(paint.NumLayers):
                walk(paints[paint.FirstLayerIndex + index], placed)
        elif name == 'PaintGlyph':
            found.append((paint.Glyph, placed, paint.Paint))
        elif name == 'PaintComposite':
            walk(paint.BackdropPaint, placed)
            walk(paint.SourcePaint, placed)
        elif hasattr(paint, 'Paint'):
            walk(paint.Paint, placed.transform(transform_of(paint)))

    walk(bases[font.getGlyphName(buffer.glyph_infos[0].codepoint)], Identity)
    return found


def bounds_of(layer):
    pen = BoundsPen(glyphs)
    glyphs[layer[0]].draw(TransformPen(pen, layer[1]))
    return pen.bounds


def oval_of(glyph, placed):
    left, bottom, right, top = bounds_of((glyph, placed))
    return [float(number(value)) for value in ((left + right) / 2, (bottom + top) / 2, (right - left) / 2, (top - bottom) / 2)]


def number(value):
    return f'{value:.4g}' if abs(value) < 1000 else str(round(value))


def outline_of(glyph, placed):
    pen = SVGPathPen(glyphs, ntos=number)
    glyphs[glyph].draw(TransformPen(pen, placed))
    return pen.getCommands()


def shape_of(layer, placed, roles):
    glyph, own, paint = layer
    inner = Identity
    while paint.getFormatName().startswith(('PaintTransform', 'PaintScale', 'PaintTranslate')):
        inner = inner.transform(transform_of(paint))
        paint = paint.Paint
    whole = placed.transform(own)
    if paint.getFormatName() == 'PaintSolid':
        role = roles[hex_of(paint.PaletteIndex)]
        # Eyes are ovals, and the game draws an iris and a pupil in them.
        return {'role': role, 'oval': oval_of(glyph, whole)} if role in ('eye', 'wideEye') else {'role': role, 'd': outline_of(glyph, whole)}
    # The outline is written in the space of its gradient, which may be squeezed, and both are moved together.
    is_round = paint.getFormatName() == 'PaintRadialGradient'
    ends = (paint.x0, paint.y0, paint.r0, paint.x1, paint.y1, paint.r1) if is_round else (paint.x0, paint.y0, paint.x1, paint.y1)
    return {
        'd': outline_of(glyph, inner.inverse()),
        'matrix': [float(number(value)) for value in whole.transform(inner)],
        'gradient': list(ends),
        'stops': [[round(stop.StopOffset, 3), roles[hex_of(stop.PaletteIndex)], stop.Alpha * palette[stop.PaletteIndex].alpha / 255] for stop in paint.ColorLine.ColorStop],
    }


def placing_of(emoji):
    if emoji in PLACED:
        scale, x, y = PLACED[emoji]
        return Transform(scale, 0, 0, scale, x, y)
    left, bottom, right, _ = bounds_of(layers_of(emoji)[FACE_LAYER[emoji]])
    to_left, to_bottom, to_right, _ = bounds_of(layers_of(MAN)[FACE_LAYER[MAN]])
    scale = (to_right - to_left) / (right - left)
    return Transform(scale, 0, 0, scale, to_left - left * scale, to_bottom - bottom * scale)


def take(emoji, numbers, roles, placed=None):
    layers = layers_of(emoji)
    return [shape_of(layers[index], placed or placing_of(emoji), roles) for index in numbers]


def haircut(emoji, back=(), sides=(), front=()):
    return {'back': take(emoji, back, HAIR), 'sides': take(emoji, sides, HAIR), 'front': take(emoji, front, HAIR)}


# The features of a round face are spread wider than those of a head.
def spread(scale, lift):
    return Transform(scale, 0, 0, scale, 638 * (1 - scale), lift)


UPPER = spread(0.84, -143)
LOWER = spread(0.74, -119)
FROWN = spread(0.84, -195)


def own_mouth():
    return take(MAN, [5], MOUTH)


def expression(emoji, mouth, brows=None, opened=False, eyes=None, lower=LOWER):
    return {
        'mouth': take(emoji, mouth, OPEN_MOUTH if opened else MOUTH, lower),
        **({'brows': brows} if brows else {}),
        **({'eyes': eyes} if eyes else {}),
        **({'opened': True} if opened else {}),
    }


shapes = {
    'ears': take(MAN, [0], SKIN),
    'face': take(MAN, [1], SKIN),
    'nose': take(MAN, [4], SKIN),
    'eyes': take(MAN, [2, 3], EYE),
    'brows': {'man': take(MAN, [8, 9], BROW), 'woman': take('👩', [7, 8], BROW), 'neither': take('👩', [7, 8], BROW)},
    'faces': {
        'calm': {'mouth': own_mouth()},
        'cheerful': expression('😀', [6, 7, 8, 9], opened=True),
        'serious': expression('😐', [2]),
        'smirking': expression('😏', [2], take('😏', [7, 8], BROW, UPPER)),
        'doubting': expression('🤨', [2], take('🤨', [3, 8], BROW, UPPER)),
        'winking': expression('😉', [2], take('😉', [3], BROW, UPPER) + take(MAN, [8], BROW), eyes=take(MAN, [2], EYE) + take('😉', [4], MOUTH, UPPER)),
        'bored': expression('😒', [2], take('😒', [7, 8], BROW, UPPER)),
        'angry': expression('😠', [2], take('😤', [4, 5], BROW, FROWN)),
        'sad': expression('🙁', [6]),
        'worried': expression('😟', [2], take('😟', [7, 8], BROW, UPPER)),
        'pleading': expression('🥺', [2], take('🥺', [11, 12], BROW, UPPER), eyes=take('🥺', [3, 4, 5, 6, 7, 8, 9, 10], PLEADING, UPPER.translate(0, 70))),
        'surprised': expression('😮', [2], opened=True),
        'grimacing': expression('😬', [6, 7, 8, 9, 10, 11, 12, 13], opened=True),
    },
    'hair': {
        'bald': haircut(MAN),
        'short': haircut(MAN, front=[6, 7]),
        'fringe': haircut('👦', front=[8, 9]),
        'peak': haircut('🧛‍♂️', front=[11, 12]),
        'curls': haircut('👨‍🦱', front=[10, 11]),
        'tousled': haircut('🧒', back=[0, 1, 2, 3], front=[12, 13, 14, 15, 16]),
        'wavy': haircut('🧑', back=range(7), front=range(15, 22)),
        'sides': haircut('👴', sides=[1]),
        'bun': haircut('👵', front=[8, 11]),
        'tails': haircut('👧', back=range(6), front=[14, 15]),
        'bob': haircut('👱‍♀️', back=[0, 1], front=[11, 12]),
        'long': haircut('👩', back=[0], front=[2, 3, 10]),
        'flowing': haircut('🧝‍♂️', back=range(4), front=[18, 19]),
        'cloud': haircut('👩‍🦱', back=[0], front=[10, 11]),
    },
    'beards': {
        'full': {'hair': take('🧔', [10, 11], HAIR), 'bare': take('🧔', [12], SKIN)},
        'moustache': {'hair': take('🥸', [8], HAIR, Transform(0.66, 0, 0, 0.66, 638 - 638 * 0.66, 6)), 'bare': []},
        'pointed': {'hair': take('🧙‍♂️', [24], {**HAIR, '#e0e0e0': 'hair'}), 'bare': []},
        'long': {'hair': take('🎅', [10, 11], HAIR), 'bare': take('🎅', [5], SKIN)},
    },
}

TARGET.write_text(
    '// Written by tools/head-shapes.py from Noto Color Emoji, whose licence is in fonts/OFL-NotoColorEmoji.txt. Not to be changed by hand.\n'
    f'export const HEAD_SHAPES = {json.dumps(shapes, ensure_ascii=False, separators=(",", ":"))};\n', encoding='utf-8')
print(f'{TARGET.stat().st_size} bytes')
