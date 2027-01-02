/* Display safeguard. No device identification, permissions, networking or storage. */
(() => {
  'use strict';
  const root=document.documentElement, q=(s,p=document)=>p.querySelector(s);
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  let pending=false, busy=false;
  function fontScale(){
    const probe=document.createElement('span');
    const sample='MMMMMMMMMMMM';
    probe.textContent=sample;
    probe.setAttribute('aria-hidden','true');
    probe.style.cssText='position:fixed;top:0;left:0;display:inline-block;width:max-content;white-space:nowrap;visibility:hidden;pointer-events:none;font-family:monospace;font-weight:400;font-style:normal;font-size:calc(20px * var(--platform-font-scale,1));line-height:1;letter-spacing:0;margin:0;padding:0;border:0;';
    document.body.append(probe);
    const actual=probe.getBoundingClientRect().width;
    probe.remove();
    let base=sample.length*12;
    try{const c=document.createElement('canvas').getContext('2d');if(c){c.font='20px monospace';const n=c.measureText(sample).width;if(n>0)base=n}}catch{}
    return clamp(actual>0&&base>0?actual/base:1,1,5);
  }
  function bounds(el){return el.getBoundingClientRect()}
  function visible(el){const r=bounds(el);return r.width>0&&r.height>0&&getComputedStyle(el).display!=='none'}
  function overlap(a,b,margin=2){return Math.min(a.right,b.right)-Math.max(a.left,b.left)>margin&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>margin}
  function inside(child,parent,t=3){return child.left>=parent.left-t&&child.right<=parent.right+t&&child.top>=parent.top-t&&child.bottom<=parent.bottom+t}
  function issues(){
    const app=q('#app');if(!app)return [];
    const vw=document.documentElement.clientWidth||window.innerWidth, vh=window.innerHeight;
    const viewport={left:0,top:0,right:vw,bottom:vh};
    const errors=[];
    for(const el of app.querySelectorAll('button,input,.footer,.hero-title,.hero-speech,.screen-title,.grade-top,.game-hud,.question-display,.prompt,.big-kanji,.pieces,.feedback,.trace-wrap,.dict-pager,.stat-card,.settings-row,.info-row,.feature-nav,.extra-panel,.mission-card,.mission-label,.map-node,.outfit-preview,.shop-item,.pet-info,.review-card,.stroke-card,.parent-grid,.parent-chart,.learning-links,.lesson-block,.sound-level,.title-card,.restore-confirm')){
      if(!visible(el))continue;
      if(!inside(bounds(el),viewport,3))errors.push('viewport:'+el.className);
      if(el.matches('button,input,.hero-title,.hero-speech,.footer')&&(el.scrollWidth>el.clientWidth+3||el.scrollHeight>el.clientHeight+3))errors.push('clip:'+el.className);
    }
    // Layout groups whose children must never overlap (excluding decorative battle art).
    for(const p of app.querySelectorAll('.topbar,.brand,.top-actions,.battle-scene,.battle-stage,.battle-hp,.play-side,.grade-top,.play-panel,.question-display,.dict-panel,.stats-panel,.settings-panel,.info-panel,.result,.actions,.modes,.lower,.feature-nav,.extra-panel,.extra-head,.mission-list,.mission-card,.learning-links,.shop-body,.shop-items,.shop-categories,.outfit-preview,.map-nodes,.review-cards,.stroke-cards,.parent-grid,.parent-grades,.lesson-panel,.music-list,.sound-levels,.title-grid,.pet-kinds,.chapter-nav')){
      const nodes=[...p.children].filter(e=>!e.matches(".praise-burst")&&visible(e));
      for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++)if(overlap(bounds(nodes[i]),bounds(nodes[j])))errors.push('overlap:'+nodes[i].className+'/'+nodes[j].className);
      if(p.matches('.question-display,.modes,.grade-top,.actions,.battle-stage,.battle-hp'))for(const n of nodes)if(!inside(bounds(n),bounds(p),4))errors.push('parent:'+n.className);
    }
    const brand=q('.smallbrand',app),actions=q('.top-actions',app);
    if(brand&&actions&&visible(brand)&&visible(actions)){
      const range=document.createRange();range.selectNodeContents(brand);if(overlap(range.getBoundingClientRect(),bounds(actions)))errors.push('brand text');
    }
    const title=q('.hero-title',app),speech=q('.hero-speech',app);
    if(title&&speech&&visible(title)&&visible(speech)&&overlap(bounds(title),bounds(speech)))errors.push('hero title');
    const canvas=q('.trace-wrap',app);
    if(canvas&&visible(canvas)&&bounds(canvas).width<105)errors.push('trace too small');
    return errors;
  }
  function adapt(){
    if(busy||!q('#app')?.firstElementChild)return;
    busy=true;
    try{
      root.classList.remove('layout-flow');
      const scale=fontScale();
      let initial=scale>1.08?1/scale:1;
      initial=clamp(initial,.2,1);
      root.style.setProperty('--font-compensation',String(initial));
      let problems=issues();
      // Only compact further if actual rendered geometry still collides.
      for(const multiplier of [.9,.79,.69,.58]){
        if(!problems.length)break;
        root.style.setProperty('--font-compensation',String(Math.max(.16,initial*multiplier)));
        problems=issues();
      }
      if(problems.length){
        // Avoid unreadably small fonts: reclaim full layout height instead.
        root.style.setProperty('--font-compensation',String(initial));
        root.classList.add('layout-flow');
      }
      root.dataset.fitIssues=problems.join('|');
      root.dataset.fontScale=scale.toFixed(2);
      root.dataset.fitMode=root.classList.contains('layout-flow')?'flow':'compact';
    }finally{busy=false}
    window.dispatchEvent(new Event('konatsufit'));
  }
  function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;adapt()})}
  window.KonatsuFit={adapt,schedule};
  window.addEventListener('resize',schedule);
  window.addEventListener('orientationchange',schedule);
  window.addEventListener('pageshow',schedule);
  window.visualViewport?.addEventListener('resize',schedule);
  document.fonts?.ready.then(schedule).catch(()=>{});
})();
