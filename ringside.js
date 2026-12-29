/* Match discovery, photo essays and profile context. Progress stays in this browser. */
(()=>{
  'use strict';
  const app=document.querySelector('#app'),u=editionSupplement.update;
  const data=ra26Index(),editions=new Map(EVENT_EDITIONS.map(e=>[e.id,e]));
  const get=k=>{try{return localStorage.getItem('ring.reader.'+k)}catch{return null}};
  const put=(k,v)=>{try{localStorage.setItem('ring.reader.'+k,v)}catch{}};
  const readSet=k=>{try{return new Set(JSON.parse(get(k)||'[]'))}catch{return new Set()}};
  const seen=readSet('watched');
  let hide=get('hide')==='1',full=get('full')==='1',limit=Number(get('limit'))||30;
  const chosen=new Set(),latest=new Set([...Object.keys(u.events),...Object.keys(u.results),...Object.keys(u.shared),...(u.recentEvents||[]).map(e=>e.id)]);
  const press=b=>b?'true':'false';
  const selected=b=>b?' checked':'';
  const name=e=>e.editionTitle||eventSeries(e.series).name+' '+e.year;
  const pretty=d=>d&&d.length===10?new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',year:'numeric',day:'numeric'}):d||'';
  const path=(k,id)=>'#/'+k+'/'+encodeURIComponent(id);
  const norm=s=>normalizeWrestlerQuery(String(s||''));
  const splitName=s=>norm(s).replace(/[^a-z0-9]/g,'');
  const cleaned=n=>n.replace(/\s*\((?:c|with .*?)\)/gi,'').trim();
  const ico=k=>'<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+({
    shuffle:'M3 5h2c6 0 7 14 13 14h3m-3-3 3 3-3 3M3 19h2c2 0 3-1 5-4m4-6c2-3 3-4 5-4h2m-3-3 3 3-3 3',
    compare:'M3 6h17l-4-4m4 16H3l4 4M20 6l-4 4M3 18l4-4',time:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 7v5l4 2',
    prev:'M20 12H4m7-7-7 7 7 7',next:'M4 12h16m-7-7 7 7-7 7',close:'M5 5l14 14M5 19 19 5',
    play:'M7 4v16l13-8z',check:'M5 12l5 5 10-11',external:'M7 17 18 6M8 6h10v10',zoom:'M3 9V3h6M15 3h6v6M3 15v6h6m6 0h6v-6'
  })[k]+'"/></svg>';
  const badge='<small class="rs-updated">Recently updated</small>';
  const switcher=(id,label,val)=>`<label class="rs-toggle"><input type="checkbox" data-rs-setting="${id}"${selected(val)}><i></i>${label}</label>`;
  const go=(url,label,cls='')=>`<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${ico('external')}</a>`;
  const normalImage=(src,alt='',priority=false)=>`<img data-rs-img src="${esc(src)}" alt="${esc(alt)}" referrerpolicy="no-referrer" decoding="async" ${priority?'fetchpriority="high"':'loading="lazy"'}>`;
  const fresh=v=>!v?.expiresAt||(Number.isFinite(Date.parse(v.expiresAt))&&Date.now()<Date.parse(v.expiresAt));
  const fullOption=v=>fresh(v)&&v?.kind==='Full match'&&!/chapter/i.test(v.sourceFormat||'')&&!Number(v.start||v.startSeconds)&&!/[?&](?:t|start|end)=\d*[1-9]/i.test(v.url||v.source||v.sourceUrl||'');
  window.ringFullOption=fullOption;
  const resolved=e=>editions.get(e?.sharedCard)||e;
  const hasCards=e=>!!e&&!!(resolved(e)?.cards?.length||editionSupplement.archive[e?.id]||eventComputedCards(resolved(e)).length);
  const display=e=>!hide||hasCards(e);
  window.ringVisible=display;
  window.ringFullOnly=full;
  const names=new Map(),primary=new Map();
  function remember(map,n,id){
    const s=splitName(n);if(!s)return;
    if(map.has(s)&&map.get(s)!==id)map.set(s,null);else map.set(s,id);
  }
  for(const w of W){
    remember(primary,w.name,w.id);
    for(const n of [...(WRESTLER_ALIASES[w.id]||[]),...(WRESTLER_IDENTITIES[w.id]?.ring||[])])remember(names,n,w.id);
  }
  const identify=n=>{
    const s=splitName(cleaned(n));
    return primary.has(s)?primary.get(s):names.get(s)||null;
  };
  // Exact YouTube cut -> publisher runtime in seconds, measured independently of bell time.
  const recordingSeconds=new Map([["-67SR_HJ0ps",1171],["-_ZhHD_-LkI",627],["1GaWQb5qoyY",1870],["2YU_NiEJjSM",947],["2cbfiA1ijBg",836],["51C6NlM0kBk",2611],["5LINahtlEA4",1158],["6Cx2n5v981U",2089],["6vjQ-nWWUQc",1299],["7W63y_mCcg0",758],["7chbI3iiY-4",1076],["8nqAqO4owCU",1269],["9Xh5dURE8Ik",2084],["B8orvTiJheI",1222],["DoNFKnfdiP8",1572],["FOyhduoACls",1028],["MEOMSxe9DsQ",1880],["NU_AYyQXnag",1277],["NWEOsf6YKxo",1315],["NmD2ZKTl9AY",1278],["Q6T77WqENQk",944],["ROGYivpHpFo",975],["RhbtrpuEB7w",1567],["T0zpLo0ugKU",990],["XqY2fRy12ss",1308],["ZB6_nxlrAQo",1364],["cHBcWIDOLwY",642],["ddjDSryU7UQ",1245],["fzqK0etdrEQ",823],["jSjXjlnyY4U",1371],["jhK5yvRI5RM",1290],["nFbp-V3-E5Y",1140],["oB0qYhaOV_M",1572],["qri_u0yhkoU",802],["rCVj8Vn8bGA",1998],["w8NvGkiWFjU",445],["yx1DEshmekE",1678]]);
  const runtimeLabel=n=>n>=3600?Math.floor(n/3600)+':'+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0'):Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  const fits=(seconds,minutes)=>Number.isInteger(seconds)&&seconds>0&&seconds<=minutes*60;
  const idYT=url=>url?.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|watch\?(?:[^#]*?&)?v=))([\w-]{11})/)?.[1]||'';
  const byKey=new Map(),byRoute=new Map(),byVideo=new Map(),byEvent=new Map();
  const fallback=window.ringPublisherMatches||[],listed=window.ringPublisherLinks||new Map();
  function add(v,r){
    if(!fullOption(v)||Number(r?.c.startSeconds))return;
    const url=v.url||v.sourceUrl||v.source||(v.yt?ra96Original(v,0):'');
    if(!/^https:\/\//.test(url))return;
    const yt=idYT(url),k=yt||url;
    let a=byKey.get(k);
    if(!a){
      a={k,url,yt,title:v.title||r?.c.title,event:v.event||(r?name(r.e):''),publisher:v.publisher||v.p,
        p:v.p||(r?eventSeries(r.e.series).p:''),profiles:new Set(),routes:[],ids:[],seconds:recordingSeconds.get(yt)||0,expiresAt:v.expiresAt||'',playbackVerified:false};
      byKey.set(k,a);
    }
    // Only publisher recording metadata, never the match's bell-to-bell result duration.
    if(Number.isInteger(v.runtimeSeconds)&&v.runtimeSeconds>0)a.seconds=Math.max(a.seconds,v.runtimeSeconds);
    if(v.playbackVerified===true)a.playbackVerified=true;
    if(v.id){
      byVideo.set(v.id,a);
      if(ra92Video(v.id)&&!a.ids.includes(v.id))a.ids.push(v.id);
    }
    for(const n of v.w||[]){const wid=identify(n);if(wid)a.profiles.add(wid)}
    if(r&&!a.routes.includes(r)){
      if(!byRoute.has(r.href))byRoute.set(r.href,new Set());
      byRoute.get(r.href).add(a);a.routes.push(r);
      for(const id of r.p.w)a.profiles.add(id);
      if(!byEvent.has(r.e.id))byEvent.set(r.e.id,new Set());
      byEvent.get(r.e.id).add(a);
      if(!a.event)a.event=name(r.e);
    }
  }
  const direct=new Map();
  for(const v of MATCHES)if(ra92Video(v.id)&&fullOption(v)){
    add(v);
    if(v.event)direct.set(slug(v.event)+'|'+slug(v.title),v);
  }
  for(const v of fallback)add(v,data.matches.get(v.route));
  for(const [h,r] of data.matches){
    const v=BYVIDEO[r.c.videoId]||direct.get(slug(eventSeries(r.e.series).name+' '+r.e.year)+'|'+slug(r.c.title));
    if(v&&ra92Video(v.id))add(v,r);
    for(const link of listed.get(h)?.links||[])add(link,r);
    const manual=ra24Index.get(JSON.stringify([r.e.id,r.c.title,String(r.c.night||'')]));
    if(manual&&eventComputedCards(r.e).filter(c=>c.title===r.c.title&&String(c.night||'')===String(r.c.night||'')).length===1){
      for(const link of manual)add(link,r);
    }
  }
  const films=[...byKey.values()];
  const allowed=a=>a&&fresh(a)&&!ra97Safe&&!a.routes.some(r=>ra29Lock(r));
  const watched=a=>a.ids.some(ra92Watched)||a.routes.some(r=>eventFinished(r.e,r.i)||ra29Get(r.href,'watched'))||(!a.ids.length&&!a.routes.length&&seen.has(a.k));
  function mark(a){
    const done=!watched(a);
    if(a.ids.length)for(const id of a.ids)ra92Set(id,done);
    for(const r of a.routes){
      ra29Set(r.href,'watched',done);
      if(eventFinished(r.e,r.i)!==done)toggleEventFinished(r.e.id,r.i);
    }
    if(!a.ids.length&&!a.routes.length){
      done?seen.add(a.k):seen.delete(a.k);put('watched',JSON.stringify([...seen]));
    }
  }
  const oldOptions=ra24Options;
  ra24Options=function(...args){
    const options=oldOptions(...args);
    return full?options.filter(fullOption):options.filter(fresh);
  };
  const findRoute=h=>[...(byRoute.get(h)||[])].find(fresh);
  const hasFull=r=>!!findRoute(r.href);
  const eventHasFull=id=>[...(byEvent.get(id)||[])].some(fresh);
  const eventAllowed=e=>!!e&&display(e)&&(!full||eventHasFull(resolved(e).id));
  window.ringVisible=eventAllowed;
  window.ringSearch=r=>{
    if(r.kind==='Event editions')return eventAllowed(editions.get(r.id));
    if(r.kind==='Event series')return eventYears(r.id).some(eventAllowed);
    if(full&&r.kind==='Recordings')return !!byVideo.get(r.id)&&fresh(byVideo.get(r.id));
    if(full&&r.kind==='Historical matches')return !!findRoute(r.id);
    return true;
  };
  const listPick=e=>[...eventYears(e)].reverse().find(eventAllowed);
  const originalEdition=editionFor;
  editionFor=function(id,year){
    const e=originalEdition(id,year);
    if(e&&(!year||year==='overview')&&!eventAllowed(e))return resolved(listPick(id))||e;
    return e;
  };
  function play(a){
    if(!allowed(a))return;
    if(a.ids.length)openVideo(a.ids[0]);
    else window.open(a.url,'_blank','noopener,noreferrer');
  }
  function random(){
    let pool=films.filter(a=>allowed(a)&&!watched(a));
    if(!pool.length){show('Random match','<p>Every eligible full match is marked watched.</p>');return}
    if(pool.every(a=>chosen.has(a.k)))chosen.clear();
    pool=pool.filter(a=>!chosen.has(a.k));
    const a=pool[Math.floor(Math.random()*pool.length)];
    chosen.add(a.k);play(a);
  }

  const dialog=document.createElement('dialog');
  dialog.className='rs rs-dialog';
  dialog.setAttribute('aria-labelledby','rs-heading');
  document.body.append(dialog);
  const show=(title,html)=>{
    dialog.innerHTML=`<header><h2 id="rs-heading">${esc(title)}</h2><button data-rs="close" aria-label="Close window">${ico('close')}</button></header><div class="rs-scroll">${html}</div>`;
    if(!dialog.open)dialog.showModal();
    dialog.querySelector('.rs-scroll').scrollTop=0;
  };
  dialog.addEventListener('click',ev=>{if(ev.target===dialog||ev.target.closest('a[href^="#/"]'))dialog.close()});
  window.addEventListener('hashchange',()=>dialog.close());
  const rsNav=()=>`<nav aria-label="Match tools" class="rs rs-tools">
    <button data-rs="random" title="Play an unwatched full match">${ico('shuffle')}Random<span> match</span></button>
    <button data-rs="tonight">${ico('time')}Watch tonight</button>
    <button data-rs="compare">${ico('compare')}Compare<span> wrestlers</span></button>
    ${switcher('full','Full matches only',full)}</nav>`;

  function tile(a){
    const r=a.routes[0],done=watched(a),src=a.yt?'https://i.ytimg.com/vi/'+a.yt+'/hqdefault.jpg':'';
    const i=films.indexOf(a);
    return `<article class="rs-tile">
      <button class="rs-shot" data-rs="play" data-item="${i}" aria-label="Watch ${esc(a.title)}">
        <span>${esc(a.p)}</span>${src?normalImage(src):''}<i>${ico('play')}</i>${a.seconds?'<b>'+esc(runtimeLabel(a.seconds))+'</b>':''}
      </button>
      <div class="rs-byline">${esc([a.p,a.event].filter(Boolean).join(' · '))}</div>
      <h3>${r?'<a href="'+esc(r.href)+'">'+esc(a.title)+'</a>':'<button data-rs="play" data-item="'+i+'">'+esc(a.title)+'</button>'}</h3>
      <button class="rs-mark" data-rs="watched" data-item="${i}" aria-pressed="${press(done)}">${ico('check')}${done?'Watched':'Mark watched'}</button>
    </article>`;
  }
  const grid=a=>`<div class="rs-tiles">${a.map(tile).join('')}</div>`;
  function tonight(){
    const pool=films.filter(a=>allowed(a)&&fits(a.seconds,limit))
      .sort((a,b)=>Number(watched(a))-Number(watched(b))||b.seconds-a.seconds);
    show('Watch tonight',`<div class="rs-choices" role="group" aria-label="Available time">
      ${[15,30,60].map(n=>`<button data-rs="budget" data-item="${n}" aria-pressed="${press(limit===n)}">${n} min</button>`).join('')}
      </div><p>${pool.length} publisher-listed full matches up to ${limit} minutes, unwatched first. Times are publisher-listed recording lengths, including any entrances. Availability and playback may vary. Recordings without a known runtime are not shown here.</p>
      ${pool.length?grid(pool):'<p>No full-match recordings with a known runtime fit this limit.</p>'}`);
    dialog.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  function catalogue(){
    app.innerHTML=`<section class="rs rs-catalog"><div class="rs-head"><h1>Full matches</h1><span data-total></span></div>
     <div class="rs-options"><input type="search" id="rs-query" aria-label="Search full matches" placeholder="Wrestler, event or year" value="${esc(state.query||'')}">
     <select id="rs-promo" aria-label="Promotion"><option value="">All promotions</option>${[...new Set(films.filter(allowed).map(a=>a.p))].sort().map(p=>'<option>'+esc(p)+'</option>').join('')}</select>
     <label><input type="checkbox" id="rs-unseen"> Unwatched</label></div><div id="rs-results"></div></section>`;
    let n=24;
    function redraw(append){
      n=append===true?n+24:24;
      const tokens=norm(app.querySelector('#rs-query').value).split(' '),p=app.querySelector('#rs-promo').value;
      const pool=films.filter(a=>allowed(a)&&(!app.querySelector('#rs-unseen').checked||!watched(a))&&(!p||p===a.p)&&
        tokens.every(t=>norm([a.title,a.event,a.p,...[...a.profiles].flatMap(k=>[WBY[k]?.name,...(WRESTLER_ALIASES[k]||[])])].join(' ')).includes(t)));
      app.querySelector('[data-total]').textContent=pool.length+' recordings';
      app.querySelector('#rs-results').innerHTML=pool.length?grid(pool.slice(0,n))+(pool.length>n?'<button class="rs-more" id="rs-load">Show more matches</button>':''):'<p>No recordings match your filters.</p>';
    }
    app.querySelector('.rs-options').addEventListener('input',redraw);
    app.querySelector('.rs-catalog').addEventListener('click',e=>{if(e.target.closest('#rs-load'))redraw(true);if(e.target.closest('.rs-mark')&&app.querySelector('#rs-unseen').checked)setTimeout(()=>redraw(),0)});
    redraw();
  }

  // Split explicit sides before normalizing aliases. Two people in the same list
  // of entrants are not evidence that they faced each other.
  const oppositions=new Map();
  const allNames=new Set();
  for(const r of data.matches.values()){
    const sides=r.c.entrants||r.c.title.split(/\s+vs\.?\s+/i);
    if(sides.length<2)continue;
    const groups=sides.map(s=>{
      const exact=identify(s);
      if(exact)return new Set([exact]);
      const nested=s.replace(/\s*\((?:with |w\/)[^)]*\)/gi,'');
      return new Set(nested.split(/[,()&]|\s+and\s+/i).map(identify).filter(Boolean));
    });
    if(groups.filter(g=>g.size).length<2)continue;
    const index=new Map();
    for(const [i,g] of groups.entries())for(const id of g)index.set(id,index.has(id)?-1:i);
    for(const [id,side] of index){
      if(side===-1||!WBY[id])continue;
      allNames.add(WBY[id].name);
      if(!oppositions.has(id))oppositions.set(id,[]);
      oppositions.get(id).push({r,index,side});
    }
  }
  function against(a,b){
    return (oppositions.get(a)||[]).filter(({index,side,r})=>index.has(b)&&index.get(b)>=0&&index.get(b)!==side&&!ra29Lock(r)&&(!full||hasFull(r)))
      .map(x=>x.r).sort((x,y)=>dateOf(y).localeCompare(dateOf(x)));
  }
  const dateOf=r=>r.c.matchDate||r.e.date||String(r.e.year);
  function entry(r,detail='',media=true){
    const a=findRoute(r.href);
    const link=media&&!a&&r.c.clip&&!full?go(r.c.clip,'Highlights','rs-open'):'';
    return `<li><a class="rs-event" href="${esc(ra22EventHref(r.e))}">${esc(name(r.e))}<time>${esc(pretty(dateOf(r)))}</time></a>
      <a class="rs-name" href="${esc(r.href)}">${esc(r.c.title)}<small>${esc([detail||r.c.championship||r.c.type,r.c.duration||r.result?.duration].filter(Boolean).join(' · '))}</small></a>
      ${a&&allowed(a)?`<button class="rs-open" data-rs="play" data-item="${films.indexOf(a)}">${ico('play')}Full match</button>`:link||'<a class="rs-open" href="'+esc(r.href)+'">Match details '+ico('next')+'</a>'}</li>`;
  }
  const recordList=records=>'<ul class="rs-list">'+records.map(r=>entry(r)).join('')+'</ul>';
  function pairResult(a,b){
    const target=dialog.querySelector('#rs-comparison');
    if(!a||!b||a===b){
      target.innerHTML='<p>Choose two different wrestlers from the archive.</p>';return;
    }
    const rows=against(a,b);
    const corner=id=>`<a href="${path('wrestler',id)}"><span>${esc(WBY[id].initials||'')}${raPhotoNode(id,'','rs-face')}</span>${esc(WBY[id].name)}</a>`;
    const singles=rows.filter(r=>r.c.title.split(/\s+vs\.?\s+/i).length===2&&r.c.title.split(/\s+vs\.?\s+/i).every(n=>[a,b].includes(identify(n))));
    const results=singles.filter(r=>r.result&&!ra23Hidden.has(ra23Key(r.e,r.c,r.i))&&[a,b].includes(identify(r.result.winner||'')));
    const aw=results.filter(r=>identify(r.result.winner)===a).length;
    target.innerHTML=`<div class="rs-duel">${corner(a)}<div><strong>${rows.length}</strong><small>${full?'full matches':'meetings'}</small></div>${corner(b)}</div>
      <p>${rows.length?singles.length+' singles · '+(rows.length-singles.length)+' team or multi-person · '+rows.filter(hasFull).length+' with full video':'No opposing sides found'+(full?' with full matches only on':'')+'.'}</p>
      ${results.length?`<details><summary>Show singles results (${results.length} decisive matches)</summary><p>${esc(WBY[a].name)} ${aw} – ${results.length-aw} ${esc(WBY[b].name)}</p></details>`:''}
      ${recordList(rows)}<p>Only documented opponents count. The archive may be missing meetings.</p>`;
  }
  function compare(id){
    const a=WBY[id]?id:'john-cena',b=a==='randy-orton'?'john-cena':a==='john-cena'?'randy-orton':'';
    const input=(key,label,id)=>`<label>${label}<input id="${key}" list="rs-names" autocomplete="off" value="${esc(WBY[id]?.name||'')}" placeholder="Search by ring name"></label>`;
    show('Head to head',`<form class="rs-pair">${input('rs-a','Wrestler',a)}${input('rs-b','Opponent',b)}
      <button class="rs-solid" type="submit">Compare</button></form>
      <datalist id="rs-names">${[...allNames].sort().map(n=>'<option value="'+esc(n)+'"></option>').join('')}</datalist>
      <div id="rs-comparison" aria-live="polite"></div>`);
    const form=dialog.querySelector('form');
    const analyze=()=>pairResult(identify(form.querySelector('#rs-a').value),identify(form.querySelector('#rs-b').value));
    form.onsubmit=e=>{e.preventDefault();analyze()};
    form.onchange=analyze;
    for(const field of form.querySelectorAll('input'))field.onfocus=()=>field.select();
    if(b)analyze();else form.querySelector('#rs-b').focus();
  }
  const recency=()=>new Date().getTime()<Date.UTC(2027,0,15);

  function picksFor(id){
    const rows=(data.people.get(id)||[]).filter(r=>!ra29Lock(r)&&(!full||hasFull(r)));
    const rank=r=>(hasFull(r)?100:r.c.clip||r.c.videoId?45:0)+(r.t?15:0)+(r.reign?10:0)+(r.result?4:0)+(r.c.duration?1:0);
    const seen=new Set(),picks=[];
    for(const r of rows.slice().sort((a,b)=>rank(b)-rank(a)||dateOf(b).localeCompare(dateOf(a)))){
      const other=r.p.w.filter(x=>x!==id).sort().join('|')||r.c.title;
      if(seen.has(other)||picks.some(p=>p.e.id===r.e.id))continue;
      seen.add(other);picks.push(r);
      if(picks.length===3)break;
    }
    return picks;
  }
  function profile(){
    const id=state.slug,tabs=app.querySelector('.tabs'),w=WBY[id];
    if(!w||!tabs)return;
    const rows=(data.people.get(id)||[]).filter(r=>!ra29Lock(r)).sort((a,b)=>dateOf(a).localeCompare(dateOf(b)));
    const work=rows.filter(r=>!full||hasFull(r)),actions=`<button data-rs="compare" data-wid="${esc(id)}">${ico('compare')}Compare</button>`;
    const photo=u.photos[id];
    const changed=photo||u.bios[id]||rows.some(r=>latest.has(r.e.id));
    const showBio=state.tab==='overview'&&u.bios[id]&&!(data.people.get(id)||[]).some(ra29Lock);
    if(showBio){
      const hero=app.querySelector('.profile-content');
      if(hero){
        const bio=document.createElement('p');
        bio.className='rs-bio';
        bio.textContent=u.bios[id];
        const intro=hero.querySelector(':scope > p:not(.profile-subhead,.enc-profile-fact)');
        if(intro)intro.replaceWith(bio);
        else hero.querySelector('h1')?.after(bio);
      }
    }
    const old=app.querySelector('.ra-rec');
    tabs.insertAdjacentHTML('beforebegin',`<div class="rs rs-profilebar">${recency()&&changed?badge:''}${actions}
      ${photo&&raPhoto(id)===photo[0]?go(photo[1],photo[2]+' photo'):''}
      ${showBio?(u.bioSources?.[id]||[]).map(([url,label],i)=>go(url,label+' bio source '+(i+1),'rs-bio-source')).join(''):''}</div>`);
    if(!['overview','watch','career'].includes(state.tab))return;
    const filmsHere=films.filter(a=>allowed(a)&&a.profiles.has(id)).sort((a,b)=>Number(watched(a))-Number(watched(b)));
    if(state.tab==='watch'&&full){
      tabs.insertAdjacentHTML('afterend',`<section class="rs rs-box"><h2>Full matches</h2>${filmsHere.length?grid(filmsHere):'<p>No full matches linked yet.</p>'}</section>`);
      return;
    }
    const html=[];
    if(state.tab==='overview'){
      const picks=picksFor(id);
      const oldRoutes=new Set([...old?.querySelectorAll('a[href^="#/match/"]')||[]].map(n=>n.getAttribute('href')));
      const choices=picks.filter(x=>!oldRoutes.has(x.href)||full);
      if(choices.length){
        const title=old&&!full?'More from the archive':'Recommended matches';
        html.push(`<section class="rs-box"><h2>${title}</h2><p>Archive picks, with full videos and title matches first.</p>${recordList(choices)}</section>`);
      }
      if(filmsHere.length&&!choices.some(hasFull))html.push(`<section class="rs-box"><h2>Watch ${esc(w.name)}</h2>${grid(filmsHere.slice(0,3))}</section>`);
    }
    if(work.length){
      const promos=new Map();
      for(const r of work){
        const k=eventSeries(r.e.series).p;
        if(!promos.has(k))promos.set(k,[]);
        promos.get(k).push(r);
      }
      // Anchor career notes to dated appearances, without presenting archive boundaries as a debut/retirement.
      const changes=work.filter(r=>r.reign?.kind==='start'&&r.result?.winner&&
        r.result.winner.split(/\s+and\s+| & /).some(n=>identify(n)===id)&&!ra23Hidden.has(ra23Key(r.e,r.c,r.i)));
      const timeline=new Map();
      const put=(r,what)=>{if(r)timeline.set(r,what)};
      for(const [p,list] of [...promos].slice(0,4))put(list[0],p+' · First match indexed');
      put(work.at(-1),'Latest match indexed');
      for(const r of [...changes.slice(0,1),...changes.slice(-2)])put(r,r.t.title.name+' · Title win');
      const events=[...timeline.keys()].sort((a,b)=>dateOf(a).localeCompare(dateOf(b)));
      const first=work[0].e.year,last=work.at(-1).e.year;
      const names=[...new Set(work.flatMap(r=>r.c.title.split(/\s+vs\.?\s+| & | and |[,()]/i).map(cleaned).filter(n=>n&&identify(n)===id&&splitName(w.name)!==splitName(n))))].slice(0,4);
      const intro=`${work.length} ${full?'full ':''}${work.length===1?'match':'matches'} · ${first}${first!==last?'–'+last:''} · ${[...promos.keys()].join(', ')}`;
      if(events.length>=2)html.push(`<section class="rs-box"><h2>Career milestones</h2>
        <p>${esc(intro)}${names.length?'<br>Also billed as '+esc(names.join(', ')):''}</p>
        <ol class="rs-timeline">${events.map(r=>`<li><time>${esc(pretty(dateOf(r)))}</time><div><small>${esc(timeline.get(r))}</small>
        <a href="${esc(r.href)}">${esc(r.c.title)}</a><a href="${esc(ra22EventHref(r.e))}">${esc(name(r.e))}</a></div></li>`).join('')}</ol></section>`);
    }
    (old||tabs).insertAdjacentHTML('afterend','<div class="rs rs-profile">'+html.join('')+'</div>');
  }
  function championship(){
    const intro=app.querySelector('.ra41-detail-intro');
    if(!intro)return;
    const rows=(data.titles.get(state.slug)||[]).filter(r=>!ra29Lock(r)&&!ra23Hidden.has(ra23Key(r.e,r.c,r.i))&&r.result?.titleOutcome==='Won');
    const items=rows.map(r=>[r,ra24Options(r.e,r.c).find(v=>v.url&&['Full match','Highlights','Event / chapter'].includes(v.kind))]).filter(t=>t[1]).sort((a,b)=>dateOf(b[0]).localeCompare(dateOf(a[0])));
    if(!items.length)return;
    intro.insertAdjacentHTML('afterend',`<section class="rs rs-box"><h2>Watch title changes</h2><ul class="rs-list">${items.map(([r,v])=>`<li>
      <a class="rs-event" href="${esc(ra22EventHref(r.e))}">${esc(name(r.e))}<time>${esc(pretty(dateOf(r)))}</time></a>
      <a class="rs-name" href="${esc(r.href)}">${esc(r.c.title)}</a>${go(v.url,v.kind,'rs-open')}</li>`).join('')}</ul></section>`);
  }

  const vault=window.archiveEventPhotos;
  const galleries=vault.galleries.flatMap(group=>group.photos.map(([title,alt,image,url])=>({title,alt,image,url,brand:group.brand,
    event:group.event||(group.id==='tna-rebellion-2026'?'tna-rebellion-2026':'')})));
  for(const e of editionSupplement.events)for(const c of e.cards){
    if(c.photo)galleries.push({title:c.title,alt:c.title,image:c.photo[0],url:c.photo[1],brand:eventSeries(e.series).p,event:e.id});
  }
  const covers=vault.featured.map(x=>({title:x.title,alt:x.title,image:x.image,url:x.source,brand:x.brand,event:x.edition}));
  const library=[...covers,...galleries];
  const hides=e=>e&&eventComputedCards(e).some((c,i)=>ra29Get(ra22Href(e,c,i),'hidden'));
  const arrows=()=>`<div class="rs-arrows"><span aria-live="polite"></span><button aria-label="Previous photo" data-rs="back">${ico('prev')}</button><button aria-label="Next photo" data-rs="next">${ico('next')}</button></div>`;
  function rail(photos,title,portrait=false){
    const unique=new Set();
    const images=photos.filter(x=>x.image&&!unique.has(x.image)&&unique.add(x.image)&&!hides(editions.get(x.event)));
    if(images.length<2)return '';
    return `<section class="rs rs-rail ${portrait?'rs-portraits':''}" aria-roledescription="carousel" aria-label="${esc(title)}">
      <div class="rs-head"><h2>${esc(title)}</h2>${arrows()}</div>
      <div class="rs-track" tabindex="0" role="group" aria-label="${esc(title)} photographs">
      ${images.map(p=>{
        const e=editions.get(p.event);
        const link=p.wid?path('wrestler',p.wid):e?ra22EventHref(e):p.url;
        const by=e?name(e):p.brand;
        return `<figure><a href="${esc(link)}" ${link.startsWith('https:')?'target="_blank" rel="noopener noreferrer"':''}>
         <div class="rs-frame"><b>${esc(p.wid?WBY[p.wid].initials:p.brand)}</b>${normalImage(p.image,p.alt)}</div>
         <figcaption>${esc(p.title)}${!portrait&&by!==p.title?'<small>'+esc(by)+'</small>':''}</figcaption></a>
         ${!portrait?`<button class="rs-expand" data-rs="zoom" aria-label="Enlarge ${esc(p.title)}" data-item="${library.indexOf(p)}">${ico('zoom')}</button>`:''}
         </figure>`;
      }).join('')}</div></section>`;
  }
  function rails(){
    for(const root of app.querySelectorAll('.rs-rail')){
      const track=root.querySelector('.rs-track'),out=root.querySelector('.rs-arrows span');
      const els=()=>Array.from(track.children).filter(x=>!x.hidden);
      const gap=()=>els()[1]?.offsetLeft-els()[0]?.offsetLeft||1;
      const show=()=>{
        if(!track.isConnected)return;
        const max=els().length,count=Math.min(max,Math.round((track.clientWidth+15)/gap()));
        const start=Math.max(1,Math.round(track.scrollLeft/gap())+1);
        out.textContent=count>=max?'':(count<=1?start:start+'–'+Math.min(max,start+count-1))+' / '+max;
        root.querySelector('.rs-arrows').hidden=track.scrollWidth<=track.clientWidth+1;
      };
      root.querySelector('.rs-arrows').onclick=ev=>{
        const button=ev.target.closest('button');if(!button)return;
        const more=button.dataset.rs==='next',max=track.scrollWidth-track.clientWidth;
        const left=more&&track.scrollLeft>=max-3?0:!more&&track.scrollLeft<3?max:track.scrollLeft+(more?1:-1)*gap();
        track.scrollTo({left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      };
      track.addEventListener('scroll',show,{passive:true});
      const obs=new ResizeObserver(()=>show());
      obs.observe(track);observers.push(obs);show();
    }
  }
  const observers=[];
  const pictures=['roman-reigns','rhea-ripley','cody-rhodes','john-cena','bianca-belair','cm-punk','kenny-omega','becky-lynch','mjf',
    'seth-rollins','iyo-sky','jey-uso','tiffany-stratton','randy-orton','mercedes-mone','gunther','liv-morgan','aj-styles','edge','asuka'];
  const portraits=()=>[...new Set([...pictures,...Object.keys(u.photos)])].map(wid=>{
    const w=WBY[wid];return w&&raPhoto(wid)?{wid,image:raPhoto(wid),title:w.name,alt:w.name}:null;
  }).filter(Boolean);
  function showPhoto(i,el){
    const ids=Array.from(el.closest('.rs-track').querySelectorAll('.rs-expand'),b=>Number(b.dataset.item));
    let pos=ids.indexOf(i);
    const refresh=()=>{
      const p=library[ids[pos]];
      if(!p)return;
      show(p.title,`<div class="rs-zoom">${normalImage(p.image,p.alt,true)}</div><div class="rs-credits">
        ${go(p.url,p.brand+' photo')}${arrows()}</div>`);
      dialog.querySelector('.rs-arrows span').textContent=(pos+1)+' / '+ids.length;
      dialog.querySelector('.rs-arrows').onclick=e=>{
        const btn=e.target.closest('button');if(!btn)return;
        pos=(pos+ids.length+(btn.dataset.rs==='next'?1:-1))%ids.length;refresh();
        dialog.querySelector('[data-rs="'+btn.dataset.rs+'"]').focus();
      };
    };refresh();
  }
  const updated=()=>Object.keys(u.events).map(id=>editions.get(id)).filter(e=>e&&eventAllowed(e)&&!hides(e))
    .sort((a,b)=>b.date.localeCompare(a.date)).filter((e,i,all)=>all.findIndex(x=>eventSeries(e.series).p===eventSeries(x.series).p)===i).slice(0,5);
  function homepage(){
    const lead=app.querySelector('.er-lineup');
    if(!lead)return;
    app.querySelectorAll('.ra-featured-events,.ra-photo-deck').forEach(n=>n.remove());
    if(full){
      app.innerHTML=`<section class="rs rs-box"><div class="rs-head"><h1>Full matches</h1><a href="#/matches">View all ${ico('next')}</a></div>
        ${grid(films.filter(allowed).sort((a,b)=>Number(watched(a))-Number(watched(b))).slice(0,9))}</section>`;
      return;
    }
    const stage=lead.querySelector('.er-stage');
    const step=dir=>lead.querySelector('[data-er-cycle="'+dir+'"]')?.click();
    let pt=null;
    stage.addEventListener('pointerdown',ev=>{pt=[ev.clientX,ev.clientY]});
    stage.addEventListener('pointerup',ev=>{
      if(pt&&Math.abs(ev.clientY-pt[1])<55&&Math.abs(ev.clientX-pt[0])>55)step(ev.clientX<pt[0]?1:-1);
      pt=null;
    });
    stage.addEventListener('pointercancel',()=>pt=null);
    lead.setAttribute('aria-roledescription','carousel');
    lead.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}});
    const events=updated();
    const latestHtml=events.length?`<section class="rs rs-new"><div class="rs-head"><h2>New match cards</h2><a href="#/events">Events ${ico('next')}</a></div>
      <div>${events.map(e=>`<a href="${esc(ra22EventHref(e))}"><small>${esc(eventSeries(e.series).p)} · ${esc(pretty(e.date))}</small>
      <strong>${esc(name(e))}</strong><span>${e.cards.length} ${e.cards.length===1?'match':'matches'} ${ico('next')}</span></a>`).join('')}</div></section>`:'';
    lead.insertAdjacentHTML('afterend',rail(portraits().slice(0,20),'Wrestlers',true)+latestHtml+rail(covers,'Ringside photos'));
    const secondary=app.querySelector('#dn-discover');
    if(secondary)secondary.querySelectorAll('.dn-heading p').forEach(n=>n.remove());
  }
  function filterPage(){
    for(const n of app.querySelectorAll('[data-video]')){
      if(byVideo.get(n.dataset.video)&&fresh(byVideo.get(n.dataset.video)))continue;
      const owner=n.closest('article,.video-card,.match-row,.watch-row,.ra43-video,.ra91-card,.ra97-card,.video-list-item,.ra874-card');
      (owner||n).classList.add('rs-suppressed');
    }
    for(const n of app.querySelectorAll('.ra26-match-link,.er-record,.ra21-row a[href^="#/match/"],.ra22-related a[href^="#/match/"]')){
      if(!findRoute(n.getAttribute('href')))(n.closest('li,.ra21-row')||n).classList.add('rs-suppressed');
    }
    for(const n of app.querySelectorAll('.ra-rec,.ra43-videos,.ra874-panel,.ra95-timelines,.ra43-edition-media,.ra433-edition-status,.ra86-event-title-changes,.ra-photo-deck,.er-records,.ra97-panel,.ra-featured-events,.er-new,.ra84-highlights')){
      n.classList.add('rs-suppressed');
    }
    for(const n of app.querySelectorAll('a[href^="https://"]')){
      if(n.closest('.rs,.er-list,.ra23-sources,.er-sources,.ra22-hero,.rs-profilebar'))continue;
      const k=idYT(n.href);
      if((k&&(!byKey.has(k)||!fresh(byKey.get(k))))||/youtube.com\/results|\/videos\/|\/watch\/|youtu.be\//.test(n.href)&&(!byKey.has(k||n.href)||!fresh(byKey.get(k||n.href))))n.classList.add('rs-suppressed');
    }
    if(state.view==='promotion'||state.view==='rivalry'){
      const rival=RIVALRIES.find(x=>x.id===state.slug);
      const a=films.filter(x=>allowed(x)&&(state.view==='promotion'?x.p===state.slug:rival&&rival.w.every(n=>x.profiles.has(identify(n)))));
      if(a.length)(app.querySelector('.tabs,.page-top,.rival-hero,.p34-hero')||app.firstElementChild)?.insertAdjacentHTML('afterend',`<section class="rs rs-box"><h2>Full matches</h2>${grid(a.slice(0,12))}</section>`);
    }
  }
  function enhance(){
    for(const o of observers)o.disconnect();
    observers.length=0;
    if(ra97Safe){if(dialog.open)dialog.close();return}
    const view=state.view;
    if(view==='home'&&!state.slug)homepage();
    if(view==='events'){
      const tools=app.querySelector('.ww-browser-tools')||app.querySelector('.ww-header');
      tools?.insertAdjacentHTML('afterend',`<div class="rs rs-directory">${switcher('hide','Hide empty events',hide)}
        <span>${EVENT_EDITIONS.filter(eventAllowed).length.toLocaleString()} of ${EVENT_EDITIONS.length.toLocaleString()} editions</span></div>`);
      if(!full&&!eventSearch.trim()&&eventFilter==='All'&&eventBrowseMode==='series'){
        const shelf=app.querySelector('.er-new');
        const html=rail(covers,'Event photography');
        if(shelf)shelf.outerHTML=html;else app.querySelector('.ww-header')?.insertAdjacentHTML('afterend',html);
      }
    }
    if(view==='event'){
      const e=editionFor(state.slug,state.tab);
      const banner=app.querySelector('.er-event');
      if(banner&&e){
        const target=banner.querySelector('.er-kicker');
        if(recency()&&latest.has(e.id))target?.insertAdjacentHTML('beforeend',badge);
        if(e.scope)banner.querySelector('.er-summary')?.insertAdjacentHTML('afterbegin',`<b class="rs-scope">${e.complete===true?"Complete card":"Partial card"} · ${esc(e.scope)}</b>`);
        banner.querySelector('.er-years')?.insertAdjacentHTML('beforebegin',`<div class="rs rs-directory">${switcher('hide','Hide empty events',hide)}</div>`);
        const photos=galleries.filter(p=>p.event===e.id);
        if(!full&&photos.length>1&&!hides(e)){
          app.querySelector('.ra-photo-deck')?.remove();
          app.querySelector('.er-list')?.insertAdjacentHTML('afterend',rail(photos,'Event photos'));
        }
        if(full&&!eventHasFull(e.id))banner.insertAdjacentHTML('afterend','<p class="rs rs-box">No standalone full matches are linked here. <button data-rs="clear">Show all matches</button></p>');
      }
    }
    if(view==='wrestler')profile();
    if(view==='wrestlers'&&!state.query&&!full)app.querySelector('.page-top')?.insertAdjacentHTML('afterend',rail(portraits().slice(20,45),'Wrestler portraits',true));
    if(view==='championship')championship();
    if(view==='promotion'&&!full){
      const group=library.filter(g=>g.brand===state.slug);
      if(group.length>1){
        app.querySelectorAll('.ra-photo-deck').forEach(n=>n.remove());
        app.querySelector('.tabs,.p34-hero,.page-top')?.insertAdjacentHTML('afterend',rail(group,'Ringside photos'));
      }
    }
    if(full&&view==='matches')catalogue();
    if(full&&view!=='matches')filterPage();
    app.querySelector(':scope > .rs-tools')?.remove();
    app.insertAdjacentHTML('afterbegin',rsNav());
    rails();
  }
  function settings(k,v){
    if(k==='full'){full=v;window.ringFullOnly=v}else hide=v;
    put(k,v?'1':'0');
    window.refreshRingFilters?.();
    render();
    app.querySelector('[data-rs-setting="'+k+'"]')?.focus({preventScroll:true});
  }
  app.addEventListener('change',ev=>{if(ev.target.dataset.rsSetting)settings(ev.target.dataset.rsSetting,ev.target.checked)});
  function click(ev){
    const el=ev.target.closest('button[data-rs]');if(!el)return;
    const mode=el.dataset.rs,k=Number(el.dataset.item),a=films[k];
    if(mode==='close')dialog.close();
    if(mode==='random')random();
    if(mode==='compare')compare(el.dataset.wid);
    if(mode==='tonight')tonight();
    if(mode==='budget'){limit=k;put('limit',String(k));tonight()}
    if(mode==='clear')settings('full',false);
    if(mode==='zoom')showPhoto(k,el);
    if(mode==='play'&&a){if(dialog.open)dialog.close();play(a)}
    if(mode==='watched'&&a){
      mark(a);
      for(const b of document.querySelectorAll('button[data-rs="watched"][data-item="'+k+'"]')){
        b.setAttribute('aria-pressed',press(watched(a)));
        b.innerHTML=ico('check')+(watched(a)?'Watched':'Mark watched');
      }
    }
  }
  app.addEventListener('click',click);
  dialog.addEventListener('click',click);
  document.addEventListener('error',ev=>{
    const im=ev.target;if(!im.matches?.('img[data-rs-img]'))return;
    if(im.closest('.rs-zoom'))im.replaceWith(document.createTextNode('This photograph is unavailable. Open the publisher link below.'));
    else if(im.closest('figure'))im.closest('figure').hidden=true;
    else im.remove();
  },true);
  // Count eligible profiles without assigning votes or asserting that a recording plays.
  const originalRender=render;
  render=function(...args){const out=originalRender(...args);enhance();return out};
  render();
  const futureCutoffs=films.map(a=>Date.parse(a.expiresAt||'')).filter(t=>Number.isFinite(t)&&t>Date.now()).sort((a,b)=>a-b);
  const refreshExpired=()=>{if(dialog.open)dialog.close();window.refreshRingFilters?.();render()};
  for(const t of new Set(futureCutoffs))if(t-Date.now()<2147483646)window.setTimeout(refreshExpired,Math.max(1,t-Date.now()+5));
})();
