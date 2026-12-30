/* ひらがなランド：電波なしでも ひらけるように する サービスワーカー（1218-22 ひ30）
   ・はたらくのは hiragana-land/ の 中だけ（花合わせの sw.js には さわらない）
   ・ページ（index.html）は ネットを さきに みる。ネットが ない／おそい ときは しまった版で ひらく
   ・字の形・アイコンは しまった ものを さきに つかう
   ・絵や 字の形は、中身を かえたら かならず 新しい ファイル名に する（おなじ名前だと、前の版の しまい場所や ブラウザの 古い絵が 新しい画面に まざる。1218-34 ひ42）
   ・新しい版を 出す ときは、下の VERSION を index.html の VERSION と おなじに かえる（かえないと 新しい しまい場所に ならない） */
const VERSION="1218-39";
const CACHE="hiraland-"+VERSION;
const SCOPE=new URL("./",self.location.href).href;
const PAGE=SCOPE+"index.html";
const CORE=["./","./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png","./icon-maskable-512.png",
  "./fonts/klee-one-600.woff2","./fonts/zen-maru-500.woff2","./fonts/zen-maru-700.woff2",
  /* 1218-28 ひ36: ChatGPT の 3D イラスト 55まい（ことば45・ボタン6・もじたたき4、WebP） */
  "./img/g-field.webp","./img/g-wani-aqua-a.webp","./img/g-wani-aqua-b.webp","./img/g-wani-bg-tate.webp","./img/g-wani-bg-yoko.webp","./img/g-wani-fish.webp","./img/g-wani-gold-a.webp","./img/g-wani-gold-b.webp","./img/g-wani-green-a.webp","./img/g-wani-green-b.webp","./img/g-wani-hammer.webp","./img/g-wani-kusa.webp","./img/g-wani-orange-a.webp","./img/g-wani-orange-b.webp","./img/g-wani-pop.webp","./img/t-bar-34.webp","./img/t-bgm.webp","./img/t-bgp-34.webp","./img/t-bgx.webp","./img/t-chest.webp","./img/t-grass.webp","./img/t-hana.webp","./img/t-left-34.webp","./img/t-logo.webp","./img/t-pill.webp","./img/t-right-34.webp","./img/t-set.webp","./img/t-sign.webp","./img/t-voice.webp","./img/tl-book-34.webp","./img/tl-quiz-34.webp","./img/tl-table-34.webp","./img/tl-trace-34.webp","./img/tl-weak-34.webp","./img/tl-whack-34.webp","./img/tp-book-34.webp","./img/tp-quiz-34.webp","./img/tp-table-34.webp","./img/tp-trace-34.webp","./img/tp-weak-34.webp","./img/tp-whack-34.webp","./img/g-hole.webp","./img/g-mole-hit.webp","./img/g-mole.webp","./img/w-3042.webp","./img/w-3044.webp","./img/w-3046.webp","./img/w-3048.webp","./img/w-304a.webp","./img/w-304b.webp","./img/w-304d.webp","./img/w-304f.webp","./img/w-3051.webp","./img/w-3053.webp","./img/w-3055.webp","./img/w-3057.webp","./img/w-3059.webp","./img/w-305b.webp","./img/w-305d.webp","./img/w-305f.webp","./img/w-3061.webp","./img/w-3064.webp","./img/w-3066.webp","./img/w-3068.webp","./img/w-306a.webp","./img/w-306b.webp","./img/w-306c.webp","./img/w-306d.webp","./img/w-306e.webp","./img/w-306f.webp","./img/w-3075.webp","./img/w-3078.webp","./img/w-307b.webp","./img/w-307e.webp","./img/w-307f.webp","./img/w-3080.webp","./img/w-3081.webp","./img/w-3082.webp","./img/w-3084.webp","./img/w-3086.webp","./img/w-3088.webp","./img/w-3089.webp","./img/w-308a.webp","./img/w-308b.webp","./img/w-308c.webp","./img/w-308d.webp","./img/w-308f.webp","./img/w-3092.webp","./img/w-3093.webp"];
const NET_WAIT=3500;

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(CACHE)
    .then(c=>c.addAll(CORE.map(u=>new Request(new URL(u,SCOPE).href,{cache:"reload"}))))
    .then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys()
    .then(ks=>Promise.all(ks.filter(k=>k.indexOf("hiraland-")===0&&k!==CACHE).map(k=>caches.delete(k))))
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
    const net=fetch(req).then(res=>{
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
