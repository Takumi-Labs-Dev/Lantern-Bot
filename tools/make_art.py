"""Draws all of Lantern's pixel art. Run: python tools/make_art.py (needs Pillow)."""
import random
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'assets'

INK = (24, 22, 40)
NIGHT = [(22, 26, 52), (29, 33, 64), (38, 42, 78), (52, 52, 92)]
FOG = [(58, 62, 82), (72, 76, 96), (88, 92, 110), (106, 108, 124)]
CREAM = (248, 232, 196)
GOLD = (242, 179, 91)
GLOW = (255, 224, 138)
RED = (217, 83, 79)
GREEN = (127, 176, 105)
SEA = (31, 62, 92)
FOAM = (78, 126, 150)
HILL = (44, 70, 68)
WOOD = (150, 102, 82)
WOOD_D = (105, 70, 66)
ROOF = (178, 82, 88)
STONE = (196, 188, 184)
BLUE = (72, 102, 150)
SKIN = (240, 190, 152)


def canvas(w, h, fill=(0, 0, 0, 0)):
    img = Image.new('RGBA', (w, h), fill)
    return img, ImageDraw.Draw(img)


def save(img, name, scale):
    img.resize((img.width * scale, img.height * scale), Image.NEAREST).save(OUT / name, optimize=True)


def house(d, x, y, mood):
    """A 24x24 cottage with its top-left at (x, y). mood: lit, flicker or dark."""
    wall, roof = (WOOD, ROOF) if mood != 'dark' else ((84, 72, 90), (70, 54, 76))
    window = {'lit': GLOW, 'flicker': GOLD, 'dark': (40, 38, 60)}[mood]
    d.rectangle([x + 16, y + 3, x + 18, y + 9], fill=WOOD_D, outline=INK)
    d.polygon([(x + 1, y + 11), (x + 11, y + 2), (x + 12, y + 2), (x + 22, y + 11)], fill=roof, outline=INK)
    d.rectangle([x + 3, y + 12, x + 20, y + 22], fill=wall, outline=INK)
    d.rectangle([x + 5, y + 14, x + 10, y + 19], fill=window, outline=INK)
    d.line([x + 5, y + 17, x + 10, y + 17], fill=INK)
    d.line([x + 8, y + 14, x + 8, y + 19], fill=INK)
    if mood == 'flicker':
        d.rectangle([x + 8, y + 14, x + 10, y + 17], fill=(150, 98, 66))
    d.rectangle([x + 13, y + 15, x + 18, y + 22], fill=WOOD_D, outline=INK)
    d.point((x + 17, y + 19), fill=GOLD)
    if mood != 'dark':
        d.point([(x + 17, y + 1), (x + 18, y - 1)], fill=STONE)


def lighthouse(d, x, base, lit=True):
    """A lighthouse 16 wide and 46 tall standing on row `base`."""
    top = base - 46
    d.polygon([(x + 3, top + 13), (x + 12, top + 13), (x + 15, base), (x, base)], fill=CREAM, outline=INK)
    for band in (19, 31):
        d.rectangle([x + 3, top + band, x + 12, top + band + 5], fill=RED)
    d.rectangle([x + 6, base - 7, x + 9, base], fill=WOOD_D, outline=INK)
    d.rectangle([x + 1, top + 11, x + 14, top + 13], fill=STONE, outline=INK)
    d.rectangle([x + 4, top + 5, x + 11, top + 11], fill=GLOW if lit else (60, 58, 80), outline=INK)
    d.polygon([(x + 3, top + 5), (x + 7, top), (x + 8, top), (x + 12, top + 5)], fill=ROOF, outline=INK)


def sky(d, w, h, palette, stars, seed):
    step = h // len(palette) + 1
    for i, colour in enumerate(palette):
        d.rectangle([0, i * step, w, (i + 1) * step], fill=colour)
    rng = random.Random(seed)
    for _ in range(stars):
        d.point((rng.randrange(w), rng.randrange(h // 2)), fill=rng.choice([CREAM, STONE, GOLD]))


def banner(mood):
    """The 240x80 village scene shown under the status board."""
    img, d = canvas(240, 80)
    fog = mood == 'fog'
    sky(d, 240, 62, FOG if fog else NIGHT, 0 if fog else 70, 7)
    if not fog:
        d.ellipse([196, 8, 210, 22], fill=CREAM)
        d.ellipse([192, 6, 205, 19], fill=NIGHT[0])
    if mood == 'calm':
        for dy, alpha in ((0, 60), (4, 35)):
            beam = Image.new('RGBA', img.size)
            ImageDraw.Draw(beam).polygon([(36, 23), (240, 0 + dy), (240, 34 + dy)], fill=GLOW + (alpha,))
            img.alpha_composite(beam)
        d = ImageDraw.Draw(img)
    d.rectangle([0, 62, 240, 80], fill=SEA)
    rng = random.Random(3)
    for _ in range(46):
        x, y = rng.randrange(240), rng.randrange(65, 79)
        d.line([x, y, x + rng.randrange(2, 7), y], fill=FOAM)
    d.ellipse([4, 56, 62, 80], fill=HILL, outline=INK)
    d.ellipse([70, 54, 250, 92], fill=HILL, outline=INK)
    lighthouse(d, 23, 59, lit=mood != 'dark')
    moods = {'calm': ['lit'] * 4, 'dark': ['lit', 'dark', 'lit', 'dark'], 'fog': ['flicker'] * 4}[mood]
    for i, m in enumerate(moods):
        house(d, 92 + i * 34, 36 + (i % 2) * 4, m)
    if fog:
        veil = Image.new('RGBA', img.size)
        v = ImageDraw.Draw(veil)
        for y, alpha in ((26, 70), (40, 100), (52, 80), (64, 60)):
            v.rectangle([0, y, 240, y + 5], fill=STONE + (alpha,))
        img.alpha_composite(veil)
    save(img, f'banner-{mood}.png', 4)


def tile(background):
    img, d = canvas(32, 32)
    d.rounded_rectangle([0, 0, 31, 31], radius=5, fill=background, outline=INK)
    d.point([(5, 5), (26, 7), (23, 3)], fill=CREAM)
    return img, d


def badge(d, colour):
    d.ellipse([20, 20, 30, 30], fill=colour, outline=INK)


def icons():
    """One 32x32 thumbnail per alert type."""
    img, d = tile(NIGHT[1])
    house(d, 3, 4, 'dark')
    badge(d, RED)
    d.line([23, 23, 27, 27], fill=CREAM)
    d.line([27, 23, 23, 27], fill=CREAM)
    save(img, 'alert-down.png', 4)

    img, d = tile(NIGHT[2])
    house(d, 3, 4, 'flicker')
    badge(d, GOLD)
    d.arc([22, 22, 28, 28], 30, 330, fill=INK)
    d.point([(28, 23), (27, 23), (28, 24)], fill=INK)
    save(img, 'alert-looping.png', 4)

    img, d = tile(NIGHT[2])
    house(d, 3, 4, 'flicker')
    badge(d, (232, 138, 70))
    d.line([25, 22, 25, 26], fill=CREAM)
    d.point((25, 28), fill=CREAM)
    save(img, 'alert-unhealthy.png', 4)

    img, d = tile(NIGHT[3])
    house(d, 3, 4, 'lit')
    badge(d, GREEN)
    d.line([23, 25, 25, 27, 28, 23], fill=CREAM)
    save(img, 'alert-recovered.png', 4)

    img, d = tile(FOG[1])
    lighthouse(d, 8, 30 + 16, lit=False)
    for y, x in ((12, 3), (19, 8), (26, 2)):
        d.rectangle([x, y, x + 20, y + 2], fill=STONE)
    save(img, 'alert-docker-down.png', 4)

    img, d = tile(NIGHT[1])
    d.polygon([(16, 9), (31, 2), (31, 17)], fill=(122, 108, 92))
    lighthouse(d, 8, 30 + 16)
    save(img, 'alert-docker-up.png', 4)


def houses():
    for mood in ('lit', 'flicker', 'dark'):
        img, d = canvas(24, 26)
        house(d, 0, 2, mood)
        save(img, f'house-{mood}.png', 4)


def avatar():
    """The keeper: a bearded gull-watcher in a navy cap, holding a lantern."""
    img, d = canvas(64, 64, NIGHT[1])
    rng = random.Random(11)
    for _ in range(36):
        d.point((rng.randrange(64), rng.randrange(36)), fill=rng.choice([CREAM, STONE, GOLD]))
    for r, c in ((15, (58, 52, 80)), (11, (92, 74, 84))):
        d.ellipse([49 - r, 41 - r, 49 + r, 41 + r], fill=c)
    d.polygon([(10, 63), (14, 45), (24, 39), (40, 39), (48, 46), (52, 63)], fill=(214, 158, 74), outline=INK)
    d.line([32, 46, 32, 63], fill=INK)
    d.point([(29, 50), (29, 56), (29, 62)], fill=CREAM)
    d.rounded_rectangle([20, 17, 43, 40], radius=7, fill=SKIN, outline=INK)
    d.polygon([(19, 29), (25, 34), (32, 31), (39, 34), (44, 29), (43, 41), (37, 48), (27, 48), (20, 41)], fill=STONE, outline=INK)
    d.line([28, 36, 36, 36], fill=CREAM)
    d.rectangle([25, 26, 27, 28], fill=INK)
    d.rectangle([36, 26, 38, 28], fill=INK)
    d.point([(25, 26), (36, 26)], fill=CREAM)
    d.rectangle([30, 29, 33, 32], fill=(222, 160, 128))
    d.point([(22, 31), (23, 31), (40, 31), (41, 31)], fill=(224, 134, 118))
    d.polygon([(19, 20), (21, 11), (29, 7), (36, 7), (43, 12), (44, 20)], fill=BLUE, outline=INK)
    d.rectangle([17, 19, 46, 22], fill=(48, 66, 104), outline=INK)
    d.rectangle([30, 13, 33, 16], fill=GOLD, outline=INK)
    d.line([49, 30, 49, 34], fill=STONE)
    d.rectangle([44, 34, 54, 36], fill=WOOD_D, outline=INK)
    d.rectangle([45, 37, 53, 47], fill=GLOW, outline=INK)
    d.line([49, 37, 49, 47], fill=GOLD)
    d.rectangle([44, 48, 54, 50], fill=WOOD_D, outline=INK)
    d.ellipse([43, 49, 49, 55], fill=SKIN, outline=INK)
    save(img, 'avatar.png', 8)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for mood in ('calm', 'dark', 'fog'):
        banner(mood)
    icons()
    houses()
    avatar()
