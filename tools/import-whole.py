"""Whole pictures instead of collages (29.10.2026, docs/GAME_VISUALS.md §12).

The audit of 29.10 found pictures made of two or three separate pictures that read wrong: the Firebird with a thing laid
on it (a kokoshnik slid off the crest, a lantern hanging in the air, another light and scale), the hand of «Мастерская»
with a thing laid under its fingertips (the egg hung under the fingers, nothing held it), the hanging pinch, key and
point stitched from the arm of one picture and the hand of another, and the seven states of the spec's gesture set drawn
by code as small dark hands. Each is drawn again as ONE picture, on a sheet listed in tools/whole-pictures.json: what the
sheet shows and why, its grid and the names its cells become, left to right and top to bottom («-» is an empty cell).

  python tools/import-whole.py --import DIR      every DIR/<sheet>.png|jpg|webp: cut, keyed, matched to the catalogue, written
  python tools/import-whole.py --import DIR --flip hold-coin,hand-down-key   cells drawn as a left hand, mirrored

The key is the flat magenta the other sheets are drawn on (tools/import-sheets.py unkey); a PNG with a real alpha channel
is taken as it is. Every picture is matched to what it replaces or stands beside, so nothing jumps when it appears: a bird
in its look on the nest of the bird without it (nest width, centre and bottom), a hand holding a thing on the arm of the
hanging hands (arm width and axis), a hanging grip on the wrist band and the socket of the hanging hands. Prints what the
game needs that it cannot measure itself.
Needs Python 3.10+, Pillow, NumPy.
"""
from __future__ import annotations

import argparse
import importlib.util
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SPEC = importlib.util.spec_from_file_location("import_sheets", ROOT / "tools" / "import-sheets.py")
GEN = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(GEN)
ART = GEN.ART
SHEETS = ROOT / "tools" / "whole-pictures.json"


def sheets() -> list[dict]:
    return json.loads(SHEETS.read_text("utf-8"))


def art(name: str) -> Image.Image:
    return Image.open(ART.OUT / f"{name}.webp").convert("RGBA")


def keyed(raw: bytes) -> np.ndarray:
    """RGBA: a picture with a real alpha channel as it is, else the magenta key divided out."""
    img = Image.open(io.BytesIO(raw))
    if img.mode in ("RGBA", "LA") or "transparency" in img.info:
        rgba = np.asarray(img.convert("RGBA"))
        if (rgba[..., 3] < 250).mean() > 0.05:
            return rgba
    return GEN.unkey(np.asarray(img.convert("RGB")))


def box(a: np.ndarray, min_px: int = 3) -> tuple[int, int, int, int] | None:
    """Rows and columns that hold the subject (a few stray key pixels are not the subject): y0, y1, x0, x1 (exclusive)."""
    rows = np.nonzero((a > 128).sum(1) >= min_px)[0]
    cols = np.nonzero((a > 128).sum(0) >= min_px)[0]
    if not len(rows) or not len(cols):
        return None
    return int(rows[0]), int(rows[-1]) + 1, int(cols[0]), int(cols[-1]) + 1


def trimmed(cell: np.ndarray) -> np.ndarray:
    b = box(cell[..., 3])
    assert b, "an empty cell"
    y0, y1, x0, x1 = b
    return cell[y0:y1, x0:x1]


def square(img: Image.Image, size: int, margin: float = 1.1) -> Image.Image:
    side = int(max(img.size) * margin)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(img, ((side - img.width) // 2, (side - img.height) // 2))
    return ART.resize(sq, (size, size))


def flipped(name: str, img: Image.Image, flips: set[str]) -> Image.Image:
    return img.transpose(Image.FLIP_LEFT_RIGHT) if name in flips else img


def import_gestures(manifest: dict, job: dict, raw: bytes, flips: set[str]):
    cells = GEN.grid_cells(keyed(raw), *job["grid"])
    for name, cell in zip(job["names"], cells):
        if name != "-":
            GEN.put(manifest, name, square(flipped(name, Image.fromarray(trimmed(cell), "RGBA"), flips), 256), raw)


def arm(a: np.ndarray, rows=(2, 30)) -> tuple[float, int]:
    """The axis and the width of a hanging arm: its top rows."""
    top = a[rows[0]:rows[1]] > 128
    cols = np.nonzero(top.any(0))[0]
    return (cols[0] + cols[-1]) / 2, int(cols[-1] - cols[0] + 1)


def components(mask: np.ndarray) -> list[np.ndarray]:
    """The 4-connected parts of a mask, biggest first, each as an array of flat indices."""
    h, w = mask.shape
    flat = mask.ravel().copy()
    parts = []
    for start in np.flatnonzero(flat):
        if not flat[start]:
            continue
        flat[start] = False
        stack, part = [int(start)], []
        while stack:
            i = stack.pop()
            part.append(i)
            y, x = divmod(i, w)
            for j in ((i - w) if y else -1, (i + w) if y < h - 1 else -1, (i - 1) if x else -1, (i + 1) if x < w - 1 else -1):
                if j >= 0 and flat[j]:
                    flat[j] = False
                    stack.append(j)
        parts.append(np.array(part))
    return sorted(parts, key=len, reverse=True)


def thing_mask(p: np.ndarray, band: int) -> np.ndarray:
    """The thing in a hand holding it: bright coloured pixels — the shell is white, the joints graphite, the palm light a
    small dot — away from the cyan wrist band; its big parts only, with the highlights they enclose. Empty when the thing
    is as pale as the shell (the egg, the cup, the dumbbell): then only the plain skin holds it whole (src/games/grip.js)."""
    rgb = p[..., :3].astype(np.float64) / 255
    mx, mn = rgb.max(2), rgb.min(2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    solid = p[..., 3] > 128
    m = solid & (sat > 0.24) & (mx > 0.35)
    h = len(p)
    m[max(0, band - h // 30):band + h // 30] = False  # the cyan band is not a thing
    parts = components(m)
    if not parts or len(parts[0]) < 0.015 * solid.sum():
        return np.zeros_like(m)
    keep = np.zeros(m.size, bool)
    for part in parts:
        if len(part) >= 0.2 * len(parts[0]):
            keep[part] = True
    m = keep.reshape(m.shape)
    # the highlights the thing encloses: everything the outside cannot reach
    out = ~m
    seen = np.zeros_like(m)
    seen[0, :] = out[0, :]; seen[-1, :] = out[-1, :]; seen[:, 0] = out[:, 0]; seen[:, -1] = out[:, -1]
    while True:
        grown = seen.copy()
        grown[1:] |= seen[:-1]; grown[:-1] |= seen[1:]; grown[:, 1:] |= seen[:, :-1]; grown[:, :-1] |= seen[:, 1:]
        grown &= out
        if (grown == seen).all():
            break
        seen = grown
    return ~seen & solid


def import_holds(manifest: dict, job: dict, raw: bytes, flips: set[str], centres: dict):
    ref = np.asarray(art("hand-down-rest"))
    H = ref.shape[0]
    _, ref_w = arm(ref[..., 3])
    cells = GEN.grid_cells(keyed(raw), *job["grid"])
    for name, cell in zip(job["names"], cells):
        if name == "-":
            continue
        img = flipped(name, Image.fromarray(trimmed(cell), "RGBA"), flips)
        a = np.asarray(img)[..., 3]
        cx, w = arm(a)
        k = ref_w / w
        big = ART.resize(img, (round(img.width * k), round(img.height * k)))
        half = max(cx * k, big.width - cx * k, ref.shape[1] / 2) + 4
        canvas = Image.new("RGBA", (int(np.ceil(half * 2)), big.height + 4), (0, 0, 0, 0))
        canvas.paste(big, (round(half - cx * k), 0))
        p = np.asarray(canvas)
        band = GEN.band_row(canvas)
        mask = thing_mask(p, band)
        if name in centres:
            ox, oy = centres[name][0] * canvas.width, centres[name][1] * canvas.height
        elif mask.any():
            ys, xs = np.nonzero(mask)
            ox, oy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
        else:  # a pale thing: its centre a little above the lowest point of the picture, under the fingers
            b = box(p[..., 3])
            ox, oy = half, b[1] - 0.12 * H
        GEN.put(manifest, name, canvas, raw)
        if mask.any():
            obj = p.copy()
            obj[~mask, 3] = 0
            GEN.put(manifest, f"{name}-obj", Image.fromarray(obj, "RGBA"), raw)
        meta = [round(float(v), 4) for v in ((ox - half) / H, oy / H, canvas.width / H, canvas.height / H, band / canvas.height)]
        manifest.setdefault("holds", {})[name] = meta
        print(f"  {name}: thing at {meta[:2]}, picture {meta[2:4]}, band {meta[4]}" + ("" if mask.any() else "  (pale thing: no cut-out — only the plain skin holds it whole)"))


def import_hang_grips(manifest: dict, job: dict, raw: bytes, flips: set[str]):
    """Whole hanging grips laid on the hanging hands: the same wrist width, the band on the same row, the arm's own top rows
    stretched up to the top edge if it is shorter; fingers that reach past the frame make the hand a little smaller about the band."""
    ref_img = art("hand-down-rest")
    ref = np.asarray(ref_img)
    H, W = ref.shape[:2]
    rband = GEN.band_row(ref_img)
    rcx, _ = arm(ref[..., 3])
    rows = np.nonzero((ref[rband - 2:rband + 3, :, 3] > 128).any(0))[0]
    rww = rows[-1] - rows[0] + 1
    hands = GEN.cut(keyed(raw), len(job["names"]), True)
    for name, (img, _) in zip(job["names"], hands):
        img = flipped(name, img, flips)
        a = np.asarray(img)[..., 3] > 128
        band = GEN.band_row(img)
        cols = np.nonzero(a[band - 2:band + 3].any(0))[0]
        wx, ww = (cols[0] + cols[-1]) / 2, cols[-1] - cols[0] + 1
        k = rww / ww
        reach = (np.nonzero(a.any(1))[0][-1] - band) * k
        k *= min(1.0, (0.985 * H - rband) / reach)
        big = ART.resize(img, (round(img.width * k), round(img.height * k)))
        top = rband - round(band * k)
        canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        canvas.paste(big, (round(rcx - wx * k), top))
        if top > 0:  # a shorter arm: its first rows stretched up to the top edge (a plain white cylinder)
            strip = big.crop((0, 2, big.width, 5)).resize((big.width, top + 2))
            canvas.paste(strip, (round(rcx - wx * k), 0))
        GEN.put(manifest, name, canvas, raw, GEN.GRIP_QUALITY)
        light, bnd = GEN.marks(canvas)
        rr = np.nonzero((np.asarray(canvas)[..., 3] > 128).any(1))[0]
        print(f"  light {light}  band {bnd}  tip {rr[-1] / H:.3f}  (BIONIC.hang in src/render/bionic.js)")


def nest_geometry(p: np.ndarray) -> tuple[float, float, int]:
    twigs = ART.nest_mask(p)
    ty, tx = np.nonzero(twigs)
    assert len(tx) > 500, "no nest found"
    left, right = np.percentile(tx, [1, 99])
    a = p[..., 3] > 128
    cols = np.arange(p.shape[1])
    inside = (cols >= left) & (cols <= right)
    bottom = int(np.nonzero(a[:, inside].any(1))[0][-1])
    return (left + right) / 2, right - left, bottom


def body_geometry(p: np.ndarray) -> tuple[float, float, int]:
    b = box(p[..., 3])
    return (b[2] + b[3]) / 2, b[3] - b[2], b[1]


def matched(cell: np.ndarray, base: np.ndarray, geometry) -> tuple[Image.Image, bool]:
    """The cell scaled and moved so that its nest (or body) lies where the base picture has it, on the base's frame."""
    cx, w, bottom = geometry(cell)
    bx, bw, bb = geometry(base)
    k = bw / w
    img = Image.fromarray(cell, "RGBA")
    img = ART.resize(img, (max(1, round(img.width * k)), max(1, round(img.height * k))))
    frame = Image.new("RGBA", (base.shape[1], base.shape[0]), (0, 0, 0, 0))
    x, y = round(bx - cx * k), round(bb - bottom * k)
    frame.paste(img, (x, y))
    sub = box(cell[..., 3])
    clipped = y + sub[0] * k < 0 or x + sub[2] * k < 0 or x + sub[3] * k > base.shape[1]
    return frame, clipped


def import_pets(manifest: dict, job: dict, raw: bytes, flips: set[str]):
    nested = job["kind"] == "looks"
    cells = GEN.grid_cells(keyed(raw), *job["grid"])
    for name, cell in zip(job["names"], cells):
        if name == "-":
            continue
        base_name = name.rsplit("-", 1)[0]
        base = np.asarray(art(base_name))
        cell = np.asarray(flipped(name, Image.fromarray(cell, "RGBA"), flips))
        frame, clipped = matched(cell, base, nest_geometry if nested else body_geometry)
        GEN.put(manifest, name, frame, raw, GEN.PET_QUALITY)
        if clipped:
            print(f"  {name}: the picture is wider or taller than the frame of {base_name} — cut at the edge, check it")


KINDS = {"gestures": import_gestures, "holds": import_holds, "hang-grips": import_hang_grips, "looks": import_pets, "flight": import_pets}


def import_dir(folder: Path, flips: set[str], centres: dict):
    manifest = json.loads((ART.OUT / "manifest.json").read_text("utf-8"))
    by_id = {j["id"]: j for j in sheets()}
    done = []
    for path in sorted(folder.iterdir()):
        job = by_id.get(path.stem)
        if not job or path.suffix.lower() not in (".png", ".jpg", ".jpeg", ".webp"):
            continue
        print(f"{path.name}: {job['title']}")
        raw = path.read_bytes()
        if job["kind"] == "holds":
            import_holds(manifest, job, raw, flips, centres)
        else:
            KINDS[job["kind"]](manifest, job, raw, flips)
        done.append(job["id"])
    assert done, f"{folder}: no picture named after a sheet of tools/whole-pictures.json"
    ART.write_catalogue(manifest)
    print(f"{len(done)} sheets; {len(manifest['items'])} pictures, {manifest['total_bytes'] / 1024 / 1024:.2f} MB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--import", dest="folder", required=True, help="import every sheet of this folder named after its id")
    ap.add_argument("--flip", default="", help="names of cells drawn as a left hand: mirrored")
    ap.add_argument("--centre", action="append", default=[], metavar="NAME=X,Y", help="where the thing is in a hold picture (fractions), if found wrong")
    args = ap.parse_args()
    centres = {n: [float(v) for v in xy.split(",")] for n, xy in (c.split("=") for c in args.centre)}
    import_dir(Path(args.folder), set(filter(None, args.flip.split(","))), centres)


if __name__ == "__main__":
    main()
