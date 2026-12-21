#!/usr/bin/env python3
"""Buat ikon SauceLens: kaca pembesar + tetes saus di atas latar plum gelap."""
from PIL import Image, ImageDraw
import os

S = 512  # supersample, nanti diperkecil ke tiap ukuran
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# Latar kotak membulat
d.rounded_rectangle([8, 8, S - 8, S - 8], radius=104, fill=(38, 32, 48, 255))

# Gagang kaca pembesar (di bawah lingkaran)
d.line([(330, 330), (432, 432)], fill=(236, 234, 242, 255), width=58)
d.ellipse([403, 403, 461, 461], fill=(236, 234, 242, 255))

# Lingkaran kaca
d.ellipse([92, 92, 372, 372], fill=(214, 226, 240, 255))
d.ellipse([92, 92, 372, 372], outline=(236, 234, 242, 255), width=30)

# Tetes saus merah di tengah kaca
cx, top, bottom, half = 232, 150, 322, 62
d.polygon([(cx, top), (cx - half, bottom - 40), (cx + half, bottom - 40)], fill=(194, 24, 7, 255))
d.ellipse([cx - half, bottom - 2 * half + 18, cx + half, bottom + 18], fill=(194, 24, 7, 255))
# Kilau kecil
d.ellipse([cx - 34, bottom - 74, cx - 8, bottom - 30], fill=(255, 140, 110, 255))

out = os.path.join(os.path.dirname(__file__), "..", "extension", "icons")
os.makedirs(out, exist_ok=True)
for size in (16, 32, 48, 128):
    img.resize((size, size), Image.LANCZOS).save(os.path.join(out, f"icon{size}.png"))
    print(f"icon{size}.png")
