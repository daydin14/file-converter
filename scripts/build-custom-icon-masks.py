#!/usr/bin/env python3
"""Build the region masks used by the Custom toolbar icon.

Reads the kerismaker color artwork (default: extension/icons/icon source passed as
the first argument, or /workspace/fc-icon/color.png) and writes one PNG per color
region to extension/icons/custom/.

The artwork is flat-colored, so every pixel is a mix of a few palette colors
(plus transparency at the outer edge). Each pixel is decomposed into weights for
those palette colors by finding the best mixture of one, two, or three palette
colors. For each region the mask stores:
  - alpha: the region's weight times the pixel's own alpha (its coverage)
  - red:   the region's relative lightness at that pixel (255 = the region's
           base color), which keeps the accent shading when recoloring
  - green/blue: unused (0)

At runtime the extension multiplies each mask by the chosen color, scaled by the
stored lightness, and adds the regions together.

Usage: python3 scripts/build-custom-icon-masks.py path/to/color-512.png
Requires Pillow and numpy.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / 'extension' / 'icons' / 'custom'
MASK_SIZE = 256

# Palette entry -> (region, rgb). Two accent shades each keep their relative lightness.
PALETTE = [
    ('outline', 'outline', (48, 45, 61)),
    ('arrow', 'arrow', (255, 60, 76)),
    ('left', 'left', (220, 241, 255)),
    ('leftAccent', 'leftAccent', (185, 206, 255)),
    ('leftAccent2', 'leftAccent', (180, 196, 255)),
    ('right', 'right', (255, 225, 168)),
    ('rightAccent', 'rightAccent', (255, 185, 153)),
    ('rightAccent2', 'rightAccent', (255, 165, 138)),
    ('highlight', 'highlight', (255, 255, 255)),
]
REGIONS = ['left', 'right', 'arrow', 'outline', 'leftAccent', 'rightAccent', 'highlight']
# Entries that sit on top of the page fills; mixtures of three are only allowed within one layer.
LAYER = {'outline': 0, 'arrow': 1}


def luminance(c):
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def solve(pixels, cols, layers):
    n = len(pixels)
    k = len(cols)
    best_err = np.full(n, np.inf)
    best = np.zeros((n, k))

    def take(mask, weights):
        nonlocal best_err, best
        if mask.any():
            best_err[mask] = weights[0][mask]
            best[mask] = 0
            for idx, w in weights[1]:
                best[mask, idx] = w[mask]

    for i in range(k):
        err = ((cols[i][None, :] - pixels) ** 2).sum(1)
        upd = err < best_err - 1e-9
        if upd.any():
            best_err[upd] = err[upd]
            best[upd] = 0
            best[upd, i] = 1
    for i in range(k):
        for j in range(i + 1, k):
            d = cols[j] - cols[i]
            t = np.clip(((pixels - cols[i]) @ d) / (d @ d), 0, 1)
            recon = cols[i] + t[:, None] * d
            err = ((recon - pixels) ** 2).sum(1)
            upd = err < best_err - 1e-6
            if upd.any():
                best_err[upd] = err[upd]
                best[upd] = 0
                best[upd, i] = 1 - t[upd]
                best[upd, j] = t[upd]
    for i in range(k):
        for j in range(i + 1, k):
            for m in range(j + 1, k):
                if not (layers[i] == layers[j] == layers[m]):
                    continue
                mat = np.stack([cols[i] - cols[m], cols[j] - cols[m]], axis=1)
                if np.linalg.matrix_rank(mat) < 2:
                    continue
                ab = (pixels - cols[m]) @ np.linalg.pinv(mat).T
                a, b = ab[:, 0], ab[:, 1]
                c = 1 - a - b
                inside = (a >= -0.001) & (b >= -0.001) & (c >= -0.001)
                recon = a[:, None] * cols[i] + b[:, None] * cols[j] + c[:, None] * cols[m]
                err = ((recon - pixels) ** 2).sum(1)
                upd = inside & (err < best_err - 1e-6)
                if upd.any():
                    best_err[upd] = err[upd]
                    best[upd] = 0
                    best[upd, i] = a[upd]
                    best[upd, j] = b[upd]
                    best[upd, m] = c[upd]
    best = np.clip(best, 0, None)
    best /= best.sum(1, keepdims=True)
    return best, best_err


def resize_rgba(img, size):
    return img.convert('RGBa').resize((size, size), Image.LANCZOS).convert('RGBA')


def main():
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'extension' / 'icons' / 'custom' / 'source-color.png'
    im = np.asarray(Image.open(source).convert('RGBA')).astype(np.float64)
    h, w = im.shape[:2]
    cols = np.array([p[2] for p in PALETTE], dtype=np.float64)
    layers = np.array([LAYER.get(p[1], 2) for p in PALETTE])
    weights, err = solve(im[..., :3].reshape(-1, 3), cols, layers)
    weights = weights.reshape(h, w, len(PALETTE))
    alpha = im[..., 3] / 255
    print(f'mean squared reconstruction error: {err.mean():.2f}')

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for region in REGIONS:
        coverage = np.zeros((h, w))
        light = np.zeros((h, w))
        base = None
        for idx, (_, reg, rgb) in enumerate(PALETTE):
            if reg != region:
                continue
            if base is None:
                base = luminance(rgb)
            coverage += weights[..., idx]
            light += weights[..., idx] * (luminance(rgb) / base)
        with np.errstate(divide='ignore', invalid='ignore'):
            shade = np.where(coverage > 1e-6, light / np.maximum(coverage, 1e-9), 1.0)
        shade = np.clip(shade, 0, 1)
        out = np.zeros((h, w, 4), dtype=np.uint8)
        out[..., 0] = np.round(shade * 255)
        out[..., 3] = np.round(np.clip(coverage * alpha, 0, 1) * 255)
        img = resize_rgba(Image.fromarray(out, 'RGBA'), MASK_SIZE)
        img.save(OUT_DIR / f'{region}.png', optimize=True)
        print('wrote', (OUT_DIR / f'{region}.png').relative_to(ROOT))


if __name__ == '__main__':
    main()
