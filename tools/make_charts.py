#!/usr/bin/env python3
"""Turns Noto Color Emoji pictures into knitting charts.

Every chart is at most 26 stitches wide and 24 rows high, in at most 5 yarns of our own yarn box.
Usage: python3 tools/make_charts.py > src/charts.json      (needs Pillow and the Noto Color Emoji font)
"""
import json, sys, unicodedata
from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf"
YARN = json.load(open("src/yarn.json"))
RGB = [tuple(int(y["hex"][i:i + 2], 16) for i in (1, 3, 5)) for y in YARN]
KEYS = "abcdefghijklmnopqrstuvwxyz"
W, H = 26, 24
RANGES = [(0x1F300, 0x1F5FF), (0x1F600, 0x1F64F), (0x1F680, 0x1F6FF), (0x1F900, 0x1F9FF), (0x1FA70, 0x1FAFF), (0x2600, 0x27BF), (0x2B50, 0x2B50), (0x231A, 0x231B)]
SKIP = set(range(0x1F3FB, 0x1F400))  # skin tones

font = ImageFont.truetype(FONT, 109)


def picture(ch):
    im = Image.new("RGBA", (160, 160), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((10, 10), ch, font=font, embedded_color=True)
    box = im.getbbox()
    return im.crop(box) if box else None


def nearest(c, allowed=None):
    def d(i):
        r, g, b = RGB[i]
        m = (r + c[0]) / 2
        return (2 + m / 256) * (r - c[0]) ** 2 + 4 * (g - c[1]) ** 2 + (2 + (255 - m) / 256) * (b - c[2]) ** 2
    return min(allowed if allowed is not None else range(len(RGB)), key=d)


def chart(ch):
    im = picture(ch)
    if im is None or im.width < 40 or im.height < 40:
        return None
    # stitches are wider than high (5:4), so a round thing needs more rows than stitches
    scale = min(W / im.width, H / (im.height * 1.2))
    w, h = max(1, round(im.width * scale)), max(1, round(im.height * scale * 1.2))
    small = im.resize((w, h), Image.Resampling.BOX)
    cells = [[None] * w for _ in range(h)]
    count = {}
    for y in range(h):
        for x in range(w):
            r, g, b, a = small.getpixel((x, y))
            if a < 120:
                continue
            k = nearest((r, g, b)); cells[y][x] = (r, g, b); count[k] = count.get(k, 0) + 1
    if sum(count.values()) < 60:
        return None
    keep = sorted(count, key=lambda k: -count[k])[:5]
    return ["".join("." if c is None else KEYS[nearest(c, keep)] for c in row) for row in cells]


def things():
    """Pictures of things and creatures. Symbols, flags, hearts and clocks make poor sweaters."""
    keep, group, sub = set(), "", ""
    for line in open("/usr/share/unicode/emoji/emoji-test.txt", encoding="utf8"):
        if line.startswith("# group:"): group = line.split(":")[1].strip()
        elif line.startswith("# subgroup:"): sub = line.split(":")[1].strip()
        elif ";" in line and not line.startswith("#") and group not in ("Symbols", "Flags", "Component") and sub not in ("time", "heart", "emotion", "hand-symbol"):
            keep.add(chr(int(line.split()[0], 16)))
    return keep


out, wanted = {}, things()
for lo, hi in RANGES:
    for cp in range(lo, hi + 1):
        if cp in SKIP or chr(cp) not in wanted or unicodedata.category(chr(cp)) not in ("So", "Cn"):
            continue
        try:
            c = chart(chr(cp))
        except Exception:
            c = None
        if c:
            out[chr(cp)] = "/".join(c)
json.dump(out, sys.stdout, ensure_ascii=False, separators=(",", ":"))
print(len(out), "charts", file=sys.stderr)
