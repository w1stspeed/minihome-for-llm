/* chiptune.js — 오디오 파일 없이 코드로 칩튠을 연주한다 (WebAudio).
   곡은 config.json의 jukebox.chiptunes에 글자로 적는다. 형식은 AGENTS.md와 아래 설명 참고.
   ⚠ 틀 파일 (frame v1.3). 미니홈을 만들거나 고칠 때 이 파일은 수정하지 않는다.
     바꾸고 싶은 것은 config.json과 images/에서 바꾼다 (AGENTS.md "완성 후 수정 요청").

   음표 표기: "음이름 옥타브 / 길이"를 띄어쓰기로 이어 쓴다.
     C5/8     5옥타브 도, 8분음표
     F#4/4    4옥타브 파#, 4분음표  (플랫은 Bb4/4)
     G5/4.    점4분음표 (길이 1.5배)
     R/8      8분 쉼표
   길이: 1(온) 2(2분) 4(4분) 8(8분) 16(16분)
   곡 필드: title, mood, tempo(1분당 4분음표 수, 기본 100), wave(melody 음색, 기본 square),
            notes(멜로디, 필수), bass(베이스, 선택, triangle 음색) */
(function () {
  "use strict";

  var SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var WAVES = ["square", "triangle", "sawtooth", "sine"];

  // "C#5/8." → { freq, beats } (쉼표는 freq 0). 잘못된 토큰은 null
  function parseToken(tok) {
    var m = /^([A-Ga-g])([#b]?)(\d)\/(1|2|4|8|16)(\.?)$|^[Rr]\/(1|2|4|8|16)(\.?)$/.exec(tok);
    if (!m) return null;
    if (m[6]) return { freq: 0, beats: (4 / +m[6]) * (m[7] ? 1.5 : 1) };
    var semi = SEMI[m[1].toUpperCase()] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
    var midi = (+m[3] + 1) * 12 + semi;
    return { freq: 440 * Math.pow(2, (midi - 69) / 12), beats: (4 / +m[4]) * (m[5] ? 1.5 : 1) };
  }

  function parseLine(text) {
    var out = [];
    String(text || "").trim().split(/\s+/).forEach(function (t) {
      if (!t) return;
      var n = parseToken(t);
      if (n) out.push(n);
      else console.warn("칩튠: 읽을 수 없는 음표 건너뜀:", t);
    });
    return out;
  }

  function beatsOf(line) { return line.reduce(function (s, n) { return s + n.beats; }, 0); }

  var ctx = null, master = null, timer = null, playing = null;

  function schedule(line, start, secPerBeat, wave, volume) {
    var t = start;
    line.forEach(function (n) {
      var dur = n.beats * secPerBeat;
      if (n.freq > 0) {
        var osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = wave;
        osc.frequency.value = n.freq;
        // 짧게 켜고, 음 끝에서 살짝 끊어 음 사이가 들리게 한다
        var end = t + Math.max(0.04, dur * 0.9);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(volume, t + 0.01);
        g.gain.setValueAtTime(volume, end - 0.03);
        g.gain.linearRampToValueAtTime(0, end);
        osc.connect(g); g.connect(master);
        osc.start(t); osc.stop(end + 0.01);
      }
      t += dur;
    });
  }

  // 곡을 처음부터 끝까지 반복 재생한다
  function play(song) {
    stop();
    var melody = parseLine(song && song.notes);
    if (!melody.length) return false;
    var bass = parseLine(song.bass);
    var tempo = Math.min(240, Math.max(40, +song.tempo || 100));
    var secPerBeat = 60 / tempo;
    var wave = WAVES.indexOf(song.wave) >= 0 ? song.wave : "square";
    var loopBeats = Math.max(beatsOf(melody), beatsOf(bass));

    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
    playing = song;

    var start = ctx.currentTime + 0.05;
    (function loop() {
      schedule(melody, start, secPerBeat, wave, 0.07);
      if (bass.length) schedule(bass, start, secPerBeat, "triangle", 0.12);
      start += loopBeats * secPerBeat;
      timer = setTimeout(loop, Math.max(50, (start - ctx.currentTime - 0.3) * 1000));
    })();
    return true;
  }

  function stop() {
    clearTimeout(timer);
    timer = null;
    if (master) {
      var m = master;
      m.gain.setValueAtTime(m.gain.value, ctx.currentTime);
      m.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.05);
      setTimeout(function () { m.disconnect(); }, 100);
      master = null;
    }
    playing = null;
  }

  window.Chiptune = {
    play: play,
    stop: stop,
    current: function () { return playing; },
    parse: parseLine
  };
})();
