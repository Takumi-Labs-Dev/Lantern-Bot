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


OUTLINE = (58, 30, 32)
BRASS = [(122, 66, 40), (184, 108, 48), (232, 160, 66), (255, 206, 110)]
FLAME = [(255, 186, 82), (255, 214, 116), (255, 234, 160), (255, 247, 205)]
BLUSH = (240, 124, 100)


def mascot():
    """Lantern itself: a smiling little storm lantern, 72x92 on a clear background."""
    img, d = canvas(72, 92)
    # carrying ring
    d.ellipse([23, 0, 48, 24], outline=OUTLINE, width=5)
    d.ellipse([25, 2, 46, 22], outline=BRASS[2], width=2)
    # arms behind the body, one waving
    for pts in ([(16, 52), (6, 42)], [(55, 56), (64, 66)]):
        d.line(pts, fill=OUTLINE, width=7)
        d.line(pts, fill=BRASS[1], width=3)
    for x, y in ((2, 36), (60, 62)):
        d.ellipse([x, y, x + 9, y + 9], fill=BRASS[2], outline=OUTLINE, width=2)
    # feet
    for x in (20, 40):
        d.rounded_rectangle([x, 80, x + 12, 90], radius=4, fill=BRASS[1], outline=OUTLINE, width=2)
        d.line([x + 3, 83, x + 7, 83], fill=BRASS[3])
    # glass
    d.rounded_rectangle([13, 27, 58, 73], radius=15, fill=FLAME[0], outline=OUTLINE, width=3)
    d.rounded_rectangle([17, 30, 54, 70], radius=13, fill=FLAME[1])
    d.ellipse([21, 33, 50, 68], fill=FLAME[2])
    d.ellipse([27, 37, 44, 52], fill=FLAME[3])
    d.line([19, 38, 19, 54], fill=FLAME[3], width=2)
    d.point([(19, 58), (19, 59), (22, 34), (23, 33)], fill=FLAME[3])
    # face
    for x in (24, 41):
        d.ellipse([x, 47, x + 6, 55], fill=OUTLINE)
        d.rectangle([x + 1, 48, x + 2, 49], fill=(255, 255, 255))
        d.point((x + 4, 53), fill=BRASS[2])
    for x in (18, 47):
        d.ellipse([x, 56, x + 6, 59], fill=BLUSH)
    d.chord([31, 53, 40, 64], 0, 180, fill=OUTLINE)
    d.line([34, 62, 37, 62], fill=BLUSH)
    # cap
    d.polygon([(19, 24), (27, 13), (44, 13), (52, 24)], fill=BRASS[2], outline=OUTLINE)
    d.line([28, 15, 43, 15], fill=BRASS[3], width=2)
    d.rounded_rectangle([11, 23, 60, 31], radius=3, fill=BRASS[1], outline=OUTLINE, width=2)
    d.line([15, 25, 56, 25], fill=BRASS[3])
    # base
    d.rounded_rectangle([11, 70, 60, 81], radius=3, fill=BRASS[1], outline=OUTLINE, width=2)
    d.line([15, 73, 56, 73], fill=BRASS[3])
    for x in (18, 35, 52):
        d.rectangle([x, 76, x + 1, 77], fill=BRASS[0])
    return img


def glow(img, cx, cy, radius, strength=26, rings=5):
    """Stepped light, so it stays pixel art instead of a smooth gradient."""
    for i in range(rings):
        r = radius - i * radius // (rings + 1)
        layer = Image.new('RGBA', img.size)
        ImageDraw.Draw(layer).ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 196, 108, strength))
        img.alpha_composite(layer)


def sparkle(d, x, y, colour=FLAME[2]):
    d.line([x - 2, y, x + 2, y], fill=colour)
    d.line([x, y - 2, x, y + 2], fill=colour)


def avatar():
    """The mascot, kept inside the circle Discord crops to."""
    img, d = canvas(128, 128, (43, 40, 76, 255))
    glow(img, 64, 68, 66, strength=22)
    d = ImageDraw.Draw(img)
    for x, y in ((28, 30), (102, 40), (22, 84), (104, 92), (92, 20)):
        sparkle(d, x, y)
    for x, y in ((18, 56), (38, 16), (112, 64), (34, 106), (96, 108), (76, 10)):
        d.rectangle([x, y, x + 1, y + 1], fill=CREAM)
    img.alpha_composite(mascot(), (28, 18))
    save(img, 'avatar.png', 8)


def profile_banner():
    """Keeper's room at night, 400x160. The lower left stays quiet for Discord's avatar."""
    img, d = canvas(400, 160, (112, 70, 66, 255))
    # plank wall
    for x in range(0, 400, 25):
        d.rectangle([x, 0, x + 23, 118], fill=(126, 80, 70) if x % 50 else (118, 74, 68))
        d.line([x + 24, 0, x + 24, 118], fill=(84, 50, 54))
        d.line([x + 6, 20 + x % 60, x + 6, 34 + x % 60], fill=(100, 62, 60))
    d.rectangle([0, 0, 400, 7], fill=(78, 46, 50))
    d.line([0, 8, 400, 8], fill=OUTLINE)
    # window onto the sea
    d.rounded_rectangle([128, 16, 262, 98], radius=4, fill=WOOD_D, outline=OUTLINE, width=2)
    view, v = canvas(122, 70, NIGHT[0])
    for i, colour in enumerate(NIGHT[1:]):
        v.rectangle([0, 12 + i * 11, 122, 70], fill=colour)
    rng = random.Random(5)
    for _ in range(40):
        v.point((rng.randrange(122), rng.randrange(34)), fill=rng.choice([CREAM, STONE, GOLD]))
    v.ellipse([94, 7, 108, 21], fill=CREAM)
    v.ellipse([90, 5, 103, 18], fill=NIGHT[0])
    v.rectangle([0, 50, 122, 70], fill=SEA)
    for _ in range(30):
        x, y = rng.randrange(122), rng.randrange(52, 69)
        v.line([x, y, x + rng.randrange(2, 7), y], fill=FOAM)
    beam = Image.new('RGBA', view.size)
    ImageDraw.Draw(beam).polygon([(30, 17), (122, 2), (122, 30)], fill=GLOW + (60,))
    view.alpha_composite(beam)
    v = ImageDraw.Draw(view)
    v.ellipse([6, 46, 56, 66], fill=HILL, outline=INK)
    lighthouse(v, 22, 53)
    img.alpha_composite(view, (134, 22))
    d.rectangle([193, 22, 196, 92], fill=WOOD_D, outline=OUTLINE)
    d.rectangle([134, 56, 256, 58], fill=WOOD_D)
    d.rectangle([124, 98, 266, 104], fill=(170, 112, 84), outline=OUTLINE)
    # curtains
    for x0, flip in ((112, 1), (278, -1)):
        d.polygon([(x0, 12), (x0 + 26 * flip, 12), (x0 + 16 * flip, 58), (x0 + 24 * flip, 100), (x0, 100)], fill=ROOF, outline=OUTLINE)
        d.line([x0 + 8 * flip, 16, x0 + 7 * flip, 96], fill=(146, 62, 74), width=2)
        d.line([x0, 58, x0 + 16 * flip, 58], fill=GOLD, width=3)
    d.line([106, 12, 284, 12], fill=OUTLINE, width=3)
    # shelf of jars and books
    d.rectangle([20, 48, 96, 53], fill=(170, 112, 84), outline=OUTLINE)
    for x, h, c in ((26, 22, BLUE), (33, 18, GREEN), (39, 24, ROOF), (46, 20, GOLD)):
        d.rectangle([x, 48 - h, x + 6, 47], fill=c, outline=OUTLINE)
        d.line([x + 2, 51 - h, x + 4, 51 - h], fill=CREAM)
    for x in (60, 79):
        d.rounded_rectangle([x, 30, x + 14, 47], radius=3, fill=(150, 170, 176), outline=OUTLINE)
        d.rectangle([x + 2, 38, x + 12, 45], fill=GOLD if x == 60 else STONE)
        d.rectangle([x + 2, 27, x + 12, 30], fill=BRASS[1], outline=OUTLINE)
    glow(img, 334, 80, 74, strength=20)
    d = ImageDraw.Draw(img)
    # table with a checked cloth
    d.rectangle([0, 118, 400, 160], fill=(226, 190, 150))
    for x in range(0, 400, 12):
        d.rectangle([x, 126, x + 5, 160], fill=(206, 134, 112))
    for y in range(132, 160, 12):
        for x in range(0, 400, 12):
            d.rectangle([x, y, x + 5, y + 5], fill=(178, 82, 88))
            d.rectangle([x + 6, y, x + 11, y + 5], fill=(206, 134, 112))
    d.rectangle([0, 118, 400, 125], fill=(242, 214, 172))
    d.line([0, 117, 400, 117], fill=OUTLINE, width=2)
    # mug of cocoa
    d.arc([268, 100, 286, 118], 270, 90, fill=OUTLINE, width=5)
    d.rounded_rectangle([250, 96, 276, 124], radius=4, fill=BLUE, outline=OUTLINE, width=2)
    d.ellipse([252, 94, 274, 101], fill=(110, 68, 54), outline=OUTLINE)
    d.line([253, 110, 273, 110], fill=CREAM, width=3)
    for x, y in ((258, 84), (266, 78)):
        d.line([(x, y + 8), (x + 3, y + 4), (x, y)], fill=CREAM, width=2)
    # stacked logbooks
    for i, (c, x) in enumerate(((GREEN, 130), (ROOF, 135), (GOLD, 132))):
        y = 116 - i * 9
        d.rounded_rectangle([x, y, x + 52, y + 9], radius=2, fill=c, outline=OUTLINE)
        d.rectangle([x + 40, y + 2, x + 50, y + 7], fill=CREAM)
    img.alpha_composite(mascot(), (298, 36))
    d = ImageDraw.Draw(img)
    for x, y in ((290, 46), (382, 40), (390, 90), (292, 82)):
        sparkle(d, x, y)
    save(img, 'banner.png', 3)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for mood in ('calm', 'dark', 'fog'):
        banner(mood)
    icons()
    houses()
    avatar()
    profile_banner()
