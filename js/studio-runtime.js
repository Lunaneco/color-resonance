// The studio iframe runs the real game, with a disposable journey. Normal play reads only the adopted edition.
const GameStudio = (() => {
  const hub = 'https://color-resonance-journey.moonlightnyan.chatgpt.site';
  const mirror = location.pathname.startsWith('/play/');
  const origin = mirror ? location.origin : hub;
  const preview = mirror && parent !== window && new URLSearchParams(location.search).has('studio');
  if (preview) {
    const values = new Map();
    Object.defineProperty(window, 'localStorage', { value: {
      get length() { return values.size; }, key: i => [...values.keys()][i] ?? null,
      getItem: k => values.get(String(k)) ?? null, setItem: (k,v) => values.set(String(k),String(v)),
      removeItem: k => values.delete(String(k)), clear: () => values.clear()
    } });
    localStorage.setItem('cr_vol', '{"bgm":0,"sfx":0}');
  }
  let patch = {}, mapDefaults, style;
  const images = new Map(), pictured = new WeakMap();
  const value = (key, fallback) => patch.settings?.[key] ?? fallback;
  const assetUrl = id => /^[a-f0-9]{64}$/.test(id) ? origin + '/api/studio/image/' + id :
    preview && typeof id === 'string' && id.startsWith('blob:' + location.origin + '/') ? id : null;
  const picture = id => assetUrl(patch.art?.[id] || (/^aria_d[0-3]$/.test(id) && patch.art?.aria));
  function image(id) {
    const url = picture(id);
    if (!url) return null;
    if (!images.has(url)) {
      const im = new Image();
      if (origin !== location.origin) im.crossOrigin = 'anonymous';
      images.set(url, im); im.src = url;
    }
    const im = images.get(url);
    return im.complete && im.naturalWidth ? im : null;
  }
  function syncImg(el) {
    const current = el.getAttribute('src');
    let old = pictured.get(el);
    if (!old || (current !== old.last && current !== old.source)) {
      const m = /(?:assets\/generated\/frames\/([a-z0-9_]+)\/000\.png|assets\/img\/(aria|gran|mari)(?:_front|_side)?\.png)(?:\?|$)/.exec(current || '');
      if (!m) return;
      old = {id:m[1] || m[2],source:current}; pictured.set(el, old);
    }
    old.last = picture(old.id) || old.source;
    if (current !== old.last) el.setAttribute('src', old.last);
  }
  let observer;
  function apply(next) {
    patch = next || {};
    if (!style) { style = document.createElement('style'); document.head.append(style); }
    const s = patch.settings || {};
    const rules = [];
    if (s.mapLabel != null) rules.push('#world .wn-name{font-size:'+s.mapLabel+'px}');
    if (s.routeWidth != null) rules.push('#world .wr{stroke-width:'+s.routeWidth+'px}');
    if (s.textSize != null) rules.push('html:not([data-text-size="large"]) #text{font-size:'+s.textSize+'px}');
    style.textContent = rules.join('\n');
    if (!mapDefaults) mapDefaults = WORLD_NODES.map(n=>[n.x,n.y]);
    WORLD_NODES.forEach((n,i)=>{ const p = patch.nodes?.[n.id]; [n.x,n.y] = p ? [p.x,p.y] : mapDefaults[i]; });
    if (World.isOpen) World.redrawMap();
    if (Object.keys(patch.art || {}).length && !observer) {
      observer = new MutationObserver(records=>{ for (const r of records) {
        if (r.type === 'attributes') syncImg(r.target);
        for (const el of r.addedNodes) if (el.nodeType === 1) {
          if (el.matches('img')) syncImg(el);
          else el.querySelectorAll('img').forEach(syncImg);
        }
      }});
      observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
    }
    if (observer) document.querySelectorAll('img').forEach(syncImg);
    for (const key of images.keys()) if (!Object.values(patch.art || {}).some(id=>assetUrl(id)===key)) images.delete(key);
  }
  const escape = s => s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  function storyLine(chapter,idx,l) {
    const edit = patch.lines?.[chapter + ':' + idx];
    if (!edit || l.t==='cmd' || edit.base !== l.text || edit.originalSpeaker !== (l.who || '')) return l;
    return {...l,t:l.t==='center'?'center':edit.speaker?'say':'narr',who:edit.speaker,text:escape(edit.text)};
  }
  const stage = id => patch.stages?.[id] || {};
  function mapPlan(generate,id) {
    if(!preview) return generate();
    // Compare the same terrain roll and starting positions when switching editions.
    let seed=5381;for(const ch of id)seed=(Math.imul(seed,33)^ch.charCodeAt(0))>>>0;
    const random=Math.random;
    try{Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);return generate();}
    finally{Math.random=random;}
  }
  let ready = Promise.resolve();
  function boot() {
    if (preview || (!mirror && location.hostname !== 'lunaneco.github.io')) return;
    const key = 'cr_studio_edition_v1';
    try { const old = JSON.parse(localStorage.getItem(key)); if(old?.schema===1) apply(old.patch); } catch {}
    ready = fetch(origin+'/api/studio/release',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(3500)})
      .then(r=>{if(!r.ok) throw Error(); return r.json();})
      .then(out=>{if(out.schema===1){apply(out.patch);try{localStorage.setItem(key,JSON.stringify(out));}catch{}}}).catch(()=>{});
  }
  return {preview,boot,apply,mapPlan,value,stage,storyLine,picture,image,get ready(){return ready;}};
})();
