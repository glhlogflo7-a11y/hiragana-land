'use strict';
/* Versioned update coordinator. Export the state machine for deterministic tests. */
const KONATSU_RELEASE='1.5.5-r2';
function createKonatsuUpdate(env){
 const sw=env.sw,release=env.release||KONATSU_RELEASE;
 let registration=null,busy=null,pendingReload=false,activationRequested=null,reloading=false,retryTimer=null,retryCount=0,lastCheck=-Infinity,watched=new WeakSet(),state={status:'idle',percent:0,target:null};
 const validRelease=s=>typeof s==='string'&&/^\d+\.\d+\.\d+-r\d+$/.test(s);
 const set=(status,extra={})=>{state={...state,status,...extra};env.paint?.({...state});};
 const retry=()=>{if(retryTimer!==null||!env.online())return;const ms=Math.min(300000,30000*2**Math.min(retryCount++,4));retryTimer=env.later(()=>{retryTimer=null;check(true)},ms)};
 const stopRetry=()=>{if(retryTimer!==null)env.cancel(retryTimer);retryTimer=null;retryCount=0};
 const canApply=()=>env.safe()&&!reloading;
 const prepare=()=>{try{return env.checkpoint()===true}catch{return false}};
 async function onScreen(){
   if(reloading)return;
   if(pendingReload){
     if(!canApply()){set('ready');return}
     if(!prepare()){set('saveBlocked');return}
     reloading=true;set('applying');env.reload();return;
   }
   const waiting=registration?.waiting;
   if(!waiting)return;
   if(activationRequested===waiting)return;
   const target=await env.workerRelease(waiting);
   if(waiting!==registration?.waiting||reloading||activationRequested===waiting)return;
   if(!validRelease(target)){set('error');retry();return}
   set('ready',{target,percent:100});
   if(!canApply())return;
   if(!prepare()){set('saveBlocked');return}
   activationRequested=waiting;set('applying');
   try{
     waiting.postMessage({type:'ACTIVATE_RELEASE',release:target});
     env.later(()=>{if(activationRequested===waiting){activationRequested=null;if(registration?.waiting===waiting){set('error');retry()}}},15000);
   }catch{activationRequested=null;set('error');retry()}
 }
 async function controllerChanged(){
   activationRequested=null;
   const active=sw?.controller;if(!active)return;
   const target=await env.workerRelease(active);
   if(active!==sw.controller)return;
   if(!validRelease(target)){set('error');retry();return}
   if(target!==release){
     pendingReload=true;set('ready',{target,percent:100});await onScreen();
   }else{
     // Initial installation of this already-displayed release never reloads.
     pendingReload=false;stopRetry();set('current',{target,percent:100});
     try{active.postMessage({type:'PRUNE_OLD',release})}catch{}
   }
 }
 function watch(worker){
   if(!worker||watched.has(worker))return;
   watched.add(worker);
   const stateChange=()=>{
     if(worker.state==='installing')set('downloading',{percent:0});
     else if(worker.state==='installed'){set('ready',{percent:100});env.later(()=>onScreen(),0)}
     else if(worker.state==='redundant'&&activationRequested!==worker&&!registration?.waiting){set('error');retry()}
   };
   worker.addEventListener('statechange',stateChange);stateChange();
 }
 function message(event){
   const d=event.data||{};if(!validRelease(d.release))return;
   if(d.type==='UPDATE_PROGRESS'){
     const percent=d.totalBytes>0?Math.max(0,Math.min(100,Math.round(d.bytes/d.totalBytes*100))):0;
     set('downloading',{target:d.release,percent});
   }else if(d.type==='UPDATE_PREPARED'){set('ready',{target:d.release,percent:100});env.later(()=>onScreen(),0)}
   else if(d.type==='UPDATE_FAILED'){set('error',{target:d.release,reason:typeof d.reason==='string'?d.reason.slice(0,180):''});retry()}
 }
 async function check(force=false){
   if(busy||reloading)return busy;
   if(!force&&env.now()-lastCheck<60000)return;
   if(pendingReload||registration?.waiting){await onScreen();return}
   if(!env.online()){if(!registration?.installing)set('offline');return}
   if(registration?.installing){watch(registration.installing);return}
   lastCheck=env.now();
   busy=(async()=>{
     set('checking',{percent:0});
     try{
       if(!sw){try{await env.latest()}catch{}set('unsupported');return}
       if(!registration){
         registration=await sw.register('./sw.js',{updateViaCache:'none'});
         registration.addEventListener('updatefound',()=>watch(registration.installing));
       }
       if(registration.waiting){await onScreen();return}
       if(registration.installing){watch(registration.installing);return}
       await registration.update();
       if(registration.waiting){await onScreen();return}
       if(registration.installing){watch(registration.installing);return}
       const latest=await env.latest();
       if(!validRelease(latest?.release))throw Error('version unavailable');
       // Recheck after awaiting network: a worker may have installed meanwhile.
       if(registration.waiting){await onScreen();return}
       if(registration.installing){watch(registration.installing);return}
       if(latest.release!==release){
         const active=sw.controller;
         if(active&&await env.workerRelease(active)===latest.release){await controllerChanged();return}
         set('checking',{target:latest.release});retry();return;
       }
       const active=sw.controller||registration.active;
       if(!active||await env.workerRelease(active)!==release){set('error',{target:release});retry();return}
       stopRetry();set('current',{target:release,percent:100});
     }catch{set(env.online()?'error':'offline');retry()}
   })();
   try{await busy}finally{busy=null}
 }
 function offline(){if(!pendingReload&&!registration?.waiting&&!reloading)set('offline')}
 function reconnect(){stopRetry();check(true)}
 function start(){
   if(sw){sw.addEventListener('message',message);sw.addEventListener('controllerchange',controllerChanged);if(sw.controller)controllerChanged()}
   check(true);
 }
 function manualReload(){if(!sw&&canApply()&&prepare()){reloading=true;env.reload()}}
 return {start,check,onScreen,reconnect,offline,manualReload,controllerChanged,message,snapshot:()=>({...state}),isReloading:()=>reloading};
}
if(typeof module!=='undefined')module.exports={createKonatsuUpdate,KONATSU_RELEASE};
if(typeof window!=='undefined'&&typeof document!=='undefined'){
 const statusText={
 idle:['じどうこうしん','最新版を 自動で たしかめるよ。'],
 checking:['こうしんを かくにん中','新しい バージョンが あるか たしかめています。'],
 downloading:['ダウンロード中','ゲームは そのまま あそべるよ。'],
 ready:['こうしん じゅんびOK','ホームに もどったら 安全に こうしんするよ。'],
 applying:['こうしん中','学習きろくを そのままに、こうしんしています。'],
 offline:['オフライン','ネットに つながったら もういちど たしかめるよ。'],
 error:['あとで もういちど','いまの バージョンで あそべるよ。'],
 saveBlocked:['きろくを ほぞんしてね','きろくを ほぞんできないので 更新を 待っています。'],
 current:['最新版','いまの バージョンで あそべるよ！'],
 unsupported:['自動更新 非対応','このブラウザでは 自動更新できません。ページを 開きなおしてね。']
 };
 const shortText={idle:'自動更新',current:'自動更新',checking:'確認中',downloading:'更新中',ready:'更新まち',applying:'切替中',offline:'オフライン',error:'更新待機',saveBlocked:'保存待ち',unsupported:'更新確認'};
 function paint(s){
   const status=statusText[s.status]||statusText.idle;
   const badge=document.querySelector('#update-footer');
   if(badge)badge.textContent=(s.status==='downloading'?'🔄 '+s.percent+'%':'🔄 '+shortText[s.status]);
   const h=document.querySelector('#update-status'),msg=document.querySelector('#update-message'),progress=document.querySelector('#update-progress'),pct=document.querySelector('#update-pct'),manual=document.querySelector('#manual-update');
   if(h)h.textContent=status[0];if(msg)msg.textContent=status[1];
   if(progress){progress.hidden=s.status!=='downloading';progress.value=s.percent}
   if(pct){pct.hidden=s.status!=='downloading';pct.textContent=s.percent+'%'}
   if(manual)manual.hidden=s.status!=='unsupported';
   const version=document.querySelector('#update-version');if(version)version.textContent='Ver.'+KONATSU_RELEASE.split('-')[0]+(s.target&&s.target!==KONATSU_RELEASE?' → '+s.target.split('-')[0]:'');
 }
 function identify(worker){
   return new Promise(resolve=>{
     if(!worker||typeof MessageChannel==='undefined'){resolve(null);return}
     const channel=new MessageChannel();let finished=false;
     const done=value=>{if(finished)return;finished=true;clearTimeout(timer);channel.port1.close();resolve(value)};
     const timer=setTimeout(()=>done(null),5000);
     channel.port1.onmessage=e=>done(e.data?.release||null);
     try{worker.postMessage({type:'GET_RELEASE'},[channel.port2])}catch{done(null)}
   });
 }
 async function latest(){
   const c=new AbortController(),timeout=setTimeout(()=>c.abort(),8000);
   try{const response=await fetch('./version.json?check='+Date.now(),{cache:'no-store',credentials:'same-origin',signal:c.signal});if(!response.ok)throw Error('version');return await response.json()}
   finally{clearTimeout(timeout)}
 }
 const manager=createKonatsuUpdate({
   sw:navigator.serviceWorker,release:KONATSU_RELEASE,online:()=>navigator.onLine!==false,now:()=>Date.now(),later:(fn,ms)=>setTimeout(fn,ms),cancel:id=>clearTimeout(id),
   workerRelease:identify,latest,paint,
   safe:()=>!document.hidden&&(screen==='home'||screen==='update'),
   checkpoint:()=>{
     // All game actions save immediately. Do not overwrite a newer record from another tab.
     if(!storageOK)return false;
     try{const raw=localStorage.getItem(KEY);if(raw===null){save();return storageOK&&localStorage.getItem(KEY)!==null}const saved=JSON.parse(raw);return !!saved&&typeof saved==='object'}catch{return false}
   },
   reload:()=>window.location.reload()
 });
 window.KonatsuUpdate={
   ...manager,paint:()=>paint(manager.snapshot()),
   render:()=>page('🔄 じどうこうしん','<section class="panel update-panel"><div class="update-card" role="status" aria-live="polite"><div class="update-flower">🌸</div><span id="update-version">Ver.1.5.5</span><strong id="update-status">じどうこうしん</strong><p id="update-message">最新版を 自動で たしかめるよ。</p><progress id="update-progress" max="100" value="0" hidden></progress><b id="update-pct" hidden>0%</b></div><div class="update-explain"><p>✅ ゲーム中は 更新しないよ。</p><p>💎 学習きろくは そのまま。</p><p>📶 Wi-Fi・4G・5Gで 更新するよ。</p></div><div class="update-actions"><button class="action" data-action="updateCheck">今すぐ かくにん</button><button class="action" id="manual-update" data-action="updateManual" hidden>ひらきなおす</button><button class="primary" data-nav="home">ホームへ</button></div></section>')
 };
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){manager.onScreen();manager.check(true)}});
 window.addEventListener('online',manager.reconnect);
 window.addEventListener('offline',manager.offline);
 window.addEventListener('pageshow',()=>{manager.onScreen();manager.check(true)});
 document.addEventListener('DOMContentLoaded',()=>{manager.start();setInterval(()=>{if(!document.hidden)manager.check()},60000)});
}
