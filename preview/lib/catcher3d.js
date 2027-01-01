/* ひらがなキャッチャー 3D（1218-52: 正面・真横・画面いっぱい・カラフル、1218-49、1218-51 で かわいく かざりつけ・画面に あわせる・ゆっくり）: Three.js WebGL 版（オフライン動作・2Dフォールバック対応） */
import * as THREE from "./three.module.min.js";

const FLOOR_W = 3.0, FLOOR_D = 2.4, CAB_H = 2.55;
const CHUTE = { x0: -1.42, x1: -0.72, z0: 0.48, z1: 1.12, cx: -1.07, cz: 0.80 };
const PLAY = { xmin: -1.16, xmax: 1.16, zmin: -0.88, zmax: 0.88 };
const CA3_SUCCESS_P = 1 / 4;
const HOME = { x: -1.07, z: 0.80 };
const CLAW_TOP = 2.12, CLAW_DROP = 0.56, HIT_R = 1.00;
const WORD_SIZE = 1.4; // 旧カプセルの直径に対する、ことばの絵の長辺
const clawDrop = p => p && p.item && p.item.nui ? 0.82 : CLAW_DROP;
const holdOffset = p => p && p.item && p.item.nui ? 0.72 : 0.46;

/* 6この 景品スロット（左てまえの ゲット口と ぶつからない 2列配置） */
/* 1218-51: 字の けいひんは 9こ（おく 3・まん中 3・てまえ 3）。左てまえの ゲット口を さける */
const SLOTS = [
  [-1.12, -1.03],
  [-0.37, -1.03],
  [ 0.37, -1.03],
  [ 1.12, -1.03],
  [-0.78, -0.12],
  [ 0.00, -0.18],
  [ 0.82, -0.08],
  [ 0.08,  0.98],
  [ 0.94,  0.86]
];
const TARGET_SLOT = 7;
/* 字の ない かざりの カプセル（2こ）。アームには つかまらない */
const DECO_SLOTS = [[-1.26, -0.42], [1.30, -0.46]];
const PRIZE_SCALE = 0.99;
/* 1218-51: アームの はやさ（まえは よこ 1.45・おく 1.32 /びょう） */
const MOVE_X = 0.80, MOVE_Z = 0.68;
const DUR = { down: 1.40, grab: 0.40, up: 1.36, carry: 1.15, ret: 0.75 };

const CAM_PRESETS = {
  orbit: { theta: 0.28, phi: 1.06, dist: 6.75, ty: 0.86 },
  front: { theta: 0.00, phi: 1.14, dist: 6.65, ty: 1.10 },
  side:  { theta: Math.PI / 2, phi: Math.PI / 2, dist: 6.60, ty: 1.10 }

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

const CAB_COLORS = ["#ff83ae", "#ffb568", "#ffe16e", "#83dcb4", "#76c9f5", "#b79cf2"];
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
for (const k in NUI_FILE) ART.nui[k] = new URL(k === "ひ" ? "../img/himari-60-256.webp" : "../img/g-catch-" + NUI_FILE[k] + ".webp", import.meta.url).href;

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

function paintWordPrize(cv, img, o) {
  const U = 2, pad = 8;
  const size = 164 * 0.00335 / 0.00355 * WORD_SIZE;
  const fs = 76, d = fs * 1.34;
  const W = Math.max(size, d + 8);
  const below = d * 0.36;
  const H = size + below;
  cv.width = Math.ceil((W + pad * 2) * U);
  cv.height = Math.ceil((H + pad * 2) * U);
  const x = cv.getContext("2d");
  x.setTransform(U, 0, 0, U, 0, 0);
  const bottom = pad + H;
  let dw = W;
  if (img) {
    const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    const sc = size / Math.max(iw, ih);
    dw = iw * sc;
    const dh = ih * sc;
    x.drawImage(img, pad + (W - dw) / 2, bottom - below - dh, dw, dh);
  }
  const cx = pad + W / 2;
  const cy = bottom - d / 2;
  const bc = cv.badgeCanvas || document.createElement("canvas");
  cv.badgeCanvas = bc;
  bc.width = cv.width; bc.height = cv.height;
  const bx = bc.getContext("2d");
  bx.setTransform(U, 0, 0, U, 0, 0);
  bx.beginPath(); bx.arc(cx, cy, d / 2 - fs * 0.04, 0, Math.PI * 2);
  bx.fillStyle = "#fffaf0"; bx.fill();
  bx.lineWidth = fs * 0.08; bx.strokeStyle = "#7a4a30"; bx.stroke();
  bx.font = '700 ' + fs + 'px "Klee One","Zen Maru Gothic","Hiragino Mincho ProN",serif';
  bx.textAlign = "center"; bx.textBaseline = "middle";
  bx.fillStyle = "#38220F";
  bx.fillText(o.k, cx, cy + fs * 0.04);
  cv.badgeInfo = { u: cx * U / cv.width, v: cy * U / cv.height, r: (d / 2) * U / cv.width, cx, cy, d, fs, k:o.k, circle:true };
  return { w: W + pad * 2, h: H + pad * 2, bottomPad: pad };
}

function paintPrize(cv, img, o) {
  if (o && !cv.skipBaseLetter && o.nui && o.k && typeof caWordHas === "function" && caWordHas(o.k)) return paintWordPrize(cv, img, o);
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
  if (img && nui && o.k && typeof caWordHas === "function" && caWordHas(o.k) && img instanceof HTMLCanvasElement) {
    const iw = img.width, ih = img.height;
    const sc = Math.min(180 / iw, 138 / ih);
    const dw = iw * sc, dh = ih * sc;
    x.drawImage(img, ox + (W - dw) / 2, oy + 136 - dh, dw, dh);
  } else if (img) {
    const sc = Math.min(W / img.naturalWidth, H / img.naturalHeight);
    const dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
    x.drawImage(img, ox + (W - dw) / 2, oy + (H - dh), dw, dh);
  }
  if (o && o.k && !cv.skipBaseLetter) {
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
  if (o && o.k) {
    cv.badgeInfo = { u: .5, v: (nui ? (pad + H + extra - fs * 1.34 / 2) : (pad + H / 2)) * U / cv.height,
      r: (nui ? fs * 1.34 / 2 : fs * .48) * U / cv.width, fs, k:o.k, circle:nui, c:o.c || 0 };
    cv.badgeInfo.cx=96;
    cv.badgeInfo.cy=nui ? (pad+H+extra-fs*1.34/2) : (pad+H/2);
    cv.badgeInfo.d=fs*1.34;
  }
  return { w: W + pad * 2, h: H + extra + pad * 2, bottomPad: pad };
}

function buildPrizeSprite(o, shadowTex, decoCap) {
  const root = new THREE.Group();
  const cv = document.createElement("canvas");
  const wordArt = decoCap == null && o && o.nui && typeof caWordHas === "function" && caWordHas(o.k);
  const src = decoCap != null ? ART.cap[decoCap % ART.cap.length] : wordArt ? (PIC_IMG[o.k] ? new URL("../" + PIC_IMG[o.k], import.meta.url).href : "himariChar") : (o.nui ? ART.nui[o.k] : ART.cap[(o.c || 0) % ART.cap.length]);
  const spec = decoCap != null ? null : o;
  let lay = paintPrize(cv, null, spec);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const sp = new THREE.Group();
  if (decoCap == null) { sp.isGroup = false; root.isGroup = false; }
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  const adjust = new THREE.Group();
  if (decoCap == null) adjust.isGroup = false;
  adjust.add(plane);
  sp.add(adjust);
  sp.userData.adjust = adjust;
  sp.center = new THREE.Vector2(0.5, 0);
  sp.rotation.order = "YXZ";
  sp.material = mat;
  const unit = (decoCap != null ? 0.0034 : (o.nui ? 0.00355 : 0.00335)) * (decoCap != null ? 0.8 : PRIZE_SCALE);
  const apply = () => {
    const wW = lay.w * unit, hW = lay.h * unit;
    sp.scale.set(wW, hW, 1);
    sp.center.set(0.5, (lay.bottomPad * unit) / hW);
    plane.position.set(0.5 - sp.center.x, 0.5 - sp.center.y, 0);
    if (sp.userData.badgePlane) sp.userData.badgePlane.position.copy(plane.position);
    sp.position.set(0, 0, 0);
  };
  let badgePlane = null, badgeTex = null;
  if (wordArt) {
    badgeTex = new THREE.CanvasTexture(cv.badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide });
    badgePlane = new THREE.Mesh(plane.geometry, badgeMat);
    badgePlane.renderOrder = 90;
    sp.userData.badgePlane = badgePlane;
    adjust.add(badgePlane);
  }
  if (decoCap == null && !wordArt && o && o.k) {
    const lc = document.createElement("canvas");
    cv.badgeCanvas = lc;
    badgeTex = new THREE.CanvasTexture(lc);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    badgePlane = new THREE.Mesh(plane.geometry, new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide }));
    badgePlane.renderOrder = 90;
    badgePlane.visible = false;
    sp.userData.badgePlane = badgePlane;
    sp.userData.letterOverlay = true;
    adjust.add(badgePlane);
  }
  apply();
  root.add(sp);
  const nui = !!(o && o.nui && decoCap == null);
  const sw = (decoCap != null ? 0.42 : wordArt ? 0.80 : nui ? 0.62 : 0.58) * (decoCap != null ? 0.8 : PRIZE_SCALE);
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(sw, sw * 0.62),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.018;
  root.add(sh);
  Promise.all([(wordArt ? caWordArt(o.k) : loadImg(src)).catch(() => null), readyFonts()]).then(async ([img]) => {
    if (!img && wordArt) {
      const fallback = await loadImg(ART.cap[(o.c || 0) % ART.cap.length]).catch(() => null);
      lay = paintPrize(cv, fallback, { ...spec, nui: false });
    } else lay = paintPrize(cv, img, spec);
    if (sp.userData.letterOverlay && img) {
      // カプセル本体の大きな文字を残さず、重ねた文字だけを見せる
      cv.skipBaseLetter = true;
      lay = paintPrize(cv, img, spec);
      cv.skipBaseLetter = false;
      sp.userData.separateCapsuleLetter = true;
    }
    cv.badgeStyle = 'target';
    apply();
    tex.needsUpdate = true;
    if (badgePlane) {
      if (sp.userData.letterOverlay) {
        const lc = cv.badgeCanvas;
        lc.width = cv.width; lc.height = cv.height;
        const bx = lc.getContext("2d");
        const U = 2;
        bx.setTransform(U, 0, 0, U, 0, 0);
        const fallbackWord = !img && wordArt;
        const nuiLetter = !!o.nui && !fallbackWord;
        const fs = nuiLetter ? 68 : 94;
        const W = 164, pad = 14;
        const H = nuiLetter ? W * 1.12 : W;
        bx.textAlign = "center"; bx.textBaseline = "middle";
        bx.font = '700 ' + fs + 'px "Klee One","Zen Maru Gothic","Hiragana Mincho ProN",serif';
        bx.font = '700 ' + fs + 'px "Klee One","Zen Maru Gothic","Hiragino Mincho ProN",serif';
        if (nuiLetter) {
          const d = fs * 1.34, cx = pad + W / 2, cy = pad + H + fs * .15 - d / 2;
          bx.beginPath(); bx.arc(cx, cy, d / 2 - fs * .04, 0, Math.PI * 2);
          bx.fillStyle = "#fffaf0"; bx.fill();
          bx.lineWidth = fs * .08; bx.strokeStyle = "#7a4a30"; bx.stroke();
          bx.fillStyle = "#38220F"; bx.fillText(o.k, cx, cy + fs * .04);
        } else {
          const cx = pad + W / 2, cy = pad + H / 2;
          bx.lineJoin = "round"; bx.lineWidth = fs * .23;
          bx.strokeStyle = "#ffffff"; bx.strokeText(o.k, cx, cy + (fallbackWord ? 0 : 0));
          bx.fillStyle = ART.col[(o.c || 0) % ART.col.length];
          bx.fillText(o.k, cx, cy);
        }
        badgePlane.visible = true;
      } else badgePlane.visible = !!img;
      badgeTex.needsUpdate = true;
    }
  });
  return { root, body: sp, badge: null, shadow: sh, src };
}

/* 1218-62: すべった景品は、とりだし口と壁をさけた場所で止まる */
function slipSafe(x, z) {
  return x >= -1.18 && x <= 1.18 && z >= -1.05 && z <= 1.00 &&
    !(x < CHUTE.x1 + 0.29 && z > CHUTE.z0 - 0.23);
}
function slipPathSafe(a, b) {
  if (!slipSafe(a[0], a[1]) || !slipSafe(b[0], b[1])) return false;
  let lo = 0, hi = 1;
  for (const [axis, limit, sign] of [[0, (CHUTE.x1 + 0.29), -1], [1, (CHUTE.z0 - 0.23), 1]]) {
    const start = sign * (a[axis] - limit);
    const delta = sign * (b[axis] - a[axis]);
    if (Math.abs(delta) < 1e-12) {
      if (start <= 0) return true;
    } else {
      const t = -start / delta;
      if (delta > 0) lo = Math.max(lo, t);
      else hi = Math.min(hi, t);
    }
  }
  return lo >= hi;
}

/* 1218-65: 成功・失敗を決めたあとで、結果に合う演出を選ぶ */
const CA3_VAR={"bounds": [-1.18, 1.18, -1.05, 1.0], "scale": 1, "unit": 1, "corners": [[-0.38, 0.2], [-0.3, 0.05], [-0.6, 0.12], [-0.35, -0.25]], "chute": [-1.42, -0.72, 0.48, 1.12], "center": [-1.07, 0.8], "hop": 0.2, "sink": 0.43, "edges": [{"approach": [-0.96, 0.1], "edge": [-0.96, 0.4], "retreat": [-0.96, 0.03], "lean": -1}, {"approach": [-0.27, 0.76], "edge": [-0.64, 0.76], "retreat": [-0.19, 0.76], "lean": -1}]};
function ca3vDist(a,b){return Math.hypot(a[0]-b[0],(a[1]-b[1])*CA3_VAR.scale);}
function ca3vAlong(route,f){
 if(route.length===1)return route[0].slice();
 let total=0;const lens=[];
 for(let i=1;i<route.length;i++){const d=ca3vDist(route[i-1],route[i]);lens.push(d);total+=d;}
 if(total<1e-9)return route[route.length-1].slice();
 let rem=Math.max(0,Math.min(1,f))*total;
 for(let i=0;i<lens.length;i++){
   if(rem<=lens[i]||i===lens.length-1){
     const t=lens[i]>0?Math.min(1,rem/lens[i]):1;
     return [route[i][0]+(route[i+1][0]-route[i][0])*t,route[i][1]+(route[i+1][1]-route[i][1])*t];
   }
   rem-=lens[i];
 }
 return route[route.length-1].slice();
}
function ca3vRoute(a,b){
 if(!slipPathSafe(a,a)||!slipPathSafe(b,b))return null;
 if(slipPathSafe(a,b))return [a.slice(),b.slice()];
 let best=null,len=Infinity;
 for(const w of CA3_VAR.corners){
   if(slipPathSafe(a,w)&&slipPathSafe(w,b)){
     const d=ca3vDist(a,w)+ca3vDist(w,b);
     if(d<len){len=d;best=[a.slice(),w.slice(),b.slice()];}
   }
 }
 return best;
}
function ca3vLength(r){let n=0;for(let i=1;i<r.length;i++)n+=ca3vDist(r[i-1],r[i]);return n;}
function ca3vChuteDist(p){
 const c=CA3_VAR.chute;
 return Math.hypot(Math.max(c[0]-p[0],0,p[0]-c[1]),Math.max(c[2]-p[1],0,p[1]-c[3])*CA3_VAR.scale);
}
function ca3vEdge(a,random=false){
 const choices=[];
 CA3_VAR.edges.forEach((e,i)=>{
   const r=ca3vRoute(a,e.approach);
   if(r)choices.push({i,r,len:ca3vLength(r),e});
 });
 choices.sort((x,y)=>x.len-y.len);
 if(!choices.length)return null;
 if(random&&choices.length>1&&Math.random()<.25)return choices[1];
 return choices[0];
}
function ca3vPlan(plan,lucky=false){
 const R=Math.random,v=R(),a=plan.start;
 plan.lucky=lucky;
 plan.kind=lucky?(v<.5?"top":"carry"):(v<.15?"fumble":v<.50?"top":v<.80?"carry":"near");
 plan.carry=true;
 plan.at=.35+R()*.25;
 plan.jolt=.28+R()*.08;
 plan.near=!lucky&&plan.kind==="near";
 // 失敗の40%で、景品が取り出し口に近づく
 plan.shift=!lucky&&R()<.40;
 const choice=ca3vEdge(a,plan.near||lucky);
 plan.edge=choice?choice.i:0;
 if(plan.kind==="fumble"){
   let end=a.slice();
   if(plan.shift&&choice){
     const amount=Math.min(ca3vLength(choice.r),CA3_VAR.unit*(.20+R()*.12));
     if(ca3vLength(choice.r)>0)end=ca3vAlong(choice.r,amount/ca3vLength(choice.r));
   }else if(R()<.7){
     const ang=R()*Math.PI*2,dist=CA3_VAR.unit*(.04+R()*.06);
     const b=[a[0]+Math.cos(ang)*dist,a[1]+Math.sin(ang)*dist/CA3_VAR.scale];
     if(slipPathSafe(a,b))end=b;
   }
   if(plan.shift&&ca3vChuteDist(end)>=ca3vChuteDist(a)-.001){end=a.slice();}
   if(!ca3vMatches(plan,end)){
     const found=ca3vFindEnd(plan,a,true);
     if(found&&found.route.length<=2)end=found.end.slice();
   }
   plan.target=a.slice();plan.fumbleEnd=end;
 }else if(plan.kind==="top"){
   plan.target=a.slice();
 }else if((plan.near||lucky)&&choice){
   plan.target=choice.e.approach.slice();
   plan.route=choice.r.map(p=>p.slice());
 }else if(plan.shift&&choice){
   const len=ca3vLength(choice.r);
   if(len>0){
     const dest=ca3vAlong(choice.r,.35+R()*.20);
     plan.target=dest;
     plan.route=ca3vRoute(a,dest)||[a.slice(),dest.slice()];
   }
 }
 if(plan.route&&ca3vLength(plan.route)>CA3_VAR.unit*.65)plan.at=.78+R()*.12;
 return plan;
}
function ca3vGroundBase(plan,a,m){
 const R=Math.random;
 if(!(plan.near||plan.lucky||plan.shift))return;
 const choice=(plan.near||plan.lucky)?null:ca3vEdge(a);
 let indices=[];
 if(plan.near||plan.lucky){
   indices=[plan.edge,...CA3_VAR.edges.map((e,i)=>i).filter(i=>i!==plan.edge)];
 }else if(choice)indices=[choice.i,...CA3_VAR.edges.map((e,i)=>i).filter(i=>i!==plan.edge)];
 else indices=CA3_VAR.edges.map((e,i)=>i);

 const land=a.slice();
 for(const i of indices){
   const e=CA3_VAR.edges[i];
   const r=ca3vRoute(land,e.approach);
   if(!r)continue;
   if(plan.shift&&!plan.near&&!plan.lucky){
     const start=ca3vChuteDist(plan.start);
     let end=null;
     for(const f of [.45+R()*.15,.70,.85,1]){
       const c=ca3vAlong(r,f);
       if(ca3vChuteDist(c)<Math.min(start,ca3vChuteDist(land))-.001){end=c;if(f>=.45&&ca3vDist(land,c)>CA3_VAR.unit*.12)break;}
     }
     if(!end)continue;
     const finalRoute=ca3vRoute(land,end);
     if(!finalRoute)continue;
     m.land=land;m.end=end;m.route=finalRoute;m.special="shift";
     m.roll=Math.max(.85,Math.min(1.35,.70+ca3vLength(finalRoute)/CA3_VAR.unit*.28));
   }else{
     m.land=land;
     m.route=r.concat([e.edge.slice()]);
     m.edge=e.edge.slice();
     m.backRoute=[e.edge.slice(),e.approach.slice(),e.retreat.slice()];
     m.inside=[e.edge.slice(),CA3_VAR.center.slice()];
     m.end=plan.lucky?CA3_VAR.center.slice():e.retreat.slice();
     m.special=plan.lucky?"lucky":"near";
     m.lean=e.lean;
     const travel=Math.max(0,ca3vLength(m.route)/CA3_VAR.unit-.65);
     m.roll=(plan.lucky?1.45:1.65)+Math.min(.65,travel*.25);
   }
   const next=m.route[1]||m.end;
   if(Math.abs(next[0]-land[0])>.001)m.dir=Math.sign(next[0]-land[0]);
   else m.dir=e.lean||1;
   return;
 }
}
function ca3vMatches(plan,p){
 const d=ca3vChuteDist(p),start=ca3vChuteDist(plan.start);
 return plan.shift?d<start-CA3_VAR.unit*.012:d>=start-CA3_VAR.unit*.000001;
}
function ca3vFindEnd(plan,from,fumble=false){
 const R=Math.random,u=CA3_VAR.unit,start=ca3vChuteDist(plan.start);
 let best=null,bestScore=Infinity,relaxed=false;
 const consider=c=>{
   if(!slipPathSafe(c,c))return;
   if(relaxed?!(ca3vChuteDist(c)<start-u*.002):!ca3vMatches(plan,c))return;
   const r=ca3vRoute(from,c);
   if(!r)return;
   if(fumble&&r.length>2)return;
   const len=ca3vLength(r)/u;
   let score=len+R()*.12;
   if(plan.shift){
     const gain=(start-ca3vChuteDist(c))/u;
     score+=Math.max(0,.12-gain)*2;
   }
   if(fumble)score+=ca3vDist(plan.start,c)/u*3;
   if(score<bestScore){bestScore=score;best={end:c.slice(),route:r};}
 };
 const origin=R()*Math.PI*2;
 for(const radius of (fumble?[.04,.08,.14,.22,.30]:[.10,.20,.32,.48])){
   for(let i=0;i<16;i++){
     const ang=origin+i*Math.PI/8;
     consider([from[0]+Math.cos(ang)*radius*u,from[1]+Math.sin(ang)*radius*u/CA3_VAR.scale]);
   }
 }
 if(!plan.shift)consider(plan.start);
 const boundary=()=>{
   for(let i=0;i<=12;i++){consider([-1.18+(-.43+1.18)*i/12,.25]);consider([-.43,.25+(1-.25)*i/12]);}
   {const x=Math.max(-1.18,Math.min(-.43,plan.start[0])),z=Math.max(.25,Math.min(1,plan.start[1]));consider([x,.25]);consider([-.43,z]);}
 };
 if(!best||(plan.shift&&bestScore>.9)){
   if(plan.shift)boundary();
   const b=CA3_VAR.bounds;
   for(let i=0;i<=12;i++)for(let j=0;j<=10;j++){
     consider([b[0]+(b[1]-b[0])*i/12,b[2]+(b[3]-b[2])*j/10]);
   }
 }
 if(!best&&plan.shift){relaxed=true;boundary();}
 return best;
}
function ca3vGround(plan,a,m){
 ca3vGroundBase(plan,a,m);
 if(plan.lucky)return;
 if(plan.near&&m.special==="near"){
   if(ca3vMatches(plan,m.end))return;
   const from=m.backRoute[1];
   let found=ca3vFindEnd(plan,from);
   if(!found&&plan.shift)found=ca3vFindEnd({...plan,shift:false},from);
   if(found){
     m.backRoute=[m.edge.slice(),...found.route];
     m.end=found.end.slice();
   }
   return;
 }
 if(ca3vMatches(plan,m.end))return;
 let found=ca3vFindEnd(plan,m.land);
 if(!found&&plan.shift)found=ca3vFindEnd({...plan,shift:false},m.land);
 if(!found)return;
 m.end=found.end.slice();
 if(found.route.length>2||m.special||plan.shift){
   m.route=found.route.map(p=>p.slice());
   m.special="shift";
   m.roll=Math.max(m.roll,Math.min(1.35,.70+ca3vLength(m.route)/CA3_VAR.unit*.28));
 }
 const next=found.route[1]||m.end;
 m.dir=Math.abs(next[0]-m.land[0])>.001?Math.sign(next[0]-m.land[0]):m.dir;
}
function ca3vSpecial(m,after,initial){
 const es=t=>t*t*(3-2*t);
 const u=Math.min(1,after/m.roll);
 let pos,angle,depth=0,lift=0;
 const landAngle=initial;
 const b1=2*m.bounce/m.g, b2=2*m.bounce*.38/m.g;
 let bounce=0;
 if(after<b1)bounce=m.bounce*after-.5*m.g*after*after;
 else if(m.bounces===2&&after<b1+b2){const q=after-b1;bounce=m.bounce*.38*q-.5*m.g*q*q;}
 bounce=Math.max(0,bounce);
 if(m.special==="shift"){
   const f=1-(1-u)*(1-u);
   pos=ca3vAlong(m.route,f);
   angle=u<.3?landAngle+(m.dir*m.spin-landAngle)*es(u/.3):
     m.dir*m.spin*Math.cos((u-.3)/.7*Math.PI*1.5)*Math.pow(1-(u-.3)/.7,1.25);
   lift=bounce;
 }else if(m.special==="near"){
   if(u<.40){
     const f=es(u/.40);
     pos=ca3vAlong(m.route,f);
     angle=landAngle+(m.lean*.65-landAngle)*f;
     lift=bounce;
   }else if(u<.72){
     const q=(u-.40)/.32;
     pos=m.edge.slice();
     angle=m.lean*(.65*Math.cos(q*Math.PI*2)*.65+.30);
   }else{
     const q=(u-.72)/.28;
     pos=ca3vAlong(m.backRoute,es(q));
     angle=-m.lean*.55*Math.sin(q*Math.PI);
   }
 }else{
   if(u<.62){
     const q=u/.62;
     pos=ca3vAlong(m.route,es(q));
     angle=landAngle+(m.dir*.9-landAngle)*Math.sin(q*Math.PI*.5)+m.dir*q*.5;
     lift=bounce;
   }else{
     const q=(u-.62)/.38;
     pos=ca3vAlong(m.inside,es(Math.min(1,q*1.35)));
     // ふちを小さく越えてから、取り出し口の中へ落ちる
     lift=q<.28?Math.sin(q/.28*Math.PI)*CA3_VAR.hop:0;
     const down=Math.max(0,(q-.22)/.78);
     depth=down*down*CA3_VAR.sink;
     angle=m.dir*(1.0+q*.8)*(1-es(q)*.65);
     bounce=0;
   }
 }
 return {pos,angle,lift,depth,u};
}

function slipPose(p, angle, ground = 0) {
  const b = p.body, cy = b.scale.y * 0.43;
  const lift = ground * Math.abs(Math.sin(angle)) * b.scale.x * 0.22;
  b.rotation.z = angle;
  b.position.set(cy * Math.sin(angle), cy - cy * Math.cos(angle) + lift, 0);
}
function slipClearPose(p) {
  p.body.rotation.z = 0;
  p.body.position.set(0, 0, 0);
  p.root.scale.set(1, 1, 1);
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


/* 1218-67: けいひんどうしが つきぬけない ように、ほんものの クレーンゲームのように のったり よりかかったり する
   しょうめんから 見た ときの 見た目で はんていする（ビルボードなので おくの けいひんは 上に ずれて 見える）
   あたりはんてい: よこの はば = 見える えの はば、たての はんい = 見える えの たかさ ＋ おくゆきによる ずれ */
const PILE = { g: 6.4, xmin: -1.46, xmax: 1.46, zmin: -1.05, zmax: 1.00, step: 1 / 60, iters: 14, ky: 0.440, kz: -0.257, pad: 0.030 };
const PILE_K = PILE.kz / PILE.ky;
let denseShadowTex = null;
function getDenseShadowTex() {
  if (!denseShadowTex) {
    denseShadowTex = makeCanvasTex(128, 128, (x, w, h) => {
      const g = x.createRadialGradient(w / 2, h / 2, 3, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(55,29,24,.78)");
      g.addColorStop(.38, "rgba(55,29,24,.57)");
      g.addColorStop(.72, "rgba(55,29,24,.23)");
      g.addColorStop(1, "rgba(55,29,24,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    });
  }
  return denseShadowTex;
}

function prizeMeasure(p) {
  const sp = p.body;
  const cv = sp && sp.material && sp.material.map && sp.material.map.image;
  let left = -0.30, right = 0.30, bot = 0.10, top = 0.70, key = "";
  if (cv && cv.width && cv.height && cv.getContext) {
    try {
      const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1, count = 0;
      for (let j = 0; j < cv.height; j += 1) for (let i = 0; i < cv.width; i += 1) {
        if (d[(j * cv.width + i) * 4 + 3] > 40) { count++; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
      }
      if (x1 >= x0 && count > 50) {
        let wW = sp.scale.x, hW = sp.scale.y, cx = sp.center.x, cy = sp.center.y;
        // 実際の めんの 大きさ（中の グループの 拡大も ふくむ）で はかる
        let plane = null;
        sp.traverse(o => { if (!plane && o.isMesh && o.geometry && o.geometry.type === "PlaneGeometry") plane = o; });
        if (plane) {
          sp.updateWorldMatrix(true, true);
          const inv = new THREE.Matrix4().copy(sp.matrixWorld).invert();
          const bb = plane.geometry.boundingBox || (plane.geometry.computeBoundingBox(), plane.geometry.boundingBox);
          const m = new THREE.Matrix4().multiplyMatrices(inv, plane.matrixWorld);
          const c0 = new THREE.Vector3(bb.min.x, bb.min.y, 0).applyMatrix4(m);
          const c1 = new THREE.Vector3(bb.max.x, bb.max.y, 0).applyMatrix4(m);
          const c2 = new THREE.Vector3(bb.min.x, bb.max.y, 0).applyMatrix4(m);
          const c3 = new THREE.Vector3(bb.max.x, bb.min.y, 0).applyMatrix4(m);
          const xs = [c0.x, c1.x, c2.x, c3.x], ys = [c0.y, c1.y, c2.y, c3.y];
          const pw = Math.max(...xs) - Math.min(...xs), ph = Math.max(...ys) - Math.min(...ys);
          if (pw > 0.05 && ph > 0.05) {
            // めんの ローカル座標 → せかい単位（body の 拡大を かける）
            wW = pw * sp.scale.x; hW = ph * sp.scale.y;
            cx = -Math.min(...xs) / pw;
            cy = -Math.min(...ys) / ph;
          }
        }
        left = -cx * wW + x0 / cv.width * wW;
        right = -cx * wW + (x1 + 1) / cv.width * wW;
        const topEdge = (1 - cy) * hW;
        top = topEdge - y0 / cv.height * hW;
        bot = topEdge - (y1 + 1) / cv.height * hW;
        key = cv.width + "x" + cv.height + ":" + count;
      }
    } catch (e) { /* まだ よみこみちゅう */ }
  }
  return { key, left, right, hw: Math.max(0.12, (right - left) / 2 + 0.022), off: (left + right) / 2, bot: Math.max(0, bot), top: Math.max(bot + 0.25, top) };
}
function pileEnsure(p) {
  if (!p.phys) p.phys = { hw: 0.3, r: 0.3, off: 0, bot: 0.1, top: 0.7, key: "", x: p.root.position.x, h: Math.max(0, p.root.position.y), z: p.root.position.z, vx: 0, vh: 0, vz: 0, tilt: 0, lean: 0, sleep: false, still: 0, kin: false, wasKin: false, gone: false, age: 0, prize: p, sup: null };
  const b = p.phys;
  b.prize = p;
  b.age = (b.age || 0) + 1;
  if (!b.key || b.age % 45 === 0) {
    const m = prizeMeasure(p);
    if (m.key && m.key !== b.key) {
      const changed = !!b.key || Math.abs(m.hw - b.hw) > 0.005;
      b.key = m.key; b.hw = m.hw; b.r = m.hw; b.off = m.off; b.left = m.left; b.right = m.right; b.bot = m.bot; b.top = m.top;
      if (changed) { b.sleep = false; b.remeasured = true; }
    }
  }
  return b;
}
// 見える はこの よこの まん中
function pileCX(b) { return b.x + (b.off || 0); }
function pileInChuteZone(x, z) { return x < CHUTE.x1 + 0.29 && z > CHUTE.z0 - 0.23; }
function pileClampWalls(b) {
  const lo = PILE.xmin - (b.left != null ? b.left : -b.hw);
  const hi = PILE.xmax - (b.right != null ? b.right : b.hw);
  if (b.x < lo) { b.x = lo; if (b.vx < 0) b.vx = 0; }
  if (b.x > hi) { b.x = hi; if (b.vx > 0) b.vx = 0; }
  if (b.z < PILE.zmin) { b.z = PILE.zmin; if (b.vz < 0) b.vz = 0; }
  if (b.z > PILE.zmax) { b.z = PILE.zmax; if (b.vz > 0) b.vz = 0; }
  // とりだし口: けいひんの はこの ひだりはし・てまえが 口に かからない ように
  const hw = b.hw;
  const cx = CHUTE.x1 + 0.06 - (b.left != null ? b.left : -hw);
  const cz = CHUTE.z0 - 0.10;
  if (b.x < cx && b.z > cz) {
    const toRight = cx - b.x, toBack = b.z - cz;
    if (toRight < toBack * 1.2) { b.x = cx; if (b.vx < 0) b.vx = 0; }
    else { b.z = cz; if (b.vz > 0) b.vz = 0; }
  }
}
function pileViewBottom(b) { return b.h + b.bot + PILE_K * b.z; }
function pileViewTop(b) { return b.h + b.top + PILE_K * b.z; }
function pileStackH(upper, lower) {
  return lower.h + lower.top - upper.bot + PILE_K * (lower.z - upper.z) + PILE.pad;
}
function pileXOverlap(a, c) { return a.hw + c.hw - Math.abs(pileCX(c) - pileCX(a)); }
function pileViewOverlap(a, c) {
  if (pileXOverlap(a, c) <= 0) return 0;
  const oy = Math.min(pileViewTop(a), pileViewTop(c)) - Math.max(pileViewBottom(a), pileViewBottom(c));
  return oy > 0 ? oy : 0;
}
// のっている: 下の けいひんの 上に あり、よこも だいたい かさなっている
function pileOnTop(upper, lower) {
  if (pileXOverlap(upper, lower) <= 0) return false;
  const want = pileStackH(upper, lower);
  if (Math.abs(upper.h - want) > 0.07) return false;
  return Math.abs(pileCX(upper) - pileCX(lower)) <= (upper.hw + lower.hw) * 0.72;
}
function pileSupported(b, bodies) {
  b.sup = null;
  if (b.h <= 0.012) return true;
  let best = null;
  for (const c of bodies) {
    if (c === b || c.gone) continue;
    if (pileViewBottom(c) >= pileViewBottom(b) - 0.01) continue;
    if (pileOnTop(b, c)) { best = c; break; }
  }
  if (best) { b.sup = best; return true; }
  return false;
}
function pileStep(bodies, dt) {
  const n = bodies.length;
  for (const b of bodies) {
    if (b.kin || b.gone) continue;
    if (b.remeasured) { b.remeasured = false; b.sleep = false; }
    if (b.sleep && !pileSupported(b, bodies)) b.sleep = false;
    if (b.sleep) continue;
    b.vh -= PILE.g * dt;
    b.vx *= 0.96; b.vz *= 0.96;
    // のっている けいひんが はしに かたよっていたら、すこし すべって かたむく
    if (b.sup && !b.sup.gone) {
      const d = pileCX(b) - pileCX(b.sup);
      if (Math.abs(d) > (b.hw + b.sup.hw) * 0.25) b.vx += Math.sign(d) * 0.35 * dt;
    }
    b.x += b.vx * dt; b.h += b.vh * dt; b.z += b.vz * dt;
  }
  // relocation disabled
  for (let it = 0; it < PILE.iters; it++) {
    for (let i = 0; i < n; i++) {
      const a = bodies[i];
      if (a.gone) continue;
      for (let j = i + 1; j < n; j++) {
        const c = bodies[j];
        if (c.gone || (a.kin && c.kin)) continue;
        if (a.reloc || c.reloc) continue;
        const ox = pileXOverlap(a, c);
        if (ox <= 0) continue;
        if (pileViewOverlap(a, c) <= 0) continue;
        const wa = a.kin ? 0 : 1, wc = c.kin ? 0 : 1, ws = wa + wc;
        if (!ws) continue;
        const upper = pileViewBottom(a) >= pileViewBottom(c) ? a : c;
        const lower = upper === a ? c : a;
        const dxc = pileCX(c) - pileCX(a);
        const sum = a.hw + c.hw;
        const stacked = upper.h > lower.h + 0.12 && Math.abs(pileCX(upper) - pileCX(lower)) < sum * 0.62;
        if (stacked) {
          const want = pileStackH(upper, lower);
          if (upper.h < want) {
            if (upper.kin) { if (!lower.kin) lower.h = Math.max(0, lower.h - (want - upper.h)); }
            else upper.h = want;
            if (upper.vh < 0) upper.vh = 0;
          }
          upper.lean = Math.max(-0.22, Math.min(0.22, (pileCX(upper) - pileCX(lower)) * 0.5));
        } else {
          const sx = dxc < 0 ? -1 : (dxc > 0 ? 1 : (i % 2 ? 1 : -1));
          const push = Math.min(ox, 0.08) * 0.55 + Math.min(ox, 0.004);
          a.x -= sx * push * (wa / ws);
          c.x += sx * push * (wc / ws);
          if (!a.kin) a.vx *= 0.85;
          if (!c.kin) c.vx *= 0.85;
          const dir = pileCX(upper) >= pileCX(lower) ? 1 : -1;
          upper.lean = dir * 0.07;
          lower.lean = -dir * 0.04;
        }
        a.sleep = false; c.sleep = false;
      }
    }
    for (const b of bodies) {
      if (b.kin || b.gone) continue;
      if (b.h < 0) { b.h = 0; if (b.vh < 0) b.vh = 0; b.vx *= 0.72; b.vz *= 0.72; }
      if (b.h > 1.9) { b.h = 1.9; if (b.vh > 0) b.vh = 0; }
      pileClampWalls(b);
    }
  }
  // よこに はなれきれず まだ かさなって 見える ものは、上に のせる
  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    const pairs = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = bodies[i], c = bodies[j];
      if (a.gone || c.gone) continue;
      const ov = pileViewOverlap(a, c);
      if (ov > 0.004) pairs.push([a, c, ov]);
    }
    if (!pairs.length) break;
    for (const [a, c] of pairs) {
      if (a.reloc || c.reloc) continue;
      if (pileViewOverlap(a, c) <= 0.004) continue;
      const upper = pileViewBottom(a) >= pileViewBottom(c) ? a : c;
      const lower = upper === a ? c : a;
      if (upper.kin) continue;
      // よこに すこし ずらせば はなれる なら、まず ずらす
      const ox = pileXOverlap(a, c);
      if (ox < 0.05 && upper.h <= lower.h + 0.12) {
        const sx = pileCX(c) >= pileCX(a) ? 1 : -1;
        if (!a.kin) a.x -= sx * ox * (c.kin ? 1 : 0.5);
        if (!c.kin) c.x += sx * ox * (a.kin ? 1 : 0.5);
        pileClampWalls(a); pileClampWalls(c);
        if (pileViewOverlap(a, c) <= 0.004) { moved = true; continue; }
      }
      const want = pileStackH(upper, lower);
      if (upper.h < want) { upper.h = want; upper.vh = 0; }
      // のる あいての 上に くる ように よこを よせる
      const d = pileCX(lower) - pileCX(upper);
      if (Math.abs(d) > (upper.hw + lower.hw) * 0.30) upper.x += d * 0.6;
      upper.lean = Math.max(-0.22, Math.min(0.22, (pileCX(upper) - pileCX(lower)) * 0.5));
      upper.sleep = false;
      pileClampWalls(upper);
      moved = true;
    }
    if (!moved) break;
  }
  for (const b of bodies) {
    if (b.kin || b.gone) continue;
    const sup = pileSupported(b, bodies);
    if (!sup) { b.sleep = false; b.still = 0; }
    const sp = Math.hypot(b.vx, b.vh, b.vz);
    if (sp < 0.08 && sup) {
      b.still += dt;
      if (b.still > 0.25) { b.sleep = true; b.vx = b.vh = b.vz = 0; }
    } else { b.still = 0; b.sleep = false; }
    let lean = b.lean || 0;
    if (b.sup && !b.sup.gone) lean = Math.max(-0.24, Math.min(0.24, (pileCX(b) - pileCX(b.sup)) * 0.55));
    b.tilt += (lean - b.tilt) * Math.min(1, dt * 6);
    b.lean *= 0.9;
  }
}



function pileRectOverlap(a, c) {
  return pileViewOverlap(a, c) > 0.002;
}
function setPrizeBadgeStyle(p, isT) {
  const sp=p.body, bp=sp.userData.badgePlane;
  if(!bp || !sp.material || !sp.material.map)return;
  const cv=sp.material.map.image, info=cv && cv.badgeInfo;
  if(!info)return;
  const scale=isT?1:.68;
  const plane=sp.userData.adjust.children[0];
  bp.scale.set(scale,scale,1);
  if(!isT){
    const cx=info.u-.5, cy=.5-info.v;
    bp.position.x += (1-scale)*cx;
    bp.position.y += (1-scale)*cy;
  }
  // 元の文字が本体に残る読み込み失敗時は、そのままの文字を使う
  if(sp.userData.letterOverlay && !sp.userData.separateCapsuleLetter){
    bp.scale.set(1,1,1);
    bp.position.x=plane.position.x; bp.position.y=plane.position.y;
    return;
  }
  const style=isT?'target':'other';
  const bc=cv.badgeCanvas;
  if(cv.badgeStyle===style || !bc)return;
  const x=bc.getContext('2d');
  x.setTransform(1,0,0,1,0,0);
  x.clearRect(0,0,bc.width,bc.height);
  x.setTransform(2,0,0,2,0,0);
  const fs=info.fs, cx=info.cx, cy=info.cy;
  x.font='700 '+fs+'px "Klee One","Zen Maru Gothic","Hiragino Mincho ProN",serif';
  x.textAlign='center';x.textBaseline='middle';
  if(info.circle){
    x.beginPath();x.arc(cx,cy,info.d/2-fs*.04,0,Math.PI*2);
    x.fillStyle=isT?'#fffaf0':'rgba(255,250,240,.80)';x.fill();
    x.lineWidth=fs*(isT?.08:.035);
    x.strokeStyle=isT?'#7a4a30':'rgba(122,94,76,.48)';x.stroke();
    x.fillStyle=isT?'#38220F':'#2b190c';
    if(!isT){
      x.lineJoin='round';x.lineCap='round';
      x.lineWidth=fs*.075;x.strokeStyle='#2b190c';
      x.strokeText(info.k,cx,cy+fs*.04);
    }
    x.fillText(info.k,cx,cy+fs*.04);
  }else{
    x.lineJoin='round';x.lineWidth=fs*(isT?.23:.17);
    x.strokeStyle=isT?'#ffffff':'rgba(255,255,255,.88)';
    x.strokeText(info.k,cx,cy);
    x.fillStyle=ART.col[(info.c||0)%ART.col.length];
    x.fillText(info.k,cx,cy);
  }
  cv.badgeStyle=style;
  bp.material.map.needsUpdate=true;
}

function pileAssign(bodies) {
  // 手前から奥へ だんになる 山。手前の列が 奥の列の 下に かさなる。
  const list = bodies.filter(b => !b.gone).slice().sort((a, c) => ((a.prize && a.prize.idx) || 0) - ((c.prize && c.prize.idx) || 0));
  const result = new Map();
  const n = list.length;
  if (!n) return result;
  const specs = [
    { count: 4, z: -0.98, h: 0.20 },
    { count: 4, z: -0.50, h: 0.13 },
    { count: 4, z:  0.06, h: 0.06 },
    { count: 3, z:  0.76, h: 0.00 }
  ];
  if (n !== 15) {
    const counts = [0, 0, 0, 0];
    const order = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2];
    for (let i = 0; i < n; i++) counts[order[i % order.length]]++;
    specs.forEach((r, i) => r.count = counts[i]);
  }
  const isNui = b => !!(b.prize && b.prize.item && b.prize.item.nui);
  const ordered = list.filter(isNui).concat(list.filter(b => !isNui(b)));
  let cursor = 0;
  specs.forEach((row, ri) => {
    const items = ordered.slice(cursor, cursor + row.count);
    cursor += row.count;
    const front = ri === 3;
    const m = items.length;
    const leftLimit = front ? CHUTE.x1 + 0.07 : -1.46;
    const rightLimit = 1.46;
    if (!m) return;
    // それぞれの 絵の はばに 合わせて、列の はしからはしまで ならべる
    const widths = items.map(b => Math.max(.1, (b.right ?? b.hw) - (b.left ?? -b.hw)));
    const totalWidth = widths.reduce((a, w) => a + w, 0);
    const gap = m > 1 ? ((rightLimit - leftLimit) - totalWidth) / (m - 1) : 0;
    const placements = [];
    let edge = leftLimit;
    items.forEach((b, i) => {
      const left = b.left != null ? b.left : -b.hw;
      placements.push(m === 1 ? (leftLimit + rightLimit) / 2 - (b.off || 0) : edge - left);
      edge += widths[i] + gap;
    });
    items.forEach((b, i) => {
      const p = b.prize;
      if (p && p.restLean == null) {
        const dir = (p.idx + ri) % 2 === 0 ? -1 : 1;
        p.restLean = dir * (.07 + Math.random() * .09);
      }
      const center = placements[i] + (b.off || 0);
      const z = row.z + (front ? 0 : (i % 2 ? .012 : -.012));
      const h = Math.max(0, row.h + (front ? 0 : (i % 2 ? .035 : 0)));
      const left = b.left != null ? b.left : -b.hw;
      const right = b.right != null ? b.right : b.hw;
      let x = center - (b.off || 0);
      x = Math.max(PILE.xmin - left, Math.min(PILE.xmax - right, x));
      const chx = CHUTE.x1 + .06 - left;
      if (x < chx && z > CHUTE.z0 - .10) x = chx;
      result.set(b, { x, z, h, row: ri, col: i, lean: p ? p.restLean : 0 });
    });
  });
  return result;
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
    /* 1218-64: 筐体全体を、光を受けていっしょに回る立体にする */
    const cab = new THREE.Group();
    this.cab = cab;
    const W = FLOOR_W, D = FLOOR_D;
    const C = CAB_COLORS;
    const cream = "#fff6e5", pink = "#ff8eb8", blue = "#76c9ef";
    const batches = {
      main: { p: [], n: [], c: [] },
      back: { p: [], n: [], c: [] }
    };
    let currentBatch = "main";
    let parentMatrix = null;
    const dummy = new THREE.Object3D();

    const add = (geometry, color, x = 0, y = 0, z = 0, rot = [0, 0, 0], scale = [1, 1, 1]) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rot[0], rot[1], rot[2]);
      dummy.scale.set(scale[0], scale[1], scale[2]);
      dummy.updateMatrix();
      const matrix = parentMatrix ? new THREE.Matrix4().multiplyMatrices(parentMatrix, dummy.matrix) : dummy.matrix;
      const local = geometry.clone();
      const g = local.index ? local.toNonIndexed() : local;
      if (g !== local) local.dispose();
      const localPos = geometry.attributes.position;
      g.applyMatrix4(matrix);
      const b = batches[currentBatch];
      const pos = g.attributes.position, nor = g.attributes.normal;
      const index = geometry.index;
      const fixedColor = typeof color === "function" ? null : new THREE.Color(color);
      for (let i = 0; i < pos.count; i++) {
        b.p.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        b.n.push(nor.getX(i), nor.getY(i), nor.getZ(i));
        let col = fixedColor;
        if (!col) {
          const k = index ? index.getX(i) : i;
          col = color(localPos.getX(k), localPos.getY(k), localPos.getZ(k));
        }
        b.c.push(col.r, col.g, col.b);
      }
      g.dispose();
      geometry.dispose();
    };
    const box = (w, h, d, color, x, y, z, rot = [0, 0, 0]) =>
      add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rot);
    const cylinder = (rt, rb, h, color, x, y, z, rot = [0, 0, 0], segments = 16) =>
      add(new THREE.CylinderGeometry(rt, rb, h, segments), color, x, y, z, rot);
    const ball = (r, color, x, y, z, scale = [1, 1, 1], segments = 12) =>
      add(new THREE.SphereGeometry(r, Math.min(segments, 10), Math.max(3, Math.round(Math.min(segments, 10) * .5))), color, x, y, z, [0, 0, 0], scale);

    const extrude = (shape, depth) => {
      const g = new THREE.ExtrudeGeometry(shape, {
        depth, bevelEnabled: false, curveSegments: 3, steps: 1
      });
      g.translate(0, 0, -depth / 2);
      return g;
    };
    const rounded = (w, h, r, depth) => {
      const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
      r = Math.min(r, w / 2, h / 2);
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return extrude(s, depth);
    };
    const starGeo = (r, depth = .035) => {
      const s = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + i * Math.PI / 5;
        const rr = i % 2 ? r * .48 : r;
        if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      s.closePath();
      return extrude(s, depth);
    };
    const heartGeo = (r, depth = .035) => {
      const s = new THREE.Shape();
      s.moveTo(0, -.85 * r);
      s.bezierCurveTo(-.25 * r, -.55 * r, -r, -.05 * r, -r, .38 * r);
      s.bezierCurveTo(-r, 1.05 * r, -.22 * r, 1.05 * r, 0, .52 * r);
      s.bezierCurveTo(.22 * r, 1.05 * r, r, 1.05 * r, r, .38 * r);
      s.bezierCurveTo(r, -.05 * r, .25 * r, -.55 * r, 0, -.85 * r);
      return extrude(s, depth);
    };
    const onFace = (x, z, angle, fn) => {
      const o = new THREE.Object3D();
      o.position.set(x, 0, z); o.rotation.y = angle; o.updateMatrix();
      const old = parentMatrix;
      parentMatrix = o.matrix.clone();
      fn();
      parentMatrix = old;
    };

    /* キャビネット外の床 */
    const outerFloor = new THREE.Mesh(
      new THREE.CircleGeometry(9, 32),
      new THREE.MeshToonMaterial({ color: 0xfbeedb, gradientMap: toonGradient() })
    );
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.y = -0.98;
    outerFloor.receiveShadow = true;
    this.scene.add(outerFloor);

    /* 取り出し口をくり抜いた土台と床 */
    const hx0 = CHUTE.x0 + .025, hx1 = CHUTE.x1 - .025;
    const hz0 = CHUTE.z0 + .025, hz1 = CHUTE.z1 - .025;
    const cw = CHUTE.x1 - CHUTE.x0, cd = CHUTE.z1 - CHUTE.z0;
    const cutRect = (x0, x1, z0, z1, fn) => {
      const rect = (a, b, c, d) => { if (b - a > .0001 && d - c > .0001) fn(a, b, c, d); };
      rect(x0, x1, z0, Math.max(z0, Math.min(z1, hz0)));
      rect(x0, x1, Math.max(z0, Math.min(z1, hz1)), z1);
      const a = Math.max(z0, hz0), b = Math.min(z1, hz1);
      if (b > a) {
        rect(x0, Math.max(x0, Math.min(x1, hx0)), a, b);
        rect(Math.max(x0, Math.min(x1, hx1)), x1, a, b);
      }
    };
    const ring = (w, d, color, y, h) => {
      const t = .105;
      box(w, h, t, color, 0, y, d / 2 - t / 2);
      box(w, h, t, color, 0, y, -d / 2 + t / 2);
      box(t, h, d - 2 * t, color, w / 2 - t / 2, y, 0);
      box(t, h, d - 2 * t, color, -w / 2 + t / 2, y, 0);
    };

    cutRect(-W / 2 - .12, W / 2 + .12, -D / 2 - .12, D / 2 + .12, (a, b, c, d) => {
      box(b - a, .91, d - c, C[2], (a + b) / 2, -.505, (c + d) / 2);
    });
    box(W + .24, .10, D + .24, cream, 0, -.91, 0);
    ring(W + .28, D + .28, "#b79cf2", -.075, .12);
    ring(W + .28, D + .28, blue, -.925, .07);

    const floorBase = new THREE.Color("#fcebd1");
    const floorTints = ["#ffbed8", "#aadefa", "#b4ebcf", "#d3c1f7"];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const x0 = -W / 2 + i * W / 8, x1 = x0 + W / 8;
      const z0 = -D / 2 + j * D / 8, z1 = z0 + D / 8;
      const col = floorBase.clone();
      if ((i + j) % 2) col.lerp(new THREE.Color(floorTints[(i + j * 2) % 4]), .46);
      cutRect(x0, x1, z0, z1, (a, b, c, d) => {
        box(b - a, .06, d - c, col, (a + b) / 2, -.027, (c + d) / 2);
      });
    }
    ring(W, D, "#f8c6d8", -.006, .022);

    /* 深さを持たせた取り出し口 */
    const pitDepth = .57, pitBottom = -pitDepth;
    const pw = hx1 - hx0, pd = hz1 - hz0;
    box(pw, .035, pd, "#455869", CHUTE.cx, pitBottom, CHUTE.cz);
    box(.035, pitDepth, pd, "#5c7183", hx0 + .0175, -pitDepth / 2, CHUTE.cz);
    box(.035, pitDepth, pd, "#627789", hx1 - .0175, -pitDepth / 2, CHUTE.cz);
    box(pw, pitDepth, .035, "#6f8699", CHUTE.cx, -pitDepth / 2, hz0 + .0175);
    box(pw, pitDepth, .035, "#596e80", CHUTE.cx, -pitDepth / 2, hz1 - .0175);
    box(pw - .07, .035, pd - .18, "#3f5263", CHUTE.cx, -.49, CHUTE.cz - .015, [.22, 0, 0]);

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xffd5e3, roughness: .35, transparent: true, opacity: .86, depthWrite: false
    });
    const rimH = .24, rimT = .045;
    for (const [w, h, d, x, z] of [
      [rimT, rimH, cd + rimT, CHUTE.x1, CHUTE.cz],
      [cw + rimT, rimH, rimT, CHUTE.cx, CHUTE.z0],
      [rimT, rimH * .45, cd, CHUTE.x0, CHUTE.cz],
      [cw, rimH * .45, rimT, CHUTE.cx, CHUTE.z1]
    ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rimMat);
      m.position.set(x, h / 2, z);
      cab.add(m);
    }
    box(.055, .025, cd + rimT, cream, CHUTE.x1, rimH, CHUTE.cz);
    box(cw + rimT, .025, .055, cream, CHUTE.cx, rimH, CHUTE.z0);

    // 取り出し口を 景品の山から へだてる、透明な かべ
    const dividerMat = new THREE.MeshBasicMaterial({
      color: 0xdff6ff, transparent: true, opacity: .30, depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    });
    const dividerH = .48;
    const divider = new THREE.Mesh(new THREE.PlaneGeometry(cd + .08, dividerH), dividerMat);
    divider.rotation.y = Math.PI / 2;
    divider.position.set(CHUTE.x1 + .025, dividerH / 2, CHUTE.cz - .02);
    divider.renderOrder = 80;
    cab.add(divider);
    const backDivider = new THREE.Mesh(new THREE.PlaneGeometry(cw + .08, dividerH), dividerMat);
    backDivider.position.set(CHUTE.cx, dividerH / 2, CHUTE.z0 - .035);
    backDivider.renderOrder = 80;
    cab.add(backDivider);
    const railMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, depthWrite: false, toneMapped: false });
    for (const [w, h, d, x, y, z] of [
      [.025, .025, cd + .08, CHUTE.x1 + .025, dividerH, CHUTE.cz - .02],
      [cw + .08, .025, .025, CHUTE.cx, dividerH, CHUTE.z0 - .035],
      [.025, dividerH, .025, CHUTE.x1 + .025, dividerH / 2, CHUTE.z0 - .035],
      [.025, dividerH, .025, CHUTE.x1 + .025, dividerH / 2, CHUTE.z1 + .02],
      [.025, dividerH, .025, CHUTE.x0 - .04, dividerH / 2, CHUTE.z0 - .035]
    ]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), railMat);
      rail.position.set(x, y, z); rail.renderOrder = 81; cab.add(rail);
    }
    // 取り出し口の まわりの 低い 台
    box(.10, .10, cd + .10, "#f4b6ca", CHUTE.x1 + .015, .05, CHUTE.cz);
    box(cw + .10, .10, .09, "#f4b6ca", CHUTE.cx, .05, CHUTE.z0 - .025);

    /* 四方向の基台パネル。星とハートも厚みのある飾り */
    const faces = [
      [0, D / 2 + .12, 0, W + .24],
      [W / 2 + .12, 0, Math.PI / 2, D + .24],
      [0, -D / 2 - .12, Math.PI, W + .24],
      [-W / 2 - .12, 0, -Math.PI / 2, D + .24]
    ];
    faces.forEach(([fx, fz, angle, width], fi) => onFace(fx, fz, angle, () => {
      for (let i = 0; i < 6; i++) {
        const u = -width / 2 + (i + .5) * width / 6;
        const col = new THREE.Color(C[i]).lerp(new THREE.Color("#fffcf0"), .18);
        box(width / 6 - .008, .72, .018, col, u, -.50, .008);
        if (i % 2) add(heartGeo(.105), i % 3 ? "#fffdf2" : "#ff9b9b", u, -.66 + (i % 3) * .10, .029);
        else {
          add(starGeo(.125), cream, u, -.43 - (i % 3) * .10, .028);
        }
        const u2 = u + width / 18;
        ball(.022, cream, u2, -.81, .022, [1, 1, .5], 8);
      }
      box(width, .065, .026, cream, 0, -.16, .012);
      for (let i = 0; i < 12; i++) {
        const u = -width / 2 + (i + .5) * width / 12;
        ball(width / 24, C[(i + 2) % 6], u, -.195, .022, [1, .65, .22], 8);
      }
    }));

    /* 手前の操作棚とレバー */
    box(W + .18, .12, .34, blue, 0, -.22, D / 2 + .18);
    box(W + .18, .025, .025, cream, 0, -.17, D / 2 + .337);
    cylinder(.02, .02, .12, "#d5e2ee", -.32, -.11, D / 2 + .20, [0, 0, 0], 8);
    ball(.052, "#ff7fae", -.32, -.04, D / 2 + .20);
    cylinder(.06, .065, .04, "#ffd85e", .32, -.15, D / 2 + .20, [0, 0, 0], 14);

    /* 前面の取り出しドア：へこみのある立体枠 */
    box(.68, .36, .025, "#455869", CHUTE.cx, -.58, D / 2 + .143);
    box(.76, .055, .14, "#83dcb4", CHUTE.cx, -.385, D / 2 + .185);
    box(.055, .39, .14, "#83dcb4", CHUTE.cx - .352, -.59, D / 2 + .185);
    box(.055, .39, .14, "#83dcb4", CHUTE.cx + .352, -.59, D / 2 + .185);
    box(.76, .055, .17, cream, CHUTE.cx, -.79, D / 2 + .195);
    box(.60, .15, .025, "#83dcb4", CHUTE.cx, -.47, D / 2 + .19, [-.25, 0, 0]);

    /* 四本の虹色キャンディ柱 */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = sx * (W / 2 + .04), pz = sz * (D / 2 + .04);
      const pi = (sx > 0 ? 1 : 0) + (sz > 0 ? 0 : 2);
      const offset = [0, 1, 3, 4][pi];
      const H = CAB_H + .10, radius = .092, radial = 10, bands = 12;
      const pp = [], nn = [], cc = [];
      const point = (u, stripe) => {
        const y = (stripe + u) / bands * H;
        const a = u * Math.PI * 2;
        return [radius * Math.sin(a), y, radius * Math.cos(a), Math.sin(a), 0, Math.cos(a)];
      };
      const clip = (poly, boundary, above) => {
        const out = [];
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          const ia = above ? a[1] >= boundary : a[1] <= boundary;
          const ib = above ? b[1] >= boundary : b[1] <= boundary;
          if (ia) out.push(a);
          if (ia !== ib) {
            const t = (boundary - a[1]) / (b[1] - a[1]);
            const v = a.map((value, k) => value + (b[k] - value) * t);
            const len = Math.hypot(v[3], v[5]) || 1;
            v[3] /= len; v[5] /= len;
            v[0] = radius * v[3]; v[2] = radius * v[5];
            out.push(v);
          }
        }
        return out;
      };
      for (let j = -1; j <= bands; j++) for (let part = 0; part < 2; part++) {
        const lo = j + (part ? .78 : 0), hi = j + (part ? 1 : .78);
        const col = new THREE.Color(part ? "#fffaf0" : C[(j + offset + bands * 2) % 6]);
        for (let k = 0; k < radial; k++) {
          const u0 = k / radial, u1 = (k + 1) / radial;
          let poly = [point(u0, lo), point(u1, lo), point(u1, hi), point(u0, hi)];
          poly = clip(clip(poly, 0, true), H, false);
          for (let q = 1; q + 1 < poly.length; q++) {
            for (const v of [poly[0], poly[q], poly[q + 1]]) {
              pp.push(v[0], v[1], v[2]);
              nn.push(v[3], v[4], v[5]);
              cc.push(col.r, col.g, col.b);
            }
          }
        }
      }
      const b = batches.main;
      for (let i = 0; i < pp.length; i += 3) {
        b.p.push(pp[i] + px, pp[i + 1] - .05, pp[i + 2] + pz);
        b.n.push(nn[i], nn[i + 1], nn[i + 2]);
        b.c.push(cc[i], cc[i + 1], cc[i + 2]);
      }
      ball(.105, "#ffd85e", px, CAB_H + .06, pz, [1, 1, 1], 12);
      cylinder(.105, .115, .07, [pink, "#83dcb4", "#b79cf2", "#ffd85e"][pi], px, .035, pz, [0, 0, 0], 12);
    }

    /* ガラスを支える上下の虹色フレーム */
    const frameFaces = [
      [0, D / 2 + .04, 0, W],
      [W / 2 + .04, 0, Math.PI / 2, D],
      [0, -D / 2 - .04, Math.PI, W],
      [-W / 2 - .04, 0, -Math.PI / 2, D]
    ];
    frameFaces.forEach(([x, z, a, width]) => onFace(x, z, a, () => {
      for (let i = 0; i < 6; i++) {
        const u = -width / 2 + (i + .5) * width / 6;
        box(width / 6, .065, .085, C[i], u, CAB_H - .005, 0);
        box(width / 6, .055, .075, C[(i + 3) % 6], u, .025, 0);
      }
    }));

    /* 屋根と厚みのある看板 */
    box(W + .26, .46, D + .26, pink, 0, CAB_H + .26, 0);
    box(W + .34, .07, D + .34, blue, 0, CAB_H + .50, 0);
    for (let i = 0; i < 12; i++) {
      const rw = (W + .10) / 12;
      const x = -(W + .10) / 2 + (i + .5) * rw;
      box(rw, .08, D + .10, C[i % 6], x, CAB_H + .575, 0);
      if (i % 2 === 0) {
        add(starGeo(.065, .018), cream, x, CAB_H + .623, (i % 4 ? .4 : -.4), [-Math.PI / 2, 0, 0]);
      }
    }
    ball(.11, "#ff9fc0", -.16, CAB_H + .60, D / 2 + .02, [1.5, .8, .5], 12);
    ball(.11, "#ff9fc0", .16, CAB_H + .60, D / 2 + .02, [1.5, .8, .5], 12);
    ball(.07, "#ffd85e", 0, CAB_H + .61, D / 2 + .05);

    const signY = CAB_H + .26;
    onFace(0, D / 2 + .13, 0, () => {
      // 虹色の看板枠を、色ごとの厚板で作る
      add(rounded(W + .06, .405, .09, .025), "#b79cf2", 0, signY, 0);
      for (let i = 0; i < 6; i++) {
        const sw = (W - .14) / 6;
        const u = -(W - .14) / 2 + (i + .5) * sw;
        box(sw + .003, .035, .045, C[i], u, signY + .184, .018);
        box(sw + .003, .035, .045, C[i], u, signY - .184, .018);
      }
      box(.035, .25, .045, C[0], -(W + .02) / 2, signY, .018);
      box(.035, .25, .045, C[5], (W + .02) / 2, signY, .018);
      add(rounded(W - .025, .335, .065, .035), "#fff5df", 0, signY, .035);
      add(starGeo(.075, .035), "#ffd45e", -1.29, signY, .066, [0, 0, -.2]);
      add(starGeo(.075, .035), "#ffd45e", 1.29, signY, .066, [0, 0, .2]);
      add(heartGeo(.052, .03), "#ff9fc0", -1.11, signY, .065);
      add(heartGeo(.052, .03), "#ff9fc0", 1.11, signY, .065);
      for (let i = 0; i < 14; i++) {
        const u = -1.35 + i * 2.7 / 13;
        for (const y of [-.151, .151]) ball(.014, "#fff4b0", u, signY + y, .058, [1, 1, .6], 6);
      }
    });

    faces.slice(1).forEach(([fx, fz, angle], idx) => {
      const width = idx === 1 ? W + .04 : D + .04;
      const x = idx === 0 ? W / 2 + .13 : idx === 1 ? 0 : -W / 2 - .13;
      const z = idx === 1 ? -D / 2 - .13 : 0;
      onFace(x, z, angle, () => {
        for (let i = 0; i < 6; i++) {
          const u = -width / 2 + (i + .5) * width / 6;
          add(rounded(width / 6 - .008, .36, .025, .03), C[i], u, signY, .012);
          if (i % 2) add(heartGeo(.095, .035), "#fffdf4", u, signY, .041);
          else add(starGeo(.12, .035), "#fffdf4", u, signY, .041);
        }
      });
    });

    /* 奥の壁：壁そのものと、にじ・雲・星を立体で作る */
    currentBatch = "back";
    const skyTop = new THREE.Color("#aee4ff"), skyMid = new THREE.Color("#dff5ff"), skyBottom = new THREE.Color("#fff1f6");
    const sky = (x, y) => {
      const t = Math.max(0, Math.min(1, .5 - y / CAB_H));
      return t < .55
        ? skyTop.clone().lerp(skyMid, t / .55)
        : skyMid.clone().lerp(skyBottom, (t - .55) / .45);
    };
    box(W, CAB_H, .075, "#b9e4f5", 0, CAB_H / 2, -D / 2 - .0475);
    add(new THREE.BoxGeometry(W, CAB_H, .006, 1, 12, 1), sky, 0, CAB_H / 2, -D / 2 - .008);
    const rainbow = ["#ff91b5", "#ffbd78", "#ffe47c", "#91e0b8", "#82cdf5", "#c0a6f3"];
    rainbow.forEach((c, i) => {
      const r = (330 - i * 26) / 640 * CAB_H;
      const s = new THREE.Shape();
      const outer = r + .052, inner = r - .052;
      s.absarc(0, 0, outer, 0, Math.PI, false);
      s.lineTo(-inner, 0);
      s.absarc(0, 0, inner, Math.PI, 0, true);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: .035, bevelEnabled: false, curveSegments: 6, steps: 1 });
      g.scale(.98, 1, 1);
      add(g, new THREE.Color(c).lerp(new THREE.Color("#f5fbff"), .16), .06, .05, -D / 2 - .002);
    });
    for (const [cx, cy, size] of [[-.90, .51, 1], [1.02, .41, 1.12], [0, .22, .7]]) {
      const puffs = [[-.22, 0, .15], [-.08, .08, .20], [.11, .07, .18], [.26, 0, .14], [0, -.025, .19]];
      for (const [dx, dy, r] of puffs) ball(r * size, "#fffdf8", cx + dx * size, cy + dy * size, -D / 2 + .035, [1, .82, .30], 10);
    }
    const backStars = [[70,70,22],[200,120,14],[330,50,18],[470,100,15],[610,60,24],[700,150,14],[120,230,12],[660,250,13]];
    backStars.forEach(([sx, sy, r], i) => {
      add(starGeo(r / 640 * CAB_H, .035), ["#ffe28a","#ffd1e2","#fff3b8","#d7f3ff"][i % 4],
        (sx / 768 - .5) * W, CAB_H * (1 - sy / 640), -D / 2 + .018, [0, 0, i * .2]);
    });
    for (const [sx, sy, c] of [[270,200,"#ffc1d6"],[540,190,"#ffd6a8"],[40,330,"#ffc1d6"]]) {
      add(heartGeo(.055, .03), c, (sx / 768 - .5) * W, CAB_H * (1 - sy / 640), -D / 2 + .016);
    }
    // 背面の外側にも、回転したときに見える立体パネル
    onFace(0, -D / 2 - .087, Math.PI, () => {
      for (let i = 0; i < 6; i++) {
        const u = -W / 2 + (i + .5) * W / 6;
        const col = new THREE.Color(C[i]).lerp(new THREE.Color(cream), .48);
        box(W / 6 - .015, CAB_H - .12, .025, col, u, CAB_H / 2, 0);
        for (let j = 0; j < 3; j++) {
          const y = .43 + j * .82 + (i % 2) * .10;
          if ((i + j) % 2) add(heartGeo(.10, .035), cream, u, y, .028);
          else add(starGeo(.12, .035), cream, u, y, .028);
        }
      }
    });
    currentBatch = "main";

    /* 固定された向きごとの明暗を頂点色にまとめ、軽く描画する */
    const solidMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const lightDir = new THREE.Vector3(3.4, 7.2, 4.6).normalize();
    for (const b of Object.values(batches)) {
      for (let i = 0; i < b.c.length; i += 3) {
        const nx = b.n[i], ny = b.n[i + 1], nz = b.n[i + 2];
        const len = Math.hypot(nx, ny, nz) || 1;
        const diffuse = Math.max(0, (nx * lightDir.x + ny * lightDir.y + nz * lightDir.z) / len);
        const shade = .72 + .28 * diffuse;
        b.c[i] *= shade; b.c[i + 1] *= shade; b.c[i + 2] *= shade;
      }
    }
    for (const [name, b] of Object.entries(batches)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(b.c, 3));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, solidMat);
      mesh.name = "cabinet64-" + name;
      mesh.receiveShadow = false;
      cab.add(mesh);
    }

    /* 看板の文字。複数の層を前後に重ねて厚みを出す */
    const textMeshes = [];
    const makeLettering = (parent, text, w, h, x, y, z, fontSize, fill, frontStroke, both = false) => {
      const make = back => {
        const draw = (ctx, cw0, ch) => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cw0, ch);
        ctx.font = "700 " + fontSize + "px 'Zen Maru Gothic','Hiragino Maru Gothic ProN',sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
        const max = cw0 - 55;
        const measured = ctx.measureText(text).width;
        const fit = Math.min(1, max / Math.max(1, measured));
        ctx.translate(cw0 / 2, ch / 2 + 4);
        const vertical = frontStroke ? 1.48 : 1.62;
        ctx.scale(fit, vertical);
        if (back) {
          ctx.lineWidth = frontStroke ? 23 : 10;
          ctx.strokeStyle = frontStroke || fill;
          ctx.strokeText(text, 0, 0);
          ctx.fillStyle = frontStroke || fill;
          ctx.fillText(text, 0, 0);
        } else {
          if (frontStroke) {
            ctx.lineWidth = 30; ctx.strokeStyle = "#ffffff"; ctx.strokeText(text, 0, 0);
            ctx.lineWidth = 13; ctx.strokeStyle = frontStroke; ctx.strokeText(text, 0, 0);
          }
          ctx.fillStyle = fill; ctx.fillText(text, 0, 0);
        }
      };
        const tex = makeCanvasTex(1024, 256, draw);
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.userData.redraw = () => {
          draw(tex.image.getContext("2d"), tex.image.width, tex.image.height);
          tex.needsUpdate = true;
        };
        return tex;
      };
      const frontTex = make(false), backTex = make(true);
      textMeshes.push(frontTex, backTex);
      const geo = new THREE.PlaneGeometry(w, h);
      const fm = new THREE.MeshLambertMaterial({ map: frontTex, emissive: 0xffffff, emissiveMap: frontTex, emissiveIntensity: .65, alphaTest: .35, transparent: true, depthWrite: false, side: THREE.FrontSide });
      const bm = new THREE.MeshLambertMaterial({ map: backTex, emissive: 0xffffff, emissiveMap: backTex, emissiveIntensity: .45, alphaTest: .45, side: THREE.DoubleSide });
      for (const side of both ? [0, Math.PI] : [0]) {
        const holder = new THREE.Group();
        holder.position.set(x, y, 0);
        if (side) holder.rotation.y = side;
        parent.add(holder);
        const backLayer = new THREE.Mesh(geo, bm);
        backLayer.position.set(.008, -.008, z);
        holder.add(backLayer);
        const frontLayer = new THREE.Mesh(geo, fm);
        frontLayer.position.set(0, 0, z + .012);
        frontLayer.renderOrder = 2;
        holder.add(frontLayer);
      }
    };
    makeLettering(cab, "ひらがなキャッチャー", 1.96, .32, 0, signY, D / 2 + .184, 132, "#ed5f94", "#b83d6e");

    /* 取り出し口の看板：支柱で床に固定された厚板 */
    const sign = new THREE.Group();
    sign.name = "cabinet64-chute-sign";
    sign.position.set(CHUTE.cx - .02, .48, 1.16);
    this.chuteSign = sign;
    cab.add(sign);
    const signMaterial = color => new THREE.MeshLambertMaterial({
      color, emissive: new THREE.Color(color), emissiveIntensity: .48
    });
    const signPink = signMaterial("#ff6b98");
    const signWhite = signMaterial("#ffffff");
    const signPart = (g, m, x, y, z) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z); sign.add(mesh); return mesh;
    };
    signPart(rounded(.70, .18, .085, .035), signWhite, 0, .012, 0);
    signPart(rounded(.672, .152, .073, .055), signPink, 0, .012, 0);
    const arrow = new THREE.Shape();
    arrow.moveTo(-.055, 0); arrow.lineTo(.055, 0); arrow.lineTo(0, -.075); arrow.closePath();
    signPart(extrude(arrow, .055), signPink, 0, -.058, 0);
    for (const x of [-.22, .22]) {
      signPart(new THREE.CylinderGeometry(.012, .012, .37, 8), signWhite, x, -.255, -.025);
    }
    makeLettering(sign, "ここにおとす", .68, .137, 0, .012, .030, 132, "#ffffff", null, true);

    const refreshText = () => textMeshes.forEach(t => t.userData.redraw());
    this.marqTex = textMeshes[0];
    if (document.fonts && document.fonts.load) {
      document.fonts.load('700 78px "Zen Maru Gothic"').then(() => {
        // フォント読み込み後に同じキャンバスへ描き直すため、描画関数を再利用する
        refreshText();
      }).catch(() => {});
    }
    this.cabinetText = textMeshes;

    /* 厚みのあるガラス板と、ガラスに固定された控えめな反射 */
    const glassMat = new THREE.MeshLambertMaterial({
      color: 0xe8f8ff, emissive: 0x9bcde0, emissiveIntensity: .12,
      transparent: true, opacity: .075, depthWrite: false, side: THREE.DoubleSide
    });
    const reflectionMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: .17, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false
    });
    const glassPanels = [
      [W - .06, 0, D / 2 + .04, 0],
      [D - .06, -W / 2 - .04, 0, -Math.PI / 2],
      [D - .06, W / 2 + .04, 0, Math.PI / 2]
    ];
    for (const [width, x, z, angle] of glassPanels) {
      const panel = new THREE.Group();
      panel.name = "cabinet64-glass";
      panel.position.set(x, CAB_H / 2, z); panel.rotation.y = angle;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(width, CAB_H - .06, .018), glassMat);
      glass.renderOrder = 100;
      panel.add(glass);
      const shape = new THREE.Shape();
      // 上部の細い斜めの反射。景品の文字を邪魔しない位置に置く
      const left = -width * .43;
      shape.moveTo(left, .30);
      shape.lineTo(left + .10, .30);
      shape.lineTo(left + .69, 1.17);
      shape.lineTo(left + .59, 1.17);
      shape.closePath();
      const geo = new THREE.ShapeGeometry(shape);
      const glint = new THREE.Mesh(geo, reflectionMat);
      glint.position.z = .011; glint.renderOrder = 101;
      panel.add(glint);

      const s2 = new THREE.Shape();
      s2.moveTo(left + .18, .30); s2.lineTo(left + .22, .30);
      s2.lineTo(left + .81, 1.17); s2.lineTo(left + .77, 1.17); s2.closePath();
      const glint2 = new THREE.Mesh(new THREE.ShapeGeometry(s2), reflectionMat);
      glint2.position.z = .011; glint2.renderOrder = 101;
      panel.add(glint2);
      cab.add(panel);
    }

    this.deco = [];
    DECO_SLOTS.forEach(([dx, dz], i) => {
      const d = buildPrizeSprite(null, this.shadowTex, i === 0 ? 2 : 4);
      d.root.position.set(dx, 0, dz);
      d.root.visible = false;
      cab.add(d.root);
      this.deco.push(d);
    });

    const decoRoots = new Set(this.deco.map(d => d.root));
    cab.traverse(o => {
      let parent = o;
      while (parent && parent !== cab) { if (decoRoots.has(parent)) return; parent = parent.parent; }
      if (!o.material) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) m.toneMapped = false;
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
      new THREE.RingGeometry(0.38, 0.49, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 })
    );
    this.glowRing.rotation.x = -Math.PI / 2;
    this.glowRing.position.y = 0.034;
    this.scene.add(this.glowRing);
  }

  _bindDrag() {
    let down = false, px = 0, py = 0, moved = 0, pointerId = null;
    const onDown = (e) => {
      if (e.button && e.button !== 0) return;
      if (down && e.pointerId !== pointerId) return;
      pointerId = e.pointerId;
      down = true; px = e.clientX; py = e.clientY; moved = 0;
      try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
    };
    const onMove = (e) => {
      if (!down || e.pointerId !== pointerId) return;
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
    const onUp = (e) => { if (e.pointerId === pointerId) { down = false; pointerId = null; } };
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
    this._pileReady = false;
  }

  replacePrize(idx, o) {
    const old = this.prizes[idx];
    const slot = old ? old.slot : idx;
    if (old) this.scene.remove(old.root);
    const p = this._createPrize(o, idx);
    this._moveSlot(p, slot);
    p.dropIn = 0.55;
    p.phys = null;
    const b = pileEnsure(p);
    b.h = 1.35;
    b.vh = 0; b.vx = 0; b.vz = 0; b.wasKin = false;
    this.prizes[idx] = p;
    this._pileRefill = true;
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
    p.body.visible = true;
    if (p.badge) p.badge.visible = true;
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

  pileBodies() {
    const out = [];
    const s = this.state;
    for (const p of this.prizes) {
      if (!p) continue;
      const b = pileEnsure(p);
      const gone = p.chuteHidden || (s.st === "card" && s.cur === p) || (p.body && p.body.visible === false && s.cur === p);
      b.gone = !!gone;
      b.prize = p;
      if (gone) continue;
      let kin = false;
      if (s.cur === p && ["grab", "up", "carry", "slipout", "slipdrop", "open"].includes(s.st)) kin = true;
      if (kin || b.wasKin) {
        b.x = p.root.position.x;
        b.z = p.root.position.z;
        b.h = Math.max(0, p.root.position.y);
        b.vx = b.vh = b.vz = 0;
        b.sleep = false;
        if (!kin) b.wasKin = false;
      }
      b.kin = kin;
      if (kin) b.wasKin = true;
      out.push(b);
    }
    return out;
  }

  pileWrite(bodies) {
    this.pileFillers();
    const tgt = this.api.getTarget && this.api.getTarget();
    for (const p of this.prizes) {
      if (!p || !p.phys || p.phys.gone) {
        continue;
      }
      const b = p.phys;
      const isT = p.item && p.item.k === tgt;
      if (!b.kin) {
        p.root.position.set(b.x, Math.max(0, b.h), b.z);
        p.hx = b.x; p.hz = b.z;
        const held = this.state.cur === p && ["up", "carry", "slipout", "slipdrop", "grab"].includes(this.state.st);
        if (!held) p.body.rotation.z = b.tilt;
      }
      // 手前の列は いつも 奥の列の 前に えがく
      let ord = 12 + p.root.position.z * 12 - Math.max(0, p.root.position.y) * 2;
      if (isT) {
        // お題は うしろの列でも、手前の列を つきぬけて かくさない
        ord += 0.35;
      }
      p.body.renderOrder = ord;
      p.body.traverse(ch => { if (ch !== p.body && ch.renderOrder < 80) ch.renderOrder = ord; });
      if (p.body.material) p.body.material.depthTest = true;

      const bp = p.body.userData.badgePlane;
      const plane = p.body.userData.adjust && p.body.userData.adjust.children[0];
      if (bp) {
        bp.renderOrder = isT ? 99 : 98; // チャンスの光や星より前に出して、文字を読みやすくする
        if (plane) {
          bp.position.copy(plane.position);
          // 奥の列の ふだは、手前の けいひんに かくれない 上のほうへ
          if (!p.body.userData.letterOverlay && !b.kin && b.row != null) {
            const cv = p.body.material.map.image;
            const h = Math.max(.25, b.top - b.bot);
            const badgeCenter = b.bot + Math.min(.09, h * .20);
            const fraction = b.row === 3 ? 0 : ((b.col || 0) % 2 === 0 ? .34 : .43);
            let lift = 0;
            if (fraction > 0) {
              const desired = b.bot + h * fraction;
              lift = Math.max(0, desired - badgeCenter);
            }
            const adj = p.body.userData.adjust.scale;
            bp.position.y += lift / Math.max(.001, p.body.scale.y * adj.y);
            // となりの ふだと かさなりにくい ように、すこし よこに ずらす
            const side = 0;
            bp.position.x += side / Math.max(.001, p.body.scale.x * adj.x);
          }
          setPrizeBadgeStyle(p, isT);
        }
      }

      if (p.shadow) {
        const sh = p.shadow;
        if (!sh.userData.base) {
          sh.geometry.computeBoundingBox();
          const bb = sh.geometry.boundingBox;
          sh.userData.base = { w: bb.max.x - bb.min.x, h: bb.max.y - bb.min.y };
          sh.material.map = getDenseShadowTex();
          sh.material.toneMapped = false;
          sh.material.needsUpdate = true;
        }
        const base = sh.userData.base;
        const width = Math.max(.35, (b.right ?? b.hw) - (b.left ?? -b.hw));
        if (!b.kin && (b.h > .025 || (b.row != null && b.row < 3))) {
          // 手前・上の けいひんの ふちに、こい やわらかい 接触かげ
          sh.rotation.order = "YXZ";
          sh.rotation.set(0, p.body.rotation.y, b.tilt * .5);
          sh.position.set(b.off || 0, b.bot + .015, .025);
          sh.scale.set(width * 1.08 / base.w, .22 / base.h, 1);
          sh.material.opacity = .78;
          sh.material.depthTest = false;
          sh.renderOrder = ord - .15;
        } else {
          sh.rotation.order = "XYZ";
          sh.rotation.set(-Math.PI / 2, 0, 0);
          // 絵の 下端に かげの 中心を あわせる
          const shadowZ = !b.kin && b.row != null ? -Math.max(0, (b.bot || 0) - .022) * .440 / .257 + .025 : .10;
          sh.position.set(b.off || 0, .022 - Math.max(0, b.kin ? 0 : b.h), shadowZ);
          sh.scale.set(width * 1.02 / base.w, .34 / base.h, 1);
          sh.material.opacity = .85;
          sh.material.depthTest = true;
          sh.renderOrder = -1;
        }
      }
    }
    this.separateBadges();
  }

  separateBadges() {
    // 手前の ふだを さきに おき、ほかの ふだと かさならない 場所へ ずらす
    const canvas = this.renderer.domElement;
    const W = canvas.clientWidth || 461, H = canvas.clientHeight || 700;
    this.camera.updateMatrixWorld();
    const entries = [];
    for (const p of this.prizes) {
      if (!p || !p.phys || p.phys.gone || p.chuteHidden || !p.root.visible || !p.body.visible) continue;
      const bp = p.body.userData.badgePlane;
      const info = p.body.material && p.body.material.map && p.body.material.map.image.badgeInfo;
      if (!bp || !bp.visible || !info) continue;
      bp.updateWorldMatrix(true, false);
      const center = new THREE.Vector3(info.u - .5, .5 - info.v, 0);
      const world = bp.localToWorld(center.clone());
      const proj = world.clone().project(this.camera);
      const lx = new THREE.Vector3(0, 0, 0), ly = new THREE.Vector3(0, 0, 0);
      const origin = bp.localToWorld(new THREE.Vector3(center.x, center.y, 0));
      lx.set(center.x + 1, center.y, 0); bp.localToWorld(lx);
      ly.set(center.x, center.y + 1, 0); bp.localToWorld(ly);
      const px = lx.project(this.camera), py = ly.project(this.camera);
      const ux = [(px.x - proj.x) * W / 2, -(px.y - proj.y) * H / 2];
      const uy = [(py.x - proj.x) * W / 2, -(py.y - proj.y) * H / 2];
      entries.push({ p, bp, x: (proj.x * .5 + .5) * W, y: (-proj.y * .5 + .5) * H,
        r: info.r * Math.hypot(ux[0], ux[1]), ux, uy, target: bp.renderOrder === 99,
        fixed: !!p.body.userData.letterOverlay || !!p.phys.kin });
    }
    entries.sort((a,b) => (b.target-a.target) || (b.fixed-a.fixed) || ((b.p.phys.row ?? 0)-(a.p.phys.row ?? 0)));
    const placed=[];
    for (const e of entries) {
      let best = [0,0];
      if (!e.fixed && !e.target) {
        let bestScore=Infinity;
        const candidates=[[0,0]];
        for (const radius of [.45,.8,1.15]) {
          for (let j=0;j<12;j++) {
            const a=j*Math.PI/6;
            candidates.push([Math.cos(a)*e.r*radius,Math.sin(a)*e.r*radius]);
          }
        }
        for (const [dx,dy] of candidates) {
          let score=(dx*dx+dy*dy)/(Math.max(1,e.r)**2);
          for (const o of placed) {
            const need=(e.r+o.r)*.98;
            const dist=Math.hypot(e.x+dx-o.x,e.y+dy-o.y);
            if(dist<need) score += 20 + 100*(need-dist)/Math.max(1,need);
          }
          if(e.x+dx-e.r<8 || e.x+dx+e.r>W-8) score+=50;
          if(score<bestScore){bestScore=score;best=[dx,dy];}
          if(score===0)break;
        }
      }
      const det=e.ux[0]*e.uy[1]-e.uy[0]*e.ux[1];
      if((best[0]||best[1])&&Math.abs(det)>.0001){
        e.bp.position.x += (best[0]*e.uy[1]-e.uy[0]*best[1])/det;
        e.bp.position.y += (e.ux[0]*best[1]-best[0]*e.ux[1])/det;
      }
      placed.push({x:e.x+best[0],y:e.y+best[1],r:e.r});
    }
  }

  pileFillers() {
    if (!this._fillers) {
      const defs = [
        ["ね", -.72, -1.04, .34], ["く", .02, -1.04, .36], ["う", .74, -1.04, .33],
        ["わ", -.74, -.70, .12], ["か", .02, -.70, .10], ["き", .76, -.70, .12],
        ["さ", -1.20, -.20, .03], ["し", .02, -.20, .02], ["ぬ", 1.22, -.20, .03],
        ["い", -1.10, -.02, .00], ["む", .02, .32, .00], ["へ", .95, .32, .00],
        ["ね", -.34, .36, .00]
      ];
      // 手前の とりだし口には かざりを おかない
      this._fillers = defs.map(([k, x, z, h], i) => {
        const d = buildPrizeSprite({ k, nui: true, c: i % 6 }, this.shadowTex, null);
        d.root.position.set(x, h, z);
        d.body.rotation.z = (i % 2 ? 1 : -1) * (.06 + (i % 3) * .025);
        d.root.scale.setScalar(.86);
        d.shadow.visible = false;
        d.fillerIndex = i;
        this.scene.add(d.root);
        return d;
      });
    }
    for (const d of this._fillers) {
      d.body.rotation.y = Math.atan2(this.camera.position.x - d.root.position.x, this.camera.position.z - d.root.position.z);
      const ord = 12 + d.root.position.z * 12 - Math.max(0, d.root.position.y) * 2 - .25;
      d.body.traverse(ch => { ch.renderOrder = ord; });
      const bp = d.body.userData.badgePlane;
      if (bp) {
        bp.visible = false;
        bp.material.opacity = 0;
        bp.material.colorWrite = false;
      }
    }
  }

  pileSimulate(steps) {
    const bodies = [];
    for (const p of this.prizes) {
      if (!p || p.chuteHidden) continue;
      const b = pileEnsure(p);
      b.kin = false; b.gone = false; b.sleep = false;
      bodies.push(b);
    }
    for (let i = 0; i < steps; i++) pileStep(bodies, PILE.step);
    this.pileWrite(bodies);
  }

  layoutPile() {
    const list = this.prizes.filter(Boolean);
    for (const p of list) {
      const b = pileEnsure(p);
      b.x = p.root.position.x; b.z = p.root.position.z;
      b.h = 0;
      b.vx = 0; b.vz = 0; b.vh = 0; b.tilt = 0; b.lean = 0;
      b.sleep = false; b.kin = false; b.wasKin = false;
      p.dropIn = 0;
    }
    this.pileSimulate(30);
    this._pileReady = true;
  }

  unburyTarget() {
    if (this._denseStarted) { this._assignDirty = true; return; }
    const tgt = this.api.getTarget && this.api.getTarget();
    const t = this.prizes.find(p => p && p.item.k === tgt);
    if (!t || t.chuteHidden) return;
    const b = pileEnsure(t);
    // おだいの 上に ほかの けいひんが のっていたら、いちばん 上へ
    let covered = false;
    for (const q of this.prizes) {
      if (!q || q === t || q.chuteHidden) continue;
      const c = pileEnsure(q);
      const d = Math.hypot(c.x - b.x, c.z - b.z);
      if (d < (b.r + c.r) * 0.9 && c.h > b.h + 0.12) covered = true;
    }
    if (!covered) return;
    let top = b.h;
    for (const q of this.prizes) {
      if (!q || q === t || q.chuteHidden) continue;
      const c = pileEnsure(q);
      const d = Math.hypot(c.x - b.x, c.z - b.z);
      if (d < b.r + c.r) top = Math.max(top, pileStackH(b, c) - b.h);
    }
    b.h = top + 0.25; b.vh = 0; b.sleep = false;
    this.pileSimulate(60);
  }

  setChance(on) {
    this._chance = !!on;
  }

  _chanceTextures() {
    if (this._chanceTex) return this._chanceTex;
    const star = document.createElement("canvas");
    star.width = star.height = 128;
    const x = star.getContext("2d");
    x.translate(64, 64);
    const glow = x.createRadialGradient(0, 0, 4, 0, 0, 62);
    glow.addColorStop(0, "rgba(255,255,230,0.95)");
    glow.addColorStop(0.35, "rgba(255,226,90,0.55)");
    glow.addColorStop(1, "rgba(255,210,60,0)");
    x.fillStyle = glow; x.fillRect(-64, -64, 128, 128);
    x.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? 13 : 46;
      x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    x.closePath();
    x.fillStyle = "#fff7b0"; x.fill();
    x.lineWidth = 5; x.strokeStyle = "#ffb300"; x.stroke();
    x.beginPath(); x.arc(0, 0, 9, 0, Math.PI * 2); x.fillStyle = "#ffffff"; x.fill();
    const halo = document.createElement("canvas");
    halo.width = halo.height = 128;
    const h = halo.getContext("2d");
    const g = h.createRadialGradient(64, 64, 20, 64, 64, 64);
    g.addColorStop(0, "rgba(255,240,150,0.0)");
    g.addColorStop(0.55, "rgba(255,226,80,0.55)");
    g.addColorStop(0.8, "rgba(255,214,60,0.28)");
    g.addColorStop(1, "rgba(255,214,60,0)");
    h.fillStyle = g; h.fillRect(0, 0, 128, 128);
    const t1 = new THREE.CanvasTexture(star); t1.colorSpace = THREE.SRGBColorSpace;
    const t2 = new THREE.CanvasTexture(halo); t2.colorSpace = THREE.SRGBColorSpace;
    this._chanceTex = { star: t1, halo: t2 };
    return this._chanceTex;
  }

  _chanceClear(p) {
    if (p && p._chanceBits) { p.root.remove(p._chanceBits); p._chanceBits = null; }
    if (p && p._chanceBaseY != null && p.body) { p.body.position.y = p._chanceBaseY; p._chanceBaseY = null; }
    if (p && p._chanceSway && p.body) { p.body.rotation.z = p.phys ? p.phys.tilt : 0; p._chanceSway = false; }
  }

  chanceTick(sec) {
    if (!this._chance) {
      for (const p of this.prizes) this._chanceClear(p);
      return;
    }
    const tgt = this.api.getTarget && this.api.getTarget();
    for (const p of this.prizes) {
      if (!p) continue;
      const isT = p.item && p.item.k === tgt && !p.chuteHidden;
      if (!isT) { this._chanceClear(p); continue; }
      if (!p._chanceBits) {
        const tex = this._chanceTextures();
        const g = new THREE.Group();
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.halo, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
        halo.scale.set(1.9, 1.9, 1);
        halo.position.set(0, 0.38, 0);
        halo.renderOrder = 94;
        g.add(halo);
        g.userData.halo = halo;
        g.userData.stars = [];
        for (let i = 0; i < 9; i++) {
          const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.star, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
          m.renderOrder = 96;
          g.add(m);
          g.userData.stars.push(m);
        }
        p.root.add(g);
        p._chanceBits = g;
      }
      const t = sec || 0;
      const bits = p._chanceBits;
      bits.visible = p.body ? p.body.visible : true;
      const top = p.phys ? p.phys.top : 0.7;
      bits.userData.stars.forEach((m, i) => {
        const a = t * 1.1 + i / 9 * Math.PI * 2;
        const rx = 0.58, ry = Math.max(0.42, top * 0.78);
        m.position.set(Math.cos(a) * rx, 0.10 + top * 0.5 + Math.sin(a) * ry, 0.02);
        const tw = 0.5 + 0.5 * Math.sin(t * 7 + i * 1.9);
        const sc = 0.28 + 0.30 * tw;
        m.scale.set(sc, sc, 1);
        m.material.opacity = 0.75 + 0.25 * tw;
        m.material.rotation = t * 0.8 + i;
      });
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
      bits.userData.halo.material.opacity = 0.8 + 0.2 * pulse;
      const hs = 1.85 + 0.28 * pulse;
      bits.userData.halo.scale.set(hs, hs, 1);
      bits.userData.halo.position.y = 0.08 + top * 0.5;
      if (p.body) {
        if (p._chanceBaseY == null) p._chanceBaseY = 0;
        p.body.position.y = p._chanceBaseY + 0.04 + Math.sin(t * 2.4) * 0.07;
        const held = this.state.cur === p && ["up", "carry", "slipout", "slipdrop", "grab"].includes(this.state.st);
        if (!held) p.body.rotation.z = (p.phys ? p.phys.tilt : 0) + Math.sin(t * 2.6) * 0.22;
        p._chanceSway = true;
      }
    }
  }

  pileTick(dt) {
    if (!this._pileReady) this.layoutPile();
      const bodies = this.pileBodies().filter(b => !b.kin);
      this._assignT = (this._assignT || 0) - dt;
      const measured = bodies.every(b => b.key);
      if (bodies.length && measured && (this._assignT <= 0 || this._assignDirty)) {
        this._assignT = 0.35;
        this._assignDirty = false;
        const res = pileAssign(bodies);
        for (const b of bodies) { const t = res.get(b); if (t) { b.tx = t.x; b.tz = t.z; b.th = t.h; b.row = t.row; b.col = t.col; b.lean = t.lean;
          if (!this._denseStarted) {
            b.x = t.x; b.z = t.z; b.h = t.h; b.tilt = t.lean;
          } } }
        this._denseStarted = true;
      }
      const sp = 2.6 * Math.min(0.05, dt);
      for (const b of bodies) {
        if (b.tx == null) continue;
        const dx = b.tx - b.x, dz = b.tz - b.z, dh = b.th - b.h;
        b.x += Math.max(-sp, Math.min(sp, dx));
        b.z += Math.max(-sp, Math.min(sp, dz));
        b.h += Math.max(-sp * 1.3, Math.min(sp * 1.3, dh));
        if (b.h < 0) b.h = 0;
        const wantLean = b.lean || 0;
        b.tilt += (wantLean - b.tilt) * Math.min(1, dt * 5);
      }
      this.pileWrite(bodies);
  }

  resetRound(missReset) {
    const s = this.state;
    for (const p of this.prizes) {
      if (p && p.chuteHidden) {
        p.chuteHidden = false;
        p.body.visible = true;
        if (p.badge) p.badge.visible = true;
      }
    }
    if (s.cur && s.slip && ["up", "carry", "slipout", "slipdrop"].includes(s.st)) {
      const p = s.cur;
      if (s.slipPlan && s.slipPlan.lucky) {
        p.hx = s.slipPlan.start[0]; p.hz = s.slipPlan.start[1];
      } else if (s.st === "slipdrop" && s.slipMotion) {
        p.hx = s.slipMotion.end[0]; p.hz = s.slipMotion.end[1];
      }
      p.root.position.set(p.hx, 0, p.hz);
      p.shadow.visible = true;
      slipClearPose(p);
    }
    s.st = "ready"; s.x = HOME.x; s.z = HOME.z; s.y = CLAW_TOP;
    s.open = 0.50; s.t = 0; s.idle = 0; s.hold = {}; s.remaining = 30;
    s.cur = null; s.win = false; s.slip = false; s.started = false; s.moved = false;
    if (missReset) s.miss = 0;
    if (this._pileReady) this.unburyTarget();
    this.api.onStateChange(s.st);
  }

  /* 1218-53: スタートから 30びょう、じゆうに うごかせる */
  pressStart() {
    const s = this.state;
    if (s.st !== "ready") return false;
    s.st = "move"; s.t = 0; s.idle = 0; s.hold = {}; s.moved = false;
    s.remaining = 30; s.timerShown = 30;
    this.stopAuto(true);
    this.api.onStateChange("move");
    return true;
  }

  holdDir(dir, isDown) {
    const s = this.state;
    if (!isDown) { s.hold[dir] = 0; return; }
    if (s.st === "move" && ["l", "r", "u", "d"].includes(dir)) {
      s.hold[dir] = 1; s.moved = true; s.idle = 0;
    }
  }

  pressGrab() {
    if (this.state.st !== "move") return false;
    this._startDrop();
    return true;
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
    s.hold = {};
    s.st = "down"; s.t = 0; s.y0 = s.y; s.x0 = s.x; s.z0 = s.z;
    s.cur = hit;
    s.win = !!(hit && hit.item.k === this.api.getTarget());
    s.slip = false;
    s.dropVy = 0;
    this.api.onLock(2);
    this.api.onStateChange("down");
  }

  _planSlip(p) {
    const R = Math.random, a = [p.hx, p.hz];
    const direct = [];
    const nearby = [];
    const aims = [
      [HOME.x, HOME.z],
      [-0.36, 0.18],
      [-0.36, 0.62],
      [-0.85, 0.16]
    ];
    for (let j = 0; j < aims.length; j++) {
      const aim = aims[j];
      for (const f of [0.18, 0.26, 0.34, 0.42, 0.50, 0.60, 0.72]) {
        const b = [a[0] + (aim[0] - a[0]) * f, a[1] + (aim[1] - a[1]) * f];
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (d >= 0.20 && d <= 1.05 && slipPathSafe(a, b)) (j === 0 ? direct : nearby).push(b);
      }
    }
    let choices = direct.length ? direct : nearby;
    if (!choices.length) {
      choices = [];
      for (let i = 0; i < 16; i++) {
        const ang = i * Math.PI / 8;
        const b = [a[0] + Math.cos(ang) * 0.24, a[1] + Math.sin(ang) * 0.24];
        if (slipPathSafe(a, b)) choices.push(b);
      }
    }
    const target = choices.length ? choices[Math.floor(R() * choices.length)] : a.slice();
    const carry = R() < 0.62;
    return {
      start: a, target, carry,
      at: carry ? 0.30 + R() * 0.30 : 0.48 + R() * 0.32,
      weak: R() < 0.5 ? -1 : 1,
      elapsed: 0,
      slide: 0.32 + R() * 0.16,
      bounces: 0
    };
  }

  _weightSlip(dt) {
    const s = this.state, p = s.cur, plan = s.slipPlan;
    const es = x => x * x * (3 - 2 * x);
    plan.elapsed += dt;
    const baseY = Math.max(0, s.y - holdOffset(p));
    const w = es(Math.min(1, baseY / 0.40));
    let sway = 0.085 * Math.sin(plan.elapsed * 5.8) * Math.exp(-0.30 * plan.elapsed);
    if (s.st === "carry") sway += 0.060 * Math.sin(s.t * 7.2) * Math.exp(-1.4 * s.t);
    sway *= w;

    const carried = Math.hypot(s.x - plan.start[0], s.z - plan.start[1]);
    const limit = Math.max(0.015, carried * 0.38);
    if (Math.abs(sway) > limit) sway = Math.sign(sway) * limit;
    const cx = this.camera.position.x - s.x, cz = this.camera.position.z - s.z;
    const n = Math.hypot(cx, cz) || 1;
    plan.rx = cz / n; plan.rz = -cx / n;

    // 持ち上げはじめは、確認済みの移動線にそって少しずつ重さを出す
    let ox = plan.rx * sway, oz = plan.rz * sway;
    if (!slipPathSafe([s.x, s.z], [s.x + ox, s.z + oz])) {
      let k = 0.5;
      while (k > 0.05 && !slipPathSafe([s.x, s.z], [s.x + ox * k, s.z + oz * k])) k *= 0.5;
      if (k <= 0.05) k = 0;
      ox *= k; oz *= k; sway *= k;
    }
    s.weight = { x: ox, z: oz, y: -0.055 * w, angle: sway * 0.85, weak: 0 };
    s.open = 0.08 + 0.14 * w;
    s.weight.weak = 0.07 * w;
    p.root.position.set(s.x + ox, Math.max(0, baseY - 0.17 * w), s.z + oz);
    slipPose(p, -plan.weak * 0.25 * w + sway * 0.75);
  }

  _beginSlipOut() {
    const s = this.state, p = s.cur, plan = s.slipPlan;
    const R = Math.random;
    const a = [p.root.position.x, p.root.position.z];
    const dist = 0.12 + R() * 0.045;
    let dir = plan.weak;
    let end = [a[0] + plan.rx * dist * dir, a[1] + plan.rz * dist * dir];
    if (!slipPathSafe(a, end)) {
      dir = -dir;
      end = [a[0] + plan.rx * dist * dir, a[1] + plan.rz * dist * dir];
      if (!slipPathSafe(a, end)) end = a.slice();
    }
    // すべるあいだも、はこんでいた向きへ少しずつ進む
    let drift = [0, 0];
    const tx = plan.target[0] - plan.start[0], tz = plan.target[1] - plan.start[1];
    const tl = Math.hypot(tx, tz);
    if (tl > 0.001) {
      for (const amount of [0.14, 0.10, 0.06]) {
        const dx = tx / tl * amount, dz = tz / tl * amount;
        const final = [end[0] + dx, end[1] + dz];
        const away = Math.hypot(final[0] - plan.start[0], final[1] - plan.start[1]);
        if (slipPathSafe([s.x, s.z], [s.x + dx, s.z + dz]) && slipPathSafe(a, final)) {
          drift = [dx, dz];
          if (away >= 0.19) break;
        }
      }
    }
    if (plan.kind === "top" || plan.near || plan.lucky || plan.shift) drift = [0, 0];
    s.slipOut = {
      drift, clawX: s.x, clawZ: s.z,
      a, end, dir,
      y: p.root.position.y,
      drop: Math.min(0.17 + R() * 0.07, Math.max(0, p.root.position.y - 0.12)),
      angle: p.body.rotation.z,
      endAngle: -dir * (0.62 + R() * 0.16),
      open: s.open,
      weight: { ...s.weight }
    };
    s.st = "slipout"; s.t = 0;
  }

  _releaseSlip() {
    const s = this.state, p = s.cur;
    if (!p) return;
    const R = Math.random;
    s.st = "slipdrop"; s.t = 0;
    const a = [p.root.position.x, p.root.position.z];
    const plan = s.slipPlan;
    let dx = a[0] - plan.start[0], dz = a[1] - plan.start[1];
    let d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    let land = a.slice();
    for (const dist of [0.05 + R() * 0.06, 0.03]) {
      const b = [a[0] + dx * dist, a[1] + dz * dist];
      if (slipPathSafe(a, b)) { land = b; break; }
    }

    let best = null, bestScore = Infinity;
    for (let i = 0; i < 20; i++) {
      const ang = R() * Math.PI * 2;
      const dist = 0.15 + R() * 0.23;
      const b = [land[0] + Math.cos(ang) * dist, land[1] + Math.sin(ang) * dist];
      if (!slipPathSafe(land, b)) continue;
      let crowd = 0;
      for (const q of this.prizes) {
        if (!q || q === p) continue;
        {
          const dx = Math.abs(b[0] - q.hx), dz = Math.abs(b[1] - q.hz);
          if (dx < 0.65 && dz < 0.48) crowd += (0.65 - dx) * (0.48 - dz) * 5;
        }
      }
      const score = crowd * 2.5 + R() * 0.45;
      if (score < bestScore) { bestScore = score; best = b; }
    }
    if (!best) {
      for (let i = 0; i < 16; i++) {
        const ang = i * Math.PI / 8;
        const b = [land[0] + Math.cos(ang) * 0.15, land[1] + Math.sin(ang) * 0.15];
        if (slipPathSafe(land, b)) { best = b; break; }
      }
    }
    const end = best || land.slice();
    const g = 7.2, h = Math.max(0, p.root.position.y);
    const v0 = s.slipOut ? s.slipOut.drop * 1.75 / plan.slide : 0;
    const fall = (-v0 + Math.sqrt(v0 * v0 + 2 * g * h)) / g;
    const bounce = Math.min(1.05, (v0 + g * fall) * (0.20 + R() * 0.05));
    s.slipFall = fall;
    s.slipMotion = {
      a, land, end, h, fall, bounce, g,
      v0, bounces: R() < 0.35 ? 1 : 2,
      roll: 0.82 + R() * 0.22,
      dir: Math.abs(end[0] - land[0]) > 0.02 ? Math.sign(end[0] - land[0]) : (R() < 0.5 ? -1 : 1),
      spin: 0.85 + R() * 0.50,
      initial: p.body.rotation.z,
      clawY: s.y
    };
    ca3vGround(plan, a, s.slipMotion);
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
    const m = Math.max(4, Math.min(w, h) * 0.012);
    let top = m, bottom = m;
    const below = (id) => {
      const e = document.getElementById(id);
      if (!e || !e.getClientRects().length) return 0;
      return e.getBoundingClientRect().bottom - cv.top;
    };
    top = Math.max(top, below("ca3Badge") + 5, below("ca3Cams") + 5);
    const hint = document.getElementById("ca3Hint");
    if (hint && hint.getClientRects().length) bottom = Math.max(bottom, cv.bottom - hint.getBoundingClientRect().top + 4);
    this.safe = { w, h, top: Math.min(top, h * 0.4), bottom: Math.min(bottom, h * 0.25), side: m };
    if (!this.cabCorners && this.cab) {
      this.cab.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(this.cab);
      this.cabCorners = [];
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) this.cabCorners.push(new THREE.Vector3(x, y, z));
      /* きょうたい本体の 各パーツの 頂点。けいひん・かざりは 含めない */
      this.cabPoints = [];
      const excluded = new Set(this.deco.map(d => d.root));
      const unique = new Set();
      this.cab.traverse(o => {
        if (!o.isMesh || !o.geometry) return;
        let parent = o;
        while (parent && parent !== this.cab) { if (excluded.has(parent)) return; parent = parent.parent; }
        const pos = o.geometry.attributes.position;
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          const key = v.x.toFixed(3) + "," + v.y.toFixed(3) + "," + v.z.toFixed(3);
          if (!unique.has(key)) { unique.add(key); this.cabPoints.push(v); }
        }
      });
      // 回転中の画面合わせを軽くするため、外形を決める点だけを残す
      const all = this.cabPoints;
      if (all.length > 2000) {
        const chosen = new Set();
        const directions = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
        for (const x of [-1,1]) for (const y of [-1,1]) for (const z of [-1,1]) directions.push([x,y,z]);
        const count = 192;
        for (let i = 0; i < count; i++) {
          const y = 1 - 2 * (i + .5) / count;
          const r = Math.sqrt(1 - y * y);
          const a = i * Math.PI * (3 - Math.sqrt(5));
          directions.push([Math.cos(a) * r, y, Math.sin(a) * r]);
        }
        for (const [x,y,z] of directions) {
          let best = 0, value = -Infinity;
          for (let i = 0; i < all.length; i++) {
            const v = all[i], d = v.x * x + v.y * y + v.z * z;
            if (d > value) { value = d; best = i; }
          }
          chosen.add(all[best]);
        }
        this.cabPoints = Array.from(chosen);
      }
    }
  }

  _placeCamera(theta, phi, dist, ty) {
    const fixed = this.camMode !== "orbit";
    const c = fixed && Math.abs(Math.cos(theta)) < 1e-12 ? 0 : Math.cos(theta);
    const sn = fixed && Math.abs(Math.sin(theta)) < 1e-12 ? 0 : Math.sin(theta);
    const cp = fixed && Math.abs(Math.cos(phi)) < 1e-12 ? 0 : Math.cos(phi);
    this.camera.position.set(
      dist * Math.sin(phi) * sn,
      ty + dist * cp,
      dist * Math.sin(phi) * c
    );
    this.camera.lookAt(0, ty, 0);
    this.camera.updateMatrixWorld(true);
  }

  /* 1218-52: 各視点の きょうたいの 実際の 外形を、たて・よこ両方の 表示領域に合わせる */
  _fitFixed(theta, phi) {
    const safe = this.safe, cam = this.camera;
    cam.updateProjectionMatrix();
    const pts = this.cabPoints;
    if (!safe || !pts || !pts.length) return { dist: 10, ty: 1.1 };
    const dist = 12, ty = 1.10;
    this._placeCamera(theta, phi, dist, ty);
    const v = new THREE.Vector3();
    const bounds = () => {
      let l = 1e9, r = -1e9, t = -1e9, b = 1e9;
      for (const p of pts) {
        v.copy(p).project(cam);
        l = Math.min(l, v.x); r = Math.max(r, v.x);
        t = Math.max(t, v.y); b = Math.min(b, v.y);
      }
      return { l, r, t, b };
    };
    const q = bounds();
    const left = -1 + 2 * safe.side / safe.w;
    const right = 1 - 2 * safe.side / safe.w;
    const top = 1 - 2 * safe.top / safe.h;
    const bottom = -1 + 2 * safe.bottom / safe.h;
    let sx = (right - left) / Math.max(.0001, q.r - q.l);
    let sy = (top - bottom) / Math.max(.0001, q.t - q.b);
    let tx = (left + right) / 2 - sx * (q.l + q.r) / 2;
    let tyy = (top + bottom) / 2 - sy * (q.t + q.b) / 2;
    /* 1218-53: 正面・よこは 常に、屋根の上面と下の土台を省いて 中を大きく見せる */
    const sideView = Math.abs(Math.sin(theta)) > Math.abs(Math.cos(theta));
    const signTopY = CAB_H + .26 + .20;
    const signPoints = sideView
      ? [new THREE.Vector3(FLOOR_W / 2 + .145, signTopY, -FLOOR_D / 2), new THREE.Vector3(FLOOR_W / 2 + .145, signTopY, FLOOR_D / 2)]
      : [new THREE.Vector3(-FLOOR_W / 2, signTopY, FLOOR_D / 2 + .145), new THREE.Vector3(FLOOR_W / 2, signTopY, FLOOR_D / 2 + .145)];
    const lowPoints = [];
    for (const x of [-FLOOR_W / 2, FLOOR_W / 2]) for (const z of [-FLOOR_D / 2, FLOOR_D / 2 + .18]) lowPoints.push(new THREE.Vector3(x, -.16, z));
    const ys = signPoints.map(p => sy * p.project(cam).y + tyy);
    const yl = lowPoints.map(p => sy * p.project(cam).y + tyy);
    const contentTop = Math.max(...ys), contentBottom = Math.min(...yl);
    const halfSign = sideView ? FLOOR_D / 2 + .02 : FLOOR_W / 2 + .02;
    const sxPoints = [-1, 1].map(k => sideView
      ? new THREE.Vector3(FLOOR_W / 2 + .145, CAB_H + .26, k * halfSign)
      : new THREE.Vector3(k * halfSign, CAB_H + .26, FLOOR_D / 2 + .145));
    const xs = sxPoints.map(p => sx * p.project(cam).x + tx);
    const ax = (left + right) / 2;
    const maxX = Math.max(...xs.map(x => Math.abs(x - ax)));
    // かんばんの文字とかざりを残し、縦は屋根の上面と土台を省いて拡大する
    const zoomX = Math.max(1.04, Math.min(1.12, (right - left) / 2 / Math.max(.0001, maxX)));
    const zoomY = Math.max(1.10, Math.min(1.38, (top - bottom) / Math.max(.0001, contentTop - contentBottom)));
    sx *= zoomX; tx = ax + (tx - ax) * zoomX;
    sy *= zoomY; tyy = top - zoomY * contentTop;
    /* 1218-54: 回している間も、各角度で正面・よこ表示と同じ大きさに合わせる。
       隣り合う面の表示をなめらかに混ぜ、45度ごとに切り替わる飛びをなくす */
    if (this.camMode === "orbit") {
      const bx = (right - left) / Math.max(.0001, q.r - q.l);
      const by = (top - bottom) / Math.max(.0001, q.t - q.b);
      const btx = (left + right) / 2 - bx * (q.l + q.r) / 2;
      const bty = (top + bottom) / 2 - by * (q.t + q.b) / 2;
      const W = FLOOR_W / 2, D = FLOOR_D / 2;
      const sn = Math.sin(theta), cs = Math.cos(theta);
      const faces = [
        {facing:cs,  point:(u,y)=>new THREE.Vector3(u*(W+.02),y,D+.145), top:(u)=>new THREE.Vector3(u*W,signTopY,D+.145)},
        {facing:sn,  point:(u,y)=>new THREE.Vector3(W+.145,y,u*(D+.02)), top:(u)=>new THREE.Vector3(W+.145,signTopY,u*D)},
        {facing:-cs, point:(u,y)=>new THREE.Vector3(u*(W+.02),y,-D-.145),top:(u)=>new THREE.Vector3(u*W,signTopY,-D-.145)},
        {facing:-sn, point:(u,y)=>new THREE.Vector3(-W-.145,y,u*(D+.02)),top:(u)=>new THREE.Vector3(-W-.145,signTopY,u*D)}
      ];
      let total=0, mx=0, my=0, mtx=0, mty=0;
      for (const f of faces) {
        if (f.facing <= 0) continue;
        const w = Math.pow(f.facing, 2);
        const fy = [-1,1].map(u=>by*f.top(u).project(cam).y+bty);
        const fx = [-1,1].map(u=>bx*f.point(u,CAB_H+.26).project(cam).x+btx);
        const ft = Math.max(...fy);
        const fm = Math.max(...fx.map(x=>Math.abs(x-ax)));
        const zx = Math.max(1.04,Math.min(1.12,(right-left)/2/Math.max(.0001,fm)));
        const zy = Math.max(1.10,Math.min(1.38,(top-bottom)/Math.max(.0001,ft-contentBottom)));
        total += w;
        mx += w*bx*zx;
        my += w*by*zy;
        mtx += w*(ax+(btx-ax)*zx);
        mty += w*(top-zy*ft);
      }
      sx=mx/total; sy=my/total; tx=mtx/total; tyy=mty/total;
      /* ななめ方向では手前の下が切れないよう、上下の中央に寄せる */
      const diagonal=Math.pow(Math.sin(2*theta),2);
      const centered=(top+bottom)/2-sy*(q.t+q.b)/2;
      tyy+=(centered-tyy)*diagonal;
    }
    const e = cam.projectionMatrix.elements;
    for (let i = 0; i < 4; i++) {
      const k = i * 4;
      e[k] = sx * e[k] + tx * e[k + 3];
      e[k + 1] = sy * e[k + 1] + tyy * e[k + 3];
    }
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const n = bounds();
    return {
      dist, ty, sx, sy, projection: cam.projectionMatrix.clone(),
      box: {
        l: (n.l + 1) / 2 * safe.w, r: (n.r + 1) / 2 * safe.w,
        t: (1 - n.t) / 2 * safe.h, b: (1 - n.b) / 2 * safe.h
      }
    };
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.lastT = performance.now();
    const loop = (now) => {
      if (!this.active) return;
      this.raf = requestAnimationFrame(loop);
      if (document.hidden) { this.lastT = now; return; }
      const elapsed = Math.max(0, (now - this.lastT) / 1000);
      const dt = Math.min(0.05, elapsed);
      this.lastT = now;
      this._step(dt, now * 0.001, elapsed);
      this._render();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.active = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  _step(dt, sec, timerDt = dt) {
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
    if (this.camMode !== "orbit" && Math.abs(this.camGoal.theta - this.camCur.theta) < .001 && Math.abs(this.camGoal.phi - this.camCur.phi) < .001) {
      this.camCur.theta = this.camGoal.theta;
      this.camCur.phi = this.camGoal.phi;
    }
    this.camCur.dist += (this.camGoal.dist - this.camCur.dist) * k;
    this.camCur.ty += (this.camGoal.ty - this.camCur.ty) * k;

    /* 新しい景品の落下アニメーション */
    for (const p of this.prizes) {
      if (!p) continue;
      if (p.dropIn > 0) p.dropIn = Math.max(0, p.dropIn - dt * 1.4);
    }

    if (s.st === "ready" || s.st === "move") {
      s.idle += dt;
      if (s.st === "move") {
        const vx = (s.hold.r ? 1 : 0) - (s.hold.l ? 1 : 0);
        const vz = (s.hold.d ? 1 : 0) - (s.hold.u ? 1 : 0);
        if (vx) s.x = Math.max(PLAY.xmin, Math.min(PLAY.xmax, s.x + vx * MOVE_X * dt));
        if (vz) s.z = Math.max(PLAY.zmin, Math.min(PLAY.zmax, s.z + vz * MOVE_Z * dt));
        s.remaining = Math.max(0, s.remaining - timerDt);
        if (this.api.onTimer) this.api.onTimer(s.remaining);
        if (s.remaining <= 0) this._startDrop();
      }
    } else if (s.st === "down") {
      s.t += dt;
      const t = Math.min(1, s.t / DUR.down);
      s.y = CLAW_TOP + (clawDrop(s.cur) - CLAW_TOP) * es(t);
      if (s.cur) {
        const a = es(t);
        s.x = s.x0 + (s.cur.hx - s.x0) * a;
        s.z = s.z0 + (s.cur.hz - s.z0) * a;
      }
      s.open = 0.52;
      if (t >= 1) { s.st = "grab"; s.t = 0; this.api.onShut(); }
    } else if (s.st === "grab") {
      if (s.t === 0 && s.cur) {
        s.slip = !(Math.random() < (typeof window!=="undefined" && typeof window.caChanceP==="function" ? window.caChanceP() : CA3_SUCCESS_P));
        const lucky = !s.slip && Math.random() < 0.30;
        if (lucky) s.slip = true;
        s.slipPlan = s.slip ? ca3vPlan(this._planSlip(s.cur), lucky) : null;
        s.weight = null;
      }
      s.t += dt;
      const t = Math.min(1, s.t / DUR.grab);
      s.open = 0.52 - 0.44 * es(t);
      if (t >= 1) {
        s.st = "up"; s.t = 0;
        if (s.cur) s.cur.shadow.visible = false;
      }
    } else if (s.st === "up" && s.cur && s.slip && s.slipPlan && s.slipPlan.kind === "fumble") {
      s.t += dt;
      const p = s.cur, plan = s.slipPlan;
      const u = Math.min(1, s.t / 1.05);
      const y0 = clawDrop(p);
      s.y = y0 + (CLAW_TOP - y0) * (u < .55 ? .16 * es(u / .55) : .16 + .84 * es((u - .55) / .45));
      s.open = .08 + .42 * es(Math.min(1, u / .35));
      s.x = plan.start[0] + plan.weak * .045 * Math.sin(Math.PI * Math.min(1, u / .55));
      s.z = plan.start[1];
      const f = es(Math.min(1, u / .75));
      p.root.position.set(plan.start[0] + (plan.fumbleEnd[0] - plan.start[0]) * f, 0,
        plan.start[1] + (plan.fumbleEnd[1] - plan.start[1]) * f);
      p.shadow.visible = true;
      slipPose(p, plan.weak * .32 * Math.sin(u * Math.PI * 3) * (1 - u), 1);
      if (u >= 1) {
        p.hx = plan.fumbleEnd[0]; p.hz = plan.fumbleEnd[1];
        p.root.position.set(p.hx, 0, p.hz);
        slipClearPose(p);
        const item = p.item;
        s.cur = null; s.miss++;
        s.st = "return"; s.t = 0; s.x0 = s.x; s.z0 = s.z;
        this.api.onWrong(item);
      }
    } else if (s.st === "up") {
      s.t += dt;
      const t = Math.min(1, s.t / DUR.up);
      s.y = clawDrop(s.cur) + (CLAW_TOP - clawDrop(s.cur)) * es(t);
      if (s.cur) {
        const p = s.cur, plan = s.slip ? s.slipPlan : null;
        if (plan) {
          // すこし持ち上げてから、とりだし口のほうへはこぶ
          const begin = 0.18;
          const finish = plan.carry ? 1 : plan.at;
          const f = es(Math.max(0, Math.min(1, (t - begin) / (finish - begin))));
          const part = plan.carry ? 0.28 : 1;
          s.x = plan.start[0] + (plan.target[0] - plan.start[0]) * f * part;
          s.z = plan.start[1] + (plan.target[1] - plan.start[1]) * f * part;
          if (plan.route) { const q = ca3vAlong(plan.route, f * part); s.x = q[0]; s.z = q[1]; }
          this._weightSlip(dt);
          if (!plan.carry && t >= plan.at) this._beginSlipOut();
        } else {
          const px = p.hx + (s.x - p.hx) * es(t);
          const pz = p.hz + (s.z - p.hz) * es(t);
          p.root.position.set(px, Math.max(0, s.y - holdOffset(p)), pz);
        }
      }
      if (s.st === "up" && t >= 1) {
        if (!s.cur) {
          s.st = "return"; s.t = 0; s.x0 = s.x; s.z0 = s.z; s.miss++;
          this.api.onMiss();
        } else {
          s.st = "carry"; s.t = 0; s.x0 = s.x; s.z0 = s.z;
          if (!s.slip) this.api.onTake(s.cur.item);
        }
      }
    } else if (s.st === "slipout") {
      s.t += dt;
      const p = s.cur, o = s.slipOut;
      if (p && o) {
        const u = Math.min(1, s.t / s.slipPlan.slide);
        const q = 0.25 * u + 0.75 * u * u;
        s.x = o.clawX + o.drift[0] * q;
        s.z = o.clawZ + o.drift[1] * q;
        p.root.position.set(
          o.a[0] + (o.end[0] - o.a[0] + o.drift[0]) * q,
          Math.max(0, o.y - o.drop * q),
          o.a[1] + (o.end[1] - o.a[1] + o.drift[1]) * q
        );
        slipPose(p, o.angle + (o.endAngle - o.angle) * es(u));
        s.open = o.open + (0.34 - o.open) * es(u);
        s.weight = { ...o.weight, weak: o.weight.weak + 0.13 * es(u) };
        if (u >= 1) this._releaseSlip();
      } else {
        s.st = "return"; s.t = 0; s.x0 = s.x; s.z0 = s.z;
      }
    } else if (s.st === "slipdrop") {
      s.t += dt;
      s.open = Math.min(0.48, s.open + dt * 1.6);
      const p = s.cur, m = s.slipMotion;
      if (p && m) {
        s.y = m.clawY + (CLAW_TOP - m.clawY) * es(Math.min(1, s.t / Math.max(0.65, DUR.up * (CLAW_TOP - m.clawY) / (CLAW_TOP - clawDrop(p)))));
        const initialWeight = s.slipOut.weight;
        const t0 = s.t;
        const damp = Math.exp(-t0 * 3.8);
        s.weight = {
          x: initialWeight.x * damp * Math.cos(t0 * 7),
          z: initialWeight.z * damp * Math.cos(t0 * 7),
          y: initialWeight.y * damp * Math.cos(t0 * 12) + 0.16 * Math.sin(t0 * 11) * damp,
          angle: initialWeight.angle * damp * Math.cos(t0 * 7),
          weak: initialWeight.weak * damp
        };
        const time = s.t;
        if (time < m.fall) {
          const f = time / m.fall;
          s.dropY = Math.max(0, m.h - m.v0 * time - 0.5 * m.g * time * time);
          p.root.position.set(m.a[0] + (m.land[0] - m.a[0]) * f, s.dropY, m.a[1] + (m.land[1] - m.a[1]) * f);
          slipPose(p, m.initial + (-s.slipOut.dir * 0.95 - m.initial) * (0.45 * f + 0.55 * f * f));
        } else {
          const after = time - m.fall;
          const b1 = 2 * m.bounce / m.g;
          const v2 = m.bounce * 0.38;
          const b2 = 2 * v2 / m.g;
          let y = 0;
          if (after < b1) y = Math.max(0, m.bounce * after - 0.5 * m.g * after * after);
          else if (m.bounces === 2 && after < b1 + b2) {
            const q = after - b1;
            y = Math.max(0, v2 * q - 0.5 * m.g * q * q);
          }
          const u = Math.min(1, after / m.roll);
          const f = 1 - (1 - u) * (1 - u);
          p.shadow.visible = true;
          p.root.position.set(m.land[0] + (m.end[0] - m.land[0]) * f, y, m.land[1] + (m.end[1] - m.land[1]) * f);
          let angle;
          const landAngle = -s.slipOut.dir * 0.95;
          if (u < 0.30) {
            angle = landAngle + (m.dir * m.spin - landAngle) * es(u / 0.30);
          } else {
            const q = (u - 0.30) / 0.70;
            angle = m.dir * m.spin * Math.cos(q * Math.PI * 1.5) * Math.pow(1 - q, 1.25);
          }
          if (m.special) {
            const q = ca3vSpecial(m, after, landAngle);
            y = q.lift - q.depth;
            angle = q.angle;
            p.root.position.set(q.pos[0], y, q.pos[1]);
          }
          slipPose(p, angle, 1 - Math.min(1, Math.abs(y) / 0.12));
          const hit = t => t >= 0 && t < 0.15 ? Math.sin(Math.PI * t / 0.15) : 0;
          const squash = 0.14 * hit(after) + 0.055 * hit(after - b1) +
            (m.bounces === 2 ? 0.025 * hit(after - b1 - b2) : 0);
          p.root.scale.set(1 + squash * 0.8, 1 - squash, 1);
          if (m.special === "lucky" && y < -.12) {
            p.chuteHidden = true;
            if (p.badge) p.badge.visible = false;
            if (y < -.30) p.body.visible = false;
          }
          if (u >= 1 && s.slipPlan.lucky) {
            slipClearPose(p);
            p.chuteHidden = true;
            p.body.visible = false;
            if (p.badge) p.badge.visible = false;
            p.root.position.set(HOME.x, -.43, HOME.z);
            p.shadow.visible = false;
            s.dropY = 0; s.dropVy = 0;
            s.slip = false;
            s.st = "card"; s.t = 0;
            this.api.onStateChange("card");
            this.api.onTake(p.item);
            this.api.onLand(p.item);
          } else if (u >= 1) {
            p.hx = m.end[0]; p.hz = m.end[1];
            p.root.position.set(p.hx, 0, p.hz);
            slipClearPose(p);
            s.dropY = 0; s.dropVy = 0;
            const item = p.item;
            s.cur = null; s.miss++;
            s.st = "return"; s.t = 0; s.x0 = s.x; s.z0 = s.z;
            this.api.onWrong(item);
          }
        }
      } else {
        s.st = "return"; s.t = 0; s.x0 = s.x; s.z0 = s.z;
      }
    } else if (s.st === "carry") {
      s.t += dt;
      const t = Math.min(1, s.t / DUR.carry);
      if (s.cur && s.slip && s.slipPlan) {
        const plan = s.slipPlan;
        const f = es(Math.min(1, t / plan.at));
        s.x = s.x0 + (plan.target[0] - s.x0) * f;
        s.z = s.z0 + (plan.target[1] - s.z0) * f;
        if (plan.route) { const q = ca3vAlong(plan.route, .28 + .72 * f); s.x = q[0]; s.z = q[1]; }
        s.y = CLAW_TOP;
        this._weightSlip(dt);
        if (plan.kind === "top") {
          const u = Math.min(1, s.t / plan.jolt);
          const j = Math.sin(u * Math.PI * 2) * Math.sin(u * Math.PI);
          s.weight.y -= .13 * Math.sin(u * Math.PI);
          s.weight.angle += plan.weak * .16 * j;
          s.cur.root.position.y = Math.max(0, s.cur.root.position.y - .15 * Math.sin(u * Math.PI));
          slipPose(s.cur, s.cur.body.rotation.z + plan.weak * .22 * Math.sin(u * Math.PI));
          if (u >= 1) this._beginSlipOut();
        } else if (t >= plan.at) this._beginSlipOut();
      } else {
        s.x = s.x0 + (HOME.x - s.x0) * es(t);
        s.z = s.z0 + (HOME.z - s.z0) * es(t);
        s.y = CLAW_TOP;
        if (s.cur) {
          s.cur.root.position.set(s.x, s.y - holdOffset(s.cur), s.z);
          s.cur.body.rotation.z = Math.sin(t * Math.PI * 2) * 0.08;
        }
        if (t >= 1) {
          s.st = "open"; s.t = 0; s.dropVy = 0;
          if (s.cur) { s.dropY = s.cur.root.position.y; s.cur.body.rotation.z = 0; }
        }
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

    this.pileTick(dt);
    this.chanceTick(sec);

    /* ガントリー・爪・ケーブル更新 */
    this.bridge.position.z = s.z;
    this.trolley.position.set(s.x, 2.35, s.z);
    const weighted = s.slip && s.cur && s.weight && ["up", "carry", "slipout", "slipdrop"].includes(s.st);
    const wv = weighted ? s.weight : null;
    const clawX = s.x + (wv ? wv.x : 0);
    const clawY = s.y + (wv ? wv.y : 0);
    const clawZ = s.z + (wv ? wv.z : 0);
    const cableLen = wv
      ? Math.max(0.06, Math.hypot(clawX - s.x, 2.34 - (clawY + 0.18), clawZ - s.z))
      : Math.max(0.06, 2.34 - (s.y + 0.18));
    this.cable.scale.set(1, cableLen, 1);
    this.cable.position.set((s.x + clawX) / 2, (2.34 + clawY + 0.18) / 2, (s.z + clawZ) / 2);
    if (!wv) this.cable.position.set(s.x, s.y + 0.18 + cableLen / 2, s.z);
    if (wv) {
      this.cable.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(s.x - clawX, 2.34 - (clawY + 0.18), s.z - clawZ).normalize()
      );
    } else this.cable.quaternion.identity();
    this.clawGroup.position.set(clawX, clawY, clawZ);
    this.clawGroup.rotation.set(0, 0, 0);
    if (wv) {
      // カメラから見た横方向に、つめ全体をゆらす
      const rx = s.slipPlan.rx, rz = s.slipPlan.rz;
      this.clawGroup.rotation.set(-rz * wv.angle, 0, rx * wv.angle);
    }
    this.prongs.forEach((arm, i) => {
      arm.rotation.z = s.open + (wv ? wv.weak * (i === (s.slipPlan.weak > 0 ? 0 : 1) ? 1 : 0.25) : 0);
    });

    /* 床の狙い影・リング */
    this.aimGroup.position.set(s.x, 0.024, s.z);
    const under = (s.st === "move") ? this._findUnder() : null;
    this.aimRing.visible = s.st === "move";
    this.aimRing.material.color.setHex(under ? 0xffc928 : 0xff8cb2);
    const pulse = under ? 1.08 + Math.sin(sec * 8) * 0.07 : 1.0;
    this.aimRing.scale.set(pulse, pulse, 1);

    /* お題ヒントリング */
    const tgt = this.api.getTarget();
    const tgtPrize = this.prizes.find(p => p && p.item.k === tgt);
    if (tgtPrize && (s.miss > 0 || s.idle > 12) && (s.st === "ready" || s.st === "move")) {
      this.glowRing.position.set(tgtPrize.hx, 0.034, tgtPrize.hz);
      this.glowRing.material.opacity = 0.45 + 0.45 * Math.sin(sec * 5);
    } else {
      this.glowRing.material.opacity = 0;
    }

    /* カメラ位置更新（1218-53: 正面・よこは いつも 近くから 画面いっぱい） */
    const { theta, phi, dist, ty } = this.camCur;
    if (!this.safe) this._readSafeArea();
    const fitKey = [this.camMode, theta.toFixed(3), phi.toFixed(3), ty.toFixed(3), dist.toFixed(3), this.safe.w, this.safe.h, this.safe.top, this.safe.bottom].join("|");
    if (this._fitDirty || fitKey !== this._fitKey || !this._fit) {
      this.camera.updateProjectionMatrix();
      this._fit = this._fitFixed(theta, phi);
      this._fitKey = fitKey;
      this._fitDirty = false;
    }
    if (this._fit.projection) {
      this.camera.projectionMatrix.copy(this._fit.projection);
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    } else {
      this.camera.updateProjectionMatrix();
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
    const fsx = this._fit.sx || 1, fsy = this._fit.sy || 1;
    const uniform = Math.sqrt(fsx * fsy);
    for (const p of this.prizes.concat(this.deco)) {
      if (p && p.body && p.body.userData.adjust) p.body.userData.adjust.scale.set(uniform / fsx, uniform / fsy, 1);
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
