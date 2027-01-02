'use strict';
// Ver.1.2.0: local-only extension. No personal data, accounts, purchases or network calls.
const tourStages=[
 {id:0,name:'はなの もり',icon:'🌸',bonus:4},
 {id:1,name:'きらきら の かわ',icon:'🌊',bonus:5},
 {id:2,name:'みどり の やま',icon:'⛰️',bonus:6},
 {id:3,name:'いしの ボス',icon:'👑',bonus:10,boss:true},
 {id:4,name:'さくらの おか',icon:'🌸',bonus:6},
 {id:5,name:'にじの はし',icon:'🌈',bonus:7},
 {id:6,name:'ほしぞらの みち',icon:'⭐',bonus:8},
 {id:7,name:'おはなの ボス',icon:'🏰',bonus:15,boss:true},
 {id:8,name:'うみの たからもの',icon:'🐚',bonus:8},
 {id:9,name:'ゆきの やま',icon:'❄️',bonus:9},
 {id:10,name:'にじいろの おしろ',icon:'🏰',bonus:10},
 {id:11,name:'こおりの ボス',icon:'👑',bonus:18,boss:true}
];
const shopCategories=[['clothes','👗 ようふく'],['shoes','👟 くつ'],['socks','🧦 くつした'],['hair','🎀 かみかざり'],['hat','👒 ぼうし'],['bag','🎒 バッグ'],['pet','🐾 ペット']];
const outfits=[
 {id:'flower',slot:'hair',label:'ひまわりの かざり',icon:'🌻',cost:20,cell:1,color:'#f3b924'},
 {id:'dress',slot:'clothes',label:'ぼうけんの ふく',icon:'👗',cost:40,cell:2,color:'#406fd0'},
 {id:'bag',slot:'bag',label:'みどりの ランドセル',icon:'🎒',cost:60,cell:3,color:'#43a76a'},
 {id:'onepiece',slot:'clothes',label:'はなの ワンピース',icon:'👗',cost:12,color:'#a765dd'},
 {id:'uniform',slot:'clothes',label:'あおの せいふく',icon:'🎽',cost:18,color:'#2469ba'},
 {id:'princess',slot:'clothes',label:'おひめさま ドレス',icon:'👸',cost:30,color:'#ffb944'},
 {id:'sneakers',slot:'shoes',label:'そらいろ スニーカー',icon:'👟',cost:8,color:'#279ada'},
 {id:'boots',slot:'shoes',label:'きいろの ながぐつ',icon:'🥾',cost:12,color:'#eeb42a'},
 {id:'sandals',slot:'shoes',label:'リボン サンダル',icon:'🩴',cost:10,color:'#ad72d8'},
 {id:'flowersocks',slot:'socks',label:'はなの くつした',icon:'🧦',cost:4,color:'#e76ca1'},
 {id:'rainbowsocks',slot:'socks',label:'にじの くつした',icon:'🌈',cost:6,color:'#37b8bc'},
 {id:'ribbonsocks',slot:'socks',label:'リボン くつした',icon:'🎀',cost:6,color:'#9e69da'},
 {id:'hairbow',slot:'hair',label:'おおきな リボン',icon:'🎀',cost:8,color:'#8654d9'},
 {id:'cherry',slot:'hair',label:'さくらの かざり',icon:'🌸',cost:8,color:'#f78fbc'},
 {id:'headband',slot:'hair',label:'ほしの カチューシャ',icon:'⭐',cost:12,color:'#f6c438'},
 {id:'strawhat',slot:'hat',label:'むぎわら ぼうし',icon:'👒',cost:14,color:'#edbc63'},
 {id:'magichat',slot:'hat',label:'まほうの ぼうし',icon:'🎩',cost:20,color:'#7856b5'},
 {id:'pinkbag',slot:'bag',label:'いちご ランドセル',icon:'🎒',cost:16,color:'#ed487f'},
 {id:'pouch',slot:'bag',label:'ほしの ポシェット',icon:'👜',cost:12,color:'#f4b742'},
 {id:'petcollar',slot:'petCollar',category:'pet',label:'おはな くびわ',icon:'🌸',cost:6,color:'#f182be'},
 {id:'pettoy',slot:'petToy',category:'pet',label:'にじいろ ボール',icon:'⚽',cost:8,color:'#3da9ce'},
 {id:'petwear',slot:'petWear',category:'pet',label:'ほしの ペットふく',icon:'⭐',cost:10,color:'#b47ce9'}
];
const itemById=Object.assign(Object.create(null),Object.fromEntries(outfits.map(o=>[o.id,o])));
const validWardrobeSlots=['clothes','shoes','socks','hair','hat','bag','petCollar','petToy','petWear'];
function normalizeWardrobe(raw,owned,legacy){
 const out={};
 if(raw&&typeof raw==='object'&&!Array.isArray(raw)){for(const slot of validWardrobeSlots){const item=itemById[raw[slot]];if(item&&item.slot===slot&&owned.includes(item.id))out[slot]=item.id}}
 else if(itemById[legacy]&&owned.includes(legacy)){out[itemById[legacy].slot]=legacy}
 return out
}
const missions=[
 {id:'correct',label:'5もん せいかい',icon:'⭐',goal:5,bonus:3},
 {id:'trace',label:'1もじ なぞる',icon:'✏️',goal:1,bonus:2},
 {id:'rounds',label:'1かい クリア',icon:'🏆',goal:1,bonus:3}
];
const extraModes=[{id:'adventure',icon:'🗺️',name:'ぼうけんバトル'},{id:'review',icon:'📚',name:'ふくしゅう'}];
const allModes=()=>[...modes,...extraModes];
const nonneg=n=>Number.isFinite(Number(n))?Math.max(0,Math.floor(Number(n))):0;
function dayKey(now=new Date()){return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')}
function emptyDay(){return {correct:0,trace:0,rounds:0,wrong:0,claimed:{}}}
function normalizeAdventure(raw,oldMistakes={}){
 const a=raw&&typeof raw==='object'?raw:{}, owned=['base',...outfits.filter(o=>Array.isArray(a.owned)&&a.owned.includes(o.id)).map(o=>o.id)];
 const stages={};for(const g of [1,2,3]){stages[g]={};for(const s of tourStages){const v=nonneg(a.stages?.[g]?.[s.id]);if(v)stages[g][s.id]=Math.min(3,v)}}
 const debt={};const input=a.debt&&typeof a.debt==='object'?a.debt:oldMistakes;
 for(const k of Object.keys(input||{})){if(byK[k]&&nonneg(input[k]))debt[k]=Math.min(3,nonneg(input[k]))}
 const history={};for(const d of Object.keys(a.history||{}).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(-30)){const v=a.history[d]||{};history[d]={...emptyDay(),correct:nonneg(v.correct),trace:nonneg(v.trace),rounds:nonneg(v.rounds),wrong:nonneg(v.wrong),claimed:Object.fromEntries(missions.filter(m=>v.claimed?.[m.id]===true).map(m=>[m.id,true]))}}
 return {care:normalizeCare(a.care),owned,equipped:owned.includes(a.equipped)?a.equipped:'base',wardrobe:normalizeWardrobe(a.wardrobe,owned,a.equipped),petXP:nonneg(a.petXP),stages,debt,history}
}
function normalizeCare(raw){
 const kinds=['dog','cat','rabbit'],out={};for(const k of kinds){const a=raw?.[k]||{};out[k]={feed:Math.min(9999,nonneg(a.feed)),play:Math.min(9999,nonneg(a.play)),day:/^\d{4}-\d{2}-\d{2}$/.test(a.day||'')?a.day:'',today:Math.min(6,nonneg(a.today))}}return out
}
function carePet(kind){const p=petVariant();if(!['feed','play'].includes(kind)||p.local<5)return false;const c=adv().care[p.kind],d=dayKey();if(c.day!==d){c.day=d;c.today=0}if(c.today>=6)return false;c[kind]=Math.min(9999,c[kind]+1);c.today++;save();return true}
function careStatus(p){const c=adv().care[p.kind],n=c.day===dayKey()?c.today:0;return {total:c.feed+c.play,left:Math.max(0,6-n),level:Math.min(5,1+Math.floor((c.feed+c.play)/8))}}
function adv(){return state.adventure}
function today(){const h=adv().history,k=dayKey();if(!h[k])h[k]=emptyDay();for(const d of Object.keys(h).sort().slice(0,-30))delete h[d];return h[k]}
function recordActivity(kind,k,first=true){
 const a=adv(),d=today();if(kind==='wrong'){d.wrong++;a.debt[k]=Math.min(3,(a.debt[k]||0)+1)}
 if(kind==='correct'){d.correct++;a.petXP++;if(first&&a.debt[k]){a.debt[k]--;if(a.debt[k]===0)delete a.debt[k]}}
 if(kind==='trace'){d.trace++;a.petXP++}
 if(kind==='rounds')d.rounds++;
}
function missionAward(id){const m=missions.find(x=>x.id===id),d=today();if(!m||d.claimed[id]||d[id]<m.goal)return false;d.claimed[id]=true;state.gems+=m.bonus;save();return true}
// 着せ替えのルールはここだけ: 頭は1つ、くつ下はながぐつと、くつ・くつ下はおひめさまドレスと、くびわはペットふくと一緒に見えない。
// 試着（shopPreview）と こうかん（buyOrEquip）で同じ物を使い、買った物がかならず見えるようにする。
function wearRule(w,o){
 const off=slot=>{if(w[slot]){const id=w[slot];delete w[slot];return id}return null},out=[];
 if(o.slot==='hair')out.push(off('hat'));
 if(o.slot==='hat')out.push(off('hair'));
 if(o.slot==='socks'&&w.shoes==='boots')out.push(off('shoes'));
 if(['shoes','socks'].includes(o.slot)&&w.clothes==='princess')out.push(off('clothes'));
 if(o.slot==='petCollar')out.push(off('petWear'));
 return out.filter(Boolean)
}
function buyOrEquip(id){
 const a=adv();if(id==='base'){a.equipped='base';a.wardrobe={};save();return 'いつもの すがたに もどったよ！'}
 const o=itemById[id];if(!o)return 'みつからなかったよ';
 const own=a.owned.includes(id);
 if(!own&&state.gems<o.cost)return 'ダイヤを もうすこし あつめよう！';
 if(!own){state.gems-=o.cost;a.owned.push(id)}
 a.wardrobe[o.slot]=id;const off=wearRule(a.wardrobe,o);
 if(!o.category||off.includes(a.equipped))a.equipped=o.category?'base':id;
 save();return (own?'きがえたよ！':'こうかんして きがえたよ！')+(off.length?' （'+off.map(x=>itemById[x].label).join('・')+'は はずしたよ）':'')
}
function removeWardrobe(id){
 const o=itemById[id],a=adv();if(!o||a.wardrobe[o.slot]!==id)return false;
 delete a.wardrobe[o.slot];if(a.equipped===id)a.equipped='base';save();return true
}
function humanItems(wardrobe){return ['clothes','shoes','socks','hair','hat','bag'].map(k=>itemById[wardrobe[k]]).filter(Boolean)}
function petItems(wardrobe){return ['petCollar','petWear','petToy'].map(k=>itemById[wardrobe[k]]).filter(Boolean)}
function legacySingle(wardrobe){const items=humanItems(wardrobe);return items.length===1&&items[0].cell?items[0]:null}
function customLook(wardrobe){const items=humanItems(wardrobe);return items.length>0&&!legacySingle(wardrobe)}
// Original 3D-rendered merchandise and outfit art, each numbered by its atlas cell.
const shopArtOrder=['dress','onepiece','uniform','princess','sneakers','boots','sandals','flowersocks','rainbowsocks','ribbonsocks','flower','hairbow','cherry','headband','strawhat','magichat','bag','pinkbag','pouch','petcollar','pettoy','petwear'];
const clothesArt={dress:0,onepiece:1,uniform:2,princess:3};
const categoryArt={clothes:'onepiece',shoes:'sneakers',socks:'rainbowsocks',hair:'hairbow',hat:'strawhat',bag:'pinkbag',pet:'pettoy'};
const art146=(name,number)=>'assets/146/'+name+(number===undefined?'':'-'+String(number).padStart(2,'0'))+'.webp?v=1.5.5-r2';
const shopArt=id=>art146('shop',shopArtOrder.indexOf(id));
const art150=(type,i)=>'assets/150/'+type+'-'+String(i).padStart(2,'0')+'.webp?v=1.5.5-r2';
const wearArt150={flower:0,hairbow:1,cherry:2,headband:3,strawhat:4,magichat:5,bag:6,pinkbag:7,pouch:8,sneakers:9,boots:10,sandals:11};
const baseArt150={dress:1,onepiece:2,uniform:3,princess:4};
function wearArt(id){return ['bag','pinkbag','pouch'].includes(id)?'assets/151/'+id+'.webp?v=1.5.5-r2':art150('wear',wearArt150[id])}
function productPic(o,cls='product-pic'){return '<img class="'+cls+'" src="'+shopArt(o.id)+'" alt="" draggable="false">'}
function chooseShopCategory(id){if(!shopCategories.some(([k])=>k===id))return false;shopCategory=id;shopTry=null;return true}
// Ver.1.5.5: approved, full-size fitted sprites with a common 360×480 frame.
// Item IDs, slots, prices, shop thumbnails and saves are unchanged.
const art154=id=>'assets/154/'+id+'.webp?v=1.5.5-r2';
const pic154=(id,cls='')=>'<img class="fit154-part '+cls+'" src="'+art154(id)+'" alt="" draggable="false">';
function wardrobeParts154(w){
 const items=humanItems(w);if(items.length<=1)return [items[0]?.id||'base'];
 const clothes=w.clothes,bag=w.bag,head=w.hat||w.hair,shoes=w.shoes,socks=w.socks;
 const body=clothes||bag||'base',foot=clothes==='princess'?null:shoes||socks;
 const parts=[head||foot?body+'-body-'+(head?1:0)+(foot?1:0):body];
 if(head)parts.push(body+'-head-'+head);
 if(foot)parts.push(body+'-foot-'+foot);
 if(shoes&&socks&&shoes!=='boots'&&clothes!=='princess')parts.push(body+'-socktop-'+socks);
 if(clothes&&bag)parts.push(clothes+'-bag-'+bag);
 return parts
}
function wardrobeAvatar(w){
 const items=humanItems(w),label='こなつちゃん'+(items.length?'：'+items.map(i=>i.label).join('、'):'');
 return '<div class="wardrobe-avatar fit154'+(w.hat?' has-hat':'')+'" role="img" aria-label="'+esc(label)+'">'+wardrobeParts154(w).map(id=>pic154(id)).join('')+'</div>'
}
function petDressing(wardrobe,p=petVariant(),shop=false){
 const adult=p.local>=5,items=petItems(wardrobe),stage=p.local<5?0:p.local<20?1:2,scene=(p.kind==='dog'?4:p.kind==='cat'?7:10)+stage;
 // Shop previews the grown dog even before the egg hatches. The actual pet's growth never changes.
 if(items.length&&(p.kind==='dog'||shop&&!adult)&&(adult||shop)){
 const primary=wardrobe.petWear||wardrobe.petCollar||wardrobe.petToy;
 const parts=[primary];if(wardrobe.petToy&&primary!=='pettoy')parts.push('pet-ball');
 return '<div class="pet-dress-view pet-fit154" role="img" aria-label="'+esc('ペット：'+items.map(i=>i.label).join('、'))+'">'+parts.map(id=>pic154(id)).join('')+'</div>'
 }
 const view=scene<=11?'<img class="pet-art pet-art146" src="'+art146('scene',scene)+'" alt="'+esc(p.name)+'" draggable="false">':atlas(p.cell,'pet-art '+(p.second?'chapter2':''),p.name);
 return '<div class="pet-dress-view">'+view+items.map(o=>'<span class="pet-wear pet-wear-'+o.slot+(adult?'':' waiting')+'" style="--wear-color:'+o.color+'" aria-label="'+esc(o.label)+'">'+productPic(o,'pet-accessory-pic')+'</span>').join('')+'</div>'
}
function stageOpen(g,id){return Number.isInteger(id)&&id>=0&&id<tourStages.length&&(id===0||!!adv().stages[g][id-1])}
function stageAward(g,id,stars){if(!stageOpen(g,id))return 0;const a=adv().stages[g],first=!a[id];a[id]=Math.max(a[id]||0,Math.min(3,Math.max(1,stars)));return first?tourStages[id].bonus:0}
function petState(xp){return xp<5?{cell:4,name:'たまご',next:5,prev:0,msg:'5もん こたえて たまごを かえそう！'}:xp<20?{cell:5,name:'こいぬ',next:20,prev:5,msg:'もっと いっしょに あそぼう！'}:{cell:6,name:'なかよしの いぬ',next:20,prev:0,msg:'りっぱに せいちょうしたよ！'}}
function reviewPool(g){return pool(g).filter(x=>reviewDue(x.k)).sort((a,b)=>(adv().debt[b.k]||0)-(adv().debt[a.k]||0)||(state.learning.schedule[a.k]?.due||0)-(state.learning.schedule[b.k]?.due||0))}
function adventureDeck(g,id){const p=pool(g);return priorityDeck(p,tourStages[id].boss?7:5).slice(0,tourStages[id].boss?7:5).map((o,i)=>makeQuestion(tourStages[id].boss||i%2===0?'battle':'quiz',o,g))}
function reviewDeck(g){const weak=reviewPool(g),rest=shuffle(pool(g).filter(o=>!weak.includes(o)&&!state.learned[o.k])),seen=shuffle(pool(g).filter(o=>!weak.includes(o)&&state.learned[o.k]));return (weak.length?weak:[...rest,...seen]).slice(0,5).map((o,i)=>makeQuestion(i%2?'battle':'quiz',o,g))}
function startExtra(mode,stage=0){
 const g=state.g;if(mode==='adventure'&&!stageOpen(g,stage)){toast('まえの ステージを クリアしよう！');return}
 const deck=mode==='adventure'?adventureDeck(g,stage):reviewDeck(g);if(!deck.length)return;
 pushView('game',()=>{game={mode,g,stage,deck,i:0,correct:0,streak:0,best:0,miss:[],locked:false,hint:false,reward:0,finished:false,petStart:adv().petXP,single:false};saveGame()});playMusic()
}
function afterRound(){
 recordActivity('rounds');
 if(game.mode==='adventure'){const stars=game.best===game.deck.length?3:game.best>=Math.ceil(game.deck.length/2)?2:1;const bonus=stageAward(game.g,game.stage,stars);state.gems+=bonus;game.reward+=bonus;game.stageBonus=bonus}
}
const fbt=(icon,label,nav)=>'<button class="utility feature-btn" data-nav="'+nav+'"><span aria-hidden="true">'+icon+'</span>'+label+'</button>';
function featureNav(){return '<nav class="feature-nav" aria-label="あたらしい あそびば">'+fbt('🏪','おみせ','shop')+fbt('🐾','ペット','pet')+'</nav>'}
function missionReadyCount(){const d=today();return missions.filter(m=>!d.claimed[m.id]&&d[m.id]>=m.goal).length}
function featurePrimary(){const ready=missionReadyCount();return '<button class="mode adventure-primary" data-nav="map"><span class="em" aria-hidden="true">🗺️</span><strong>ぼうけん</strong><span class="desc">つぎの ステージ</span></button><button class="mode mission-primary" data-nav="missions"><span class="em" aria-hidden="true">🎁</span><strong>ミッション</strong><span class="desc">'+(ready?'ごほうび '+ready+'こ！':'きょうの チャレンジ')+'</span>'+(ready?'<span class="mission-badge" aria-label="ごほうび '+ready+'こ">'+ready+'</span>':'')+'</button>'}
function featurePage(title,content,klass=''){return page(title,'<section class="panel extra-panel '+klass+'">'+content+'</section>')}
function atlas(cell,extra='',label=''){return '<div class="atlas atlas-'+cell+' '+extra+'"'+(label?' role="img" aria-label="'+esc(label)+'"':' aria-hidden="true"')+'></div>'}
function dressedArt(kind){
 const w=adv().wardrobe,items=humanItems(w);
 if(kind==='hero'){
  if(items.length)return '<div class="hero-art custom-art">'+wardrobeAvatar(w)+'</div>';
  // Explicit local image (rather than an old versioned atlas background); base artwork is CSS fallback.
  return '<div class="hero-art default-hero"><img class="hero-scenic" src="'+art146('hero')+'" alt="花畑とお城、笑顔のこなつちゃん" draggable="false"></div>';
 }
 return '<div class="battle-girl custom-art">'+wardrobeAvatar(w)+'</div>'
}
function battleArt(){
 const w=adv().wardrobe,items=humanItems(w);
 const boss=game.mode==='adventure'&&tourStages[game.stage]?.boss;
 const enemy=boss?(game.stage===11?3:game.stage===7?2:1):0;
 const foe=boss?tourStages[game.stage].name:'いしの モンスター',terrain=game.mode==='adventure'?(game.stage===8?1:game.stage===9||game.stage===11?2:game.stage===10||game.stage===7?3:0):0;
 const special=game.locked&&game.streak>0&&game.streak%3===0;
 const hp=Math.max(0,game.deck.length-game.correct);
 const sprite=(url,label,cls='')=>'<div class="battle-portrait '+cls+'"><img class="battle-sprite" src="'+url+'" alt="'+esc(label)+'" draggable="false"></div>';
 return '<div class="battle-scene scenic-battle terrain-'+terrain+(special?' special-magic':'')+(game.locked?' magic-hit':'')+(hp===0?' monster-down':'')+'"><div class="battle-hp"><span>'+esc(foe)+'　❤️ '+hp+' / '+game.deck.length+'</span><progress max="'+game.deck.length+'" value="'+hp+'" aria-label="モンスターの たいりょく"></progress></div><div class="battle-stage">'+'<div class="battle-portrait custom-dressed">'+wardrobeAvatar(w)+'</div>'+'<span class="battle-spark" aria-hidden="true">'+(special?'🌈':'✨')+'</span>'+sprite(enemy===3?art150('scene',5):art146('scene',enemy),foe+'の ぜんしん',(game.locked?'hit ':'')+(boss?'boss-foe':'')+(boss&&hp<=Math.ceil(game.deck.length/2)&&hp>0?' boss-phase':''))+'</div></div>';
}
function progressBar(n,total){return '<div class="progress-track"><div class="progress-fill" style="width:'+Math.min(100,Math.max(0,n/Math.max(1,total)*100))+'%"></div></div>'}
let mapChapter=0;
const mapNames=['はなの もり','おしろ','うみ・ゆきやま'];
function nextStage(g){return tourStages.find(s=>!adv().stages[g][s.id]&&stageOpen(g,s.id))}
function nextChapter(g){const s=nextStage(g);return s?Math.floor(s.id/4):2}
function mapInstruction(){const s=nextStage(state.g);return s?'つぎは '+s.name+'！ かんじを クリアして ダイヤを '+s.bonus+'こ もらおう。':'ぜんぶの ステージを クリアしたよ！ すごいね！'}
function renderMap(){
 const g=state.g,st=adv().stages[g],completed=Object.keys(st).length,next=nextStage(g);
 return featurePage('🧭 ぼうけんマップ','<div class="extra-head">'+grades(g,'grade')+'<div class="chapter-nav chapter150">'+mapNames.map((name,i)=>'<button class="action" data-chapter="'+i+'" '+(mapChapter===i?'disabled':'')+'>'+(i+1)+' '+name+'</button>').join('')+'<b>⭐ '+completed+' / '+tourStages.length+'</b></div></div><div class="map-instruction"><strong>'+(next?'⭐ つぎは '+next.name+'！':'🏆 ぜんぶ クリア！')+'</strong>'+(next&&Math.floor(next.id/4)!==mapChapter?'<button class="action" data-action="mapNext">ここへ</button>':'')+'<button class="action" data-action="mapGuide" aria-label="ぼうけんの おとあんない">🔊</button></div><div class="map-scene">'+'<img class="map-art map150" src="'+art150('scene',mapChapter===0?0:mapChapter===1?3:1)+'" alt="ぼうけんマップ">'+'<div class="map-nodes">'+tourStages.slice(mapChapter*4,mapChapter*4+4).map(s=>'<button class="map-node node-'+s.id+(stageOpen(g,s.id)?'':' locked')+(s.id===next?.id?' next-stage':'')+'" data-stage="'+s.id+'" '+(stageOpen(g,s.id)?'':'disabled')+'><span>'+s.icon+' '+(s.boss?'ボス':'ステージ '+(s.id+1))+'</span><strong>'+s.name+'</strong>'+(s.id===next?.id?'<span class="here-marker">📍 いま ここ</span>':'')+'<span class="map-stars">'+(st[s.id]?'★'.repeat(st[s.id])+'☆'.repeat(3-st[s.id]):stageOpen(g,s.id)?'▶ ここから！':'🔒 まえを クリア')+'</span><small class="stage-reward">'+(st[s.id]?'✅ もらったよ':'💎 +'+s.bonus+'こ')+'</small></button>').join('')+'</div></div><p class="extra-note">ステージを クリアして ボスに あおう！</p>','map-panel')
}
let shopCategory='clothes',shopTry=null;
function tryWardrobe(id){const item=itemById[id];if(!item)return false;shopTry=id;return true}
function shopPreview(){const w={...adv().wardrobe},o=itemById[shopTry];if(o){w[o.slot]=o.id;wearRule(w,o)}return w}
function renderShop(){
 const a=adv(),selected=itemById[shopTry],items=outfits.filter(o=>(o.category||o.slot)===shopCategory),preview=shopPreview(),pet=shopCategory==='pet';
 const category='<div class="shop-directory"><div class="shop-heading"><strong>うりばを えらんでね</strong><b>もっている '+a.owned.filter(id=>id!=='base').length+' / '+outfits.length+'</b></div><nav class="shop-categories" aria-label="アイテムの しゅるい">'+shopCategories.map(([id,label])=>'<button class="shop-category '+(id===shopCategory?'selected':'')+'" data-shopcategory="'+id+'" aria-pressed="'+(id===shopCategory)+'">'+productPic(itemById[categoryArt[id]],'category-pic')+'<span>'+label.split(' ').slice(1).join(' ')+'</span></button>').join('')+'</nav></div>';

 const selectedOwn=selected&&a.owned.includes(selected.id),wearing=selected&&a.wardrobe[selected.slot]===selected.id;
 let confirm=selected?'<div class="shop-confirm"><button class="primary" data-shopbuy="'+selected.id+'" '+(wearing||!selectedOwn&&state.gems<selected.cost?'disabled':'')+'>'+(wearing?'きているよ':selectedOwn?'きる':'💎 '+selected.cost+' こうかん')+'</button><button class="action" '+(wearing?'data-shopremove="'+selected.id+'"':'data-shopcancel="1"')+'>'+(wearing?'はずす':'やめる')+'</button></div>':'<div class="shop-confirm"><button class="action" data-outfit="base">ぜんぶ もどす</button></div>';
 return featurePage('🏪 おみせ・きせかえ',category+'<div class="shop-body shop-expanded"><div class="outfit-preview"><div class="avatar-slot">'+(pet?petDressing(preview,petVariant(),true):wardrobeAvatar(preview))+'</div><strong class="shop-caption">'+(selected?esc(selected.label):'すきな ものを えらぼう！')+'</strong><span class="shop-caption-note">'+(selected?(wearing?'きているよ':selectedOwn?'もっているよ':state.gems<selected.cost?'あと 💎 '+(selected.cost-state.gems)+'こ':'しちゃくちゅう'):'タップで しちゃく')+'</span>'+confirm+'</div><div class="shop-items">'+items.map(o=>{const own=a.owned.includes(o.id),equipped=a.wardrobe[o.slot]===o.id;return '<button class="shop-item '+(equipped?'equipped ':'')+(shopTry===o.id?'trying':'')+'" data-shoptry="'+o.id+'" aria-pressed="'+(shopTry===o.id)+'">'+productPic(o)+'<strong>'+o.label+'</strong><span class="item-price">'+(equipped?'✅ きている':own?'もっている':'💎 '+o.cost)+'</span></button>'}).join('')+'</div></div><div class="feature-foot"><p class="extra-note">あつめた ダイヤで こうかん</p><button class="action" data-nav="pet">🐾 ペットへ</button></div>','shop-panel wardrobe-shop')
}
function renderPet(){
 const xp=adv().petXP,p=petVariant(),care=careStatus(p);
 return featurePage('🐾 ペットの おへや','<div class="pet-kinds">'+petKinds.map(k=>'<button class="action '+(p.kind===k.id?'playing':'')+'" data-petkind="'+k.id+'" '+(xp<k.unlock?'disabled':'')+'>'+k.icon+' '+k.name+(xp<k.unlock?' 🔒'+k.unlock:'')+'</button>').join('')+'</div><div class="pet-picture">'+petDressing(adv().wardrobe,p)+'</div><div class="pet-info"><h2>'+p.name+'</h2><p>'+(p.local<20?'あと '+(p.next-p.local)+'もんで せいちょう！':'せいちょう できたよ！')+'</p><div class="progress-line"><span>せいちょう</span>'+progressBar(p.local,p.next)+'<b>'+Math.min(p.local,p.next)+' / '+p.next+'</b></div><p class="extra-note">なかよし '+('♥'.repeat(care.level))+'　けいけん '+xp+'</p></div><div class="actions petcare-actions"><button class="action" data-petcare="feed" '+(p.local<5||!care.left?'disabled':'')+'>🍎 ごはん</button><button class="action" data-petcare="play" '+(p.local<5||!care.left?'disabled':'')+'>🧸 おせわ</button><button class="primary" data-mode="quiz">いっしょに あそぶ</button><button class="action" data-nav="map">🧭 ぼうけん</button><button class="action" data-nav="shop">🏪 おみせ</button></div>','pet-panel')
}
function renderMissions(){
 const d=today(),n=missions.filter(m=>d.claimed[m.id]).length,ready=missionReadyCount();
 const names={correct:'クイズなどで 5もん せいかい',trace:'なぞりがきで 1もじ かく',rounds:'ゲームを 1かい おわらせる'},startMode={correct:'quiz',trace:'trace',rounds:'battle'};
 return featurePage('🚩 きょうの ミッション','<div class="mission-head"><span>🎁 ごほうび '+n+' / 3</span><b>'+(ready?'あと '+ready+'こ もらえるよ！':'すきなものから はじめよう！')+'</b></div><div class="mission-list">'+missions.map(m=>{const claimed=d.claimed[m.id],done=d[m.id]>=m.goal,left=Math.max(0,m.goal-d[m.id]);return '<div class="mission-card '+(claimed?'claimed':done?'mission-ready':'')+'"><div class="mission-label"><strong>'+m.icon+' '+names[m.id]+'</strong><b>'+Math.min(d[m.id],m.goal)+' / '+m.goal+'</b></div>'+progressBar(d[m.id],m.goal)+'<span class="mission-reward">'+(claimed?'✅ クリア！':done?'🎉 できた！':'あと '+left+(m.id==='correct'?'もん':m.id==='trace'?'もじ':'かい'))+'　💎 '+m.bonus+'こ</span>'+ (claimed?'<button class="claim-btn" disabled>もらったよ</button>':done?'<button class="claim-btn claim-ready" data-claim="'+m.id+'">🎁 もらう</button>':'<button class="claim-btn mission-start" data-mode="'+startMode[m.id]+'">▶ はじめる</button>')+'</div>'}).join('')+'</div><div class="learning-links"><button class="action" data-nav="review">📚 ふくしゅう</button><button class="action" data-nav="stroke">✏️ かきじゅん</button><button class="action" data-nav="parent">👨‍👩‍👧 おうちのひと</button></div>','mission-panel')
}
function renderReview(){
 const weak=reviewPool(state.g),visible=weak.slice(0,4);
 return featurePage('📚 ふくしゅう','<div class="extra-head">'+grades(state.g,'grade')+'<span class="extra-note">'+weak.length+'もじ ふくしゅう</span></div><div class="review-main">'+(visible.length?'<p>まちがえた かんじと ふくしゅうの じかんに なった かんじ！</p><div class="review-cards">'+visible.map(o=>'<div class="review-card"><span>'+o.k+'</span><b>'+esc(o.read)+'</b></div>').join('')+'</div>':'<div class="review-empty"><span>🌟</span><strong>きょうの ふくしゅうは ないよ</strong><p>まだ おぼえていない かんじを れんしゅうしよう！</p></div>')+'</div><div class="actions"><button class="primary" data-action="reviewStart">'+(weak.length?'ふくしゅう スタート':'れんしゅう スタート')+'</button><button class="action" data-nav="missions">ミッション</button></div>','review-panel')
}
let strokePage=0;
function strokeList(g){return pool(g).filter(o=>strokes[o.k])}
function renderStroke(){
 const a=strokeList(state.g),size=(window.innerHeight||620)<460?6:12,pages=Math.max(1,Math.ceil(a.length/size));strokePage=Math.max(0,Math.min(strokePage,pages-1));const cells=a.slice(strokePage*size,(strokePage+1)*size);
 return featurePage('✏️ かきじゅん','<div class="extra-head">'+grades(state.g,'grade')+'<span class="extra-note">うごく おてほん '+a.length+'もじ</span></div><div class="stroke-cards">'+(cells.length?cells.map(o=>'<button class="stroke-card" data-stroke="'+o.k+'"><strong>'+o.k+'</strong><span>'+strokes[o.k].length+'かく</span></button>').join(''):'<p>この がくねんの おてほんは まだないよ。ずかんから じゆうに なぞれるよ。</p>')+'</div><div class="dict-pager"><button class="action" data-strokepage="-1" '+(strokePage===0?'disabled':'')+'>まえへ</button><b>'+String(strokePage+1)+' / '+pages+'</b><button class="action" data-strokepage="1" '+(strokePage>=pages-1?'disabled':'')+'>つぎへ</button></div><button class="action" data-nav="dict">📕 440もじの ずかんへ</button>','stroke-panel')
}
function renderParent(){
 const a=adv(),total=state.tries,accuracy=total?Math.round(state.correct/total*100):0;
 const recent=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=dayKey(d),v=a.history[k]||emptyDay();recent.push({label:(d.getMonth()+1)+'/'+d.getDate(),n:v.correct+v.trace})}
 const max=Math.max(1,...recent.map(x=>x.n)),review=kanji.filter(x=>reviewDue(x.k)).length;
 return featurePage('👨‍👩‍👧 おうちのひと','<div class="parent-grid"><div><strong>'+learnedCount()+' / 440</strong><span>正解した漢字</span></div><div><strong>'+accuracy+'%</strong><span>正答率（回答）</span></div><div><strong>'+Object.keys(state.practiced).length+'</strong><span>なぞり練習</span></div><div><strong>'+review+'</strong><span>復習対象</span></div></div><div class="parent-chart"><b>直近7日間の正解・なぞり</b><div class="history-chart">'+recent.map(x=>'<div class="history-col"><span>'+x.n+'</span><div class="history-bar" style="--h:'+x.n/max*100+'%"></div><small>'+x.label+'</small></div>').join('')+'</div></div><div class="parent-grades">'+[1,2,3].map(g=>'<div class="progress-line"><b>'+g+'年</b>'+progressBar(learnedCount(g),count(g))+'<span>'+learnedCount(g)+' / '+count(g)+'</span></div>').join('')+'</div><p class="extra-note">記録はこの端末内のみ。新しい日別記録はVer.1.2.0から。</p><div class="actions"><button class="action" data-nav="review">復習する</button><button class="action" data-nav="stats">全体の記録</button></div>','parent-panel')
}
// Animate the existing verified stroke paths on the canvas; does not count as a completed practice.
let demoFrame=0;
function cancelStrokeDemo(){if(demoFrame)cancelAnimationFrame(demoFrame);demoFrame=0;if(trace)trace.demo=null}
function dismissStrokeDemo(){if(!trace?.demo)return;cancelStrokeDemo();syncTracePractice();drawTrace();traceSpeak(traceInstruction(),true)}
function strokeDuration(path){let length=0;for(let i=1;i<path.length;i++)length+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);return Math.max(950,Math.min(2200,800+length*13))}
function animateStroke(){
 if(!trace?.paths||game?.locked)return;cancelStrokeDemo();const target=trace,begin=performance.now();
 const durations=target.paths.map(p=>Math.max(2100,strokeDuration(p))),pause=550;let announced=-1;
 if(target.active?.length)recordRejected(target.active,'short',target.activeColor);target.active=null;target.pointer=null;target.demo={step:0,partial:0,complete:false};
 const done=$('#traceDone');if(done)done.disabled=true;
 setTraceNote('🌈 おてほんを みよう！ タップで とめる');updateDemoButton();drawTrace();
 function tick(now){
  if(trace!==target||screen!=='game'||!target.demo){demoFrame=0;return}
  let elapsed=Math.max(0,now-begin),i=0;
  while(i<durations.length&&elapsed>=durations[i]+pause){elapsed-=durations[i]+pause;i++}
  if(i===durations.length){traceSpeak('おてほん おしまい。 タップして じぶんで かこう！');target.demo={step:i,partial:1,complete:true};demoFrame=0;setTraceNote('🌈 タップして じぶんで かこう！');drawTrace();return}
  if(announced!==i){announced=i;const guidance=strokeGuidance(i,target.paths);setTraceNote('おてほん '+(i+1)+' / '+target.paths.length+' かくめ');traceSpeak(guidance,true)}
  target.demo={step:i,partial:Math.min(1,elapsed/durations[i]),complete:false};drawTrace();demoFrame=requestAnimationFrame(tick)
 }
 demoFrame=requestAnimationFrame(tick)
}
function partialPath(path,t){if(!path?.length)return [];if(t>=1)return path;const lengths=path.slice(1).map((p,i)=>Math.hypot(p[0]-path[i][0],p[1]-path[i][1]));let remain=lengths.reduce((a,b)=>a+b,0)*Math.max(0,t),out=[path[0]];for(let i=0;i<lengths.length;i++){if(remain>=lengths[i]){out.push(path[i+1]);remain-=lengths[i]}else{const f=lengths[i]?remain/lengths[i]:0;out.push([path[i][0]+(path[i+1][0]-path[i][0])*f,path[i][1]+(path[i+1][1]-path[i][1])*f]);break}}return out}
