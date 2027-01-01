/* ひらがなランド：電波なしでも ひらけるように する サービスワーカー（1218-22 ひ30）
   ・はたらくのは hiragana-land/ の 中だけ（花合わせの sw.js には さわらない）
   ・ページ（index.html）は ネットを さきに みる。ネットが ない／おそい ときは しまった版で ひらく
   ・字の形・アイコンは しまった ものを さきに つかう
   ・絵や 字の形は、中身を かえたら かならず 新しい ファイル名に する（おなじ名前だと、前の版の しまい場所や ブラウザの 古い絵が 新しい画面に まざる。1218-34 ひ42）
   ・1218-41 ひ49: 絵と 字の形は、前の版の しまい場所に おなじ 名前が あれば それを うつす（ダウンロードは かわった 物だけ）。
     ページは この sw.js と おなじ版で ある ことを 見てから しまう（ちがえば しまわずに やめて、つぎの ときに やりなおす）
   ・新しい版を 出す ときは、下の VERSION を index.html の VERSION と おなじに かえる（かえないと 新しい しまい場所に ならない） */
const VERSION="1218-66";
const CACHE="preview-hiraland-1218-66b";
const SCOPE=new URL("./",self.location.href).href;
const PAGE=SCOPE+"index.html";
const CORE=["./","./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png","./icon-maskable-512.png",
  "./fonts/klee-one-600.woff2","./fonts/zen-maru-500.woff2","./fonts/zen-maru-700.woff2","./lib/three.module.min.js","./lib/catcher3d.js",
  /* 1218-28 ひ36: ChatGPT の 3D イラスト 55まい（ことば45・ボタン6・もじたたき4、WebP） */
  "./img/g-field.webp","./img/g-catch-arm-a.webp","./img/g-catch-arm-b.webp","./img/g-catch-bg.webp","./img/g-catch-cap-1.webp","./img/g-catch-cap-2.webp","./img/g-catch-cap-3.webp","./img/g-catch-cap-4.webp","./img/g-catch-cap-5.webp","./img/g-catch-cap-6.webp","./img/g-catch-cho.webp","./img/g-catch-hako.webp","./img/g-catch-hebi.webp","./img/t-home-flowers-60.webp","./img/himari-60-512.webp","./img/himari-60-256.webp","./img/g-catch-inu.webp","./img/g-catch-kani.webp","./img/g-catch-kirin.webp","./img/g-catch-kuma.webp","./img/g-catch-musi.webp","./img/g-catch-neko.webp","./img/g-catch-nui.webp","./img/g-catch-sakana.webp","./img/g-catch-sika.webp","./img/g-catch-usagi.webp","./img/g-catch-wani.webp","./img/g-catch-yuki.webp","./img/g-coin-bg-48.webp","./img/g-coin-dai-oku-48.webp","./img/g-coin-star.webp","./img/g-coin-muji.webp","./img/g-coin-cap-1.webp","./img/g-coin-cap-2.webp","./img/g-coin-cap-3.webp","./img/g-coin-cap-4.webp","./img/g-coin-cap-5.webp","./img/g-coin-cap-mae-1.webp","./img/g-coin-cap-mae-2.webp","./img/g-coin-cap-mae-3.webp","./img/g-coin-cap-mae-4.webp","./img/g-coin-cap-mae-5.webp","./img/g-coin-hosi.webp","./img/g-coin-onpu.webp","./img/g-coin-onpu2.webp","./img/g-coin-usagi.webp","./img/g-coin-kuma.webp","./img/g-coin-card.webp","./img/g-coin-home.webp","./img/g-coin-zukan.webp","./img/g-coin-zukan2.webp","./img/g-coin-btn.webp","./img/g-coin-tap1.webp","./img/g-coin-iri.webp","./img/g-wani-aqua-a.webp","./img/g-wani-aqua-b.webp","./img/g-wani-bg-tate.webp","./img/g-wani-bg-yoko.webp","./img/g-wani-fish.webp","./img/g-wani-gold-a.webp","./img/g-wani-gold-b.webp","./img/g-wani-green-a.webp","./img/g-wani-green-b.webp","./img/g-wani-hammer-42.webp","./img/g-wani-kusa.webp","./img/g-wani-orange-a.webp","./img/g-wani-orange-b.webp","./img/g-wani-pop.webp","./img/t-bar-60.webp","./img/t-bgm.webp","./img/t-bgp-60.webp","./img/t-bgx.webp","./img/t-chest.webp","./img/t-grass.webp","./img/t-hana.webp","./img/t-left-60.webp","./img/t-logo.webp","./img/t-pill.webp","./img/t-right-34.webp","./img/t-set.webp","./img/t-sign.webp","./img/t-voice.webp","./img/tl-book-60.webp","./img/tl-quiz-60.webp","./img/tl-table-60.webp","./img/tl-trace-60.webp","./img/tl-weak-60.webp","./img/tl-asobi-60.webp","./img/tp-book-60.webp","./img/tp-quiz-60.webp","./img/tp-table-60.webp","./img/tp-trace-60.webp","./img/tp-weak-60.webp","./img/tp-asobi-60.webp","./img/g-hole.webp","./img/g-mole-hit.webp","./img/g-mole.webp","./img/w-3042.webp","./img/w-3044.webp","./img/w-3046.webp","./img/w-3048.webp","./img/w-304a.webp","./img/w-304b.webp","./img/w-304d.webp","./img/w-304f.webp","./img/w-3051.webp","./img/w-3053.webp","./img/w-3055.webp","./img/w-3057.webp","./img/w-3059.webp","./img/w-305b.webp","./img/w-305d.webp","./img/w-305f.webp","./img/w-3061.webp","./img/w-3064.webp","./img/w-3066.webp","./img/w-3068.webp","./img/w-306a.webp","./img/w-306b.webp","./img/w-306c.webp","./img/w-306d.webp","./img/w-306e.webp","./img/w-306f.webp","./img/w-3075.webp","./img/w-3078.webp","./img/w-307b.webp","./img/w-307e.webp","./img/w-307f.webp","./img/w-3080.webp","./img/w-3081.webp","./img/w-3082.webp","./img/w-3084.webp","./img/w-3086.webp","./img/w-3088.webp","./img/w-3089.webp","./img/w-308a.webp","./img/w-308b.webp","./img/w-308c.webp","./img/w-308d.webp","./img/w-308f.webp","./img/w-3092.webp","./img/w-3093.webp"];
const NET_WAIT=3500;

self.addEventListener("install",e=>{
  e.waitUntil(fill().then(()=>self.skipWaiting()));
});
const num=v=>{const m=/^(\d+)-(\d+)[a-z]?$/.exec(v);return m?m[1]*10000+(+m[2]):0;};
function get(u,mode){return fetch(new Request(u,{cache:mode})).then(res=>{if(!res||!res.ok)throw new Error("get "+u);return res;});}
async function fill(){
  /* さきに ページ。まだ 前の版が 返って きたら、ここで やめる（前の版の まま あそべる） */
  const t=await get(PAGE,"no-cache").then(res=>res.text());
  if(t.indexOf('content="'+VERSION+'"')<0)throw new Error("page is not "+VERSION);
  if(t.indexOf('id="previewZeroBtn"')<0&&t.indexOf("previewZeroBtn")<0)throw new Error("page is not 1218-66b");
  const c=await caches.open(CACHE);
  /* 1218-34 より 前は おなじ 名前で 中身が ちがう 絵が ある ので つかわない */
  const old=(await caches.keys()).filter(k=>k.indexOf("preview-hiraland-")===0&&k!==CACHE&&num(k.slice(17))>=num("1218-34")).sort((a,b)=>num(b.slice(17))-num(a.slice(17)));
  const page=()=>new Response(t,{headers:{"Content-Type":"text/html; charset=utf-8"}});
  await Promise.all(CORE.map(async x=>{
    const u=new URL(x,SCOPE).href;
    if(u===PAGE||u===SCOPE)return c.put(u,page());
    if(/^\.\/(img|fonts)\//.test(x))for(const k of old){const r=await (await caches.open(k)).match(u);if(r&&r.ok)return c.put(u,r);}
    return c.put(u,await get(u,/^\.\/(img|fonts)\//.test(x)?"reload":"no-cache"));
  }));
}
/* 1218-41 ひ49: ページから「いまの版は？」「しまって ある 新しい ページで ひらいて」 */
let own=0;
self.addEventListener("message",e=>{
  const p=e.ports&&e.ports[0],t=e.data&&e.data.t;
  if(t==="ver"&&p)p.postMessage(VERSION);
  if(t==="own"){own=Date.now()+8000;if(p)p.postMessage("ok");}
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys()
    .then(ks=>Promise.all(ks.filter(k=>k.indexOf("preview-hiraland-")===0&&k!==CACHE).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
/* 1218-34 ひ42: 見るのは この版の しまい場所だけ（前の版の 絵を まぜない） */
function mine(req,opt){return caches.open(CACHE).then(c=>c.match(req,opt)).catch(()=>undefined);}
/* 1218-34 ひ42: ページは この sw.js と おなじ版の ときだけ しまう（電波なしで 新しいページと 古い絵が まざらないように） */
function keepPage(key,res){
  return res.text().then(t=>{
    if(t.indexOf('content="'+VERSION+'"')<0)return;
    return caches.open(CACHE).then(c=>c.put(key,new Response(t,{headers:{"Content-Type":"text/html; charset=utf-8"}})));
  }).catch(()=>{});
}
function isPage(req,url){
  if(req.mode==="navigate")return true;
  return url.href.split("?")[0].split("#")[0]===SCOPE||url.pathname.endsWith("/index.html");
}
function pageKey(url){
  const base=url.href.split("?")[0].split("#")[0];
  return (base===SCOPE||base===PAGE)?PAGE:base;
}
self.addEventListener("fetch",e=>{
  const req=e.request;
  if(req.method!=="GET")return;
  let url;try{url=new URL(req.url);}catch(_){return;}
  if(url.origin!==self.location.origin||url.href.indexOf(SCOPE)!==0)return;
  if(url.pathname.endsWith("/sw.js"))return;
  if(isPage(req,url)){
    const key=pageKey(url);
    if(own>Date.now()&&key===PAGE&&req.mode==="navigate"){own=0;e.respondWith(mine(PAGE).then(c=>c||fetch(req)));return;}
    own=0;
    /* 1218-41 ひ49: GitHub の ページは 10ぷん ブラウザに しまわれる。かならず「かわった？」と 聞いてから つかう */
    const ask=req.mode==="navigate"?fetch(url.href,{cache:"no-cache",credentials:"same-origin"}).then(res=>res.redirected?fetch(req):res):fetch(req);
    const net=ask.then(res=>{
      if(res&&res.ok)e.waitUntil(keepPage(key,res.clone()));
      return res;
    });
    e.waitUntil(net.then(()=>{},()=>{}));
    const wait=new Promise(r=>setTimeout(()=>r(null),NET_WAIT));
    e.respondWith(Promise.race([net.catch(()=>null),wait]).then(res=>{
      if(res)return res;
      return mine(key,{ignoreSearch:true}).then(c=>c||mine(PAGE)).then(c=>c||net);
    }));
    return;
  }
  e.respondWith(mine(req).then(c=>c||fetch(req).then(res=>{
    if(res&&res.ok&&res.type==="basic"){const cp=res.clone();caches.open(CACHE).then(ca=>ca.put(req,cp)).catch(()=>{});}
    return res;
  })));
});
