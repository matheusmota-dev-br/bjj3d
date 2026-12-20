# Contact sheets from qa/screenshots/visual -> qa/screenshots/contact/ (Pillow).
#   python3 qa/scripts/contact-sheets.py
import glob, json, os, re
from PIL import Image, ImageDraw
root = os.path.join(os.path.dirname(__file__), "..", "..")
V, C = os.path.join(root, "qa/screenshots/visual"), os.path.join(root, "qa/screenshots/contact")
os.makedirs(C, exist_ok=True)
def sheet(files, cols, w, out, labels=None, title=None):
    if not files: return
    ims = [Image.open(f).convert("RGB") for f in files]
    h = int(ims[0].height * w / ims[0].width)
    rows = (len(ims) + cols - 1) // cols
    top = 28 if title else 0
    S = Image.new("RGB", (cols * w, rows * (h + 16) + top), (12, 14, 20))
    d = ImageDraw.Draw(S)
    if title: d.text((6, 6), title, fill=(255, 220, 120))
    for k, im in enumerate(ims):
        x, y = (k % cols) * w, top + (k // cols) * (h + 16)
        S.paste(im.resize((w, h)), (x, y))
        d.text((x + 4, y + h + 2), labels[k] if labels else os.path.basename(files[k]), fill=(220, 220, 220))
    S.save(out, quality=85)
meta = json.load(open(os.path.join(root, "qa/results/visual-meta.json"))) if os.path.exists(os.path.join(root, "qa/results/visual-meta.json")) else {}
ids = sorted({int(m.group(1)) for f in glob.glob(f"{V}/t*-*.png") if (m := re.match(r"t(\d+)-", os.path.basename(f)))})
for i in ids:
    files = [f"{V}/t{i}-{cam}-{p:03d}.png" for cam in ("directed", "side") for p in (0, 25, 50, 75, 100)]
    files = [f for f in files if os.path.exists(f)]
    sheet(files, 5, 320, f"{C}/t{i}.jpg", [os.path.basename(f)[:-4] for f in files], f"t/{i} · {meta.get(str(i), {}).get('title', '')}")
# overview: 50 % directed for every sample
ov = [f"{V}/t{i}-directed-050.png" for i in ids if os.path.exists(f"{V}/t{i}-directed-050.png")]
sheet(ov, 8, 240, f"{C}/overview-50pct.jpg", [f"t/{os.path.basename(f).split('-')[0][1:]}" for f in ov], "Alle Stichproben bei 50 % (directed)")
for theme in ("dark", "light"):
    fs = sorted(glob.glob(f"{V}/set-{theme}-*.png"))
    sheet(fs, 6, 300, f"{C}/settings-{theme}.jpg", [os.path.basename(f)[4:-4] for f in fs], f"Aussehen × Kleidung × Umgebung ({theme})")
sheet(sorted(glob.glob(f"{V}/cog-*.png")), 3, 320, f"{C}/cog.jpg", None, "CoG-Anzeige")
sheet(sorted(glob.glob(f"{V}/mobile-*.png")), 6, 220, f"{C}/mobile.jpg", None, "Mobil 390×844 @3x")
print("sheets:", len(os.listdir(C)))
