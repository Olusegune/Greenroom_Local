"""Rebuild app/src-tauri/icons/icon.ico from icon.png. Needs Pillow.

Small sizes are stored as classic bitmaps and only 256 px as PNG, which every part of
Windows can read. 32 px comes first because Tauri uses the first entry for the window.
"""
import io
import struct
from pathlib import Path

from PIL import Image

ICONS = Path(__file__).resolve().parent.parent / "app" / "src-tauri" / "icons"
SIZES = [32, 16, 20, 24, 40, 48, 64, 128, 256]


def frame(source, size):
    image = source.resize((size, size), Image.LANCZOS)
    if size == 256:
        out = io.BytesIO()
        image.save(out, "PNG", optimize=True)
        return out.getvalue()
    # A DIB in an .ico: header with doubled height, BGRA rows bottom-up, then a 1-bit mask.
    header = struct.pack("<IiiHHIIiiII", 40, size, size * 2, 1, 32, 0, 0, 0, 0, 0, 0)
    pixels = image.transpose(Image.FLIP_TOP_BOTTOM).tobytes("raw", "BGRA")
    alpha = image.getchannel("A").transpose(Image.FLIP_TOP_BOTTOM).load()
    row_bytes = (size + 31) // 32 * 4
    mask = bytearray(row_bytes * size)
    for y in range(size):
        for x in range(size):
            if alpha[x, y] == 0:
                mask[y * row_bytes + x // 8] |= 0x80 >> (x % 8)
    return header + pixels + bytes(mask)


def main():
    source = Image.open(ICONS / "icon.png").convert("RGBA")
    frames = [frame(source, size) for size in SIZES]
    offset = 6 + 16 * len(SIZES)
    directory = struct.pack("<HHH", 0, 1, len(SIZES))
    for size, data in zip(SIZES, frames):
        byte = size % 256
        directory += struct.pack("<BBBBHHII", byte, byte, 0, 0, 1, 32, len(data), offset)
        offset += len(data)
    (ICONS / "icon.ico").write_bytes(directory + b"".join(frames))
    print(f"icon.ico: {offset} bytes, sizes {SIZES}")


if __name__ == "__main__":
    main()
