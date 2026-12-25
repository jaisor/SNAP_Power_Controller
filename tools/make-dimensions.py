# SPDX-License-Identifier: MIT
# Draws docs/images/dimensions.png: the board outline and mounting holes, to scale.
# Run with KiCad's Python (has Pillow) from the repo root:
#   "C:\Program Files\KiCad\10.0\bin\python.exe" tools/make-dimensions.py
from PIL import Image, ImageDraw, ImageFont

W, H = 2000, 450
BG = (13, 17, 23)
INK = (230, 237, 243)
DIM = (139, 148, 158)
CYAN, YELLOW = (0, 229, 255), (255, 214, 0)

FONTS = "C:/Windows/Fonts/"
box_title = ImageFont.truetype(FONTS + "consolab.ttf", 23)
box_sub = ImageFont.truetype(FONTS + "consola.ttf", 17)

BOARD_W_MM, BOARD_H_MM = 36.4, 24.6
# Mechanical data for the dimension drawing (Edge.Cuts and H1-H4 on the board). v1.2 is 1 mm taller
# than v1.1 at the bottom edge, with the holes where v1.1 has them: 2.5 mm from the top and sides, 3.5 mm from the bottom.
CHAMFER_MM, HOLE_DIA_MM = 1.0, 2.2
HOLE_INSET_SIDE_MM, HOLE_INSET_TOP_MM, HOLE_INSET_BOTTOM_MM = 2.5, 2.5, 3.5

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

d.text((70, 28), "BOARD DIMENSIONS", font=box_title, fill=INK)
d.text((70, 60), "all in mm · top view", font=box_sub, fill=CYAN)
S = 11.0  # px per mm
OX, OY = 600, 95
bw, bh, c = BOARD_W_MM * S, BOARD_H_MM * S, CHAMFER_MM * S
d.polygon([(OX + c, OY), (OX + bw - c, OY), (OX + bw, OY + c), (OX + bw, OY + bh - c),
           (OX + bw - c, OY + bh), (OX + c, OY + bh), (OX, OY + bh - c), (OX, OY + c)],
          fill=(24, 44, 30), outline=INK, width=3)
hs, ht, hb, hr = HOLE_INSET_SIDE_MM * S, HOLE_INSET_TOP_MM * S, HOLE_INSET_BOTTOM_MM * S, HOLE_DIA_MM * S / 2
holes = [(OX + hs, OY + ht), (OX + bw - hs, OY + ht), (OX + hs, OY + bh - hb), (OX + bw - hs, OY + bh - hb)]
for hx, hy in holes:
    d.ellipse((hx - hr, hy - hr, hx + hr, hy + hr), fill=BG, outline=INK, width=2)
    d.line((hx - hr - 5, hy, hx + hr + 5, hy), fill=DIM, width=1)
    d.line((hx, hy - hr - 5, hx, hy + hr + 5), fill=DIM, width=1)


def dim_h(x0, x1, y, from_y, text, colour):
    """Horizontal dimension at height y, with extension lines from from_y."""
    for x in (x0, x1):
        d.line((x, from_y, x, y + (6 if y > from_y else -6)), fill=colour, width=1)
        d.line((x - 5, y + 5, x + 5, y - 5), fill=colour, width=2)
    d.line((x0, y, x1, y), fill=colour, width=2)
    tw = d.textlength(text, font=box_sub)
    tx, ty = (x0 + x1) / 2 - tw / 2, y - 9
    d.rectangle((tx - 6, ty - 2, tx + tw + 6, ty + 20), fill=BG)
    d.text((tx, ty), text, font=box_sub, fill=colour)


def dim_v(y0, y1, x, from_x, text, colour):
    """Vertical dimension at x, with extension lines from from_x; the text sits on the outer side."""
    for y in (y0, y1):
        d.line((from_x, y, x + (6 if x > from_x else -6), y), fill=colour, width=1)
        d.line((x - 5, y + 5, x + 5, y - 5), fill=colour, width=2)
    d.line((x, y0, x, y1), fill=colour, width=2)
    tw = d.textlength(text, font=box_sub)
    tx = x + 10 if x > from_x else x - 10 - tw
    d.text((tx, (y0 + y1) / 2 - 9), text, font=box_sub, fill=colour)


dim_h(OX, OX + bw, OY - 34, OY, f"{BOARD_W_MM:g}", INK)                                    # board width
dim_h(holes[2][0], holes[3][0], OY + bh + 34, holes[2][1], f"{BOARD_W_MM - 2 * HOLE_INSET_SIDE_MM:g}", YELLOW)      # hole centres, across
dim_v(OY, OY + bh, OX - 34, OX, f"{BOARD_H_MM:g}", INK)                                    # board height
dim_v(holes[1][1], holes[3][1], OX + bw + 34, holes[1][0], f"{BOARD_H_MM - HOLE_INSET_TOP_MM - HOLE_INSET_BOTTOM_MM:g}", YELLOW)      # hole centres, down
# Hole callout, from the top-right hole
lx, ly = OX + bw + 150, OY + 6
d.line((holes[1][0] + hr * 0.7, holes[1][1] - hr * 0.7, lx - 12, ly + 12), fill=YELLOW, width=2)
NX = lx
for i, (text, colour) in enumerate((
        ("4 × Ø2.2 mounting holes for M2 screws, not plated", YELLOW),
        ("hole centres 2.5 from the top and sides, 3.5 from the bottom", YELLOW),
        ("31.4 × 18.6 apart, centre to centre", YELLOW),
        ("", INK),
        ("Outline 36.4 × 24.6, four 1 × 45° corner chamfers", INK),
        ("PCB 1.6 thick, 2 layers · parts on the top side only", INK),
        ("Solder pins of the through-hole connectors stick out the back", DIM))):
    d.text((NX, ly + i * 30), text, font=box_sub, fill=colour)

d.text((W - 300, H - 50), "JAISORGADGETS", font=box_title, fill=CYAN)
img.save("docs/images/dimensions.png", optimize=True)
print("wrote docs/images/dimensions.png", img.size)
