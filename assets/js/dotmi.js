/* dotmi.js — 도트미 이미지의 마젠타(#FF00FF) 배경을 투명으로 바꾸고,
   캐릭터가 있는 영역만 잘라 data URL로 돌려준다.
   방 이미지에는 쓰지 않는다 (STYLE.md 2-3).
   ⚠ 틀 파일 (frame v1.0). 미니홈을 만들거나 고칠 때 이 파일은 수정하지 않는다.
     바꾸고 싶은 것은 config.json과 images/에서 바꾼다 (AGENTS.md "완성 후 수정 요청"). */
(function () {
  "use strict";

  // 마젠타에 가까운 색인지: 빨강·파랑은 높고 초록은 낮다.
  // 생성 이미지의 가장자리에는 마젠타가 살짝 섞인 색이 생기므로 여유를 둔다.
  function isMagenta(r, g, b) {
    return r > 150 && b > 150 && g < 110 && r - g > 90 && b - g > 90;
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("이미지를 불러오지 못했어요: " + src)); };
      img.src = src;
    });
  }

  // 반환: { url, width, height } — 잘라낸 이미지와 그 원래 픽셀 크기
  async function prepareDotmi(src, useMagentaKey) {
    var img = await loadImage(src);
    if (!useMagentaKey) {
      return { url: src, width: img.naturalWidth, height: img.naturalHeight };
    }
    var w = img.naturalWidth, h = img.naturalHeight;
    var canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);

    var data;
    try {
      data = ctx.getImageData(0, 0, w, h);
    } catch (e) {
      // 다른 도메인의 이미지라 픽셀을 읽을 수 없으면 원본을 그대로 쓴다
      return { url: src, width: w, height: h };
    }
    var px = data.data;
    var minX = w, minY = h, maxX = -1, maxY = -1;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        if (px[i + 3] === 0 || isMagenta(px[i], px[i + 1], px[i + 2])) {
          px[i + 3] = 0;
        } else {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return { url: src, width: w, height: h };
    ctx.putImageData(data, 0, 0);

    var cw = maxX - minX + 1, ch = maxY - minY + 1;
    var out = document.createElement("canvas");
    out.width = cw; out.height = ch;
    out.getContext("2d").drawImage(canvas, minX, minY, cw, ch, 0, 0, cw, ch);
    return { url: out.toDataURL("image/png"), width: cw, height: ch };
  }

  window.Dotmi = { prepare: prepareDotmi };
})();
