'use strict';
const $=s=>document.querySelector(s);
const modes=[
 {id:'battle',icon:'⚔️',name:'かんじバトル',short:'バトル',desc:'まほうで たたかおう！',tiny:'まほうで たたかう'},
 {id:'quiz',icon:'📖',name:'かんじクイズ',short:'クイズ',desc:'よみかたを あてよう！',tiny:'よみかた'},
 {id:'puzzle',icon:'🧩',name:'かんじパズル',short:'パズル',desc:'かんじを くみたてよう！',tiny:'くみたて'},
 {id:'trace',icon:'✏️',name:'かきじゅんなぞり',short:'なぞりがき',desc:'ゆびで かいてみよう！',tiny:'ゆびで かこう'},
 {id:'nature',icon:'🐟',name:'いきもの・しぜん',short:'いきもの',desc:'えで かんじを おぼえよう！',tiny:'えで おぼえる'},
 {id:'tournament',icon:'🏆',name:'かんじたいかい',short:'たいかい',desc:'10もんに ちょうせん！',tiny:'10もんに ちょうせん'}
];
const KEY='konatsu-kanji-land-v1';
const byK=Object.fromEntries(kanji.map(x=>[x.k,x]));
const defaults=()=>({g:1,gems:0,correct:0,tries:0,learned:{},mistakes:{},practiced:{},rounds:0,best:0,settings:normalizeSettings(null),saved:null,adventure:normalizeAdventure(null),learning:normalizeLearning(null)});
function safeLoad(){
 try{const d=JSON.parse(localStorage.getItem(KEY)||'null');if(!d||typeof d!=='object')return defaults();const b=defaults();return {...b,...d,gems:nonneg(d.gems),correct:nonneg(d.correct),tries:nonneg(d.tries),rounds:nonneg(d.rounds),best:nonneg(d.best),g:[1,2,3].includes(d.g)?d.g:1,learned:d.learned&&typeof d.learned==='object'?d.learned:{},mistakes:d.mistakes&&typeof d.mistakes==='object'?d.mistakes:{},practiced:d.practiced&&typeof d.practiced==='object'?d.practiced:{},settings:normalizeSettings(d.settings),adventure:normalizeAdventure(d.adventure,d.mistakes),learning:normalizeLearning(d.learning)}}catch{return defaults()}
}
let state=safeLoad(),screen='home',game=null,openedCard=null,dictFilter='',dictGrade=state.g,dictPage=0,dictPageSize=0,toastTimer=null,audioCtx=null,trace=null,storageOK=true;
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));storageOK=true}catch{storageOK=false}}
function saveGame(){state.saved=game?JSON.parse(JSON.stringify(game)):null;save()}
function shuffle(items){const a=[...items];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])}
const count=g=>kanji.filter(x=>x.g===g).length;
const learnedCount=g=>kanji.filter(x=>(!g||x.g===g)&&state.learned[x.k]).length;
const gradeTitle=g=>['','1ねんせい','2ねんせい','3ねんせい'][g];
function header(){return '<header class="topbar'+(screen==='home'?'':' in-game-nav')+'"><div class="brand"><span class="brand-icon"><img src="assets/146/shop-23.webp?v=1.5.5-r2" alt="" draggable="false"></span><div class="smallbrand">こなつちゃんの<b>漢字ランド</b></div></div><div class="top-actions"><span class="gem-count" aria-label="ダイヤ '+state.gems+'こ">💎 '+state.gems+'</span><button class="small-btn" data-nav="settings" aria-label="せってい">⚙️</button>'+(screen==='home'?'':'<button class="small-btn back-btn" data-action="back" aria-label="ひとつまえに もどる"><span aria-hidden="true">↶</span><span class="nav-label">もどる</span></button><button class="small-btn home-btn" data-nav="home" aria-label="ホームに もどる"><span aria-hidden="true">🏠</span><span class="home-label">ホーム</span></button>')+'</div></header>'}
function grades(selected,action){return '<div class="grades" aria-label="がくねんをえらぶ">'+[1,2,3].map((g,i)=>'<button class="grade '+(g===selected?'selected':'')+'" data-'+action+'="'+g+'" aria-pressed="'+(g===selected)+'"><span class="grade-name">'+['🌸','🌻','🍁'][i]+' '+g+'ねん</span><span class="grade-count">'+count(g)+'もじ</span></button>').join('')+'</div>'}
function footer(){return ''}
function settingsStatus(){return '<div class="settings-status" role="status">Ver.1.5.5 正式版　・　'+(storageOK?'じどうほぞん':'⚠ きろくを ほぞんできないよ')+'　・　広告なし</div>'}
function page(title,content){return header()+'<main class="screen"><div class="screen-title"><h1>'+title+'</h1></div>'+content+'</main>'+footer()}
function renderHome(){let n=learnedCount(state.g), total=count(state.g);return header()+'<main class="hero"><section class="hero-left"><div class="hero-copy"><div class="hero-kicker">こなつちゃんの</div><h1 class="hero-title">漢字ランド</h1><div class="hero-sub">あそんで おぼえる！ かんじの ぼうけん</div></div>'+dressedArt('hero')+'<span class="flower f1" aria-hidden="true">🌸</span><span class="flower f2" aria-hidden="true">🌺</span><div class="hero-speech"><strong>きょうも ぼうけん！</strong><span class="hero-greeting"><br>いっしょに ぼうけんしよう！</span></div></section><section class="play-side"><div class="grade-card"><div class="grade-top"><h2 class="section-label">🌟 がくねんを えらんでね</h2>'+(state.saved?'<button class="resume-btn" data-action="resume">▶ つづきから</button>':'')+'</div>'+grades(state.g,'grade')+'<div class="progress-line"><span>おぼえた かんじ</span><div class="progress-track"><div class="progress-fill" style="width:'+n/total*100+'%"></div></div><b>'+n+' / '+total+'</b></div></div><div class="modes">'+featurePrimary()+modes.map(m=>'<button class="mode '+m.id+'" data-mode="'+m.id+'" aria-label="'+m.name+' '+m.desc+'"><span class="em" aria-hidden="true">'+m.icon+'</span><strong class="mode-long">'+m.name+'</strong><strong class="mode-short">'+m.short+'</strong><span class="desc mode-long">'+m.desc+'</span><span class="desc mode-short">'+m.tiny+'</span></button>').join('')+'</div>'+featureNav()+'<div class="lower"><button class="utility" data-nav="dict" aria-label="かんじずかん"><span>📕</span>ずかん</button><button class="utility" data-nav="stats"><span>🏅</span>きろく</button><button class="utility" data-nav="settings"><span>⚙️</span>せってい</button></div></section></main>'+footer()}
function render(){cancelStrokeDemo();document.querySelector('.toast')?.remove?.();let html;switch(screen){case 'install':html=renderInstall();break;case 'update':html=window.KonatsuUpdate?.render()||renderSettings();break;case 'audio':html=renderAudio();break;case 'backup':html=renderBackup();break;case 'titles':html=renderTitles();break;case 'map':html=renderMap();break;case 'missions':html=renderMissions();break;case 'shop':html=renderShop();break;case 'pet':html=renderPet();break;case 'review':html=renderReview();break;case 'stroke':html=renderStroke();break;case 'parent':html=renderParent();break;case 'game':html=renderGame();break;case 'result':html=renderResult();break;case 'dict':html=renderDict();break;case 'detail':html=renderLesson();break;case 'stats':html=renderStats();break;case 'settings':html=renderSettings();break;case 'info':html=renderInfo();break;default:html=renderHome()}$('#app').innerHTML=html;window.KonatsuFit?.adapt();if(screen==='game'&&game?.mode==='trace'){const old=traceResume;initTrace(false);if(trace&&!game.locked){if(old&&old.round===game&&old.i===game.i){syncTracePractice();drawTrace();if(old.demo)animateStroke()}else if(!trace.step&&!trace.finished&&!trace.rejected.length)animateStroke()}traceResume=null}else trace=null;playMusic();window.KonatsuUpdate?.paint();window.KonatsuUpdate?.onScreen()}
// In-memory views + browser history: never duplicate rewards by reopening a completed game.
const navSession=Date.now().toString(36)+Math.random().toString(36).slice(2);
let navIndex=0,navEntries=[],navPending=false,navNative=true,navTimer=0,traceResume=null;
function captureView(){return {screen,openedCard,dictFilter,dictGrade,dictPage,dictPageSize,mapChapter,strokePage,round:screen==='game'||screen==='result'?game:null}}
function historyMarker(i){return {konatsuNavigation:navSession,index:i}}
function rememberView(){navEntries[navIndex]=captureView();if(screen==='game'&&game?.mode==='trace'&&trace?.canvas===$('#pad'))traceResume={round:game,i:game.i,step:trace.step,drawn:trace.drawn,finished:trace.finished,failed:trace.failed,demo:!!trace.demo}}
function restoreView(v){
 if(!v)return;
 if(screen==='game'&&validGame(game))saveGame();
 if(v.screen!=='audio')previewTrack=null;if(v.screen!=='backup')pendingBackup=null;
 screen=v.screen;openedCard=v.openedCard;dictFilter=v.dictFilter;dictGrade=v.dictGrade;dictPage=v.dictPage;dictPageSize=v.dictPageSize;mapChapter=v.mapChapter;strokePage=v.strokePage;
 if(screen==='game'&&(!validGame(game)||game!==v.round))screen='home';
 if(screen==='result'&&(!game?.finished||game!==v.round))screen='home';
 render();window.scrollTo?.(0,0);
}
function pushView(dest,mutate=()=>{}){
 if(navPending)return;
 rememberView();
 if(screen==='game'&&validGame(game))saveGame();
 if(dest!=='audio')previewTrack=null;if(dest!=='backup')pendingBackup=null;
 mutate();screen=dest;
 navEntries=navEntries.slice(0,navIndex+1);navEntries.push(captureView());navIndex++;
 try{if(window.history?.pushState)window.history.pushState(historyMarker(navIndex),'');else navNative=false}catch{navNative=false}
 render();window.scrollTo?.(0,0);
}
function replaceView(dest){screen=dest;rememberView();render();window.scrollTo?.(0,0)}
function goBack(){
 if(navPending)return;
 if(navIndex<=0){if(screen!=='home'){screen='home';render()}return}
 rememberView();const target=navIndex-1;
 if(navNative&&window.history?.back){navPending=true;try{window.history.back();navTimer=setTimeout(()=>{if(navPending){navPending=false;navNative=false;navIndex=target;restoreView(navEntries[target])}},700);return}catch{navPending=false;navNative=false}}
 navIndex=target;restoreView(navEntries[navIndex])
}
function goHome(){
 if(navPending)return;
 if(screen==='game'&&validGame(game))saveGame();
 previewTrack=null;pendingBackup=null;
 if(navNative&&navIndex>0&&window.history?.go){navPending=true;try{window.history.go(-navIndex);navTimer=setTimeout(()=>{if(navPending){navPending=false;navNative=false;goHome()}},700);return}catch{navPending=false;navNative=false}}
 navIndex=0;screen='home';navEntries=[captureView()];render();window.scrollTo?.(0,0)
}
function go(dest){
 if(navPending||dest===screen)return;
 if(dest==='home'){goHome();return}
 if(navIndex>0&&navEntries[navIndex-1]?.screen===dest){goBack();return}
 pushView(dest,()=>{if(dest==='map')mapChapter=nextChapter(state.g);if(dest==='stroke')strokePage=0;if(dest==='dict'){dictGrade=state.g;dictFilter='';dictPage=0}});if(dest==='map'&&state.settings.voice)speak(mapInstruction(),false);if(dest==='missions'&&state.settings.voice)speak('きょうの ミッションを えらぼう！ できたら ごほうびを もらってね。',false)
}
function initNavigation(){
 navEntries=[captureView()];
 try{window.history?.replaceState(historyMarker(0),'')}catch{}
 window.addEventListener('popstate',e=>{
  const marker=e.state;clearTimeout(navTimer);
  if(marker?.konatsuNavigation!==navSession||!Number.isInteger(marker.index)||!navEntries[marker.index]){navPending=false;return}
  rememberView();navIndex=marker.index;navPending=false;restoreView(navEntries[navIndex]);
 });
}
function toast(t){clearTimeout(toastTimer);document.querySelector('.toast')?.remove();const el=document.createElement('div');el.className='toast';el.textContent=t;document.body.append(el);toastTimer=setTimeout(()=>el.remove(),2600)}
function pool(g){return kanji.filter(x=>x.g===g)}
function pickOptions(target,candidates,n){const arr=[target];for(const x of shuffle(candidates)){if(x!==target&&!arr.includes(x)){arr.push(x);if(arr.length===n)break}}return shuffle(arr)}
function hiraReading(s){return String(s||'').replace(/^-/,'').replace(/\./g,'').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60))}
function kanjiReadings(k){const r=typeof importedReadings!=='undefined'?importedReadings[k]:null;const set=new Set();if(r){for(const x of [...(r.on||[]),...(r.kun||[])])set.add(hiraReading(x))}const o=byK[k];if(o){set.add(hiraReading(o.read));set.add(hiraReading(o.r))}return set}
function readingIsAlsoCorrect(k,reading){const h=hiraReading(reading);if(!h)return false;const own=kanjiReadings(k);if(own.has(h))return true;for(const R of own){if(R.length>h.length&&R.startsWith(h)&&h.length>=2)return true}return false}
function kanjiHasReading(k,reading){const h=hiraReading(reading);if(!h)return false;const own=kanjiReadings(k);if(own.has(h))return true;for(const R of own){if(R.length>h.length&&R.startsWith(h)&&h.length>=2)return true;if(h.length>R.length&&h.startsWith(R)&&R.length>=2)return true}return false}
function okuriganaOf(o){return o&&o.word&&o.word!==o.k&&o.word.startsWith(o.k)?o.word.slice(o.k.length):''}
// 送りがなだけで答えが分からないように、まちがいの読みも同じ送りがなで終わるものにする。
const OKURI_STEMS=['あ','い','う','え','お','か','き','く','け','こ','さ','し','す','せ','そ','た','ち','つ','と','な','に','ぬ','ね','の','は','ひ','ふ','へ','ほ','ま','み','む','め','も','や','ゆ','よ','ら','り','る','れ','ろ','わ','しず','あか','くろ','ひろ','ほそ','ふと','なが','みじか','たか','やす','はや','おそ','つよ','よわ','あたた','さむ','あつ','くる','たの','さび','うれ','かな','はずか','めずら','うつく','ただ','やさ','むずか','すこ','ちい','おお','わか','あぶ','きたな','あたた','した','した','とお','ちか','ふか','あさ','おも','かる','あま','から','にが','まる','しかく','あお','き','しろ'];
const OKURI_REAL=["あい","あいだ","あう","あお","あおい","あおぐ","あか","あかい","あかす","あかつき","あからむ","あからめる","あかり","あかるい","あかるむ","あがる","あき","あきなう","あきらか","あきらめる","あきる","あく","あくる","あける","あげる","あこがれる","あご","あさ","あさい","あざ","あざける","あざむく","あざやか","あし","あじ","あじわう","あずかる","あずける","あせ","あせる","あそぶ","あたい","あたえる","あたたか","あたたかい","あたたまる","あたためる","あたま","あたらしい","あたり","あたる","あつい","あつかう","あつまる","あつめる","あてる","あと","あな","あなどる","あに","あね","あばく","あばれる","あびせる","あびる","あぶない","あぶら","あま","あまい","あまえる","あます","あまやかす","あまる","あみ","あむ","あめ","あやうい","あやしい","あやしむ","あやつる","あやぶむ","あやまち","あやまつ","あやまる","あゆむ","あらい","あらう","あらし","あらす","あらそう","あらた","あらたまる","あらためる","あらわす","あらわれる","ある","あるく","あれる","あわ","あわい","あわす","あわせる","あわただしい","あわてる","あわれ","あわれむ","い","いう","いえ","いえる","いかす","いかる","いき","いきおい","いきどおる","いきる","いく","いくさ","いけ","いける","いこい","いこう","いさぎよい","いさむ","いし","いしずえ","いずみ","いそがしい","いそぐ","いた","いたい","いたす","いただき","いただく","いたむ","いためる","いたる","いだく","いち","いちじるしい","いつ","いつくしむ","いつつ","いつわる","いと","いとなむ","いどむ","いな","いぬ","いね","いのち","いのる","いばら","いま","いましめる","いまわしい","いむ","いも","いもうと","いや","いやしい","いやしむ","いやしめる","いやす","いる","いれる","いろ","いろどる","いわ","いわう","うい","うえ","うえる","うお","うかがう","うかぶ","うかべる","うかる","うかれる","うく","うけたまわる","うける","うごかす","うごく","うし","うしなう","うしろ","うじ","うす","うすい","うすまる","うすめる","うすらぐ","うすれる","うず","うた","うたい","うたう","うたがう","うち","うったえる","うつ","うつくしい","うつす","うつる","うつわ","うで","うとい","うとむ","うながす","うね","うばう","うぶ","うま","うまる","うまれる","うみ","うむ","うめ","うめる","うもれる","うやうやしい","うやまう","うら","うらなう","うらむ","うらめしい","うらやましい","うらやむ","うる","うるおう","うるおす","うるし","うるむ","うるわしい","うれい","うれえる","うれる","うわ","うわる","え","えがく","えさ","えだ","えむ","えらい","えらぶ","えり","える","お","おいる","おう","おうぎ","おえる","おお","おおい","おおいに","おおう","おおきい","おおせ","おおやけ","おか","おかす","おがむ","おき","おきる","おぎなう","おく","おくらす","おくる","おくれる","おこす","おこたる","おこなう","おこる","おごそか","おさえる","おさない","おさまる","おさめる","おしい","おしえる","おしむ","おす","おそい","おそう","おそれ","おそれる","おそろしい","おそわる","おだやか","おちいる","おちる","おっと","おと","おとうと","おとこ","おとしいれる","おとす","おとずれる","おとる","おとろえる","おどかす","おどす","おどり","おどる","おどろかす","おどろく","おなじ","おに","おのおの","おのれ","おび","おびやかす","おびる","おぼえる","おぼれる","おも","おもい","おもう","おもて","おもむき","おもむく","おや","およぐ","および","およぶ","およぼす","おり","おりる","おる","おれ","おれる","おろか","おろし","おろす","おわる","おん","おんな","か","かい","かいこ","かう","かえす","かえりみる","かえる","かお","かおり","かおる","かかえる","かかげる","かかり","かかる","かかわる","かがみ","かがやく","かき","かぎ","かぎる","かく","かくす","かくれる","かぐ","かける","かげ","かげる","かこう","かこむ","かご","かさ","かさなる","かさねる","かざ","かざる","かしこい","かしら","かす","かず","かせぐ","かぜ","かぞえる","かた","かたい","かたき","かたち","かたな","かたまり","かたまる","かたむく","かたむける","かためる","かたよる","かたらう","かたる","かたわら","かつ","かつぐ","かて","かど","かな","かなしい","かなしむ","かなでる","かなめ","かならず","かね","かねる","かの","かぶ","かべ","かま","かまう","かまえる","かみ","かみなり","かめ","かもす","かよう","から","からい","からす","からだ","からまる","からむ","からめる","かり","かりる","かる","かるい","かれ","かれる","かろやか","かわ","かわかす","かわく","かわす","かわら","かわる","かん","かんがえる","かんがみる","かんばしい","かんむり","がけ","がら","がわ","き","きえる","きく","きこえる","きざし","きざす","きざむ","きし","きず","きずく","きせる","きそう","きた","きたえる","きたす","きたない","きたる","きぬ","きば","きびしい","きまる","きみ","きめる","きも","きよい","きよまる","きよめる","きらう","きり","きる","きれる","きわ","きわまる","きわみ","きわめる","くいる","くう","くき","くさ","くさい","くさらす","くさり","くさる","くされる","くし","くじら","くすり","くず","くずす","くずれる","くせ","くだ","くだく","くだける","くださる","くだす","くだる","くち","くちびる","くちる","くつ","くつがえす","くつがえる","くに","くばる","くび","くま","くみ","くむ","くも","くもる","くやしい","くやむ","くら","くらい","くらう","くらす","くらべる","くる","くるう","くるおしい","くるしい","くるしむ","くるしめる","くるま","くれない","くれる","くろ","くろい","くわ","くわえる","くわしい","くわだてる","くわわる","け","けがす","けがらわしい","けがれる","けす","けずる","けた","けむい","けむり","けむる","けもの","ける","けわしい","こ","こい","こいしい","こう","こうむる","こえ","こえる","こおり","こおる","こがす","こがれる","こげる","ここの","ここのつ","こころ","こころざし","こころざす","こころみる","こころよい","こごえる","こし","こす","こたえ","こたえる","こと","ことぶき","ことわる","こな","このむ","こばむ","こぶし","こま","こまか","こまかい","こまる","こむ","こめ","こめる","こもる","こやし","こやす","こよみ","こらしめる","こらす","こりる","こる","ころ","ころがす","ころがる","ころげる","ころす","ころぶ","ころも","こわ","こわい","こわす","こわれる","さい","さいわい","さえぎる","さか","さかい","さかえる","さかずき","さかな","さかのぼる","さからう","さかる","さかん","さがす","さがる","さき","さく","さくら","さぐる","さけ","さけぶ","さける","さげすむ","さげる","ささえる","ささる","さす","さずかる","さずける","さそう","さだか","さだまる","さだめる","さち","さと","さとす","さとる","さばく","さび","さびしい","さびれる","さま","さます","さまたげる","さむい","さむらい","さめる","さら","さる","さわ","さわぐ","さわやか","さわる","しあわせ","しいたげる","しいる","しお","しか","しかる","しく","しげる","しず","しずか","しずく","しずまる","しずむ","しずめる","した","したう","したがう","したがえる","したしい","したしむ","したたる","しな","しぬ","しのばせる","しのぶ","しば","しばる","しぶ","しぶい","しぶる","しぼる","しま","しまる","しみ","しみる","しめす","しめる","しも","しら","しらべる","しり","しりぞく","しりぞける","しる","しるし","しるす","しろ","しろい","じ","す","すい","すう","すえ","すえる","すかす","すがた","すき","すぎ","すぎる","すく","すくう","すくない","すぐれる","すけ","すける","すこし","すこやか","すごす","すじ","すすむ","すすめる","すず","すずしい","すずむ","すそ","すたる","すたれる","すてる","すでに","すな","すべて","すべる","すまう","すます","すみ","すみやか","すむ","する","するどい","すれる","すわる","せ","せい","せき","せばまる","せばめる","せまい","せまる","せめる","せる","ぜに","そう","そうろう","そえる","そこ","そこなう","そこねる","そそぐ","そそのかす","そだつ","そだてる","そで","そと","そなえる","そなわる","その","そまる","そむく","そむける","そめる","そら","そらす","そる","た","たいら","たえる","たおす","たおれる","たか","たかい","たかまる","たかめる","たから","たがい","たがやす","たき","たきぎ","たく","たくみ","たくわえる","たぐい","たけ","たしか","たしかめる","たす","たすかる","たすける","たずさえる","たずさわる","たずねる","たたかう","たたみ","たたむ","ただし","ただしい","ただす","ただちに","ただよう","たっとい","たっとぶ","たつ","たて","たてまつる","たてる","たとえる","たな","たに","たね","たのしい","たのしむ","たのむ","たのもしい","たば","たび","たべる","たま","たまご","たましい","たまわる","たみ","ためす","ためる","たもつ","たやす","たより","たよる","たらす","たりる","たる","たれる","たわむれる","たわら","だく","だす","だまる","だれ","ち","ちいさい","ちかい","ちかう","ちから","ちがう","ちがえる","ちぎる","ちち","ちぢまる","ちぢむ","ちぢめる","ちぢらす","ちぢれる","ちらかす","ちらかる","ちらす","ちる","つ","ついえる","ついやす","つか","つかう","つかえる","つかす","つかまえる","つかまる","つかる","つかれる","つかわす","つき","つきる","つぎ","つく","つくえ","つくす","つくる","つくろう","つぐ","つぐなう","つける","つげる","つたう","つたえる","つたない","つたわる","つち","つちかう","つつ","つつしむ","つつみ","つつむ","つづく","つづける","つづみ","つとまる","つとめる","つどう","つな","つね","つの","つのる","つば","つばさ","つぶ","つぶす","つぶれる","つぼ","つま","つまる","つみ","つむ","つむぐ","つめ","つめたい","つめる","つもる","つや","つゆ","つよい","つよまる","つよめる","つら","つらなる","つらぬく","つらねる","つる","つるぎ","つれる","て","てら","てらす","てる","てれる","でる","と","とい","とう","とうげ","とうとい","とうとぶ","とお","とおい","とおす","とおる","とかす","とき","とく","とぐ","とける","とげる","とこ","ところ","とざす","とし","とじる","とち","とつぐ","ととのう","ととのえる","とどく","とどける","とどこおる","となえる","となり","となる","との","とばす","とびら","とぶ","とぼしい","とまる","とみ","とむ","とむらう","とめる","とも","ともなう","とら","とらえる","とらわれる","とり","とる","とん","どの","どろ","どん","どんぶり","な","ない","なえ","なえる","なおす","なおる","なか","なかば","ながい","ながす","ながめる","ながれる","なく","なぐさむ","なぐさめる","なぐる","なげかわしい","なげく","なげる","なごむ","なごやか","なさけ","なし","なす","なぞ","なつ","なつかしい","なつかしむ","なつく","なつける","なな","ななつ","ななめ","なに","なの","なべ","なま","なまける","なまり","なみ","なみだ","なめらか","なやます","なやむ","ならう","ならす","ならびに","ならぶ","ならべる","なる","なれる","なわ","なん","に","にい","にえる","におう","にがい","にがす","にがる","にぎる","にくい","にくしみ","にくむ","にくらしい","にげる","にごす","にごる","にし","にしき","にじ","にせ","になう","にぶい","にぶる","にやす","にる","にわ","にわとり","ぬう","ぬかす","ぬかる","ぬく","ぬぐ","ぬぐう","ぬける","ぬげる","ぬし","ぬすむ","ぬの","ぬま","ぬる","ね","ねかす","ねがう","ねこ","ねたむ","ねばる","ねむい","ねむる","ねらう","ねる","ねんごろ","の","のがす","のがれる","のき","のこす","のこる","のせる","のぞく","のぞむ","のち","のど","ののしる","のばす","のびる","のべる","のぼす","のぼせる","のぼる","のむ","のる","のろう","は","はい","はいる","はえ","はえる","はか","はからう","はかる","はがす","はがね","はがれる","はく","はぐ","はぐくむ","はげしい","はげます","はげむ","はげる","はこ","はこぶ","はさまる","はさむ","はし","はしら","はしる","はじ","はじまる","はじめ","はじめて","はじめる","はじらう","はじる","はずかしい","はずかしめる","はずす","はずむ","はずれる","はた","はたけ","はたす","はたらく","はだ","はだか","はち","はつ","はて","はてる","はな","はなし","はなす","はなつ","はなはだ","はなはだしい","はなれる","はね","はねる","はは","はば","はばむ","はぶく","はま","はやい","はやし","はやす","はやまる","はやめる","はら","はらう","はらす","はり","はる","はれる","ば","ばかす","ばける","ひ","ひいでる","ひえる","ひかえる","ひかり","ひかる","ひがし","ひき","ひきいる","ひく","ひくい","ひくまる","ひくめる","ひける","ひさしい","ひざ","ひじ","ひそむ","ひたい","ひたす","ひたる","ひだり","ひつじ","ひと","ひとしい","ひとつ","ひとみ","ひとり","ひびく","ひま","ひめ","ひめる","ひや","ひやかす","ひやす","ひら","ひらく","ひらける","ひる","ひるがえす","ひるがえる","ひろい","ひろう","ひろがる","ひろげる","ひろまる","ひろめる","ふえ","ふえる","ふかい","ふかす","ふかまる","ふかめる","ふく","ふくむ","ふくめる","ふくらむ","ふくれる","ふくろ","ふける","ふさ","ふさがる","ふさぐ","ふし","ふじ","ふす","ふせぐ","ふせる","ふた","ふたたび","ふたつ","ふだ","ふち","ふで","ふとい","ふところ","ふとる","ふな","ふね","ふまえる","ふみ","ふむ","ふもと","ふやす","ふゆ","ふる","ふるい","ふるう","ふるえる","ふるす","ふれる","ぶた","へだたる","へだてる","へび","へらす","へる","べ","べに","ほ","ほうむる","ほうる","ほお","ほか","ほがらか","ほこ","ほこる","ほころびる","ほし","ほしい","ほす","ほそい","ほそる","ほたる","ほっする","ほとけ","ほど","ほどこす","ほね","ほのお","ほまれ","ほめる","ほら","ほり","ほる","ほろびる","ほろぼす","ま","まい","まいる","まう","まえ","まかす","まかせる","まかなう","まがる","まき","まぎらす","まぎらわしい","まぎらわす","まぎれる","まく","まくら","まける","まげる","まこと","まご","まさ","まさる","まざる","まじえる","まじる","まじわる","ます","まずしい","まぜる","また","またたく","まち","まったく","まつ","まつり","まつりごと","まつる","まと","まど","まどう","まなこ","まなぶ","まぬかれる","まねく","まぼろし","まめ","まもる","まゆ","まよう","まる","まるい","まるめる","まわす","まわり","まわる","み","みえる","みがく","みき","みぎ","みことのり","みさお","みさき","みささぎ","みじかい","みじめ","みず","みずうみ","みずから","みせ","みせる","みぞ","みたす","みだす","みだら","みだれる","みち","みちびく","みちる","みっつ","みつ","みつぐ","みとめる","みどり","みな","みなと","みなみ","みなもと","みにくい","みね","みのる","みみ","みや","みやこ","みる","む","むい","むかう","むかえる","むかし","むぎ","むく","むくいる","むける","むこ","むこう","むさぼる","むし","むす","むすぶ","むすめ","むずかしい","むっつ","むつ","むな","むね","むら","むらさき","むらす","むれ","むれる","むろ","め","めぐむ","めぐる","めし","めす","めずらしい","も","もうける","もうす","もうでる","もえる","もぐる","もしくは","もす","もち","もちいる","もっとも","もっぱら","もつ","もてあそぶ","もと","もとい","もとめる","もどす","もどる","もの","もも","もやす","もよおす","もらす","もり","もる","もれる","や","やかた","やく","やける","やさしい","やしなう","やしろ","やすい","やすまる","やすむ","やすめる","やせる","やっつ","やつ","やとう","やど","やどす","やどる","やなぎ","やぶる","やぶれる","やま","やまい","やみ","やむ","やめる","やわらか","やわらかい","やわらぐ","やわらげる","ゆ","ゆう","ゆえ","ゆか","ゆき","ゆく","ゆさぶる","ゆすぶる","ゆする","ゆずる","ゆたか","ゆだねる","ゆび","ゆみ","ゆめ","ゆらぐ","ゆる","ゆるい","ゆるぐ","ゆるす","ゆるむ","ゆるめる","ゆるやか","ゆれる","ゆわえる","よ","よい","よう","よこ","よごす","よごれる","よし","よせる","よそおう","よっつ","よつ","よぶ","よむ","よめ","よる","よろこぶ","よわい","よわまる","よわめる","よわる","よん","わ","わかい","わかす","わかつ","わかる","わかれる","わき","わく","わけ","わける","わざ","わざわい","わすれる","わずか","わずらう","わずらわす","わた","わたくし","わたし","わたす","わたる","わらう","わらべ","わり","わる","わるい","われ","われる"];
function okuriganaOptions(o,r,suf,n){
 const need=n-1,used=new Set([r]),picked=[];
 const ok=x=>x&&!used.has(x)&&!readingIsAlsoCorrect(o.k,x)&&x.length>suf.length;
 const real=shuffle([...new Set([...OKURI_REAL,...kanji.filter(x=>x.word.length>1&&x.word.endsWith(suf)&&x.read.endsWith(suf)).map(x=>x.read)])].filter(x=>x.endsWith(suf)&&x!==r));
 for(const x of real){if(picked.length>=need)break;if(ok(x)){picked.push(x);used.add(x)}}
 // 同じ送りがなの ことばが たりないときは、同じ送りがなの それらしい よみを つくる。
 const stem=r.slice(0,r.length-suf.length);
 for(const st of shuffle(OKURI_STEMS)){if(picked.length>=need)break;const x=st+suf;if(x===r||st===stem||!ok(x))continue;picked.push(x);used.add(x)}
 return shuffle([r,...picked])
}
const ROOT_ART='<svg class="nature-svg root-art" viewBox="0 0 64 64" role="img" aria-label="ね"><rect x="2" y="30" width="60" height="32" rx="6" fill="#b9854f"/><path d="M2 30h60" stroke="#7a9a3a" stroke-width="3"/><path d="M32 8c-8 0-13 5-13 5s6 1 13-1c7 2 13 1 13-1s-5-5-13-5z" fill="#6fbf4a"/><path d="M32 12v30" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><path d="M32 34c-4 6-9 8-14 16M32 36c4 6 9 9 13 17M32 42c-1 6-2 10-2 16M32 38c-7 2-12 3-18 6M32 39c7 2 12 3 18 7" stroke="#f3d7a6" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>';
function natureArt(k){return k==='根'?ROOT_ART:(nature[k]||null)}
function makeQuestion(m,k,g){
 const n=choiceCount(m==='puzzle'?k[2]:k.k);
 if(m==='puzzle'){const p=k;const obj=byK[p[2]];return {k:obj.k,mode:m,prompt:'パーツを あわせると、どの かんじ？',show:p[1],answer:obj.k,opts:pickOptions(obj.k,pool(g).map(x=>x.k),n),kind:'kanji',read:obj.read}}
 const o=k;
 if(m==='trace')return {k:o.k,mode:m,show:o.k,read:o.read,word:o.word};
 const w=o.word,r=o.read;
 if(m==='battle'){// 送りがなは表示し、読みに合う漢字を選ぶ
   if(o.k==='死'){const alt=shuffle(pool(g).filter(x=>x.k!=='死'))[0];return makeQuestion('battle',alt,g)}
   const suffix=w.slice(1);
   const candidates=pool(g).filter(x=>x.k!=='死'&&x.k!==o.k&&x.r!==o.r&&x.read!==r&&!kanjiHasReading(x.k,r)).map(x=>x.k);
   return {k:o.k,mode:m,prompt:'ただしい かんじを えらんでね！',show:r,answer:o.k,opts:pickOptions(o.k,candidates,n),kind:'kanji',read:r,suffix}
 }
 const suf=okuriganaOf(o);
 if(suf)return {k:o.k,mode:m,prompt:m==='nature'?'えを ヒントに よんでみよう！':'この かんじの よみかたの ひとつは？',show:w,answer:r,opts:okuriganaOptions(o,r,suf,n),kind:'reading',read:r,emoji:m==='nature'?natureArt(o.k):null,suffix:suf}
 const options=pool(g).filter(x=>x.k!==o.k&&!readingIsAlsoCorrect(o.k,x.read)).map(x=>x.read);
 // 似た正解候補を避け、異なる最初の音を優先。
 const preferred=options.filter(x=>x[0]!==r[0]);
 return {k:o.k,mode:m,prompt:m==='nature'?'えを ヒントに よんでみよう！':'この かんじの よみかたの ひとつは？',show:w,answer:r,opts:pickOptions(r,preferred.length>=n?preferred:options,n),kind:'reading',read:r,emoji:m==='nature'?natureArt(o.k):null}
}
function makeDeck(mode,g){
 const amount=mode==='tournament'?10:5;
 if(mode==='puzzle'){const pp=shuffle(puzzles.filter(x=>x[0]===g));const lower=shuffle(puzzles.filter(x=>x[0]<g));return [...pp,...lower].slice(0,amount).map(p=>makeQuestion(mode,p,g))}
 let list=pool(g);
 if(mode==='nature')list=list.filter(x=>nature[x.k]);
 let ordered=priorityDeck(list,amount);
 if(mode==='trace'){const guided=ordered.filter(x=>strokes[x.k]),plain=ordered.filter(x=>!strokes[x.k]);ordered=[...guided.slice(0,3),...plain.slice(0,2),...guided.slice(3),...plain.slice(2)]}
 return ordered.slice(0,amount).map((o,i)=>makeQuestion(mode==='tournament'?(i%2?'battle':'quiz'):mode,o,g))
}
function start(mode,single){const deck=single?[makeQuestion('trace',byK[single],byK[single].g)]:makeDeck(mode,state.g);if(!deck.length){toast('まだ もんだいが ないよ');return}pushView('game',()=>{game={mode,g:single?byK[single].g:state.g,deck,i:0,correct:0,streak:0,best:0,miss:[],locked:false,hint:false,reward:0,finished:false,petStart:adv().petXP,single:!!single};saveGame()});playMusic()}
function validGame(g){return g&&allModes().some(m=>m.id===g.mode)&&[1,2,3].includes(g.g)&&(g.mode!=='adventure'||Number.isInteger(g.stage)&&g.stage>=0&&g.stage<tourStages.length)&&Array.isArray(g.deck)&&g.deck.length>0&&Number.isInteger(g.i)&&g.i>=0&&g.i<g.deck.length&&g.deck.every(q=>byK[q.k])&&!g.finished}
function questionGlyphs(q){if(q.kind==='reading'&&q.suffix&&q.show.endsWith(q.suffix)&&q.show.length>q.suffix.length){const main=q.show.slice(0,q.show.length-q.suffix.length);return '<span class="q-main">'+esc(main)+'</span><span class="q-okuri">'+esc(q.suffix)+'</span>'}return esc(q.show)}
function renderGame(){
 if(!validGame(game)){screen='home';game=null;state.saved=null;save();return renderHome()}
 const q=game.deck[game.i],m=allModes().find(x=>x.id===game.mode);
 let html='<section class="game-panel play-panel mode-'+q.mode+(game.mode==='tournament'?' tournament-panel':'')+(game.mode==='adventure'&&tourStages[game.stage]?.boss?' boss-battle':'')+'"><div class="game-hud"><span class="pill">'+gradeTitle(game.g)+'</span><div class="progress-track" aria-label="すすみぐあい"><div class="progress-fill" style="width:'+((game.i+Number(game.locked))/game.deck.length*100)+'%"></div></div><strong>'+(game.i+1)+' / '+game.deck.length+' もん</strong></div>';
 if(q.mode==='battle')html+=battleArt();
 if(q.mode==='trace'){
   const guide=strokes[q.k];html+='<p class="prompt">「'+esc(q.word)+'（'+esc(q.read)+'）」を なぞろう！</p><div class="trace-slot"><div class="trace-wrap"><canvas id="pad" aria-label="かんじをなぞる"></canvas></div></div><div role="status" class="trace-note '+(game.locked?'good':'')+'" id="trace-note">'+(game.locked?'<span class="trace-hanamaru" aria-hidden="true">💮</span> '+esc(game.praise||'よくがんばったね！')+rewardFeedback(1):guide?'🌈 おてほんを みよう！ タップで とめる':'うすい もじを おてほんに かこう（じゆうなぞり）')+'</div><div class="actions">'+(game.locked?'':'<button class="action" data-action="traceClear">🧽 けす</button>')+'<button class="action" data-action="speak">🔊 よむ</button>'+(guide&&!game.locked?'<button class="action" data-action="traceDemo" id="traceDemo">⭐ みほん</button>':'')+(game.locked?'<button class="primary" data-action="next">'+(game.i===game.deck.length-1?'けっかを みる':'つぎへ')+'</button>':'<button class="primary" data-action="traceDone" id="traceDone" disabled>できた！</button>')+'</div>'+(!game.locked?penToolbar():'');
 }else{
   html+='<div class="question-display"><p class="prompt">'+esc(q.prompt)+'</p>';
   if(q.emoji)html+='<div class="picture" aria-hidden="true">'+q.emoji+'</div>';
   if(q.mode==='puzzle')html+='<div class="pieces">'+esc(q.show)+'</div>';
   else html+='<div class="big-kanji '+(q.show.length>1?'word':'')+'" style="--chars:'+Math.max(1,q.show.length)+(q.kind==='reading'&&q.suffix?';--main:'+(q.show.length-q.suffix.length)+';--rest:'+q.suffix.length:'')+'">'+questionGlyphs(q)+'</div>';
   if(q.mode==='battle'&&q.suffix)html+='<div class="guide">おくりがなは「'+esc(q.suffix)+'」</div>';
   html+='</div><div class="answers">'+q.opts.map((a,i)=>'<button class="AnswerBtn '+(q.kind==='kanji'?'kanji-option ':'')+(game.locked&&a===q.answer?'right ':'')+(game.miss.includes(i)?'wrong':hintCut().includes(i)?'hint-cut':'')+'" data-answer="'+i+'" '+(game.locked||game.miss.includes(i)||hintCut().includes(i)?'disabled':'')+'>'+esc(a)+'</button>').join('')+'</div>';
   const fb=game.locked?'⭐ '+(game.praise||'せいかい！ よくできたね！'):game.miss.length?(game.retry||'だいじょうぶ！ もういちど えらんでね。')+(game.hint?' '+hintText(q):''):game.hint?hintText(q):'';
   html+='<div class="feedback '+(game.locked?'good':'')+(fb?'':' blank')+'" role="status">'+esc(fb)+(game.locked?rewardFeedback(game.miss.length?1:2):'')+'</div><div class="actions">'+(!game.locked?'<button class="action" data-action="hint">💡 ヒント</button>':'')+'<button class="action" data-action="speak">🔊 よみあげ</button>'+(game.locked?'<button class="primary" data-action="next">'+(game.i===game.deck.length-1?'🏆 けっかを みる':'つぎへ')+'</button>':'')+'</div>';
 }
 if(game.mode==='tournament')html+='<div class="guide">れんぞくせいかい '+game.streak+' もん　★ さいこう '+game.best+' もん</div>';
 html+='</section>';return page(game.mode==='adventure'&&tourStages[game.stage]?.boss?'👑 ボスバトル':game.mode==='adventure'?'🗺️ '+tourStages[game.stage].name:m.icon+' '+m.name,html)
}
function rewardFeedback(n){
 const win=game.i===game.deck.length-1&&(game.mode==='battle'||game.mode==='adventure'&&tourStages[game.stage]?.boss);
 return '<div class="reward-line"><strong class="reward-amount">💎 +'+n+'こ</strong><span>'+(win?'モンスターを たおしたよ！':'ここまで')+'<b> 💎 '+game.reward+'こ</b></span></div>'+(game.petMilestone?'<span class="pet-milestone">🐾 '+esc(game.petMilestone)+'</span>':'');
}
function rewardAnimation(){
 const from=$('.reward-amount')||$('.reward-total'),to=$('.gem-count');
 if(!from?.getBoundingClientRect||!to?.getBoundingClientRect||!document.body?.append||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
 const el=document.createElement('span');el.className='gem-flight';el.textContent='💎';el.setAttribute('aria-hidden','true');
 el.style.cssText='left:'+(a.left+a.width/2)+'px;top:'+(a.top+a.height/2)+'px;--dx:'+(b.left+b.width/2-a.left-a.width/2)+'px;--dy:'+(b.top+b.height/2-a.top-a.height/2)+'px';document.body.append(el);setTimeout(()=>el.remove(),1000);
}
function petMilestone(before){const after=adv().petXP,old=petVariant(state.learning.petKind,before),now=petVariant();const unlocked=petKinds.find(p=>before<p.unlock&&after>=p.unlock);return unlocked?unlocked.name+'が なかまに！':old.cell!==now.cell||old.name!==now.name?'ペットが せいちょうしたよ！':''}
const PRAISE_WORDS_ALL=['こなつちゃん、すごいね！','よくできたね！','ばっちり！ だいせいかい！','がんばったね！','かんじめいじん！','やったね！ すてき！','そのちょうし！','きらきらの せいかい！','とっても じょうず！','さいこう！ よくできたね！','ひとつずつ おぼえたね！','やったあ！ まほう だいせいこう！','じぶんで できたね！','まなぶ ちからが のびているよ！','その がんばりが すてき！'];
const RETRY_WORDS=['だいじょうぶ！ もういちど！','おしい！ ゆっくり えらぼう。','ちょうせん できて えらいね！','あわてなくて いいよ！ ヒントを みよう。'];
// ヒントは答えの字を出さない。1回目は手がかり、2回目はまちがいを1つ消す（2たく以下の時は消さない）。
const hintLevel=()=>!game?.hint?0:game.hint===true?1:Math.min(2,Number(game.hint)||1);
const hintCut=()=>Array.isArray(game?.cut)?game.cut:[];
function hintText(q){
 if(hintLevel()>1)return hintCut().length?'ヒント：ちがう ものを 1つ けしたよ！':'ヒント：のこった ものを よく みくらべよう！';
 if(q.kind==='reading')return 'ヒント：「'+q.answer[0]+'」から はじまるよ！';
 if(q.mode==='puzzle')return 'ヒント：「'+q.read+'」と よむ かんじだよ！';
 const n=strokes[q.k]?.length;
 return n?'ヒント：'+n+'かくで かく かんじだよ！':'ヒント：かたちの ちがう ところを さがそう！'
}
function giveHint(){
 const q=game.deck[game.i],level=hintLevel();
 if(!level){game.hint=1;return}
 if(level>1)return;
 game.hint=2;
 const left=q.opts.map((a,i)=>i).filter(i=>q.opts[i]!==q.answer&&!game.miss.includes(i));
 if(left.length>1)game.cut=[left[Math.floor(Math.random()*left.length)]];
}
const HINT_PRAISE=['ヒントで よく かんがえたね！','てがかりから わかったね！','よく かんがえて えらべたね！'];
const AGAIN_PRAISE=['もういちど かんがえて できたね！','あきらめないで えらいね！','さいごまで よく がんばったね！'];
const PRAISE_WORDS=PRAISE_WORDS_ALL.filter(t=>!t.includes('まほう'));
const BATTLE_PRAISE=PRAISE_WORDS_ALL;
let lastPraise='';
function choosePraise(streak=0,tracing=false,help=''){
 if(help){const own=(help==='hint'?HINT_PRAISE:AGAIN_PRAISE).filter(t=>t!==lastPraise);lastPraise=own[Math.floor(Math.random()*own.length)];return lastPraise}
 if(streak>0&&streak%3===0){lastPraise=streak+'もん れんぞく！ すごいね！';return lastPraise}
 const battleNow=game&&(game.deck?.[game.i]?.mode==='battle');
 const base=battleNow?BATTLE_PRAISE:PRAISE_WORDS;
 const list=tracing?['こなつちゃん、じょうず！','きれいに かけたね！','かきじゅん ばっちり！','よく なぞれたね！',...base]:base;
 const options=list.filter(t=>t!==lastPraise);lastPraise=options[Math.floor(Math.random()*options.length)];return lastPraise
}
function celebrate(milestone=false){
 const panel=$('.play-panel')||$('.result')||$('.extra-panel');if(!panel?.appendChild||!document.createElement)return;
 panel.querySelector('.praise-burst')?.remove();
 const box=document.createElement('div');box.className='praise-burst'+(milestone?' milestone':'');box.setAttribute('aria-hidden','true');
 const symbols=['💮','⭐','✨','🌸','💎','★','✦','🌈','🎊','🎉'];const colors=['#f2ba28','#71b86f','#67bfdd','#b17cdd','#f0a04a'];
 for(let i=0;i<(milestone?24:14);i++){const el=document.createElement('span');el.textContent=symbols[i%symbols.length];el.style.cssText='--x:'+(i%2?79+(i*7)%19:3+(i*7)%19)+'%;--y:'+(12+(i*13)%65)+'%;--s:'+(16+i%4*5)+'px;--delay:'+((i%5)*36)+'ms;--c:'+colors[i%colors.length]+';--turn:'+(i%2?16:-16)+'deg';box.appendChild(el)}
 panel.appendChild(box);setTimeout(()=>box.remove(),1600)
}
function answer(index){
 if(!game||game.locked||game.miss.includes(index)||hintCut().includes(index))return;
 const q=game.deck[game.i],a=q.opts?.[index],petBefore=adv().petXP;if(a===undefined)return;
 state.tries++;
 if(a!==q.answer){game.miss.push(index);game.streak=0;state.mistakes[q.k]=(state.mistakes[q.k]||0)+1;recordActivity('wrong',q.k);scheduleAnswer(q.k,false);game.retry=RETRY_WORDS[(game.miss.length-1)%RETRY_WORDS.length];if(game.miss.length>=2&&!game.hint)game.hint=1;effect('wrong');saveGame();render();if(state.settings.voice)speak(game.retry,false);return}
 game.locked=true;game.correct++;state.correct++;state.learned[q.k]=true;recordActivity('correct',q.k,!game.miss.length);scheduleAnswer(q.k,true,!game.miss.length);
 if(!game.miss.length){game.streak++;game.best=Math.max(game.best,game.streak)}
 const gems=game.miss.length?1:2;game.reward+=gems;state.gems+=gems;state.best=Math.max(state.best,game.best);game.praise=choosePraise(game.streak,false,game.hint?'hint':game.miss.length?'again':'');game.petMilestone=petMilestone(petBefore);effect(q.mode==='battle'?(game.i===game.deck.length-1?'victory':'magic'):'correct');saveGame();render();celebrate(!!game.petMilestone||game.streak>0&&game.streak%3===0);rewardAnimation();if(state.settings.voice)speak(game.praise+' '+q.read,false)
}
function next(){if(!game?.locked||game.finished)return;if(game.i+1===game.deck.length){game.finished=true;state.rounds++;afterRound();state.saved=null;save();replaceView('result');celebrate(true);rewardAnimation();effect('victory');if(state.settings.voice)speak('おめでとう！ さいごまで がんばったね！',false);return}
 game.i++;game.locked=false;game.miss=[];game.hint=false;delete game.cut;delete game.praise;delete game.retry;delete game.traceInk;delete game.traceDraft;delete game.traceRejected;delete game.traceColors;delete game.petMilestone;saveGame();render()
}
const RESULT_TITLES={battle:'⚔️ バトル けっか',quiz:'📖 クイズ けっか',puzzle:'🧩 パズル けっか',trace:'✏️ なぞりがき けっか',nature:'🐟 いきもの けっか',tournament:'🏆 たいかい けっか',review:'📚 ふくしゅう けっか'};
function resultTitle(mode){return mode==='adventure'?'🎉 ぼうけん クリア！':(RESULT_TITLES[mode]||'🎉 けっか')}
function renderResult(){const full=game?.deck?.length||0,mode=game?.mode;if(!game)return renderHome();const stars=mode==='trace'?'★★★':game.best===full?'★★★':game.best>=Math.ceil(full/2)?'★★☆':'★☆☆';const stage=mode==='adventure',nextStage=stage&&stageOpen(game.g,game.stage+1)?tourStages[game.stage+1]:null,petGain=Number.isFinite(game.petStart)?Math.max(0,adv().petXP-game.petStart):0;return page(resultTitle(mode),'<section class="game-panel result"><div class="trophy">🏆</div><h2>こなつちゃん おめでとう！</h2><div class="stars">'+stars+'</div><p>'+full+'もん さいごまで がんばったね。<br>また いっしょに あそぼう！</p><div class="medal"><strong class="reward-total">💎 +'+game.reward+'こ</strong><span>ダイヤ ゲット！　ぜんぶ '+state.gems+'こ</span>'+(mode==='trace'?'':'<br>れんぞくせいかい '+game.best+' もん')+(game.stageBonus?'<br>ステージ ボーナス +'+game.stageBonus+'こ（ふくむ）':'')+(petGain?'<br>🐾 ペット けいけん +'+petGain:'')+(nextStage?'<br>🔓 つぎ：'+nextStage.name:stage?'<br>👑 さいごの ステージ クリア！':'')+'</div><div class="actions">'+(mode==='adventure'?'<button class="primary" data-nav="map">ぼうけんマップ</button>':'<button class="primary" data-mode="'+mode+'">もういちど あそぶ</button>')+'<button class="action" data-nav="home">🏠 ホーム</button></div></section>')}
function dictLayout(){
 const w=window.innerWidth||390,h=window.innerHeight||740;
 const cols=w<600?4:w<900?6:8;
 const rows=h<410?1:h<540?2:h<690?3:h<840?4:5;
 return {cols,rows,size:cols*rows}
}
function dictParts(){
 const matching=pool(dictGrade).filter(o=>!dictFilter||o.k.includes(dictFilter)||o.word.includes(dictFilter)||o.read.includes(dictFilter));
 const {cols,rows,size}=dictLayout();const previousSize=dictPageSize||size;
 if(previousSize!==size)dictPage=Math.floor(dictPage*previousSize/size);
 dictPageSize=size;
 const pages=Math.max(1,Math.ceil(matching.length/size));dictPage=Math.max(0,Math.min(dictPage,pages-1));
 const visible=matching.slice(dictPage*size,(dictPage+1)*size);
 return {gridStyle:'--dict-cols:'+cols+';--dict-rows:'+rows,summary:matching.length+'もじ　⭐ おぼえた '+learnedCount(dictGrade)+'もじ',cards:visible.map(o=>'<button class="dict-card '+(state.learned[o.k]?'learned':'')+'" data-card="'+o.k+'"><span class="kk">'+o.k+'</span><span class="rd">'+esc(o.read)+'</span></button>').join('')||(matching.length?'':'<div class="empty">みつからなかったよ。</div>'),nav:'<button class="action" data-dictpage="-1" '+(dictPage===0?'disabled':'')+' aria-label="まえのページ">まえへ</button><span class="page-indicator" aria-live="polite">'+(dictPage+1)+' / '+pages+' ページ</span><button class="action" data-dictpage="1" '+(dictPage>=pages-1?'disabled':'')+' aria-label="つぎのページ">つぎへ</button>'}
}
function renderDict(){const d=dictParts();return page('📕 かんじずかん','<section class="panel dict-panel">'+grades(dictGrade,'dictgrade')+'<input class="dict-search" id="search" placeholder="かんじ・ひらがなで さがす" value="'+esc(dictFilter)+'" aria-label="かんじをさがす" autocomplete="off"><div class="section-label dict-summary" id="dict-summary">'+d.summary+'</div><div class="dict-grid" id="dict-grid" style="'+d.gridStyle+'">'+d.cards+'</div><nav class="dict-pager" id="dict-pager" aria-label="ずかんのページ">'+d.nav+'</nav></section>')}
function updateDict(){if(screen!=='dict')return;const d=dictParts(),grid=$('#dict-grid');if(!grid)return;$('#dict-summary').textContent=d.summary;grid.setAttribute('style',d.gridStyle);grid.innerHTML=d.cards;$('#dict-pager').innerHTML=d.nav;window.KonatsuFit?.adapt()}

function renderDetail(){const o=byK[openedCard];if(!o)return renderDict();return page('📕 かんじずかん','<section class="game-panel dict-detail"><button class="action" data-action="backdict">ずかんに もどる</button><div class="picture">'+(natureArt(o.k)||'')+'</div><div class="big-kanji">'+o.k+'</div><h2>'+esc(o.word)+' （'+esc(o.read)+'）</h2><p class="guide">'+gradeTitle(o.g)+'　・　よみかたの れい</p><div class="actions"><button class="primary" data-action="cardTrace">✏️ なぞりで あそぶ</button><button class="action" data-action="cardSpeak">🔊 よみあげ</button></div></section>')}
function renderStats(){let n=learnedCount(),p=Object.keys(state.practiced).length;return page('🏅 べんきょうの きろく','<section class="panel stats-panel"><div class="stats-grid"><div class="stat-card"><strong>💎 '+state.gems+'</strong><span>ダイヤ</span></div><div class="stat-card"><strong>'+n+' / 440</strong><span>せいかいした かんじ</span></div><div class="stat-card"><strong>'+p+'</strong><span>なぞった かんじ</span></div><div class="stat-card"><strong>'+state.best+'</strong><span>さいこう れんぞくせいかい</span></div></div>'+[1,2,3].map(g=>'<div class="progress-line"><b>'+gradeTitle(g)+'</b><div class="progress-track"><div class="progress-fill" style="width:'+learnedCount(g)/count(g)*100+'%"></div></div><span>'+learnedCount(g)+' / '+count(g)+'</span></div>').join('')+'<p class="guide">ぼうけん '+state.rounds+'かい クリア！　'+state.correct+'かい せいかい！</p><div class="actions"><button class="action" data-nav="titles">🏅 しょうごう</button><button class="primary" data-nav="home">ぼうけんに もどる</button></div></section>')}
function renderSettings(){return page('⚙️ せってい','<section class="panel settings-panel">'+[['sound','🔔 こうかおん'],['bgm','🎵 BGM'],['voice','🔊 こなつちゃんの おうえん'],['traceVoice','✏️ なぞりがきの おとあんない'],['adaptive','🌟 むずかしさ じどう'],['hard','4たくに する']].map(([key,label])=>'<div class="settings-row"><span>'+label+'</span><button role="switch" aria-checked="'+state.settings[key]+'" class="switch '+(state.settings[key]?'on':'')+'" data-setting="'+key+'">'+(state.settings[key]?'オン':'オフ')+'</button></div>').join('')+'<div class="settings-buttons"><button class="action" data-nav="audio">🎵 おと・おんりょう</button><button class="action" data-nav="backup">💾 バックアップ</button><button class="action" data-nav="info">📘 つかいかた・出典</button><button class="action" data-action="save">💾 きろくを ほぞん</button><button class="action" id="update-footer" data-nav="update" aria-label="じどうこうしんの かくにん">🔄 じどうこうしん</button><button class="action" data-nav="install">📱 アプリのように ひらく</button><button class="primary" data-nav="home">ホームに もどる</button></div>'+settingsStatus()+'</section>')}
function renderInfo(){return page('📘 つかいかた','<section class="panel info-panel"><div class="info-row"><strong>🔊 よみあげ</strong><p>スマホの日本語音声を使います。音声がないときは使えないことがあります。</p></div><div class="info-row"><strong>📱 ネットなしで あそぶ</strong><p>はじめにオンラインで開いて読みこみを完了してください。</p></div><div class="info-row"><strong>💾 きろく</strong><p>学習きろくはこのブラウザ内に保存します。</p></div><p class="muted">漢字：文部科学省 学年別漢字配当表（平成29年告示）。440文字の動く筆順ガイド・意味・例文を収録。筆順：KanjiVG（CC BY-SA 3.0）、読み：KANJIDIC2（CC BY-SA 4.0）。<a href="data/NOTICE.txt?v=1.5.5-r2" target="_blank" rel="noopener">出典とライセンス</a>。BGMはオリジナル音源。</p><div class="actions"><button class="primary" data-nav="settings">せっていに もどる</button></div></section>')}

function playMusic(){playSceneMusic()}
function effect(kind){
 if(!state.settings.sound||!state.settings.soundVolume)return;
 if(typeof kind==='boolean')kind=kind?'correct':'wrong';
 const patterns={correct:[[620,940,0,.12],[920,1350,.12,.10]],wrong:[[410,345,0,.16]],magic:[[300,1100,0,.19],[1250,1700,.20,.11]],victory:[[520,810,0,.14],[850,1190,.15,.15],[1250,1650,.31,.22]],stroke:[[540,730,0,.09]],gem:[[1100,1600,0,.13]]};
 try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume().catch(()=>{});const now=audioCtx.currentTime;for(const [f,t,delay,dur] of patterns[kind]||patterns.correct){const start=now+delay,osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type='sine';osc.frequency.setValueAtTime(f,start);osc.frequency.exponentialRampToValueAtTime(t,start+dur*.8);gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.07*state.settings.soundVolume/100,start+.012);gain.gain.exponentialRampToValueAtTime(.0001,start+dur);osc.connect(gain);gain.connect(audioCtx.destination);osc.start(start);osc.stop(start+dur+.012);osc.onended=()=>{osc.disconnect();gain.disconnect()}}}catch{}
}
function speak(text,notify=true){
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){if(notify)toast('このブラウザでは よみあげが つかえないよ');return}
 const voices=speechSynthesis.getVoices(),ja=voices.find(v=>v.lang.toLowerCase().startsWith('ja')&&v.localService)||voices.find(v=>v.lang.toLowerCase().startsWith('ja'));
 if(!ja&&voices.length){if(notify)toast('スマホの 日本語おんせいを せっていしてね');return}
 speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);if(ja)u.voice=ja;u.lang='ja-JP';u.rate=.78;u.pitch=1.12;u.volume=state.settings.voiceVolume/100;speechSynthesis.speak(u)
}
let lastTraceVoice='',lastTraceVoiceAt=0;
function traceSpeak(message,force=false){if(!state.settings.voice||!state.settings.traceVoice)return;const now=Date.now();if(!force&&message===lastTraceVoice&&now-lastTraceVoiceAt<2500)return;lastTraceVoice=message;lastTraceVoiceAt=now;speak(message,false)}
function strokeGuidance(i,paths=trace?.paths){const p=paths?.[i];if(!p)return 'うすい もじを なぞろう！';const a=p[0],b=partialPath(p,.28).at(-1),dx=b[0]-a[0],dy=b[1]-a[1];const direction=Math.abs(dx)>Math.abs(dy)*1.65?(dx>0?'みぎ':'ひだり'):Math.abs(dy)>Math.abs(dx)*1.65?(dy>0?'した':'うえ'):(dy>0?(dx>0?'みぎした':'ひだりした'):(dx>0?'みぎうえ':'ひだりうえ'));return (i+1)+'かくめ。ほしから '+direction+'へ なぞろう！'}
function traceInstruction(){return trace?.finished?'じゅんばんに かけたね！ できたを おしてね。':trace?.failed?traceTip(trace.failed.reason):strokeGuidance(trace?.step)}

function setTraceNote(message){const el=$('#trace-note');if(el)el.textContent=message}
function syncTracePractice(){
 if(!trace)return;
 const done=$('#traceDone');if(done)done.disabled=!!trace.demo||(trace.paths?!trace.finished:!trace.drawn.length);
 if(game.locked)return;
 const undo=$('#traceUndo');if(undo)undo.disabled=!trace.rejected.length||!!trace.active;
 updateDemoButton();if(trace.failed){setTraceNote(traceTip(trace.failed.reason));return}
 setTraceNote(trace.finished?'じゅんばんに かけたね！ 「できた！」を おしてね。':trace.paths?(trace.step+1)+' / '+trace.paths.length+' かくめ ⭐ '+strokeGuidance(trace.step).split('。')[1]:'うすい もじを なぞろう！')
}
// Store only the child's own ink, bounded for local saves. Never substitute guide geometry.
function keepTraceInk(line){
 const p=line.length>180?TraceCheck.samples(line,180):line;
 return p.map(([x,y])=>[Math.round(Math.max(-15,Math.min(115,x))*10)/10,Math.round(Math.max(-15,Math.min(115,y))*10)/10])
}
function restoredInk(raw,paths){
 if(!Array.isArray(raw))return [];
 const out=[];
 for(const line of raw.slice(0,paths?.length||30)){
  if(!Array.isArray(line)||line.length<2||line.length>180||line.some(p=>!Array.isArray(p)||p.length!==2||p.some(x=>!Number.isFinite(x)||x< -15||x>115)))break;
  // Restore only geometrically valid accepted strokes, including their real handwritten shape.
  if(paths&&!["easy","normal","hard"].some(level=>TraceCheck.check(line,paths[out.length],paths,level).ok))break;
  out.push(line.map(p=>p.slice()))
 }
 return out
}
const traceTips={short:'もうすこし ながく なぞろう！',long:'ゆっくり ひとつの せんを かこう！',direction:'やじるしの むきに かこう！',start:'ほしの ところから はじめよう！',end:'せんの おわりまで なぞろう！',shape:'だいたい おなじ かたちに かこう！ はみだしても いいよ。',order:'じゅんばんを みほんで みよう！'};
function traceTip(reason){return 'だいじょうぶ！ '+(traceTips[reason]||traceTips.shape)+' もういちど かこう。'}
const penOptions=[['rainbow','🌈 にじいろ'],['blue','🔵 あお'],['pink','🌸 ピンク'],['green','🟢 みどり'],['orange','🟠 オレンジ'],['purple','🟣 むらさき'],['black','⚫ くろ']];
const strokePalette=['#e99b18','#159dcc','#e64389','#36a567','#7855c7','#ec7842','#3779db'];
const penValues={blue:'#1689d0',pink:'#dc4590',green:'#269b67',orange:'#db8c18',purple:'#7855c7',black:'#262e36'};
function knownInkColor(c){return typeof c==='string'&&[...strokePalette,...Object.values(penValues),'#c18a36'].includes(c)?c:'#262e36'}
function penColor(step=0){return penValues[state.settings.penColor]||strokePalette[step%strokePalette.length]}
const difficultyOptions=[["easy","やさしい"],["normal","ふつう"],["hard","むずかしい"]];
function penToolbar(){return '<div class="pen-toolbar"><button class="action trace-undo" data-action="traceUndo" id="traceUndo" disabled>↶ ひとつ けす</button><label for="tracePen">🖍️ いろ</label><select id="tracePen" aria-label="なぞりがきの いろ">'+penOptions.map(([id,label])=>'<option value="'+id+'" '+(state.settings.penColor===id?'selected':'')+'>'+label+'</option>').join('')+'</select><select id="traceDifficulty" aria-label="なぞりがきの むずかしさ">'+difficultyOptions.map(([id,label])=>'<option value="'+id+'" '+(state.settings.traceDifficulty===id?'selected':'')+'>'+label+'</option>').join('')+'</select><button class="action trace-guide" data-action="traceGuide" aria-label="かきじゅんの おとあんない">🔊</button></div>'}
function updateDemoButton(){const btn=$('#traceDemo');if(btn){btn.textContent=trace?.demo?'⏹ とめる':'⭐ みほん';btn.setAttribute?.('aria-pressed',String(!!trace?.demo))}}
function restoreDraft(raw){if(!raw||!Object.hasOwn(traceTips,raw.reason)||!Array.isArray(raw.ink)||!raw.ink.length||raw.ink.length>180||raw.ink.some(p=>!Array.isArray(p)||p.length!==2||p.some(x=>!Number.isFinite(x)||x< -15||x>115)))return null;return {ink:raw.ink.map(p=>p.slice()),reason:raw.reason,color:knownInkColor(raw.color||'#c18a36')}}
function saveTraceInk(){
 if(!trace||!game)return;game.traceInk=trace.drawn.map(p=>p.map(x=>x.slice()));game.traceColors=trace.colors.slice();
 game.traceRejected=trace.rejected.map(mark=>({ink:mark.ink.map(p=>p.slice()),reason:mark.reason,color:mark.color}));
 if(trace.failed)game.traceDraft=trace.failed;else delete game.traceDraft;saveGame()
}
function recordRejected(line,reason,color){const mark={ink:keepTraceInk(line),reason,color:knownInkColor(color)};trace.rejected.push(mark);trace.failed=mark;saveTraceInk();syncTracePractice()}
function initTrace(auto=false){
 cancelStrokeDemo();const demoBtn=$('#traceDemo');if(demoBtn)demoBtn.disabled=false;const canvas=$('#pad');if(!canvas){trace=null;return}const q=game.deck[game.i];const paths=strokes[q.k];
 const size=Math.max(1,Math.round(canvas.getBoundingClientRect().width*devicePixelRatio));canvas.width=size;canvas.height=size;
 const ctx=canvas.getContext('2d');if(!ctx){trace=null;return}
 const guide=paths?.map(p=>p.split(' ').map(pt=>pt.split(',').map(Number))),ink=restoredInk(game.traceInk,guide),draft=restoreDraft(game.traceDraft);
 const rejected=Array.isArray(game.traceRejected)?game.traceRejected.map(restoreDraft).filter(Boolean):draft?[draft]:[];
 const colors=ink.map((_,i)=>knownInkColor(game.traceColors?.[i]));
 const target=trace={canvas,ctx,size,paths:guide,step:ink.length,drawn:ink,colors,rejected,failed:game.locked?null:draft,active:null,activeColor:null,pointer:null,finished:game.locked||!!guide&&ink.length===guide.length,demo:null};
 const pt=e=>{const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)/b.width*100,(e.clientY-b.top)/b.height*100]};
 function begin(e){
  if(trace!==target||game.locked)return;e.preventDefault();
  if(trace.demo){dismissStrokeDemo();return}
  if(trace.finished||trace.pointer!==null)return;
  trace.failed=null;trace.pointer=e.pointerId;trace.activeColor=penColor(trace.step);try{canvas.setPointerCapture?.(e.pointerId)}catch{}trace.active=[pt(e)];drawTrace()
 }
 function move(e){if(trace!==target||trace.pointer!==e.pointerId||!trace.active)return;const points=e.getCoalescedEvents?.()||[];for(const x of (points.length?points:[e])){const p=pt(x),last=trace.active.at(-1);if(Math.hypot(p[0]-last[0],p[1]-last[1])>=.2)trace.active.push(p)}drawTrace()}
 function end(e){
  if(trace!==target||trace.pointer!==e.pointerId||!trace.active)return;trace.active.push(pt(e));const line=trace.active;trace.active=null;trace.pointer=null;
  if(trace.paths){const expected=trace.paths[trace.step];const ink=keepTraceInk(line),rawResult=expected?TraceCheck.check(line,expected,trace.paths,state.settings.traceDifficulty):{ok:false,reason:'order'},result=rawResult.ok?TraceCheck.check(ink,expected,trace.paths,state.settings.traceDifficulty):rawResult;
   if(result.ok){trace.drawn.push(ink);trace.colors.push(knownInkColor(trace.activeColor));trace.failed=null;trace.step++;effect('stroke');if(trace.step===trace.paths.length)trace.finished=true;saveTraceInk();syncTracePractice();traceSpeak('いいね！ '+traceInstruction())}
   else {recordRejected(line,result.reason,trace.activeColor);effect('wrong');traceSpeak(traceTip(result.reason))}}

  else if(line.length>3){trace.drawn.push(keepTraceInk(line));trace.colors.push(knownInkColor(trace.activeColor));trace.failed=null;saveTraceInk();syncTracePractice()}else recordRejected(line,'short',trace.activeColor)
  window.KonatsuFit?.adapt();resizeTraceCanvas();drawTrace()
 }
 canvas.addEventListener('pointerdown',begin);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',e=>{if(trace===target&&trace.pointer===e.pointerId){if(trace.active?.length)recordRejected(trace.active,'short',trace.activeColor);trace.active=null;trace.pointer=null;drawTrace()}});
 syncTracePractice();drawTrace();if(auto&&!game.locked)animateStroke();else if(!game.locked)traceSpeak(traceInstruction())
}
function drawTrace(){
 if(!trace)return;const {ctx,size,paths,step,drawn,active}=trace;ctx.clearRect(0,0,size,size);ctx.save();ctx.scale(size/100,size/100);
 function line(path,color,w,alpha=1){if(!path?.length)return;ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';if(path.length===1||TraceCheck.length(path)<.1){ctx.beginPath();ctx.arc(...path[0],w/2,0,Math.PI*2);ctx.fill()}else{ctx.beginPath();ctx.moveTo(...path[0]);path.slice(1).forEach(p=>ctx.lineTo(...p));ctx.stroke()}ctx.restore()}
 function number(p,i,selected){if(!p?.length)return;const a=p[0],b=partialPath(p,.3).at(-1),dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,radius=3.6;const x=Math.max(5,Math.min(95,a[0]-dy/l*9)),y=Math.max(5,Math.min(95,a[1]+dx/l*9));ctx.save();ctx.fillStyle=selected?strokePalette[i%strokePalette.length]:'#fffdf5';ctx.strokeStyle=strokePalette[i%strokePalette.length];ctx.lineWidth=.65;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=selected?'#fff':'#27452b';ctx.font='bold '+(radius*1.23)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(i+1),x,y+.3);ctx.restore()}
 function star([x,y],scale=1){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.shadowColor='#f3c82b';ctx.shadowBlur=size*.018;ctx.fillStyle='#fff36e';ctx.strokeStyle='#a5650a';ctx.lineWidth=.9;ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?2.6:5.8;const px=Math.cos(a)*r,py=Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()}
 if(paths){
  paths.forEach(p=>line(p,'#d8d8d2',6));
  if(trace.demo){const {step:i,partial}=trace.demo;for(let j=0;j<i;j++)line(paths[j],strokePalette[j%strokePalette.length],6.6);const part=paths[i]?partialPath(paths[i],partial):null;if(part)line(part,strokePalette[i%strokePalette.length],6.6);
   if(part?.length&&!trace.demo.complete){number(paths[i],i,true);star(part.at(-1))}ctx.restore();return;
  }
 }else{ctx.fillStyle='#e2e5de';ctx.font='bold 83px "Yu Mincho","Hiragino Mincho ProN",serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(game.deck[game.i].k,50,51)}
 // Rejected and accepted marks are separate and remain on the same canvas until manually erased.
 trace.rejected.forEach(mark=>line(mark.ink,mark.color,4.2,.52));
 if(paths&&trace.failed&&!trace.demo&&!active&&paths[step]){
  const p=paths[step],reason=trace.failed.reason;
  const marker=reason==='end'?p.at(-1):p[0];ctx.save();ctx.strokeStyle='#b18724';ctx.lineWidth=1;ctx.setLineDash?.([1.5,1.5]);ctx.beginPath();ctx.arc(marker[0],marker[1],5,0,Math.PI*2);ctx.stroke();ctx.restore();
  if(['shape','direction','order','long','short'].includes(reason)){ctx.save();ctx.setLineDash?.([2,1.5]);line(p,'#bc9a35',1.5,.9);ctx.restore()}
 }
 drawn.forEach((p,i)=>line(p,trace.colors[i]||'#262e36',5));
 if(active&&!trace.demo)line(active,knownInkColor(trace.activeColor),4.8);
 if(paths&&!trace.demo&&!trace.finished&&!active&&paths[step]){
  const p=paths[step],a=p[0],b=partialPath(p,.30).at(-1),c=partialPath(p,.44).at(-1);
  const gradient=ctx.createLinearGradient(a[0],a[1],p.at(-1)[0]+.01,p.at(-1)[1]+.01);gradient.addColorStop(0,'#f4ca67');gradient.addColorStop(.5,'#6fc8bd');gradient.addColorStop(1,'#aa9ce8');
  line(p,gradient,5,.35);const angle=Math.atan2(c[1]-b[1],c[0]-b[0]);ctx.save();ctx.translate(b[0],b[1]);ctx.rotate(angle);ctx.fillStyle='#32869c';ctx.beginPath();ctx.moveTo(3,0);ctx.lineTo(-2.6,-2.1);ctx.lineTo(-2.6,2.1);ctx.closePath();ctx.fill();ctx.restore();
  star(a,paths.length>12?.53:.72)
 }
 if(paths&&!trace.finished&&paths[step])number(paths[step],step,true);
 ctx.restore()
}
function resizeTraceCanvas(){if(screen!=='game'||game?.mode!=='trace'||!trace||trace.canvas!==$('#pad'))return;const n=Math.max(1,Math.round(trace.canvas.getBoundingClientRect().width*devicePixelRatio));if(n!==trace.size){trace.canvas.width=n;trace.canvas.height=n;trace.size=n;drawTrace()}}
window.addEventListener('konatsufit',resizeTraceCanvas);

function traceDone(){if(game.locked||!trace||trace.demo)return;if(trace.paths&&(!trace.finished||trace.drawn.length!==trace.paths.length))return;if(!trace.paths&&!trace.drawn.length)return;const q=game.deck[game.i],petBefore=adv().petXP;state.practiced[q.k]=true;recordActivity('trace',q.k);state.gems++;game.reward++;game.correct++;game.locked=true;game.praise=choosePraise(game.correct,true);game.petMilestone=petMilestone(petBefore);effect('gem');saveGame();render();celebrate(!!game.petMilestone||game.correct%3===0);rewardAnimation();if(state.settings.voice)speak(game.praise,false)}
function unlockAudio(){if(!musicUnlocked){musicUnlocked=true;playMusic()}}
document.addEventListener('pointerdown',unlockAudio,{capture:true});
document.addEventListener('keydown',unlockAudio,{capture:true});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;musicUnlocked=true;
 if(d.chapter!==undefined){const c=Number(d.chapter);if(Number.isInteger(c)&&c>=0&&c<mapNames.length){mapChapter=c;render()}return}
 if(d.petcare){const ok=carePet(d.petcare);render();toast(ok?(d.petcare==='feed'?'おいしいね！':'なかよし！'):petVariant().local<5?'たまごが かえったら あそぼう！':'また あした あそぼう！');if(ok)effect('gem');return}
 if(d.petkind){const p=petKinds.find(p=>p.id===d.petkind);if(p&&adv().petXP>=p.unlock){state.learning.petKind=p.id;save();render()}return}
 if(d.music){previewTrack=previewTrack===d.music?null:d.music;if(!previewTrack){const a=$('#music');if(a){a.pause();delete a.dataset.scene}}render();return}
 playMusic();
 if(d.nav){go(d.nav);playMusic();return}
 if(d.grade){state.g=Number(d.grade);strokePage=0;if(screen==='map')mapChapter=nextChapter(state.g);save();render();return}
 if(d.dictgrade){dictGrade=Number(d.dictgrade);dictFilter='';dictPage=0;render();return}
 if(d.dictpage){dictPage+=Number(d.dictpage);updateDict();return}
 if(d.stage!==undefined){startExtra('adventure',Number(d.stage));return}
 if(d.shopcategory){if(chooseShopCategory(d.shopcategory))render();return}
 if(d.shoptry){tryWardrobe(d.shoptry);render();return}
 if(d.shopbuy){if(shopTry!==d.shopbuy)return;const o=itemById[d.shopbuy],owned=adv().owned.includes(d.shopbuy),can=o&&(owned||state.gems>=o.cost);const t=buyOrEquip(d.shopbuy);render();toast(t);if(can){effect('gem');celebrate(!owned);if(state.settings.voice)speak(t,false)}return}
 if(d.shopremove){removeWardrobe(d.shopremove);shopTry=null;render();return}
 if(d.shopcancel){shopTry=null;render();return}
 if(d.outfit){const t=buyOrEquip(d.outfit);shopTry=null;render();toast(t);return}
 if(d.claim){const ok=missionAward(d.claim),m=missions.find(x=>x.id===d.claim);render();const msg=ok?'やったね！ ダイヤ '+m.bonus+'こ ゲット！':'きょうの ミッションを みてね';toast(msg);if(ok){effect('gem');celebrate(true);if(state.settings.voice)speak(msg,false)}return}
 if(d.stroke){start('trace',d.stroke);return}
 if(d.strokepage){strokePage+=Number(d.strokepage);render();return}
 if(d.mode){if(d.mode==='review'){startExtra('review');return}start(d.mode);return}
 if(d.answer!==undefined){answer(Number(d.answer));return}
 if(d.card){pushView('detail',()=>{openedCard=d.card});return}
 if(d.setting){if(!['bgm','sound','voice','traceVoice','adaptive','hard'].includes(d.setting))return;state.settings[d.setting]=!state.settings[d.setting];if(d.setting==='hard'&&state.settings.hard)state.settings.adaptive=false;if(d.setting==='adaptive'&&state.settings.adaptive)state.settings.hard=false;save();render();playMusic();return}
 switch(d.action){
 case 'updateCheck':window.KonatsuUpdate?.check(true);break;case 'updateManual':window.KonatsuUpdate?.manualReload();break;
 case 'backupDownload':downloadBackup();break;case 'backupRestore':restoreBackup();break;case 'backupCancel':pendingBackup=null;render();break;
 case 'resume':if(validGame(state.saved)){pushView('game',()=>{game=state.saved});playMusic()}else{state.saved=null;save();render();toast('つぎの ぼうけんを えらぼう！')}break;
 case 'hint':giveHint();saveGame();render();break;
 case 'speak':{let q=game.deck[game.i];speak(q.mode==='puzzle'?byK[q.k].read:q.read);break}
 case 'next':next();break;
 case 'reviewStart':startExtra('review');break;
 case 'mapGuide':speak(mapInstruction());break;
 case 'mapNext':mapChapter=nextChapter(state.g);render();break;
 case 'traceGuide':traceSpeak(trace?.demo?'おてほんを みてね。 タップで とめられるよ。':traceInstruction(),true);break;
 case 'traceDemo':if(trace?.demo)dismissStrokeDemo();else animateStroke();break;
 case 'traceClear':if(!game.locked&&trace){cancelStrokeDemo();trace.step=0;trace.drawn=[];trace.colors=[];trace.rejected=[];trace.failed=null;trace.finished=false;trace.active=null;trace.pointer=null;delete game.traceInk;delete game.traceDraft;delete game.traceRejected;delete game.traceColors;saveGame();syncTracePractice();drawTrace()}break;
 case 'traceUndo':if(trace&&!game.locked&&!trace.active&&trace.rejected.length){cancelStrokeDemo();trace.rejected.pop();trace.failed=trace.rejected.at(-1)||null;saveTraceInk();syncTracePractice();drawTrace()}break;
 case 'traceDone':traceDone();break;
 case 'backdict':goBack();break;case 'back':goBack();break;case 'installApp':installApp();break;case 'fullscreen':toggleFullScreen();break;
 case 'cardSpeak':speak(byK[openedCard].read);break;
 case 'cardTrace':start('trace',openedCard);break;
 case 'save':save();toast(storageOK?'きろくを ほぞんしたよ！':'ほぞん できなかったよ');break;
 }
});
document.addEventListener('change',e=>{if(e.target.id==='backupFile')readBackup(e.target.files?.[0]);if(e.target.id==='tracePen'&&penOptions.some(([id])=>id===e.target.value)){state.settings.penColor=e.target.value;save();drawTrace()}if(e.target.id==='traceDifficulty'&&difficultyOptions.some(([id])=>id===e.target.value)){state.settings.traceDifficulty=e.target.value;save();if(trace)traceSpeak(difficultyOptions.find(([id])=>id===e.target.value)[1]+'に したよ。',true)}});
document.addEventListener('input',e=>{if(volumeKeys.includes(e.target.dataset?.volume)){const k=e.target.dataset.volume;state.settings[k]=volumeValue(Number(e.target.value),50);$('#label-'+k).textContent=state.settings[k]+'%';save();musicUnlocked=true;playMusic();return}if(e.target.id==='search'&&!e.isComposing){dictFilter=e.target.value;dictPage=0;updateDict()}});
document.addEventListener('compositionend',e=>{if(e.target.id==='search'){dictFilter=e.target.value;dictPage=0;updateDict()}});
window.addEventListener('resize',()=>{if(screen==='dict'&&dictLayout().size!==dictPageSize)updateDict();if(screen==='stroke')render()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){$('#music')?.pause();if(!window.KonatsuUpdate?.isReloading())save()}else if(state.settings.bgm)playMusic()});
window.addEventListener('pagehide',()=>{if(!window.KonatsuUpdate?.isReloading())save()});
initNavigation();render();
