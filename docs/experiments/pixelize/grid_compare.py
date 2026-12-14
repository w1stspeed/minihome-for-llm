"""격자 크기별 후처리 비교: 같은 이미지를 여러 논리 해상도로 도트화한다."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
W0, H0 = im.size


def mode_down(img, w, h):
    a = np.asarray(img).astype(np.int32)
    q = (a // 12) * 12 + 6
    ys = np.linspace(0, a.shape[0], h + 1).astype(int)
    xs = np.linspace(0, a.shape[1], w + 1).astype(int)
    o = np.zeros((h, w, 3), np.uint8)
    for j in range(h):
        for i in range(w):
            cy, cx = ys[j + 1] - ys[j], xs[i + 1] - xs[i]
            c = q[ys[j] + cy // 4: ys[j + 1] - cy // 4,
                  xs[i] + cx // 4: xs[i + 1] - cx // 4].reshape(-1, 3)
            if not len(c):
                c = q[ys[j]:ys[j + 1], xs[i]:xs[i + 1]].reshape(-1, 3)
            v, n = np.unique(c, axis=0, return_counts=True)
            o[j, i] = np.clip(v[n.argmax()], 0, 255)
    return Image.fromarray(o)


def quant(img, n):
    return img.quantize(colors=n, method=Image.Quantize.MEDIANCUT, kmeans=4,
                        dither=Image.Dither.NONE).convert("RGB")


font = ImageFont.truetype("/System/Library/Fonts/AppleSDGothicNeo.ttc", 26)
# (이름, 논리 너비, 색 수)
cfg = [("격자 4px → 500×250, 64색", 500, 64),
       ("격자 5px → 400×200, 48색 (원작 규격)", 400, 48),
       ("격자 6px → 333×167, 48색", 333, 48)]
# 확대 비교 영역: 선반 위 버스·신호등·성 (원본 좌표)
zoom = (1000, 160, 1520, 480)
ZW = 520 * 2
LABEL = 44
tiles = [("원본", im.crop(zoom).resize((ZW, 320 * 2), Image.LANCZOS))]
for name, w, n in cfg:
    h = round(w * H0 / W0)
    px = quant(mode_down(im, w, h), n)
    px.save(f"{out}_{w}.png")
    big = px.resize((W0, H0), Image.NEAREST)
    tiles.append((name, big.crop(zoom).resize((ZW, 640), Image.NEAREST)))
sheet = Image.new("RGB", (ZW * 2, (640 + LABEL) * 2), "white")
d = ImageDraw.Draw(sheet)
for k, (name, t) in enumerate(tiles):
    x, y = (k % 2) * ZW, (k // 2) * (640 + LABEL)
    d.text((x + 10, y + 8), name, fill="black", font=font)
    sheet.paste(t, (x, y + LABEL))
sheet.save(f"{out}_zoom.png")
print("ok")
