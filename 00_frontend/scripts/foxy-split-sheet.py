"""Cắt sheet 2400x400 (5 ô 480x400) thành frames/<clip>/01..05.webp lossless.
Dùng: python scripts/foxy-split-sheet.py <sheet.png> <code-read|read-sleep>
Manifest đã khai báo x=0, y=0, scale=1 cho các khung này nên không cần sửa gì thêm."""
import sys
from pathlib import Path
from PIL import Image

sheet, clip = sys.argv[1], sys.argv[2]
im = Image.open(sheet).convert("RGBA")
assert im.size == (2400, 400), f"sheet phải 2400x400, đang là {im.size}"
out = Path(__file__).resolve().parent.parent / "public" / "foxy" / "frames" / clip
out.mkdir(parents=True, exist_ok=True)
for i in range(5):
    im.crop((480 * i, 0, 480 * (i + 1), 400)).save(out / f"{i + 1:02d}.webp", lossless=True)
print("đã ghi", out)
