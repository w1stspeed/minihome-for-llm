"""도트화 후처리기 실험: 생성 이미지 -> 규격 도트 (400x200 미니룸)."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

src, ref, out = sys.argv[1], sys.argv[2], sys.argv[3]
W, H = 400, 200
SCALE = 3

im = Image.open(src).convert("RGB")
# 2:1로 자르기 (위쪽 벽 일부와 아래 검은 영역 제외)
w, h = im.size
ch = w // 2
top = 100
im = im.crop((0, top, w, top + ch))


def naive(img):
    return img.resize((W, H), Image.NEAREST)


def box(img):
    return img.resize((W, H), Image.BOX)


def mode_down(img):
    """셀마다 가장 많이 나온 색(대표색)을 고른다. 경계가 섞이지 않아 선이 또렷하다."""
    a = np.asarray(img).astype(np.int32)
    ys = np.linspace(0, a.shape[0], H + 1).astype(int)
    xs = np.linspace(0, a.shape[1], W + 1).astype(int)
    # 먼저 색을 거칠게 묶어 비슷한 색이 같은 표를 받게 한다
    q = (a // 12) * 12 + 6
    o = np.zeros((H, W, 3), np.uint8)
    for j in range(H):
        for i in range(W):
            c = q[ys[j]:ys[j + 1], xs[i]:xs[i + 1]].reshape(-1, 3)
            # 셀 가장자리는 이웃 셀과 섞인 경우가 많아 가운데만 본다
            cy, cx = (ys[j + 1] - ys[j]), (xs[i + 1] - xs[i])
            inner = q[ys[j] + cy // 4: ys[j + 1] - cy // 4 or None,
                      xs[i] + cx // 4: xs[i + 1] - cx // 4 or None].reshape(-1, 3)
            c = inner if len(inner) else c
            v, n = np.unique(c, axis=0, return_counts=True)
            o[j, i] = np.clip(v[n.argmax()], 0, 255)
    return Image.fromarray(o)


def quant(img, n):
    return img.quantize(colors=n, method=Image.Quantize.MEDIANCUT, kmeans=4,
                        dither=Image.Dither.NONE).convert("RGB")


def colors(img):
    return len(np.unique(np.asarray(img.convert("RGB")).reshape(-1, 3), axis=0))


variants = [
    ("원본 (Muse 생성, 축소 표시)", im.resize((W * SCALE, H * SCALE), Image.LANCZOS), colors(im)),
    ("A. 단순 축소 (nearest)", naive(im), None),
    ("B. 대표색 축소 + 48색", quant(mode_down(im), 48), None),
    ("C. 평균 축소 + 32색", quant(box(im), 32), None),
    ("D. 대표색 축소 + 32색", quant(mode_down(im), 32), None),
]
refimg = Image.open(ref).convert("RGB")
variants.append(("참고: 원작 미니룸 400x200", refimg, None))

try:
    font = ImageFont.truetype("/System/Library/Fonts/AppleSDGothicNeo.ttc", 26)
except OSError:
    font = ImageFont.load_default()

LABEL = 44
sheet = Image.new("RGB", (W * SCALE, len(variants) * (H * SCALE + LABEL)), "white")
d = ImageDraw.Draw(sheet)
for k, (name, img, c) in enumerate(variants):
    y = k * (H * SCALE + LABEL)
    c = c if c is not None else colors(img)
    d.text((10, y + 8), f"{name}   ·   {c:,}색", fill="black", font=font)
    big = img if img.size == (W * SCALE, H * SCALE) else img.resize((W * SCALE, H * SCALE), Image.NEAREST)
    sheet.paste(big, (0, y + LABEL))
    if img.size == (W, H):
        img.save(f"{out}_{k}.png")
sheet.save(f"{out}_sheet.png")

# 미니미 부분 확대 비교 (8배)
box_px = (165, 115, 235, 195)  # 400x200 좌표계에서 미니미 주변
crops = [("원본", im.resize((W, H), Image.LANCZOS)), ("A 단순", variants[1][1]),
         ("C 평균32", variants[3][1]), ("D 대표색32", variants[4][1])]
cw, chh = (box_px[2] - box_px[0]) * 6, (box_px[3] - box_px[1]) * 6
zs = Image.new("RGB", (cw * len(crops), chh + LABEL), "white")
dz = ImageDraw.Draw(zs)
for k, (name, img) in enumerate(crops):
    if name == "원본":
        # 원본은 고해상도 그대로 같은 영역을 잘라 보여준다
        sx = im.size[0] / W
        c = im.crop(tuple(int(v * sx) for v in box_px)).resize((cw, chh), Image.LANCZOS)
    else:
        c = img.crop(box_px).resize((cw, chh), Image.NEAREST)
    zs.paste(c, (k * cw, LABEL))
    dz.text((k * cw + 8, 8), name, fill="black", font=font)
zs.save(f"{out}_zoom.png")
print("done", [(v[0], v[2] if v[2] else colors(v[1])) for v in variants])
