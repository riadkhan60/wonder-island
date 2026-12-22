# Pastes pictures from tools/play/shots/ side by side into one, so several can be looked at together.
#
#   python3 tools/play/sheet.py <out> <columns> <cell width> <name>...
#
# Names are files in tools/play/shots/, without ".png"; the sheet is saved there as <out>.png.
import os
import sys

from PIL import Image

shots = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots")
out, cols, cw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ims = []
for name in sys.argv[4:]:
    try:
        im = Image.open(os.path.join(shots, name + ".png")).convert("RGB")
    except Exception:
        print("missing", name)
        continue
    ims.append(im.resize((cw, round(cw * im.size[1] / im.size[0]))))
if not ims:
    sys.exit("no pictures to paste")
ch = max(im.size[1] for im in ims)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (cols * cw, rows * ch), (40, 40, 40))
for i, im in enumerate(ims):
    sheet.paste(im, ((i % cols) * cw, (i // cols) * ch))
sheet.save(os.path.join(shots, out + ".png"))
print(sheet.size, len(ims))
