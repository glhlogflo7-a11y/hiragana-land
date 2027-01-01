/* ひらがなキャッチャー 3D（1218-49、1218-51 で かわいく かざりつけ・画面に あわせる・ゆっくり）: Three.js WebGL 版（オフライン動作・2Dフォールバック対応） */
import * as THREE from "./three.module.min.js";

const FLOOR_W = 3.0, FLOOR_D = 2.4, CAB_H = 2.55;
const CHUTE = { x0: -1.42, x1: -0.72, z0: 0.48, z1: 1.12, cx: -1.07, cz: 0.80 };
const PLAY = { xmin: -1.16, xmax: 1.16, zmin: -0.88, zmax: 0.88 };
const HOME = { x: -1.07, z: 0.80 };
const CLAW_TOP = 2.12, CLAW_DROP = 0.56, HIT_R = 0.82;

/* 6この 景品スロット（左てまえの ゲット口と ぶつからない 2列配置） */
/* 1218-51: 字の けいひんは 9こ（おく 3・まん中 3・てまえ 3）。左てまえの ゲット口を さける */
const SLOTS = [
  [-0.98, -0.84],
  [ 0.02, -0.84],
  [ 1.02, -0.84],
  [-1.02, -0.06],
  [ 0.00, -0.06],
  [ 1.02, -0.06],
  [-0.22,  0.82],
  [ 0.44,  0.84],
  [ 1.08,  0.82]
];
const TARGET_SLOT = 7;
/* 字の ない かざりの カプセル（2こ）。アームには つかまらない */
const DECO_SLOTS = [[-1.26, -0.42], [1.30, -0.46]];
const PRIZE_SCALE = 0.84;
/* 1218-51: アームの はやさ（まえは よこ 1.45・おく 1.32 /びょう） */
const MOVE_X = 0.80, MOVE_Z = 0.68;
const DUR = { down: 0.98, grab: 0.40, up: 0.95, carry: 1.15, ret: 0.75 };

const CAM_PRESETS = {
  orbit: { theta: 0.28, phi: 1.06, dist: 6.75, ty: 0.86 },
  front: { theta: 0.00, phi: 1.06, dist: 6.65, ty: 0.80 },
  side:  { theta: 1.12, phi: 1.10, dist: 6.60, ty: 0.80 },
  close: { theta: 0.00, phi: 1.04, dist: 5.40, ty: 0.56 }
};

function makeCanvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function toonGradient() {
  const c = document.createElement("canvas");
  c.width = 4; c.height = 1;
  const x = c.getContext("2d");
  ["#b8a8b4", "#dccfd6", "#f2eaee", "#ffffff"].forEach((col, i) => { x.fillStyle = col; x.fillRect(i, 0, 1, 1); });
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.NearestFilter; tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function star(x, cx, cy, r, fill, rot = 0) {
  x.save(); x.translate(cx, cy); x.rotate(rot);
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.46 : r, a = -Math.PI / 2 + i * Math.PI / 5;
    x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  x.closePath(); x.fillStyle = fill; x.fill();
  x.restore();
}
function heart(x, cx, cy, s, fill) {
  x.save(); x.translate(cx, cy); x.scale(s, s);
  x.beginPath();
  x.moveTo(0, 0.35);
  x.bezierCurveTo(-0.55, -0.05, -0.5, -0.55, 0, -0.25);
  x.bezierCurveTo(0.5, -0.55, 0.55, -0.05, 0, 0.35);
  x.closePath(); x.fillStyle = fill; x.fill();
  x.restore();
}
function cloud(x, cx, cy, s, fill = "rgba(255,255,255,.92)") {
  x.save(); x.translate(cx, cy); x.scale(s, s);
  x.fillStyle = fill;
  x.beginPath();
  x.arc(-0.55, 0.08, 0.36, 0, Math.PI * 2);
  x.arc(-0.15, -0.18, 0.46, 0, Math.PI * 2);
  x.arc(0.38, -0.05, 0.38, 0, Math.PI * 2);
  x.arc(0.62, 0.14, 0.28, 0, Math.PI * 2);
  x.rect(-0.6, 0.05, 1.25, 0.38);
  x.fill();
  x.restore();
}
/* えほんの ような ざらっとした かみの しつかん */
function paperGrain(x, w, h, n, alpha) {
  for (let i = 0; i < n; i++) {
    const px = (i * 197 + 31) % w, py = (i * 353 + 17) % h;
    x.fillStyle = i % 2 ? "rgba(255,255,255," + alpha + ")" : "rgba(170,120,110," + (alpha * 0.55) + ")";
    x.fillRect(px, py, 2, 2);
  }
}

function makeFloorTex() {
  return makeCanvasTex(512, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#fff4dc");
    g.addColorStop(1, "#fbe6c8");
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    /* やわらかい パステルの チェック */
    const n = 8, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if ((i + j) % 2) { x.fillStyle = "rgba(255,214,228,.34)"; x.fillRect(i * s, j * s, s, s); }
    }
    paperGrain(x, w, h, 1800, 0.28);
    x.strokeStyle = "rgba(244,170,196,.55)";
    x.lineWidth = 10;
    x.strokeRect(6, 6, w - 12, h - 12);
  });
}

function makeBackWallTex() {
  return makeCanvasTex(768, 640, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#cfeeff");
    g.addColorStop(0.55, "#e9f6ff");
    g.addColorStop(1, "#fff1f6");
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    /* にじ */
    const cols = ["#ffb3c8", "#ffd59a", "#fff1a1", "#bdeed0", "#b9e0fb", "#d8c8f6"];
    const cx = w * 0.52, cy = h * 0.98;
    cols.forEach((c, i) => {
      x.beginPath();
      x.strokeStyle = c; x.globalAlpha = 0.78;
      x.lineWidth = 26;
      x.arc(cx, cy, 330 - i * 26, Math.PI, Math.PI * 2);
      x.stroke();
    });
    x.globalAlpha = 1;
    cloud(x, w * 0.20, h * 0.80, 120);
    cloud(x, w * 0.84, h * 0.84, 135);
    cloud(x, w * 0.50, h * 0.90, 90, "rgba(255,255,255,.75)");
    const stars = [[70, 70, 22, "#ffe28a"], [200, 120, 14, "#ffd1e2"], [330, 50, 18, "#fff3b8"], [470, 100, 15, "#d7f3ff"], [610, 60, 24, "#ffe28a"], [700, 150, 14, "#ffd1e2"], [120, 230, 12, "#fff3b8"], [660, 250, 13, "#ffe28a"]];
    stars.forEach(([sx, sy, r, c], i) => star(x, sx, sy, r, c, i * 0.3));
    heart(x, 270, 200, 30, "#ffc1d6");
    heart(x, 540, 190, 26, "#ffd6a8");
    heart(x, 40, 330, 22, "#ffc1d6");
    for (let i = 0; i < 26; i++) {
      x.fillStyle = ["#ffffff", "#ffe7a8", "#ffd3e3", "#d4efff"][i % 4];
      x.globalAlpha = 0.8;
      x.beginPath(); x.arc((i * 131 + 20) % w, (i * 71 + 30) % (h * 0.6), 3 + (i % 3), 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
    paperGrain(x, w, h, 1600, 0.16);
  });
}

function makeMarqueeTex() {
  return makeCanvasTex(768, 192, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#fffdf4");
    g.addColorStop(1, "#fff0d2");
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.save();
    x.beginPath(); x.rect(0, 0, w, h); x.clip();
    x.globalAlpha = 0.35;
    for (let i = -h; i < w + h; i += 56) {
      x.fillStyle = (i / 56) % 2 ? "#ffd6e6" : "#d4f0ff";
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 28, 0); x.lineTo(i + 28 - h, h); x.lineTo(i - h, h); x.closePath(); x.fill();
    }
    x.restore();
    x.lineWidth = 12; x.strokeStyle = "#f6a8c4";
    x.beginPath(); x.roundRect(8, 8, w - 16, h - 16, 40); x.stroke();
    x.lineWidth = 4; x.strokeStyle = "#ffffff";
    x.beginPath(); x.roundRect(18, 18, w - 36, h - 36, 32); x.stroke();
    for (let i = 0; i < 14; i++) {
      const px = 40 + i * ((w - 80) / 13);
      for (const py of [24, h - 24]) {
        x.beginPath(); x.arc(px, py, 6, 0, Math.PI * 2);
        x.fillStyle = i % 2 ? "#fff4b0" : "#ffffff"; x.fill();
      }
    }
    star(x, 58, h / 2, 24, "#ffd45e", 0.2);
    star(x, w - 58, h / 2, 24, "#ffd45e", -0.2);
    heart(x, 104, h / 2 + 2, 30, "#ff9fc0");
    heart(x, w - 104, h / 2 + 2, 30, "#ff9fc0");
    x.font = "700 56px 'Zen Maru Gothic','Hiragino Maru Gothic ProN',sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.lineJoin = "round";
    x.lineWidth = 16;
    x.strokeStyle = "#ffffff";
    x.strokeText("ひらがなキャッチャー", w / 2, h / 2 + 4);
    x.lineWidth = 7;
    x.strokeStyle = "#b83d6e";
    x.strokeText("ひらがなキャッチャー", w / 2, h / 2 + 4);
    const tg = x.createLinearGradient(0, h * 0.25, 0, h * 0.8);
    tg.addColorStop(0, "#f06a9c");
    tg.addColorStop(1, "#d63d78");
    x.fillStyle = tg;
    x.fillText("ひらがなキャッチャー", w / 2, h / 2 + 4);
  });
}

function makeStripeTex() {
  const t = makeCanvasTex(128, 256, (x, w, h) => {
    x.fillStyle = "#fff7fb"; x.fillRect(0, 0, w, h);
    const cols = ["#ffc2d8", "#fff7fb", "#c9ecfb", "#fff7fb"];
    x.save();
    for (let i = -h; i < w + h; i += 32) {
      x.fillStyle = cols[((i / 32) % 4 + 4) % 4];
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 32, 0); x.lineTo(i + 32 - h * 0.5, h); x.lineTo(i - h * 0.5, h); x.closePath(); x.fill();
    }
    x.restore();
    paperGrain(x, w, h, 300, 0.18);
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  return t;
}

function makeBaseTex() {
  return makeCanvasTex(512, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#fff8ea");
    g.addColorStop(1, "#ffe9d2");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "#ffd3e2";
    x.fillRect(0, 0, w, 26);
    x.fillStyle = "#fff8ea";
    for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(i * 32 + 16, 26, 16, 0, Math.PI); x.fill(); }
    const deco = [[60, 120, "#ffe08a", "s"], [150, 170, "#ffc1d6", "h"], [250, 110, "#bfe6fb", "s"], [340, 175, "#ffe08a", "s"], [440, 125, "#ffc1d6", "h"], [100, 215, "#d9ccf7", "s"], [400, 220, "#c9efd8", "s"]];
    deco.forEach(([px, py, c, k], i) => k === "s" ? star(x, px, py, 16, c, i) : heart(x, px, py, 26, c));
    paperGrain(x, w, h, 900, 0.2);
  });
}

function makeChuteSignTex() {
  return makeCanvasTex(320, 112, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    /* ピル型ラベル */
    const rx = 18, ry = 10, rw = w - 36, rh = 64, rad = 32;
    x.beginPath();
    x.roundRect(rx, ry, rw, rh, rad);
    x.fillStyle = "#ff6b98";
    x.fill();
    x.lineWidth = 7;
    x.strokeStyle = "#ffffff";
    x.stroke();
    /* 下向き三角 */
    x.beginPath();
    x.moveTo(w / 2 - 18, ry + rh - 2);
    x.lineTo(w / 2 + 18, ry + rh - 2);
    x.lineTo(w / 2, h - 6);
    x.closePath();
    x.fillStyle = "#ff6b98";
    x.fill();
    x.lineWidth = 5;
    x.strokeStyle = "#ffffff";
    x.stroke();
    x.font = "900 34px 'Zen Maru Gothic','Hiragino Maru Gothic ProN',sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillStyle = "#ffffff";
    x.fillText("ここにおとす", w / 2, ry + rh / 2 + 1);
  });
}

function makeContactShadowTex() {
  return makeCanvasTex(128, 128, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(92,52,38,.42)");
    g.addColorStop(0.55, "rgba(92,52,38,.18)");
    g.addColorStop(1, "rgba(92,52,38,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  });
}


/* 景品は ひらがなランドの もとの え（2D キャッチャーと おなじ img）を そのまま つかう。
   字の バッジも 2D と おなじ ならび（カプセルは 字を そのまま、キャラは 下に まるい バッジ）。
   カメラの ほうを いつも むく 立て札（ビルボード）にして、床に 立てる。 */
const ART = {
  cap: [1, 2, 3, 4, 5, 6].map(n => new URL("../img/g-catch-cap-" + n + ".webp", import.meta.url).href),
  nui: {},
  col: ["#c2255c", "#1c62a0", "#835300", "#1c7046", "#6a3fa6", "#b8430c"]
};
const NUI_FILE = { "ひ": "himari", "ね": "neko", "く": "kuma", "う": "usagi", "わ": "wani", "い": "inu", "か": "kani", "き": "kirin", "さ": "sakana", "し": "sika", "ち": "cho", "ぬ": "nui", "へ": "hebi", "む": "musi", "ゆ": "yuki" };
for (const k in NUI_FILE) ART.nui[k] = new URL("../img/g-catch-" + NUI_FILE[k] + ".webp", import.meta.url).href;

const imgCache = new Map();
function loadImg(src) {
  if (!imgCache.has(src)) {
    imgCache.set(src, new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    }));
  }
  return imgCache.get(src);
}
let fontsReady = null;
function readyFonts() {
  if (!fontsReady) {
    fontsReady = (document.fonts && document.fonts.load)
      ? Promise.all([document.fonts.load('700 94px "Klee One"'), document.fonts.load('700 68px "Klee One"')]).catch(() => {})
      : Promise.resolve();
  }
  return fontsReady;
}

function paintPrize(cv, img, o) {
  const U = 2, R = 82, W = R * 2;
  const nui = !!(o && o.nui);
  const H = nui ? W * 1.12 : W;
  const fs = nui ? 68 : 94;
  const extra = nui && o.k ? fs * 0.15 : 0;
  const pad = 14;
  cv.width = Math.ceil((W + pad * 2) * U);
  cv.height = Math.ceil((H + extra + pad * 2) * U);
  const x = cv.getContext("2d");
  x.setTransform(U, 0, 0, U, 0, 0);
  const ox = pad, oy = pad;
  if (img) {
    const sc = Math.min(W / img.naturalWidth, H / img.naturalHeight);
    const dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
    x.drawImage(img, ox + (W - dw) / 2, oy + (H - dh), dw, dh);
  }
  if (o && o.k) {
    x.font = '700 ' + fs + 'px "Klee One","Zen Maru Gothic","Hiragino Mincho ProN",serif';
    x.textAlign = "center";
    x.textBaseline = "middle";
    if (nui) {
      const d = fs * 1.34, cx = ox + W / 2, cy = oy + H + extra - d / 2;
      x.beginPath(); x.arc(cx, cy, d / 2 - fs * 0.04, 0, Math.PI * 2);
      x.fillStyle = "#fffaf0"; x.fill();
      x.lineWidth = fs * 0.08; x.strokeStyle = "#7a4a30"; x.stroke();
      x.fillStyle = "#38220F";
      x.fillText(o.k, cx, cy + fs * 0.04);
    } else {
      const cx = ox + W / 2, cy = oy + H / 2;
      x.lineJoin = "round";
      x.lineWidth = fs * 0.23;
      x.strokeStyle = "#ffffff";
      x.strokeText(o.k, cx, cy);
      x.fillStyle = ART.col[(o.c || 0) % ART.col.length];
      x.fillText(o.k, cx, cy);
    }
  }
  return { w: W + pad * 2, h: H + extra + pad * 2, bottomPad: pad };
}

function buildPrizeSprite(o, shadowTex, decoCap) {
  const root = new THREE.Group();
  const cv = document.createElement("canvas");
  const src = decoCap != null ? ART.cap[decoCap % ART.cap.length] : (o.nui ? ART.nui[o.k] : ART.cap[(o.c || 0) % ART.cap.length]);
  const spec = decoCap != null ? null : o;
  let lay = paintPrize(cv, null, spec);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const sp = new THREE.Group();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  sp.add(plane);
  sp.center = new THREE.Vector2(0.5, 0);
  sp.rotation.order = "YXZ";
  sp.material = mat;
  const unit = (decoCap != null ? 0.0034 : (o.nui ? 0.00355 : 0.00335)) * (decoCap != null ? 0.8 : PRIZE_SCALE);
  const apply = () => {
    const wW = lay.w * unit, hW = lay.h * unit;
    sp.scale.set(wW, hW, 1);
    sp.center.set(0.5, (lay.bottomPad * unit) / hW);
    plane.position.set(0.5 - sp.center.x, 0.5 - sp.center.y, 0);
    sp.position.set(0, 0, 0);
  };
  apply();
  root.add(sp);
  const nui = !!(o && o.nui && decoCap == null);
  const sw = (decoCap != null ? 0.42 : nui ? 0.62 : 0.58) * (decoCap != null ? 0.8 : PRIZE_SCALE);
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(sw, sw * 0.62),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.018;
  root.add(sh);
  Promise.all([loadImg(src).catch(() => null), readyFonts()]).then(([img]) => {
    lay = paintPrize(cv, img, spec);
    apply();
    tex.needsUpdate = true;
  });
  return { root, body: sp, badge: null, shadow: sh, src };
}

function buildClaw() {
  const g = new THREE.Group();
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf78fb3, roughness: 0.32, metalness: 0.12 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd9e1ec, roughness: 0.28, metalness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd15c, roughness: 0.35, metalness: 0.25 });

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.19, 16), pinkMat);
  head.position.y = 0.12; head.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.045, 16), goldMat);
  band.position.y = 0.12;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.09, 14), metalMat);
  collar.position.y = 0.0;
  g.add(head, band, collar);

  const prongs = [];
  for (let i = 0; i < 3; i++) {
    const piv = new THREE.Group();
    piv.rotation.y = (i * Math.PI * 2) / 3 + Math.PI / 6;
    piv.position.y = -0.02;
    const arm = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.23, 0.036), metalMat);
    upper.position.set(0.09, -0.10, 0);
    upper.rotation.z = 0.42;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.24, 0.036), pinkMat);
    lower.position.set(0.11, -0.28, 0);
    lower.rotation.z = -0.34;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), goldMat);
    tip.position.set(0.06, -0.39, 0);
    arm.add(upper, lower, tip);
    piv.add(arm);
    g.add(piv);
    prongs.push(arm);
  }
  return { group: g, prongs };
}

class Catcher3D {
  constructor(canvas, api) {
    this.canvas = canvas;
    this.api = api;
    this.disposed = false;
    this.active = false;
    this.raf = 0;
    this.lastT = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xfef3df);

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.6, 32);
    this.camCur = { ...CAM_PRESETS.front };
    this.camGoal = { ...CAM_PRESETS.front };
    this.camMode = "front";
    this.auto = { on: false, vel: 0, settle: false };

    this.shadowTex = makeContactShadowTex();
    this.prizes = [];
    this.deco = [];
    this.state = {
      st: "ready", x: HOME.x, z: HOME.z, y: CLAW_TOP,
      open: 0.50, t: 0, idle: 0, miss: 0, hold: {},
      cur: null, win: false, slip: false, dropVy: 0, dropY: 0,
      x0: HOME.x, z0: HOME.z, y0: CLAW_TOP,
      hint: false, started: false, moved: false
    };

    this._buildLights();
    this._buildCabinet();
    this._buildGantry();
    this._bindDrag();
    this.resize();
  }

  _buildLights() {
    const hemi = new THREE.HemisphereLight(0xfffaf2, 0xefd3c0, 1.12);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xfff7ea, 1.15);
    dir.position.set(3.4, 7.2, 4.6);
    dir.castShadow = true;
    dir.shadow.mapSize.set(512, 512);
    dir.shadow.camera.near = 1;
    dir.shadow.camera.far = 16;
    const sc = 2.7;
    dir.shadow.camera.left = -sc; dir.shadow.camera.right = sc;
    dir.shadow.camera.top = sc; dir.shadow.camera.bottom = -sc;
    dir.shadow.bias = -0.0005;
    dir.shadow.normalBias = 0.025;
    dir.shadow.mapSize.set(1024, 1024);
    this.scene.add(dir);
    const fill = new THREE.DirectionalLight(0xd8ecff, 0.38);
    fill.position.set(-3.5, 4.0, -2.5);
    this.scene.add(fill);
  }

  _buildCabinet() {
    const cab = new THREE.Group();
    this.cab = cab;
    const grad = toonGradient();
    const framePink = new THREE.MeshToonMaterial({ color: 0xf7b3cb, gradientMap: grad });
    const creamMat = new THREE.MeshToonMaterial({ color: 0xfff6ea, gradientMap: grad });
    const mintMat = new THREE.MeshToonMaterial({ color: 0xc9ecfb, gradientMap: grad });
    const trimMat = new THREE.MeshToonMaterial({ color: 0xffd98a, gradientMap: grad });
    const stripeMat = new THREE.MeshToonMaterial({ map: makeStripeTex(), gradientMap: grad });
    const baseMat = new THREE.MeshToonMaterial({ map: makeBaseTex(), gradientMap: grad });

    /* スタジオ床（キャビネット外） */
    const outerFloor = new THREE.Mesh(
      new THREE.CircleGeometry(9, 32),
      new THREE.MeshToonMaterial({ color: 0xfbeedb, gradientMap: grad })
    );
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.y = -0.98;
    outerFloor.receiveShadow = true;
    this.scene.add(outerFloor);

    /* 下台（キャビネット土台） */
    const base = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.24, 0.93, FLOOR_D + 0.24), baseMat);
    base.position.set(0, -0.495, 0);
    base.receiveShadow = true; base.castShadow = true;
    cab.add(base);

    const band = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.28, 0.12, FLOOR_D + 0.28), framePink);
    band.position.set(0, -0.075, 0);
    cab.add(band);

    /* 手前の操作棚とミニレバー */
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.18, 0.12, 0.34), creamMat);
    shelf.position.set(0, -0.22, FLOOR_D / 2 + 0.18);
    cab.add(shelf);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), new THREE.MeshToonMaterial({ color: 0xd5e2ee, gradientMap: grad }));
    stick.position.set(-0.32, -0.11, FLOOR_D / 2 + 0.20);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), new THREE.MeshToonMaterial({ color: 0xff7fae, gradientMap: grad }));
    knob.position.set(-0.32, -0.04, FLOOR_D / 2 + 0.20);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.04, 14), trimMat);
    btn.position.set(0.32, -0.15, FLOOR_D / 2 + 0.20);
    cab.add(stick, knob, btn);

    /* 取り出し口の前面ドア飾り */
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.06), mintMat);
    door.position.set(CHUTE.cx, -0.58, FLOOR_D / 2 + 0.135);
    cab.add(door);

    /* サンド・クリーム床（y=0） */
    const floorMat = new THREE.MeshStandardMaterial({ map: makeFloorTex(), roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W, FLOOR_D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.003;
    floor.receiveShadow = true;
    cab.add(floor);

    /* 左てまえの 小さめゲット口（落とし穴 + 仕切り枠 + 「ここにおとす」看板） */
    const cw = CHUTE.x1 - CHUTE.x0, cd = CHUTE.z1 - CHUTE.z0;
    const pitMat = new THREE.MeshStandardMaterial({ color: 0x6f8699, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const pit = new THREE.Mesh(new THREE.PlaneGeometry(cw - 0.04, cd - 0.04), pitMat);
    pit.rotation.x = -Math.PI / 2;
    pit.position.set(CHUTE.cx, 0.008, CHUTE.cz);
    cab.add(pit);

    const pitInner = new THREE.Mesh(new THREE.PlaneGeometry(cw - 0.14, cd - 0.14), new THREE.MeshBasicMaterial({ color: 0x455869, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }));
    pitInner.rotation.x = -Math.PI / 2;
    pitInner.position.set(CHUTE.cx, 0.013, CHUTE.cz);
    cab.add(pitInner);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0xffd5e3, roughness: 0.35, transparent: true, opacity: 0.86, depthWrite: false });
    const rimH = 0.24, rimT = 0.045;
    const rimR = new THREE.Mesh(new THREE.BoxGeometry(rimT, rimH, cd + rimT), rimMat);
    rimR.position.set(CHUTE.x1, rimH / 2, CHUTE.cz); rimR.castShadow = true;
    const rimB = new THREE.Mesh(new THREE.BoxGeometry(cw + rimT, rimH, rimT), rimMat);
    rimB.position.set(CHUTE.cx, rimH / 2, CHUTE.z0); rimB.castShadow = true;
    const rimL = new THREE.Mesh(new THREE.BoxGeometry(rimT, rimH * 0.45, cd), rimMat);
    rimL.position.set(CHUTE.x0, rimH * 0.225, CHUTE.cz);
    const rimF = new THREE.Mesh(new THREE.BoxGeometry(cw, rimH * 0.45, rimT), rimMat);
    rimF.position.set(CHUTE.cx, rimH * 0.225, CHUTE.z1);
    cab.add(rimR, rimB, rimL, rimF);

    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeChuteSignTex(), transparent: true, depthWrite: false }));
    sign.scale.set(0.78, 0.276, 1);
    sign.position.set(CHUTE.cx - 0.02, 0.48, 1.16);
    this.chuteSign = sign;
    cab.add(sign);

    /* 4本の まるい キャンディしましまの 柱 */
    const pilGeo = new THREE.CylinderGeometry(0.078, 0.078, CAB_H + 0.10, 18);
    const capGeo = new THREE.SphereGeometry(0.105, 16, 12);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * (FLOOR_W / 2 + 0.04), pz = sz * (FLOOR_D / 2 + 0.04);
        const p = new THREE.Mesh(pilGeo, stripeMat);
        p.position.set(px, CAB_H / 2, pz);
        p.castShadow = true;
        cab.add(p);
        const top = new THREE.Mesh(capGeo, trimMat);
        top.position.set(px, CAB_H + 0.06, pz);
        cab.add(top);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.07, 16), framePink);
        foot.position.set(px, 0.035, pz);
        cab.add(foot);
      }
    }

    /* 上の看板（マーキー） */
    const roof = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.26, 0.46, FLOOR_D + 0.26), framePink);
    roof.position.set(0, CAB_H + 0.26, 0);
    /* 屋根の 上の まるい ふちと、てっぺんの おほしさま */
    const roofLip = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.34, 0.07, FLOOR_D + 0.34), creamMat);
    roofLip.position.set(0, CAB_H + 0.50, 0);
    cab.add(roofLip);
    const roofTop = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W + 0.10, 0.08, FLOOR_D + 0.10), stripeMat);
    roofTop.position.set(0, CAB_H + 0.575, 0);
    cab.add(roofTop);
    /* 天井が中の影をちらつかせないよう、天井自身は影を落とさない */
    roof.castShadow = false;
    cab.add(roof);
    const marqMat = new THREE.MeshBasicMaterial({ map: makeMarqueeTex() });
    const marqF = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W + 0.04, 0.38), marqMat);
    marqF.position.set(0, CAB_H + 0.26, FLOOR_D / 2 + 0.145);
    cab.add(marqF);
    this.marqTex = marqMat.map;
    if (document.fonts && document.fonts.load) {
      document.fonts.load('700 78px "Zen Maru Gothic"').then(() => { if (this.marqTex) this.marqTex.needsUpdate = true; }).catch(() => {});
    }
    /* かんばんの 上の リボンと おほしさま */
    const bowL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshToonMaterial({ color: 0xff9fc0, gradientMap: grad }));
    bowL.scale.set(1.5, 0.8, 0.5); bowL.position.set(-0.16, CAB_H + 0.60, FLOOR_D / 2 + 0.02);
    const bowR = bowL.clone(); bowR.position.x = 0.16;
    const bowC = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), trimMat);
    bowC.position.set(0, CAB_H + 0.61, FLOOR_D / 2 + 0.05);
    cab.add(bowL, bowR, bowC);

    /* 奥の壁（パステル） */
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(FLOOR_W, CAB_H),
      new THREE.MeshBasicMaterial({ map: makeBackWallTex(), side: THREE.DoubleSide, toneMapped: false })
    );
    backWall.position.set(0, CAB_H / 2, -FLOOR_D / 2 - 0.01);
    backWall.receiveShadow = true;
    cab.add(backWall);

    /* ガラス板（前・左・右） */
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, transparent: true, opacity: 0.10, roughness: 0.1, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide
    });
    const gFront = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W - 0.06, CAB_H - 0.06), glassMat);
    gFront.position.set(0, CAB_H / 2, FLOOR_D / 2 + 0.04);
    const gLeft = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_D - 0.06, CAB_H - 0.06), glassMat);
    gLeft.rotation.y = Math.PI / 2; gLeft.position.set(-FLOOR_W / 2 - 0.04, CAB_H / 2, 0);
    const gRight = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_D - 0.06, CAB_H - 0.06), glassMat);
    gRight.rotation.y = Math.PI / 2; gRight.position.set(FLOOR_W / 2 + 0.04, CAB_H / 2, 0);
    for (const g of [gFront, gLeft, gRight]) { g.renderOrder = 100; g.castShadow = false; g.receiveShadow = false; }
    cab.add(gFront, gLeft, gRight);

    /* 奥のすみに 小さな飾りボックス・飾りカプセル（床に接地） */
    /* 飾りは けいひんの絵と交わらないので 置かない */

    this.deco = [];
    DECO_SLOTS.forEach(([dx, dz], i) => {
      const d = buildPrizeSprite(null, this.shadowTex, i === 0 ? 2 : 4);
      d.root.position.set(dx, 0, dz);
      cab.add(d.root);
      this.deco.push(d);
    });

    this.scene.add(cab);
  }

  _buildGantry() {
    const railMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e4, roughness: 0.3, metalness: 0.65 });
    for (const sx of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, FLOOR_D - 0.12, 10), railMat);
      r.rotation.x = Math.PI / 2;
      r.position.set(sx * (FLOOR_W / 2 - 0.06), 2.38, 0);
      this.scene.add(r);
    }
    this.bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, FLOOR_W - 0.12, 10), railMat);
    this.bridge.rotation.z = Math.PI / 2;
    this.bridge.position.set(0, 2.38, HOME.z);
    this.scene.add(this.bridge);

    this.trolley = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.13, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xf7a2be, roughness: 0.35 })
    );
    this.trolley.position.set(HOME.x, 2.35, HOME.z);
    this.scene.add(this.trolley);

    this.cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 1, 8),
      railMat
    );
    this.scene.add(this.cable);

    const cl = buildClaw();
    this.clawGroup = cl.group;
    this.prongs = cl.prongs;
    this.scene.add(this.clawGroup);

    /* クレーン直下の ガイド影＋リング */
    this.aimGroup = new THREE.Group();
    this.aimGroup.position.set(HOME.x, 0.024, HOME.z);
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.56),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 })
    );
    sh.rotation.x = -Math.PI / 2;
    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.27, 28),
      new THREE.MeshBasicMaterial({ color: 0xff9ec0, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })
    );
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimRing.position.y = 0.005;
    this.aimGroup.add(sh, this.aimRing);
    this.scene.add(this.aimGroup);

    /* お題の 景品ヒントリング（ミス後・時間経過でやさしく光る） */
    this.glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.37, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 })
    );
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.034;
    this.scene.add(this.glowRing);
  }

  _bindDrag() {
    let down = false, px = 0, py = 0, moved = 0;
    const onDown = (e) => {
      if (e.button && e.button !== 0) return;
      down = true; px = e.clientX; py = e.clientY; moved = 0;
      try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
    };
    const onMove = (e) => {
      if (!down) return;
      const dx = e.clientX - px, dy = e.clientY - py;
      px = e.clientX; py = e.clientY;
      moved += Math.hypot(dx, dy);
      this.camGoal.theta -= dx * 0.0085;
      this.camGoal.phi = Math.max(0.48, Math.min(1.38, this.camGoal.phi - dy * 0.0075));
      if (moved > 8) {
        if (this.auto.on || this.auto.settle) this.stopAuto(false);
        if (this.camMode !== "orbit") {
          this.camMode = "orbit";
          this._camNotify();
        }
      }
    };
    const onUp = () => { down = false; };
    this.canvas.addEventListener("pointerdown", onDown);
    this.canvas.addEventListener("pointermove", onMove);
    this.canvas.addEventListener("pointerup", onUp);
    this.canvas.addEventListener("pointercancel", onUp);
  }

  _camNotify() {
    if (this.api.onCamChange) this.api.onCamChange(this.camMode, !!this.auto.on);
  }

  setCam(mode) {
    this.auto.on = false;
    this.auto.settle = false;
    const p = CAM_PRESETS[mode] || CAM_PRESETS.orbit;
    this.camMode = mode;
    const th = this.camCur.theta;
    const d = Math.atan2(Math.sin(p.theta - th), Math.cos(p.theta - th));
    this.camGoal = { ...p, theta: th + d };
    this._camNotify();
  }

  toggleOrbit() {
    if (this.auto.on) { this.stopAuto(false); return; }
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.camMode = "orbit";
    this.auto.settle = false;
    if (!reduce) this.auto.on = true;
    this._camNotify();
  }

  stopAuto(settle) {
    this.auto.on = false;
    this.auto.settle = !!settle;
    if (settle) {
      const p = CAM_PRESETS.front;
      const th = this.camCur.theta;
      const d = Math.atan2(Math.sin(p.theta - th), Math.cos(p.theta - th));
      this.camMode = "front";
      this.camGoal = { ...p, theta: th + d };
    }
    this._camNotify();
  }

  syncPrizes(items) {
    for (const p of this.prizes) if (p) this.scene.remove(p.root);
    this.prizes = items.map((o, idx) => o ? this._createPrize(o, idx) : null);
  }

  replacePrize(idx, o) {
    const old = this.prizes[idx];
    const slot = old ? old.slot : idx;
    if (old) this.scene.remove(old.root);
    const p = this._createPrize(o, idx);
    this._moveSlot(p, slot);
    p.dropIn = 0.55;
    this.prizes[idx] = p;
  }

  _createPrize(o, idx) {
    const sl = SLOTS[idx % SLOTS.length];
    const m = buildPrizeSprite(o, this.shadowTex, null);
    m.root.position.set(sl[0], 0, sl[1]);
    m.hx = sl[0]; m.hz = sl[1]; m.item = o; m.idx = idx; m.slot = idx; m.dropIn = 0;
    this.scene.add(m.root);
    return m;
  }

  _moveSlot(p, slot) {
    const sl = SLOTS[slot % SLOTS.length];
    p.slot = slot; p.hx = sl[0]; p.hz = sl[1];
    p.root.position.set(p.hx, 0, p.hz);
    p.shadow.visible = true;
  }

  /* おだいの けいひんは いつも 手まえの まん中へ */
  arrangeTarget() {
    const tgt = this.api.getTarget();
    const t = this.prizes.find(p => p && p.item.k === tgt);
    if (!t) return;
    const fi = TARGET_SLOT;
    if (t.slot !== fi) {
      const other = this.prizes.find(p => p && p !== t && p.slot === fi);
      const from = t.slot;
      const tin = t.dropIn;
      if (other) { const oin = other.dropIn; this._moveSlot(other, from); other.dropIn = oin; }
      this._moveSlot(t, fi);
      t.dropIn = tin;
    }
  }

  resetRound(missReset) {
    const s = this.state;
    s.st = "ready"; s.x = HOME.x; s.z = HOME.z; s.y = CLAW_TOP;
    s.open = 0.50; s.t = 0; s.idle = 0; s.hold = {};
    s.cur = null; s.win = false; s.slip = false; s.started = false; s.moved = false;
    if (missReset) s.miss = 0;
    this.api.onStateChange(s.st);
  }

  pressStart() {
    const s = this.state;
    if (s.st !== "ready") return false;
    s.st = "step1"; s.t = 0; s.idle = 0; s.hold = {}; s.moved = false;
    this.stopAuto(true);
    this.api.onStateChange("step1");
    return true;
  }

  holdDir(dir, isDown) {
    const s = this.state;
    if (isDown) {
      if (s.st === "step1" && (dir === "l" || dir === "r")) {
        s.hold[dir] = 1; s.moved = true; s.idle = 0;
      } else if (s.st === "step2" && (dir === "u" || dir === "d")) {
        s.hold[dir] = 1; s.moved = true; s.idle = 0;
      }
    } else {
      const was = !!s.hold[dir];
      s.hold[dir] = 0;
      if (was && s.st === "step1" && !s.hold.l && !s.hold.r) {
        s.st = "step2"; s.t = 0; s.moved = false;
        this.api.onLock(1);
        this.api.onStateChange("step2");
      } else if (was && s.st === "step2" && !s.hold.u && !s.hold.d) {
        this._startDrop();
      }
    }
  }

  _findUnder() {
    const s = this.state;
    let best = null, bd = 1e9;
    for (const p of this.prizes) {
      if (!p) continue;
      const d = Math.hypot(s.x - p.hx, s.z - p.hz);
      if (d < bd) { bd = d; best = p; }
    }
    return best && bd <= HIT_R ? best : null;
  }

  _startDrop() {
    const s = this.state;
    const hit = this._findUnder();
    s.st = "down"; s.t = 0; s.y0 = s.y; s.x0 = s.x; s.z0 = s.z;
    s.cur = hit;
    s.win = !!(hit && hit.item.k === this.api.getTarget());
    s.slip = false;
    s.dropVy = 0;
    this.api.onLock(2);
    this.api.onStateChange("down");
  }

  resize() {
    const p = this.canvas.parentElement;
    if (!p) return;
    const w = Math.max(1, p.clientWidth), h = Math.max(1, p.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this._readSafeArea();
    this._fitDirty = true;
  }

  /* 画面の 上の ボタン・バッジ、下の ヒントに きょうたいが かくれない ように、あいた ところを はかる */
  _readSafeArea() {
    const cv = this.canvas.getBoundingClientRect();
    const w = Math.max(1, cv.width), h = Math.max(1, cv.height);
    const m = Math.max(6, Math.min(w, h) * 0.025);
    let top = m, bottom = m;
    const below = (id) => {
      const e = document.getElementById(id);
      if (!e || !e.getClientRects().length) return 0;
      return e.getBoundingClientRect().bottom - cv.top;
    };
    top = Math.max(top, below("ca3Badge") + 6, below("ca3Cams") + 6);
    const hint = document.getElementById("ca3Hint");
    if (hint && hint.getClientRects().length) bottom = Math.max(bottom, cv.bottom - hint.getBoundingClientRect().top + 4);
    this.safe = { w, h, top: Math.min(top, h * 0.4), bottom: Math.min(bottom, h * 0.25), side: m };
    if (!this.cabCorners && this.cab) {
      this.cab.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(this.cab);
      this.cabCorners = [];
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) this.cabCorners.push(new THREE.Vector3(x, y, z));
    }
  }

  _placeCamera(theta, phi, dist, ty) {
    this.camera.position.set(
      dist * Math.sin(phi) * Math.sin(theta),
      ty + dist * Math.cos(phi),
      dist * Math.sin(phi) * Math.cos(theta)
    );
    this.camera.lookAt(0, ty, 0.05);
    this.camera.updateMatrixWorld(true);
  }

  /* きょうたい ぜんぶ（かんばん・柱・土台）が あいた ところに おさまる カメラの きょりと、上下の まん中 */
  _fitCabinet(theta, phi, ty0) {
    const safe = this.safe, pts = this.cabCorners;
    if (!safe || !pts) return { dist: 8, ty: ty0, shift: 0 };
    const cam = this.camera;
    const v = new THREE.Vector3();
    const measure = (dist, ty) => {
      this._placeCamera(theta, phi, dist, ty);
      let l = 1e9, r = -1e9, tp = 1e9, b = -1e9;
      for (const p of pts) {
        v.copy(p).project(cam);
        const x = (v.x + 1) / 2 * safe.w, y = (1 - v.y) / 2 * safe.h;
        l = Math.min(l, x); r = Math.max(r, x); tp = Math.min(tp, y); b = Math.max(b, y);
      }
      return { l, r, t: tp, b };
    };
    const availW = safe.w - safe.side * 2, availH = safe.h - safe.top - safe.bottom;
    let lo = 2.5, hi = 30;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      const q = measure(mid, ty0);
      if (q.r - q.l <= availW && q.b - q.t <= availH) hi = mid; else lo = mid;
    }
    const dist = hi;
    let ty = ty0;
    for (let i = 0; i < 4; i++) {
      const q = measure(dist, ty);
      const want = (safe.top + (safe.h - safe.bottom)) / 2;
      const have = (q.t + q.b) / 2;
      const dy = want - have;
      if (Math.abs(dy) < 0.6) break;
      /* 画面の 1px が なんぼうの たかさか */
      const q2 = measure(dist, ty + 0.1);
      const per = ((q2.t + q2.b) / 2 - have) / 0.1;
      if (Math.abs(per) < 1e-3) break;
      ty += dy / per;
    }
    const q = measure(dist, ty);
    return { dist, ty, box: q };
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.lastT = performance.now();
    const loop = (now) => {
      if (!this.active) return;
      this.raf = requestAnimationFrame(loop);
      if (document.hidden) { this.lastT = now; return; }
      const dt = Math.min(0.05, (now - this.lastT) / 1000);
      this.lastT = now;
      this._step(dt, now * 0.001);
      this._render();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.active = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  _step(dt, sec) {
    const s = this.state;
    const es = (x) => x * x * (3 - 2 * x);

    /* カメラ補間 */
    const k = Math.min(1, dt * 8);
    const spinning = !this.auto.settle && (this.auto.on || Math.abs(this.auto.vel) > 0.002);
    if (this.auto.settle) {
      this.auto.vel += (0 - this.auto.vel) * Math.min(1, dt * 2.4);
      this.camCur.theta += this.auto.vel * dt;
      this.camCur.theta += (this.camGoal.theta - this.camCur.theta) * Math.min(1, dt * 2.2);
      if (Math.abs(this.auto.vel) < 0.01 && Math.abs(this.camGoal.theta - this.camCur.theta) < 0.02) {
        this.auto.vel = 0;
        this.auto.settle = false;
      }
    } else if (spinning) {
      const want = this.auto.on ? (Math.PI * 2) / 18 : 0;
      this.auto.vel += (want - this.auto.vel) * Math.min(1, dt * 2.4);
      if (!this.auto.on && Math.abs(this.auto.vel) < 0.004) { this.auto.vel = 0; this._camNotify(); }
      this.camCur.theta += this.auto.vel * dt;
      this.camGoal.theta = this.camCur.theta;
    } else {
      this.camCur.theta += (this.camGoal.theta - this.camCur.theta) * k;
    }
    this.camCur.phi += (this.camGoal.phi - this.camCur.phi) * k;
    this.camCur.dist += (this.camGoal.dist - this.camCur.dist) * k;
    this.camCur.ty += (this.camGoal.ty - this.camCur.ty) * k;

    /* 新しい景品の落下アニメーション */
    for (const p of this.prizes) {
      if (!p) continue;
      if (p.dropIn > 0) {
        p.dropIn = Math.max(0, p.dropIn - dt * 1.4);
        p.root.position.set(p.hx, p.dropIn * p.dropIn * 4.5, p.hz);
      }
    }

    if (s.st === "ready" || s.st === "step1" || s.st === "step2") {
      s.idle += dt;
      if (s.st === "step1") {
        const vx = (s.hold.r ? 1 : 0) - (s.hold.l ? 1 : 0);
        if (vx) s.x = Math.max(PLAY.xmin, Math.min(PLAY.xmax, s.x + vx * MOVE_X * dt));
      } else if (s.st === "step2") {
        const vz = (s.hold.d ? 1 : 0) - (s.hold.u ? 1 : 0);
        if (vz) s.z = Math.max(PLAY.zmin, Math.min(PLAY.zmax, s.z + vz * MOVE_Z * dt));
      }
    } else if (s.st === "down") {
      s.t += dt;
      const t = Math.min(1, s.t / DUR.down);
      s.y = CLAW_TOP + (CLAW_DROP - CLAW_TOP) * es(t);
      if (s.cur) {
        const a = es(t);
        s.x = s.x0 + (s.cur.hx - s.x0) * a;
        s.z = s.z0 + (s.cur.hz - s.z0) * a;
      }
      s.open = 0.52;
      if (t >= 1) { s.st = "grab"; s.t = 0; this.api.onShut(); }
    } else if (s.st === "grab") {
      s.t += dt;
      const t = Math.min(1, s.t / DUR.grab);
      s.open = 0.52 - 0.44 * es(t);
      if (t >= 1) {
        s.st = "up"; s.t = 0;
        if (s.cur) s.cur.shadow.visible = false;
      }
    } else if (s.st === "up") {
      s.t += dt;
      const t = Math.min(1, s.t / DUR.up);
      s.y = CLAW_DROP + (CLAW_TOP - CLAW_DROP) * es(t);
      if (s.cur) {
        if (s.slip && t >= 0.45) {
          /* ちがう文字は やさしく ころんと 床へ戻す */
          s.st = "slipdrop"; s.t = 0; s.open = 0.48;
          s.dropY = s.cur.root.position.y; s.dropVy = 0;
          this.api.onWrong(s.cur.item);
        } else {
          const px = s.cur.hx + (s.x - s.cur.hx) * es(t);
          const pz = s.cur.hz + (s.z - s.cur.hz) * es(t);
          s.cur.root.position.set(px, Math.max(0, s.y - 0.46), pz);
        }
      }
      if (s.st === "up" && t >= 1) {
        if (!s.cur) {
          s.st = "return"; s.t = 0; s.x0 = s.x; s.z0 = s.z; s.miss++;
          this.api.onMiss();
        } else {
          s.st = "carry"; s.t = 0; s.x0 = s.x; s.z0 = s.z;
          this.api.onTake(s.cur.item);
        }
      }
    } else if (s.st === "slipdrop") {
      s.t += dt;
      s.dropVy += 6.2 * dt;
      s.dropY -= s.dropVy * dt;
      const p = s.cur;
      if (p) {
        p.root.position.x += (p.hx - p.root.position.x) * Math.min(1, dt * 8);
        p.root.position.z += (p.hz - p.root.position.z) * Math.min(1, dt * 8);
        if (s.dropY <= 0) {
          s.dropY = 0;
          p.root.position.set(p.hx, 0, p.hz);
          p.shadow.visible = true;
          s.cur = null; s.miss++;
          s.st = "return"; s.t = 0; s.x0 = s.x; s.z0 = s.z;
        } else {
          p.root.position.y = s.dropY;
        }
      } else {
        s.st = "return"; s.t = 0; s.x0 = s.x; s.z0 = s.z;
      }
    } else if (s.st === "carry") {
      s.t += dt;
      const t = Math.min(1, s.t / DUR.carry);
      s.x = s.x0 + (HOME.x - s.x0) * es(t);
      s.z = s.z0 + (HOME.z - s.z0) * es(t);
      s.y = CLAW_TOP;
      if (s.cur) {
        s.cur.root.position.set(s.x, s.y - 0.46, s.z);
        s.cur.body.rotation.z = Math.sin(t * Math.PI * 2) * 0.08;
      }
      if (t >= 1) {
        s.st = "open"; s.t = 0; s.dropVy = 0;
        if (s.cur) { s.dropY = s.cur.root.position.y; s.cur.body.rotation.z = 0; }
      }
    } else if (s.st === "open") {
      s.t += dt;
      s.open = Math.min(0.52, s.open + dt * 2.2);
      if (s.t > 0.14 && s.cur) {
        s.dropVy += 7.5 * dt;
        s.dropY -= s.dropVy * dt;
        if (s.dropY <= 0.01) {
          s.dropY = 0.01;
          s.cur.root.position.set(HOME.x, 0.01, HOME.z);
          s.st = "card"; s.t = 0;
          this.api.onStateChange("card");
          this.api.onLand(s.cur.item);
        } else {
          s.cur.root.position.set(HOME.x, s.dropY, HOME.z);
        }
      }
    } else if (s.st === "return") {
      s.t += dt;
      const t = Math.min(1, s.t / DUR.ret);
      s.x = s.x0 + (HOME.x - s.x0) * es(t);
      s.z = s.z0 + (HOME.z - s.z0) * es(t);
      s.y = CLAW_TOP;
      s.open = 0.50;
      if (t >= 1) {
        s.st = "ready"; s.t = 0; s.cur = null;
        this.api.onStateChange("ready");
        this.api.onBack();
      }
    }

    /* ガントリー・爪・ケーブル更新 */
    this.bridge.position.z = s.z;
    this.trolley.position.set(s.x, 2.35, s.z);
    const cableLen = Math.max(0.06, 2.34 - (s.y + 0.18));
    this.cable.scale.set(1, cableLen, 1);
    this.cable.position.set(s.x, s.y + 0.18 + cableLen / 2, s.z);
    this.clawGroup.position.set(s.x, s.y, s.z);
    for (const arm of this.prongs) arm.rotation.z = s.open;

    /* 床の狙い影・リング */
    this.aimGroup.position.set(s.x, 0.024, s.z);
    const under = (s.st === "step1" || s.st === "step2") ? this._findUnder() : null;
    this.aimRing.visible = s.st === "step1" || s.st === "step2";
    this.aimRing.material.color.setHex(under ? 0xffc928 : 0xff8cb2);
    const pulse = under ? 1.08 + Math.sin(sec * 8) * 0.07 : 1.0;
    this.aimRing.scale.set(pulse, pulse, 1);

    /* お題ヒントリング */
    const tgt = this.api.getTarget();
    const tgtPrize = this.prizes.find(p => p && p.item.k === tgt);
    if (tgtPrize && (s.miss > 0 || s.idle > 12) && (s.st === "ready" || s.st === "step1" || s.st === "step2")) {
      this.glowRing.position.set(tgtPrize.hx, 0.034, tgtPrize.hz);
      this.glowRing.material.opacity = 0.45 + 0.45 * Math.sin(sec * 5);
    } else {
      this.glowRing.material.opacity = 0;
    }

    /* カメラ位置更新（1218-51: がめんの かたちに あわせて、きょうたい ぜんたいが 入る きょりを けいさん） */
    const { theta, phi, dist, ty } = this.camCur;
    if (!this.safe) this._readSafeArea();
    const fitKey = [this.camMode, theta.toFixed(3), phi.toFixed(3), ty.toFixed(3), dist.toFixed(3), this.safe.w, this.safe.h, this.safe.top, this.safe.bottom].join("|");
    if (this._fitDirty || fitKey !== this._fitKey || !this._fit) {
      const base = this._fitCabinet(theta, phi, ty);
      if (this.camMode === "close") {
        /* ちかく: しょうめんより 少し よる。ただし きょうたいの よこはばは 切れない */
        const wide = this._fitCabinet(theta, phi, CAM_PRESETS.close.ty);
        const near = Math.max(base.dist * 0.80, wide.dist * 0.92);
        this._fit = { dist: near, ty: CAM_PRESETS.close.ty + (base.ty - ty) * 0.6 };
      } else {
        this._fit = { dist: base.dist, ty: base.ty };
      }
      this._fitKey = fitKey;
      this._fitDirty = false;
    }
    const effDist = this._fit.dist;
    const effTy = this._fit.ty;
    this._placeCamera(theta, phi, effDist, effTy);
    for (const p of this.prizes) {
      if (!p) continue;
      const dx = this.camera.position.x - p.root.position.x;
      const dz = this.camera.position.z - p.root.position.z;
      p.body.rotation.y = Math.atan2(dx, dz);
    }

    /* バッジを常にカメラ側へ少し寄せて 360° どの角度からも文字が切れないようにする */
    const camDir = new THREE.Vector3();
    for (const p of this.prizes) {
      if (!p || !p.badge) continue;
      camDir.subVectors(this.camera.position, p.root.position);
      camDir.y = 0;
      if (camDir.lengthSq() > 1e-4) camDir.normalize();
      else camDir.set(0, 0, 1);
      p.badge.position.set(camDir.x * p.badgeOffset, p.badgeBaseY, camDir.z * p.badgeOffset);
    }
  }

  _render() {
    this.renderer.render(this.scene, this.camera);
  }
}

export function createCatcher3D(canvas, api) {
  return new Catcher3D(canvas, api);
}
export { SLOTS as CA3_SLOTS };
