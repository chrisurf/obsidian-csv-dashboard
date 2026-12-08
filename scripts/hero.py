"""
Builds assets/hero.png for the README from screenshots of the Home Library
sample (assets/hero-src/, made by `npm run docs:screenshots` — made-up data).

    python3 scripts/hero.py

Needs Pillow. Uses the macOS system font when present, else Pillow's default.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
# Screenshots of the Home Library sample, made by `npm run docs:screenshots`.
SOURCES = ROOT / "assets" / "hero-src"
OUT = ROOT / "assets" / "hero.png"

W, H = 2400, 1260
ACCENT = (124, 92, 255)


def font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    for path in ["/System/Library/Fonts/SFNS.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf"]:
        if Path(path).exists():
            f = ImageFont.truetype(path, size)
            if bold:
                try:
                    f.set_variation_by_name("Bold")
                except Exception:
                    pass
            return f
    return ImageFont.load_default()


def background() -> Image.Image:
    img = Image.new("RGB", (W, H), (14, 12, 24))
    glow = Image.new("RGB", (W, H), (0, 0, 0))
    d = ImageDraw.Draw(glow)
    d.ellipse((1150, -300, 2700, 1100), fill=(70, 46, 160))
    d.ellipse((-400, 700, 900, 1700), fill=(40, 28, 96))
    glow = glow.filter(ImageFilter.GaussianBlur(260))
    return Image.blend(img, glow, 0.85)


def rounded(img: Image.Image, radius: int) -> Image.Image:
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *img.size), radius, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


def paste_card(base: Image.Image, shot: Image.Image, box: tuple[int, int], width: int, radius: int) -> None:
    scale = width / shot.width
    shot = shot.resize((width, int(shot.height * scale)), Image.Resampling.LANCZOS)
    card = rounded(shot, radius)
    shadow = Image.new("RGBA", (card.width + 160, card.height + 160), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((80, 100, 80 + card.width, 100 + card.height), radius, fill=(0, 0, 0, 170))
    shadow = shadow.filter(ImageFilter.GaussianBlur(40))
    base.alpha_composite(shadow, (box[0] - 80, box[1] - 80))
    border = Image.new("RGBA", (card.width + 4, card.height + 4), (0, 0, 0, 0))
    ImageDraw.Draw(border).rounded_rectangle((0, 0, card.width + 3, card.height + 3), radius + 2, outline=(255, 255, 255, 40), width=2)
    base.alpha_composite(card, box)
    base.alpha_composite(border, (box[0] - 2, box[1] - 2))


def main() -> None:
    base = background().convert("RGBA")
    d = ImageDraw.Draw(base)

    d.text((140, 280), "CSV Dashboard", font=font(118, bold=True), fill=(255, 255, 255))
    d.rounded_rectangle((146, 440, 146 + 120, 448), 4, fill=ACCENT)
    lines = ["Books, recipes, plants, clients —", "any list becomes a little", "database, right in Obsidian."]
    for i, line in enumerate(lines):
        d.text((146, 500 + i * 74), line, font=font(56), fill=(214, 208, 240))
    chips = ["Cards", "Tables", "Forms", "Dashboards"]
    x = 146
    for c in chips:
        f = font(34)
        w = d.textlength(c, font=f) + 56
        d.rounded_rectangle((x, 780, x + w, 836), 28, fill=(124, 92, 255, 60), outline=(124, 92, 255), width=2)
        d.text((x + 28, 788), c, font=f, fill=(235, 230, 255))
        x += w + 20

    dashboard = Image.open(SOURCES / "dashboard.png").convert("RGB")
    dashboard = dashboard.crop((0, 140, dashboard.width, min(dashboard.height, 1240)))
    paste_card(base, dashboard, (1150, 170), 1150, 28)

    phone = Image.open(SOURCES / "mobile-card.png").convert("RGB")
    phone = phone.crop((0, 330, phone.width, min(phone.height, 2250)))
    paste_card(base, phone, (1050, 450), 400, 44)

    OUT.parent.mkdir(exist_ok=True)
    base.convert("RGB").save(OUT, optimize=True)
    print(f"Wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
