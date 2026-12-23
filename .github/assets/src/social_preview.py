"""Builds .github/assets/social-preview.png (1280x640) from a real frame of
docs/assets/demos/chat.gif, used as captured (companion panel included), then
framed with the logo and tagline.

    python .github/assets/src/social_preview.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / ".github/assets/social-preview.png"
GIF = ROOT / "docs/assets/demos/chat.gif"
FONTS = Path("C:/Windows/Fonts")

BG = (19, 17, 28)
LAV, PINK = (167, 139, 250), (244, 114, 182)



def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def tui_frame():
    gif = Image.open(GIF)
    gif.seek(gif.n_frames - 1)
    return gif.convert("RGB")


def gradient_text(img, xy, text, fnt):
    mask = Image.new("L", img.size)
    ImageDraw.Draw(mask).text(xy, text, font=fnt, fill=255)
    box = mask.getbbox()
    grad = Image.new("RGB", img.size)
    gd = ImageDraw.Draw(grad)
    for x in range(box[0], box[2] + 1):
        t = (x - box[0]) / max(1, box[2] - box[0])
        gd.line((x, 0, x, img.height),
                fill=tuple(round(a + (b - a) * t) for a, b in zip(LAV, PINK)))
    img.paste(grad, mask=mask)


# The logo's shapes, as in .github/assets/logo.svg.
V_BODY = [(10, 22), (41, 22), (64, 74.3), (69.4, 62), (100.4, 62), (81, 106), (47, 106)]
V_ROWS = [
    [(78.2, 42), (109.2, 42), (103.9, 54), (72.9, 54)],
    [(83.9, 29), (114.9, 29), (112.3, 35), (81.3, 35)],
    [(87, 22), (118, 22), (116.9, 24.5), (85.9, 24.5)],
]


def logo(size):
    big = size * 8  # drawn large and scaled down, for smooth edges
    s = big / 128
    img = Image.new("RGBA", (big, big))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, big - 1, big - 1), radius=28 * s, fill=BG)

    def place(points):  # the mark at 72% in the middle of the tile
        return [((64 + (x - 64) * 0.72) * s, (64 + (y - 64) * 0.72) * s) for x, y in points]

    d.polygon(place(V_BODY), fill=LAV)
    for row in V_ROWS:
        d.polygon(place(row), fill=PINK)
    return img.resize((size, size), Image.LANCZOS)


def main():
    W, H = 1280, 640
    img = Image.new("RGB", (W, H), BG)
    glow = Image.new("RGB", (W, H), BG)
    gd = ImageDraw.Draw(glow)
    gd.ellipse((-260, -300, 420, 300), fill=(62, 46, 104))
    gd.ellipse((900, 420, 1500, 900), fill=(78, 36, 72))
    img = Image.blend(img, glow.filter(ImageFilter.GaussianBlur(140)), 1.0)

    # Real TUI window, scaled, with a soft shadow and a thin border.
    tui = tui_frame()
    tw = 860
    th = round(tui.height * tw / tui.width)
    tui = tui.resize((tw, th), Image.LANCZOS)
    tx, ty = W - tw - 40, (H - th) // 2 + 14
    shadow = Image.new("L", (W, H))
    ImageDraw.Draw(shadow).rounded_rectangle((tx, ty + 12, tx + tw, ty + th + 12), 14, fill=170)
    img.paste((5, 4, 10), mask=shadow.filter(ImageFilter.GaussianBlur(22)))
    m = Image.new("L", (tw, th))
    ImageDraw.Draw(m).rounded_rectangle((0, 0, tw - 1, th - 1), 12, fill=255)
    img.paste(tui, (tx, ty), m)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((tx, ty, tx + tw - 1, ty + th - 1), 12, outline=(68, 60, 100), width=2)

    # Left column: logo, name, tagline, tags.
    lx = 48
    img.paste(logo(64), (lx, 76), logo(64))
    gradient_text(img, (lx + 78, 74), "Visper", font("CascadiaMono.ttf", 52))
    tag = font("CascadiaMono.ttf", 25)
    y = 210
    for line, accent in [("Anonymous,", False), ("end-to-end", True),
                         ("encrypted chat", True), ("rooms, right", False),
                         ("from your", False), ("terminal.", False)]:
        d.text((lx, y), line, font=tag, fill=PINK if accent else (240, 238, 248))
        y += 36
    chip = font("CascadiaMono.ttf", 15)
    cx, cy = lx, 450
    for t in ["no sign-up", "E2EE", "TUI + web", "self-hosted"]:
        w = d.textlength(t, font=chip) + 22
        if cx + w > lx + 290:
            cx, cy = lx, cy + 40
        d.rounded_rectangle((cx, cy, cx + w, cy + 30), 7, fill=(36, 32, 54), outline=(72, 64, 104))
        d.text((cx + 11, cy + 6), t, font=chip, fill=(205, 200, 230))
        cx += w + 10
    img.save(OUT, optimize=True)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
