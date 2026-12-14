#!/usr/bin/env python3
"""Shrinks rendered previews and screenshots to the copy Claude reads, so looking at UI costs fewer tokens.

An image in the context costs about width x height / 750 tokens, and a model scales anything larger than about
1568 px (or 1.15 megapixels) down by itself, so a full-resolution preview is paid for in detail nobody sees, and a
tall scrolling preview (1078 x 7700) is squeezed into a strip too narrow to read. This script halves the resolution
(2.75x density becomes about 1.4x, text stays readable), caps the width and cuts tall images into tiles, each well
under the model's own limit. Only the copy is smaller: the originals and any screenshot references are never
touched, so screenshot tests are unaffected.

    python3 scripts/ai_image.py build/screenshots                   # a folder, recursively
    python3 scripts/ai_image.py shot.png --out /tmp/small                         # one image
    python3 scripts/ai_image.py shot.png --scale 1                                # full detail, still tiled

Prints each tile and its approximate token cost. Default output: build/ai-images/ in the repository (git-ignored).
`.claude/hooks/read-guard.py` stops Reads of larger images and points here.
"""

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCALE = 0.5
MAX_WIDTH = 1280
TILE_HEIGHT = 1000
OVERLAP = 40  # a line of text cut by a tile edge is whole in one of the two tiles
MIN_TAIL = 200  # a shorter last strip joins the tile before it, when that still fits under the limits
# What read-guard.py lets through: a tile from shrink() always fits.
MAX_SIDE = 1300
MAX_PIXELS = 1_300_000


def tokens(width, height):
    return round(width * height / 750)


def too_large(width, height):
    return max(width, height) > MAX_SIDE or width * height > MAX_PIXELS


def shrink(image, scale=SCALE, max_width=MAX_WIDTH, tile_height=TILE_HEIGHT):
    """The image scaled by `scale` (never up, never wider than `max_width`) and cut into tiles `tile_height` high."""
    from PIL import Image

    factor = min(scale, max_width / image.width, 1.0)
    if factor < 1.0:
        size = (max(1, round(image.width * factor)), max(1, round(image.height * factor)))
        image = image.resize(size, Image.LANCZOS)
    if image.height <= tile_height + OVERLAP:
        return [image]
    tiles, top = [], 0
    while top < image.height:
        bottom = min(top + tile_height, image.height)
        if 0 < image.height - bottom < MIN_TAIL and not too_large(image.width, image.height - top):
            bottom = image.height
        tiles.append(image.crop((0, top, image.width, bottom)))
        if bottom == image.height:
            break
        top = bottom - OVERLAP
    return tiles


def save(tiles, target):
    """Writes `target` (one tile) or `target.1.png`, `target.2.png` … and returns the paths."""
    target.parent.mkdir(parents=True, exist_ok=True)
    if len(tiles) == 1:
        paths = [target]
    else:
        paths = [target.with_name(f"{target.stem}.{i}{target.suffix}") for i in range(1, len(tiles) + 1)]
    for tile, path in zip(tiles, paths):
        tile.save(path, optimize=True)
    return paths


def sources(paths):
    for p in paths:
        if p.is_dir():
            yield from ((f, p) for f in sorted(p.rglob("*")) if f.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"))
        else:
            yield p, p.parent


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("paths", nargs="+", type=Path, help="images or folders of images")
    parser.add_argument("--out", type=Path, default=ROOT / "build/ai-images")
    parser.add_argument("--scale", type=float, default=SCALE)
    parser.add_argument("--max-width", type=int, default=MAX_WIDTH)
    parser.add_argument("--tile-height", type=int, default=TILE_HEIGHT)
    args = parser.parse_args()
    try:
        from PIL import Image
    except ImportError:
        sys.exit("Needs Pillow: pip install pillow")

    total = 0
    for source, base in sources(args.paths):
        with Image.open(source) as image:
            tiles = shrink(image.convert("RGB"), args.scale, args.max_width, args.tile_height)
        relative = source.relative_to(base) if source != base else Path(source.name)
        for path, tile in zip(save(tiles, args.out / relative.with_suffix(".png")), tiles):
            total += tokens(*tile.size)
            print(f"{path}  {tile.width}x{tile.height}  ~{tokens(*tile.size)} tokens")
    if not total:
        sys.exit("No images found")
    print(f"~{total} tokens in all")
    return 0


if __name__ == "__main__":
    sys.exit(main())
