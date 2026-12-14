"""원래 격자(크기+시작점)를 찾아 그 격자에 맞춰 정리한다."""
import sys, numpy as np
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB"); a = np.asarray(im).astype(np.float32)
H, W = a.shape[:2]
reg = a[150:650, 1000:1500]  # 디테일 많은 영역에서 격자 추정

def err(cell, ox, oy, img):
    h, w = img.shape[:2]
    ys = np.arange(oy, h, cell); xs = np.arange(ox, w, cell)
    # 각 칸 중심 색으로 복원 후 원본과 차이
    cy = np.clip((ys + cell / 2).astype(int), 0, h - 1); cx = np.clip((xs + cell / 2).astype(int), 0, w - 1)
    small = img[cy][:, cx]
    yi = np.clip(((np.arange(h) - oy) // cell).astype(int), 0, len(ys) - 1)
    xi = np.clip(((np.arange(w) - ox) // cell).astype(int), 0, len(xs) - 1)
    rec = small[yi][:, xi]
    return np.abs(rec - img).mean()

best = min(((err(c, ox, oy, reg), c, ox, oy) for c in np.arange(3.0, 6.01, 0.05)
            for ox in np.arange(0, 6, 0.5) for oy in np.arange(0, 6, 0.5) if ox < c and oy < c))
print("best err %.2f cell %.2f ox %.1f oy %.1f" % best)
_, c, ox, oy = best
ox = (ox + 1000) % c; oy = (oy + 150) % c
ys = np.arange(oy, H, c); xs = np.arange(ox, W, c)
cy = np.clip((ys + c / 2).astype(int), 0, H - 1); cx = np.clip((xs + c / 2).astype(int), 0, W - 1)
small = Image.fromarray(a[cy][:, cx].astype(np.uint8))
small = small.quantize(colors=64, method=Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE).convert("RGB")
print("logical", small.size, "colors", len(set(small.getdata())))
small.save("room2_snap.png")
big = small.resize((round(small.size[0] * c), round(small.size[1] * c)), Image.NEAREST)
z = (1000, 160, 1520, 480)
orig = im.crop(z).resize((1040, 640), Image.LANCZOS)
snp = big.crop((int(z[0] - ox), int(z[1] - oy), int(z[2] - ox), int(z[3] - oy))).resize((1040, 640), Image.NEAREST)
sheet = Image.new("RGB", (2080, 640), "white"); sheet.paste(orig, (0, 0)); sheet.paste(snp, (1040, 0)); sheet.save("room2_snap_zoom.png")
