# SPDX-License-Identifier: MIT
"""Board images for the README, in docs/images/v1.2/.

Run with KiCad's Python (it has pcbnew and Pillow) from the repo root:

    "C:/Program Files/KiCad/10.0/bin/python.exe" tools/make-board-images.py [board.kicad_pcb] [out_dir]

The board defaults to SNAP_Power_Controller.kicad_pcb and out_dir to docs/images/v1.2. The board is
only read, never saved; scratch files (raw renders, a copy of the board without zones) go to a temp
folder that is deleted at the end.

Writes:
  board-angle.png, board-top.png, board-back.png   3D renders (kicad-cli), cropped to the board
  pinout.png                                         top render with connector callouts
  jumpers.png                                        back render with solder jumper and wire pad callouts
  layout-top.svg, layout-bottom.svg                  copper plots: GND pour dark, tracks bright, silkscreen
"""
import json, os, re, shutil, subprocess, sys, tempfile

import pcbnew
from PIL import Image, ImageChops, ImageDraw, ImageFont

KICAD_CLI = os.environ.get("KICAD_CLI", r"C:\Program Files\KiCad\10.0\bin\kicad-cli.exe")
BOARD = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "SNAP_Power_Controller.kicad_pcb")
OUT = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join("docs", "images", "v1.2"))

# Board geometry (abs mm in the editor): outline, chamfer, hole centres.
X0, Y0, X1, Y1, CHAMFER = 101.85, 100.0, 138.25, 124.6, 1.0
HOLES_MM = {"H1": (104.35, 102.5), "H2": (135.75, 102.5), "H3": (104.35, 121.1), "H4": (135.75, 121.1)}
RENDER_W, RENDER_H = 2400, 1600
# Where the holes land in a fit-to-board render of RENDER_W x RENDER_H (search starts here).
HOLE_GUESS = {"top": {"H1": (525, 368), "H2": (1853, 368), "H3": (525, 1155), "H4": (1853, 1155)},
              "bottom": {"H1": (1853, 368), "H2": (525, 368), "H3": (1853, 1155), "H4": (525, 1155)}}
CROP = (400, 245, 1985, 1325)  # board area of the raw render used by the annotated images

# Back-side labels that belong to each solder jumper (B.Silkscreen text).
JUMPER_LABELS = {"JP2": ("12V (20V MAX)", "6V: OPEN", "5V"), "JP5": ("TEMP CUTOFF",), "JP4": ("0.8A CHARGE",)}


def run(*args):
    r = subprocess.run([KICAD_CLI, *args], capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(f"kicad-cli {' '.join(args[:3])} failed:\n{r.stdout}\n{r.stderr}")


# ---------------------------------------------------------------- board data (read only)
def read_board(path):
    b = pcbnew.LoadBoard(path)
    mm = pcbnew.ToMM
    parts = {}
    for fp in b.GetFootprints():
        bb = fp.GetBoundingBox(False)
        pads = [{"num": p.GetNumber(), "net": p.GetNetname(), "x": mm(p.GetPosition().x), "y": mm(p.GetPosition().y)}
                for p in fp.Pads()]
        parts[fp.GetReference()] = {"x": mm(fp.GetPosition().x), "y": mm(fp.GetPosition().y), "pads": pads,
                                    "box": [mm(bb.GetLeft()), mm(bb.GetTop()), mm(bb.GetRight()), mm(bb.GetBottom())]}
    labels = {}
    for d in b.GetDrawings():
        if d.GetLayer() == pcbnew.B_SilkS and d.GetClass() == "PCB_TEXT":
            bb = d.GetEffectiveTextShape().BBox()
            labels[d.GetText()] = [mm(bb.GetLeft()), mm(bb.GetTop()), mm(bb.GetRight()), mm(bb.GetBottom())]
    return parts, labels


def strip_zones(src, dst):
    """Copy of the board file without its (zone ...) blocks, for a tracks-only plot."""
    s = open(src, encoding="utf8").read()
    out, i = [], 0
    while True:
        j = s.find("\n\t(zone", i)
        if j < 0:
            out.append(s[i:]); break
        out.append(s[i:j + 1])
        k, depth = j + 2, 0
        while True:
            c = s[k]
            if c == "(":
                depth += 1
            elif c == ")":
                depth -= 1
                if depth == 0:
                    break
            elif c == '"':
                k += 1
                while s[k] != '"':
                    k += 2 if s[k] == "\\" else 1
            k += 1
        i = k + 1
    open(dst, "w", encoding="utf8", newline="\n").write("".join(out))


# ---------------------------------------------------------------- renders
def render(tmp):
    common = ["--use-board-stackup-colors", "--background", "transparent", "--quality", "high", "--width", str(RENDER_W), "--height", str(RENDER_H)]
    run("pcb", "render", "--side", "top", *common, "-o", os.path.join(tmp, "top.png"), BOARD)
    run("pcb", "render", "--side", "bottom", *common, "-o", os.path.join(tmp, "bottom.png"), BOARD)
    run("pcb", "render", "--side", "top", "--rotate", "-35,0,-22", "--perspective", "--zoom", "0.92", *common,
        "-o", os.path.join(tmp, "angle.png"), BOARD)


def find_holes(path, guesses):
    """Centre of the see-through or dark pixels near each expected hole position."""
    im = Image.open(path).convert("RGBA"); px = im.load()
    out = {}
    for k, (gx, gy) in guesses.items():
        sx = sy = n = 0
        for y in range(gy - 60, gy + 60):
            for x in range(gx - 60, gx + 60):
                r, g, b, a = px[x, y]
                if a < 220 or (r + g + b) < 40:
                    sx += x; sy += y; n += 1
        if n == 0:
            sys.exit(f"no hole found near {k} in {path}: the render framing changed, update HOLE_GUESS")
        out[k] = (sx / n, sy / n)
    return out


def crop_render(src, dst, width, margin=24):
    im = Image.open(src).convert("RGBA")
    l, t, r, b = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    im = im.crop((max(0, l - margin), max(0, t - margin), min(im.width, r + margin), min(im.height, b + margin)))
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(dst, optimize=True)
    print(os.path.basename(dst), im.size)


# ---------------------------------------------------------------- annotated images
BG, PANEL, INK, CYAN = (13, 17, 23), (22, 27, 34), (230, 237, 243), (0, 229, 255)
SOLAR, BATT, LOAD, SW = (240, 180, 41), (255, 107, 107), (77, 171, 247), (177, 151, 252)
I2C, INFO, TEMP, GREEN = (99, 230, 190), (255, 169, 77), (255, 146, 43), (105, 219, 124)


def font(name, size):
    try:
        return ImageFont.truetype(os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts", name), size)
    except OSError:
        return ImageFont.load_default(size)


f_title, f_sub, f_head = font("consolab.ttf", 50), font("consola.ttf", 30), font("consolab.ttf", 34)
f_body, f_brand = font("consola.ttf", 30), font("consolab.ttf", 30)


class Canvas:
    """A cropped render on a dark page with margins; cv() maps board mm to page pixels."""

    def __init__(self, render_png, holes, mirror, ML, MT, MR, MB):
        sgn = -1 if mirror else 1
        h = holes
        self.S = ((h["H2"][0] - h["H1"][0]) * sgn / (HOLES_MM["H2"][0] - HOLES_MM["H1"][0])
                  + (h["H3"][1] - h["H1"][1]) / (HOLES_MM["H3"][1] - HOLES_MM["H1"][1])) / 2
        self.OX = sum(h[k][0] - sgn * self.S * HOLES_MM[k][0] for k in HOLES_MM) / 4
        self.OY = sum(h[k][1] - self.S * HOLES_MM[k][1] for k in HOLES_MM) / 4
        self.sgn = sgn
        r = Image.open(render_png).convert("RGBA").crop(CROP)
        c, g = CHAMFER, 0.06
        poly = [(X0 + c, Y0 - g), (X1 - c, Y0 - g), (X1 + g, Y0 + c), (X1 + g, Y1 - c),
                (X1 - c, Y1 + g), (X0 + c, Y1 + g), (X0 - g, Y1 - c), (X0 - g, Y0 + c)]
        m = Image.new("L", r.size, 0)
        ImageDraw.Draw(m).polygon([self._rp(*p) for p in poly], fill=255)
        r.putalpha(ImageChops.darker(r.getchannel("A"), m))
        self.ML, self.MT, self.rw, self.rh = ML, MT, r.width, r.height
        self.W, self.H = ML + r.width + MR, MT + r.height + MB
        self.img = Image.new("RGBA", (self.W, self.H), BG + (255,))
        self.img.alpha_composite(r, (ML, MT))
        self.d = ImageDraw.Draw(self.img)

    def _rp(self, x, y):
        return (self.OX + self.sgn * self.S * x - CROP[0], self.OY + self.S * y - CROP[1])

    def cv(self, x, y):
        px, py = self._rp(x, y)
        return (px + self.ML, py + self.MT)

    def box(self, b, grow=0.2):
        xa, ya = self.cv(b[0] - grow, b[1] - grow)
        xb, yb = self.cv(b[2] + grow, b[3] + grow)
        return [min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb)]

    def hl(self, b, col):
        self.d.rounded_rectangle(b, radius=9, outline=BG, width=9)
        self.d.rounded_rectangle(b, radius=9, outline=col, width=5)

    def callout(self, cx, cy, col, head, lines, target, w=None):
        d, pad = self.d, 22
        tw = max([d.textlength(head, font=f_head)] + [d.textlength(l, font=f_body) for l in lines])
        bw = w or tw + 2 * pad + 10
        bh = pad * 2 + 42 + 38 * len(lines)
        b = [cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2]
        tx, ty = target
        ax = min(max(tx, b[0] + 30), b[2] - 30)   # leave the box from the side nearest the target
        ay = min(max(ty, b[1] + 25), b[3] - 25)
        if b[0] <= tx <= b[2]:
            ay = b[1] if ty < b[1] else b[3]
        else:
            ax = b[0] if tx < b[0] else b[2]
        d.line([(ax, ay), (tx, ty)], fill=BG, width=10)
        d.line([(ax, ay), (tx, ty)], fill=col, width=5)
        d.ellipse([tx - 11, ty - 11, tx + 11, ty + 11], fill=col, outline=BG, width=3)
        d.rounded_rectangle(b, radius=14, fill=PANEL, outline=col, width=4)
        d.text((b[0] + pad + 4, b[1] + pad - 4), head, font=f_head, fill=col)
        for i, l in enumerate(lines):
            d.text((b[0] + pad + 4, b[1] + pad + 42 + 38 * i), l, font=f_body, fill=INK)
        return b

    @staticmethod
    def edge(b, s):
        return {"top": ((b[0] + b[2]) / 2, b[1]), "bottom": ((b[0] + b[2]) / 2, b[3]),
                "left": (b[0], (b[1] + b[3]) / 2), "right": (b[2], (b[1] + b[3]) / 2)}[s]

    def titles(self, title, sub):
        self.d.text((60, 40), title, font=f_title, fill=INK)
        self.d.text((62, 104), sub, font=f_sub, fill=CYAN)
        self.d.text((self.W - 320, self.H - 64), "JAISORGADGETS", font=f_brand, fill=CYAN)

    def save(self, path, width):
        im = self.img.convert("RGB")
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.save(path, optimize=True)
        print(os.path.basename(path), im.size)


def union(*boxes):
    return [min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)]


def pinout(P, holes, render_png, dst):
    c = Canvas(render_png, holes, False, 640, 470, 720, 360)
    B = {r: c.box(P[r]["box"], 0.12) for r in ("J1", "J2", "J3", "J4")}
    B.update({r: c.box(P[r]["box"], 0.0) for r in ("J5", "J6", "J7", "J8", "J9")})
    B["J78"], B["J12"], B["J43"] = union(B["J7"], B["J8"]), union(B["J1"], B["J2"]), union(B["J4"], B["J3"])
    B["U3"] = c.box(P["U3"]["box"], 0.15)
    B["LEDS"] = c.box([106.5, 112.31, 109.55, 115.5], 0.05)   # D4, D3
    B["CUT"] = c.box([105.3, 113.6, 106.0, 115.4], 0.0)        # LED cut mark
    for k, col in (("J12", SOLAR), ("J43", SOLAR), ("J9", I2C), ("J5", BATT), ("J6", LOAD), ("J78", SW),
                   ("U3", TEMP), ("LEDS", INFO), ("CUT", INFO)):
        c.hl(B[k], col)
    c.titles("SNAP Power Controller v1.2 LiFePO4  \u00b7  pinout", "top side \u00b7 + is the left pin on every power connector")
    c.callout(c.edge(B["J12"], "top")[0] - 40, 300, SOLAR, "J1 J2  SOLAR  (+S1\u2212 +S2\u2212)",
              ["Micro JST 1.25, 6V panels as supplied", "Other panels: set JP2 on the back"], c.edge(B["J12"], "top"))
    c.callout(c.edge(B["J9"], "top")[0] + 330, 300, I2C, "J9  I2C  (INA3221 at 0x42)",
              ["1 VCC  2 GND  3 SCL  4 SDA", "VCC 3.3\u20135V from the node"], c.edge(B["J9"], "top"))
    RX = c.ML + c.rw + 30 + 330
    c.callout(RX, c.edge(B["J5"], "right")[1] - 60, BATT, "J5  BATTERY  (+1S BATT\u2212)",
              ["One protected LiFePO4 cell, 3.6V", "Reversed cell is blocked (Q2)"], c.edge(B["J5"], "right"), 640)
    c.callout(RX, c.edge(B["J6"], "right")[1] + 120, LOAD, "J6  LOAD  (+LOAD\u2212)",
              ["To the node, 1A max", "Off at 3.2V, back on at 3.35V"], c.edge(B["J6"], "right"), 640)
    c.callout(RX, B["J78"][3] + 190, SW, "J7 SW BATT  \u00b7  J8 SW LOAD",
              ["2.54mm: a switch or a jumper cap", "J7 (upper) open: cell disconnected",
               "J8 (lower) open: node off,", "the cell keeps charging"], (B["J78"][2] - 60, B["J78"][3]), 640)
    c.callout(c.edge(B["J43"], "bottom")[0] - 60, c.MT + c.rh + 150, SOLAR, "J4 J3  SOLAR  (+S4\u2212 +S3\u2212)",
              ["Up to four panels in parallel", "0.5A per input"], c.edge(B["J43"], "bottom"))
    LX = c.ML - 30 - 300
    c.callout(LX, c.edge(B["U3"], "left")[1] - 40, TEMP, "U3  TEMPERATURE",
              ["Charging stops below 0\u00b0C", "and above 46\u00b0C (board temp)"], c.edge(B["U3"], "left"), 580)
    cut = (B["CUT"][0], B["CUT"][1] + 4)
    c.callout(LX, cut[1] + 60, INFO, "LED  cut mark",
              ["Red: charging. Green: full", "Cut the trace at the mark", "to turn the LEDs off"], cut, 580)
    c.save(dst, 2200)


def jumpers(P, labels, holes, render_png, dst):
    c = Canvas(render_png, holes, True, 200, 470, 760, 360)
    B = {}
    for jp, texts in JUMPER_LABELS.items():   # each jumper with its printed labels
        B[jp] = c.box(union(P[jp]["box"], *(labels[t] for t in texts)), 0.1)
    # The battery chemistry marker (knockout text) sits under JP2's labels; JP2's footprint box reaches it.
    # pcbnew gives the marker's ink box, and its white box starts 0.13 mm higher: stop JP2's frame midway.
    for word in ("LITHIUM", "LIFEPO4"):
        if word in labels:
            B["JP2"][3] = min(B["JP2"][3], c.box(labels[word], 0.31)[1])

    def wire(r):   # the two 1.6 x 2.0 mm back pads of a solar connector
        ps = [p for p in P[r]["pads"] if abs(p["y"] - P[r]["y"]) > 1.0]
        xs, ys = [p["x"] for p in ps], [p["y"] for p in ps]
        return c.box([min(xs) - 0.85, min(ys) - 1.05, max(xs) + 0.85, max(ys) + 1.05], 0.0)

    B["W12"], B["W43"] = union(wire("J1"), wire("J2")), union(wire("J4"), wire("J3"))
    for k, col in (("W12", SOLAR), ("W43", SOLAR), ("JP2", SOLAR), ("JP5", TEMP), ("JP4", GREEN)):
        c.hl(B[k], col)
    c.titles("SNAP Power Controller v1.2 LiFePO4  \u00b7  back", "solder jumpers and panel wire pads \u00b7 set them before mounting")
    RX = c.ML + c.rw + 30 + 350
    c.callout(RX, c.edge(B["JP5"], "right")[1] - 150, TEMP, "TEMP CUTOFF  (JP5)",
              ["Bridged as supplied: on", "Cut it to charge at any temperature"], c.edge(B["JP5"], "right"), 700)
    c.callout(RX, c.edge(B["JP2"], "right")[1] + 210, SOLAR, "PANEL VOLTAGE  (JP2, 3-way)",
              ["Set it for your panels:",
               "5V panels     middle + 5V",
               "6V panels     open (as supplied)",
               "10V panels    all three",
               "12V panels    middle + 12V",
               "Each gets the most from its panels",
               "20V open-circuit maximum"], c.edge(B["JP2"], "right"), 700)
    c.callout(c.edge(B["JP4"], "bottom")[0] - 330, c.MT + c.rh + 150, GREEN, "0.8A CHARGE  (JP4)",
              ["Bridged as supplied: 0.8A", "Cut it for 0.4A (small cells)"], c.edge(B["JP4"], "bottom"), 600)
    c.callout(c.edge(B["W43"], "bottom")[0] + 120, c.MT + c.rh + 150, SOLAR, "PANEL WIRE PADS  S3 S4",
              ["Same, behind J3 and J4", "Use a pad or the connector"], c.edge(B["W43"], "bottom"))
    c.callout(c.edge(B["W12"], "top")[0] - 200, 300, SOLAR, "PANEL WIRE PADS  S1 S2",
              ["2.54mm, behind J1 and J2", "\u2212 left, + right from the back"], c.edge(B["W12"], "top"))
    c.save(dst, 1900)


# ---------------------------------------------------------------- copper layout plots
def layout_svgs(tmp):
    nz = os.path.join(tmp, "nozones.kicad_pcb")
    strip_zones(BOARD, nz)
    pro = os.path.splitext(BOARD)[0] + ".kicad_pro"
    if os.path.exists(pro):
        shutil.copy(pro, os.path.splitext(nz)[0] + ".kicad_pro")   # read the project, write only the temp copy
    for side in ("F", "B"):
        mirror = ["--mirror"] if side == "B" else []
        base = ["pcb", "export", "svg", "--mode-single", *mirror, "--page-size-mode", "2", "--exclude-drawing-sheet"]
        run(*base, "--layers", f"{side}.Cu", "-o", os.path.join(tmp, f"L_{side}_pour.svg"), BOARD)
        run(*base, "--layers", f"{side}.Cu", "-o", os.path.join(tmp, f"L_{side}_trk.svg"), nz)
        run(*base, "--layers", f"{side}.Silkscreen,Edge.Cuts", "-o", os.path.join(tmp, f"L_{side}_silk.svg"), BOARD)

    bg, board, ink = "#0d1117", "#14201a", "#e6edf3"
    W, H, PAD = X1 - X0, Y1 - Y0, 1.2

    def body(path, colours):
        s = open(path, encoding="utf8").read()
        s = s[s.index("<g "):s.rindex("</svg>")]
        s = re.sub(r"<title>.*?</title>|<desc>.*?</desc>", "", s, flags=re.S)
        for a, b in colours.items():
            s = re.sub(a, b, s, flags=re.I)
        return s

    def build(side, copper, bright, dim, label, dst):
        pour = body(os.path.join(tmp, f"L_{side}_pour.svg"), {copper: dim, "#FFFFFF": board})
        trk = body(os.path.join(tmp, f"L_{side}_trk.svg"), {copper: bright, "#FFFFFF": board})
        silk = body(os.path.join(tmp, f"L_{side}_silk.svg"),
                    {"#F2EDA1": ink, "#E8B2A7": ink, "#D0D2CD": ink, "#FFFFFF": ink})
        c = CHAMFER
        outline = f"M{c},0 L{W-c},0 L{W},{c} L{W},{H-c} L{W-c},{H} L{c},{H} L0,{H-c} L0,{c} Z"
        vw, vh = W + 2 * PAD, H + 2 * PAD + 1.6
        svg = f'''<?xml version="1.0" standalone="no"?>
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="{vw * 24:.0f}" height="{vh * 24:.0f}" viewBox="{-PAD} {-PAD} {vw:.1f} {vh:.1f}">
<title>SNAP Power Controller v1.2 LiFePO4, {label}</title>
<rect x="{-PAD}" y="{-PAD}" width="{vw:.1f}" height="{vh:.1f}" fill="{bg}"/>
<path d="{outline}" fill="{board}"/>
{pour}
{trk}
{silk}
<text x="0" y="{H + 1.75:.2f}" font-family="Consolas, monospace" font-size="1.05" fill="{ink}">{label}</text>
</svg>
'''
        open(dst, "w", encoding="utf8", newline="\n").write(svg)
        print(os.path.basename(dst), len(svg))

    build("F", "#C83434", "#e5534b", "#3d1719", "Top copper. Darker red: GND pour", os.path.join(OUT, "layout-top.svg"))
    build("B", "#4D7FC4", "#539bf5", "#16294a", "Bottom copper, seen from the back. Darker blue: GND pour",
          os.path.join(OUT, "layout-bottom.svg"))


def main():
    os.makedirs(OUT, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="snap-images-")
    try:
        P, labels = read_board(BOARD)
        render(tmp)
        top, bottom = os.path.join(tmp, "top.png"), os.path.join(tmp, "bottom.png")
        holes = {"top": find_holes(top, HOLE_GUESS["top"]), "bottom": find_holes(bottom, HOLE_GUESS["bottom"])}
        crop_render(os.path.join(tmp, "angle.png"), os.path.join(OUT, "board-angle.png"), 1600)
        crop_render(top, os.path.join(OUT, "board-top.png"), 1400)
        crop_render(bottom, os.path.join(OUT, "board-back.png"), 1400)
        pinout(P, holes["top"], top, os.path.join(OUT, "pinout.png"))
        jumpers(P, labels, holes["bottom"], bottom, os.path.join(OUT, "jumpers.png"))
        layout_svgs(tmp)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
