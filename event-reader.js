/* Event browsing. Filtering and presentation never renumber stored matches. */
(()=>{
  'use strict';
  const app=document.querySelector('#app');
  const byId=new Map(EVENT_EDITIONS.map(e=>[e.id,e]));
  const focusIds=['wrestlemania-2026','summerslam-2026','final-battle-2022','all-in-2025',
    'slammiversary-2025','wrestlemania-2025','wrestlemania-2024'];
  const details={
    'wrestlemania-2026':'Cody Rhodes faces Randy Orton on Saturday. CM Punk and Roman Reigns close out Sunday for the World Heavyweight Championship.',
    'summerslam-2026':'Oba Femi meets Brock Lesnar inside Hell in a Cell. Roman Reigns and Seth Rollins headline the second night in Minneapolis.',
    'final-battle-2022':'The Briscoes and FTR settle their trilogy in a double dog collar match. Explore every Final Battle from 2002 through 2026.',
    'all-in-2025':'Hangman Adam Page challenges Jon Moxley in a Texas Death Match at Globe Life Field.',
    'slammiversary-2025':'TNA returns to Long Island for Slammiversary at UBS Arena.',
    'wrestlemania-2025':'IYO SKY, Bianca Belair and Rhea Ripley meet in a three-way title match at Allegiant Stadium.',
    'wrestlemania-2024':'Cody Rhodes faces Roman Reigns under Bloodline Rules in Philadelphia.'
  };
  const art=new Map(), artData=window.archiveEventPhotos;
  for(const g of artData?.galleries||[])if(g.event)art.set(g.event,g.photos[0].slice(2,4));
  for(const g of artData?.featured||[])art.set(g.edition,[g.image,g.source]);
  const leadMeta=new Map();
  for(const [i,lead] of (artData?.leads||[]).entries()){
    const [, ,series,year]=artData.paths[i].split('/');
    const e=editionFor(series,year);
    if(e){art.set(e.id,lead[4].slice(2,4));leadMeta.set(e.id,lead);}
  }
  const current=new Set(editionSupplement.events.map(e=>e.id));
  const archives=editionSupplement.archive;
  const cardCount=e=>archives[e.id]?.records.length||eventComputedCards(e).length;
  const calendar=(d,end)=>{
    if(!d)return '';
    const a=new Date(d+'T12:00:00Z');
    if(Number.isNaN(+a))return d;
    const month=a.toLocaleDateString('en-US',{month:'short',timeZone:'UTC'});
    return month+' '+a.getUTCDate()+(end?'–'+Number(end.slice(-2)):'')+', '+a.getUTCFullYear();
  };
  const nameOf=e=>e.id==='wrestle-kingdom-2023'?'Wrestle Kingdom 17':e.editionTitle||leadMeta.get(e.id)?.[1]||eventSeries(e.series).name+' '+e.year;
  const dateOf=e=>calendar(e.date,e.endDate)||leadMeta.get(e.id)?.[2]||'';
  const short=(n,word)=>n+' '+word+(n===1?'':word==='match'?'es':'s');
  const external=(url,label,cls='')=>`<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(label)} ${icon('external',14)}</a>`;
  const norm=s=>normalizeWrestlerQuery(String(s||''));
  const press=v=>v?'true':'false';
  const accent=e=>({WWE:'#ec6348',ROH:'#e94846',AEW:'#d5a64e',NJPW:'#c03631',TNA:'#35b9ba',WCW:'#8f7add',ECW:'#a577ed'}[eventSeries(e.series)?.p]||'#e16d5a');
  const image=(src,cls='',lazy=false)=>src?`<img class="er-image ${cls}" src="${esc(src)}" referrerpolicy="no-referrer" alt="" decoding="async" ${lazy?'loading="lazy"':'fetchpriority="high"'}>`:'';
  const svg=(name)=>{
    const path={book:'M3 5h18v14H3z M7 9h10M7 13h6',chev:'m6 9 6 6 6-6',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
      pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
      ticket:'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4z M15 5v3m0 3v2m0 3v3',
      list:'M8 6h13M8 12h13M8 18h13M3 6h.25M3 12h.25M3 18h.25'}[name];
    return `<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  };
  // A geometric ring detail also provides a backdrop for editions without rights-cleared photography.
  const ropes=()=>`<svg class="er-ropes" viewBox="0 0 820 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g stroke="currentColor" stroke-width="3.5" fill="none"><path d="M-30 225 492 72l385 79 M-30 275 492 133l385 74 M-30 337 492 195l385 69"/>
    <path stroke-width="17" d="M495 40v344"/><path stroke-width="11" stroke-linecap="round" d="M413 96l50-14m-50 73 50-14m-50 75 50-14M529 79l57 12m-57 49 57 12m-57 50 57 11"/></g>
    <path fill="currentColor" opacity=".25" d="M0 360l487-107 333 52v55z"/></svg>`;
  const hiddenMatch=(e,c,i)=>!!ra29Get(ra22Href(e,c,i),'hidden');
  function cover(e){
    const cs=eventComputedCards(e),s=eventSeries(e.series);
    if(ra97Safe||cs.some((c,i)=>hiddenMatch(e,c,i)))return null;
    const image=cs.slice().reverse().find(c=>c.photo)?.photo||art.get(e.id);
    if(image)return [...image,s.p];
    const v=e.id==='final-battle-2022'?cs.find(c=>c.videoId==='ra43-roh-fb2022-briscoes-ftr'):
        cs.find(c=>c.videoId&&BYVIDEO[c.videoId]?.yt);
    if(v){
      const video=BYVIDEO[v.videoId];
      if(/^[\w-]{11}$/.test(video.yt))return ['https://i.ytimg.com/vi/'+video.yt+'/hqdefault.jpg','https://www.youtube.com/watch?v='+video.yt,s.p+' cover'];
    }
    return null;
  }
  function visual(e,photo){
    const mark=RA_EVENT_LOGOS[e.series]||'';
    return `<div class="er-art" aria-hidden="true">
      <div class="er-paper">${ropes()}${mark?image(mark,'er-logo',true):''}</div>
      ${photo?image(photo[0],'er-scene'):''}</div>`+
      (photo?external(photo[1],photo[2]+(photo[2].endsWith('cover')?'':' photo'),'er-credit'):'');
  }
  function meta(e){
    const loc=[e.venue,e.city].filter(Boolean).join(' · ')||leadMeta.get(e.id)?.[3]||'';
    return `<div class="er-meta">${dateOf(e)?`<span>${icon('calendar',16)} ${esc(dateOf(e))}</span>`:''}
      ${loc?`<span>${svg('pin')} ${esc(loc)}</span>`:''}</div>`;
  }
  let featured=0;
  function hero(){
    const e=byId.get(focusIds[featured]),s=eventSeries(e.series),cs=eventComputedCards(e);
    const feature=e.id==='final-battle-2022'?1:cs.length-1, c=cs[feature];
    const locked=cs.some((x,i)=>hiddenMatch(e,x,i));
    const photo=cover(e);
    const direct=c&&!locked&&c.clip;
    const href=ra22EventHref(e);
    return `<div class="er-feature er-banner" data-er-id="${esc(e.id)}" style="--er-glow:${accent(e)}">
      ${visual(e,photo)}
      <div class="er-copy">
        <div class="er-kicker"><b>${esc(s.p)}</b><i></i>${e.series==='final-battle'?'From the vault':'Event spotlight'}</div>
        <h1>${esc(nameOf(e))}</h1>
        ${meta(e)}
        ${locked?'':`<p>${esc(details[e.id])}</p>`}
        <div class="er-actions"><a class="er-primary" href="${esc(href)}">${svg('list')} Match card${cs.length?' ('+cs.length+')':''}</a>
        ${direct?external(direct,'Main event highlights','er-secondary'):c&&!locked&&ra24Options(e,c).length?`<a class="er-secondary" href="${esc(ra22Href(e,c,feature,cs))}">${icon('play',16)} ${e.series==='final-battle'?'Briscoes vs. FTR':'Match details'}</a>`:`<a href="#/promotion/${esc(s.p)}" class="er-secondary">${esc(s.p)} archive</a>`}</div>
      </div>
      </div>`;
  }
  function lineup(){
    return `<section class="er er-lineup" aria-label="Event spotlight"><div class="er-stage" aria-live="polite">${hero()}</div>
    <div class="er-queue"><div class="er-picks" role="group" aria-label="Choose a spotlight">${focusIds.map((id,i)=>{
      const e=byId.get(id),photo=cover(e);
      return `<button data-er-pick="${i}" aria-pressed="${press(i===featured)}" style="--er-glow:${accent(e)}">
        <span class="er-thumb">${ropes()}${photo?image(photo[0],'',true):''}</span>
        <span><small>${esc(eventSeries(e.series).p)} · ${e.year}</small><strong>${esc(nameOf(e))}</strong></span>
      </button>`;
    }).join('')}</div><div class="er-switch"><button data-er-cycle="-1" aria-label="Previous spotlight">${svg('left')}</button><button data-er-cycle="1" aria-label="Next spotlight">${svg('right')}</button></div></div></section>`;
  }
  function exposePick(){
    const picks=app.querySelector('.er-picks');
    if(!picks)return;
    const active=picks.querySelector('[aria-pressed=true]');
    const rect=active.getBoundingClientRect(),box=picks.getBoundingClientRect();
    if(rect.left<box.left-1||rect.right>box.right+1)picks.scrollLeft+=rect.left-box.left;
  }

  function entrances(){
    const selected=['wrestlemania-2026','summerslam-2026','final-battle-2022'];
    return `<section class="er er-new" aria-label="New event collections">${selected.map(id=>{
      const e=byId.get(id),photo=cover(e), isROH=e.series==='final-battle';
      return `<a href="${isROH?'#/event/final-battle/final-battle-2026':esc(ra22EventHref(e))}" style="--er-glow:${accent(e)}">
        <span class="er-thumb">${ropes()}${photo?image(photo[0],'',true):''}</span>
        <span><small>${isROH?'ROH · 2002–2026':'WWE · Two nights'}</small><strong>${isROH?'Final Battle':esc(nameOf(e))}</strong>
        <span>${isROH?'25 editions':short(e.cards.length,'match')+' with highlights'}</span></span></a>`;
    }).join('')}</section>`;
  }

  function directory(){
    const root=app.querySelector('.ww-event-browser'),first=root?.querySelector('.ww-header');
    if(!first)return;
    const stats=first.querySelector('.ww-head-stats');
    if(stats)stats.innerHTML=`<span><b>${EVENT_SERIES.length}</b> series</span><span><b>${EVENT_EDITIONS.length.toLocaleString()}</b> editions</span><span><b>${editionSupplement.populated.toLocaleString()}</b> with matches</span>`;
    first.querySelector('.ww-kicker')?.remove();
    first.querySelector('.ww-intro')?.remove();
    // Keep the filtering controls in reach on the first screen. Preserve the older shelves below them.
    const tools=root.querySelector('.ww-browser-tools');
    if(tools){
      first.after(tools);
      const brands=root.querySelector('.ww-section:not(.ra43-videos):not(.ww-promo-rail)');
      if(brands)tools.after(brands);
      const heading=root.querySelector('.ww-browser-heading');
      if(heading){
        (brands||tools).after(heading);
        heading.querySelector('p')?.remove();
        heading.querySelector('.ww-kicker')?.remove();
      }
    }
    if(!eventSearch.trim()&&eventFilter==='All'&&eventDirectoryCategory==='All types'&&eventBrowseMode==='series')
      first.insertAdjacentHTML('afterend',entrances());
    const world=root.querySelector('.ra85-new-index');
    if(world){
      world.querySelector('.eyebrow')?.remove();
      world.querySelector('p')?.remove();
      world.querySelector('.ra85-count')?.remove();
      const title=world.querySelector('h2');
      if(title)title.textContent='More event series';
    }
    for(const shelf of root.querySelectorAll(':scope > .ra84-highlights, :scope > .ra85-new-index, :scope > .ra43-videos')){
      shelf.querySelector('.ra84-section-top p')?.remove();
      shelf.querySelector('.ra84-eyebrow')?.remove();
      for(const label of shelf.querySelectorAll('.ww-kicker,.eyebrow'))if(label.textContent.includes('PHASE'))label.remove();
      const foot=root.querySelector(':scope > footer');
      root.insertBefore(shelf,foot);
    }
  }

  // The reader's display order can differ from its original, saved progress indexes.
  let cardState, activeRows=[];
  function archiveItems(e){
    return e.records.map(({key,card:c,p,winner},pos)=>{
      const title=c.title,meta=c.type,label=c.segment||'Main card';
      const query=norm([title,meta,label,...p.explicit,...p.w.flatMap(id=>WRESTLER_ALIASES[id]||[])].join(' '));
      return {e,c,i:pos,pos,h:key,r:winner==='Draw'?{outcome:winner}:{winner},guarded:false,title,meta,label,more:'',
        people:p.w,belt:/Championship/i.test(meta),watch:[],query,done:RingArchiveMigration.itemInfo(key).watched,date:e.date,db:true};
    });
  }
  function items(e){
    if(e.records)return archiveItems(e);
    const cs=eventComputedCards(e),mo=moEditions.get(e.id),index=ra26Index();
    let order=e.displayOrder||mo?.groups.flatMap(g=>g.indexes);
    if(!order||order.length!==cs.length||new Set(order).size!==cs.length||order.some(i=>!cs[i]))order=cs.map((_,i)=>i);
    const sections=new Map();
    for(const group of mo?.groups||[])for(const i of group.indexes)sections.set(i,group);
    return order.map((i,pos)=>{
      const c=cs[i],h=ra22Href(e,c,i,cs),guarded=ra97Safe||!!ra29Get(h,'hidden');
      const r=guarded?null:ra23Record(e,c), x=index.matches.get(h),group=sections.get(i);
      const people=x?.p.w||ra21People(c).w;
      const session=c.night||group?.night||c.session||(c.preshow?'Pre-show':group?.segment)||'Main card';
      const label=session==='Segment not documented'?'Match list':session;
      const more=c.night&&group?.segment&&group.segment!=='Main card'&&group.segment!=='Segment not documented'?group.segment:'';
      const title=guarded?'Match '+(pos+1):c.title;
      const meta=guarded?'':[c.type,c.championship,r?.championship,mo?.rows[i]?.round,c.duration].filter(Boolean).filter((v,j,a)=>a.indexOf(v)===j&&!a.some((u,k)=>k!==j&&u!==v&&u.includes(v))).join('  ·  ');
      const belt=!guarded&&!!(c.championship||r?.championship||x?.t||/championship|title match/i.test(c.type||'')&&!/contender|opportunity/i.test(c.type||''));
      const watch=ra24Options(e,c).filter(v=>v.url);
      const query=norm([title,label,meta,...(guarded?[]:[...(c.entrants||[]),...people.flatMap(k=>[WBY[k]?.name,...(WRESTLER_ALIASES[k]||[])]),...(x?.p.g||[]).map(k=>ENC_GROUP_BY_ID[k]?.name)])].join(' '));
      return {e,c,i,pos,h,r,guarded,title,meta,label,more,people,belt,watch,query,done:eventFinished(e,i),date:c.matchDate||group?.date||e.date};
    });
  }
  function eventHeader(e,rows){
    const years=eventYears(e.series).filter(y=>y.id===e.id||!window.ringVisible||window.ringVisible(y)),s=eventSeries(e.series),photo=cover(e);
    const n=rows.filter(x=>x.watch.length).length,done=rows.filter(x=>x.done).length;
    return `<header class="er er-event" data-er-id="${esc(e.id)}" style="--er-glow:${accent(e)}">
      <div class="er-trail"><div><a href="#/events">Events</a> <span>/</span> <a href="#/promotion/${esc(s.p)}">${esc(s.p)}</a></div>
        <label>Edition <span class="er-select"><select id="eventYearSelect" aria-label="Choose ${esc(s.name)} edition">
        ${years.map(y=>`<option value="${esc(y.id)}" ${y.id===e.id?'selected':''}>${esc(years.filter(t=>t.year===y.year).length>1?(y.date||y.year)+' · '+nameOf(y):y.year)}${y.id===e.id?'':' · '+(cardCount(y)?short(cardCount(y),'match'):'Card pending')}</option>`).join('')}</select>${svg('chev')}</span></label>
      </div>
      <div class="er-banner er-show">${visual(e,photo)}
        <div class="er-copy">
          <div class="er-kicker"><b>${esc(s.p)}</b><i></i>${esc(s.name)}</div>
          <h1>${esc(nameOf(e))}</h1>
          ${meta(e)}
          <div class="er-summary">${rows.length?`<span>${short(rows.length,'match')}</span>${n?`<button data-er-view="video">${icon('play',15)} ${n} with video</button>`:''}<span>${done} / ${rows.length} watched</span>`:'Card pending'}</div>
        </div>
      </div>
      <details class="er-years" ${cardState.years?'open':''}><summary>${svg('ticket')} Browse ${esc(s.name)} editions <span>${years[0].year}–${years.at(-1).year}</span>${svg('chev')}</summary>
        <div class="er-yeargrid">${years.map(y=>{
          const length=cardCount(byId.get(y.sharedCard)||y);
          return `<a href="${esc(ra22EventHref(y))}" ${y.id===e.id?'aria-current="page"':''}><strong>${esc(years.filter(t=>t.year===y.year).length>1?y.date||nameOf(y):y.year)}</strong><span>${length?short(length,'match'):'Pending'}</span></a>`;
        }).join('')}</div>
      </details>
    </header>`;
  }

  function groupButtons(rows){
    const labels=[...new Set(rows.map(x=>x.label))];
    if(labels.length<2)return '';
    const all=labels.every(a=>a.startsWith('Night'))?(labels.length===2?'Both nights':'All nights'):'All segments';
    return `<div class="er-nights" role="group" aria-label="Show segment">${['All',...labels].map(v=>
      `<button data-er-group="${esc(v)}" aria-pressed="${press(cardState.group===v)}">${esc(v==='All'?all:v)}</button>`).join('')}</div>`;
  }
  function tools(e,rows){
    const recorded=rows.filter(x=>x.r).length;
    const anyVideo=rows.some(x=>x.watch.length);
    const filters=[['all','All matches'],...(anyVideo?[['video','With video']]:[]),...(rows.some(x=>x.belt)?[['belt','Title matches']]:[]),['todo','Unwatched']];
    return `<section class="er er-list" aria-labelledby="er-title" data-er-edition="${esc(e.id)}">
      <div class="er-heading"><div><h2 id="er-title">Match card</h2><span class="er-counter" aria-live="polite"></span></div>
        ${groupButtons(rows)}</div>
      <div class="er-tools"><div class="er-filter" role="group" aria-label="Filter the card">${filters.map(([id,label])=>`<button data-er-view="${id}" aria-pressed="${press(cardState.view===id)}">${id==='video'?icon('play',14):id==='belt'?icon('trophy',15):''}${label}</button>`).join('')}</div>
        <label class="er-search">${icon('search',16)}<input type="search" value="${esc(cardState.q)}" placeholder="Find on this card" aria-label="Find on this card"></label>
        ${recorded?`<button class="er-result-switch" data-er-results aria-pressed="${press(cardState.results)}">${icon('eye',17)}<span>${cardState.results?'Hide results':'Show results'}</span></button>`:''}
      </div>
      <div class="er-rows"></div>
      <div class="er-utilities">${rows.some(x=>x.i!==x.pos)?`<button data-er-order aria-pressed="${press(cardState.original)}">${cardState.original?'Show event order':'Show original archive order'}</button>`:''}
      ${!e.records&&rows.some(x=>x.done)?`<button data-event-reset="${esc(e.id)}">Reset watched progress</button>`:''}</div>
    </section>`;
  }
  function picture(row){
    const c=row.c;
    if(row.guarded)return '';
    const photo=c.photo?.[0]||row.watch.find(x=>x.thumb)?.thumb;
    if(photo)return `<span class="er-still">${svg('ticket')}${image(photo,'',true)}</span>`;
    const people=row.people.slice(0,2);
    if(row.c.entrants?.length===2){
      const firstOpponent=row.c.entrants[0].split(' & ').length;
      if(row.people[firstOpponent]&&row.c.entrants.join(' & ').split(' & ').length===row.people.length)
        people[1]=row.people[firstOpponent];
    }
    if(!people.length)return `<span class="er-still">${svg('ticket')}</span>`;
    return `<span class="er-faces" aria-hidden="true">${people.map(id=>`<span>${esc(WBY[id]?.initials||'')}${raPhotoNode(id,'','er-face')}</span>`).join('')}</span>`;
  }
  function bout(row){
    const {c,e,i,h,pos,r,done,guarded,title,watch,belt}=row;
    const saved=!!ra29Get(h,'saved'),first=watch[0],media=first?.kind==='Event / chapter'?(first.start?'Chapter':'Full show'):first?.kind;
    const id=e.id+':'+i;
    const reveal=cardState.results&&r&&(row.db||!ra23Hidden.has(ra23Key(e,c,i)));
    const result=reveal?`<span class="er-outcome"><b>${r.winner?'Winner':'Result'}</b> ${esc(r.winner||r.outcome||'No decision')}${r.method&&r.method!=='Not specified'?' · '+esc(r.method):''}${r.titleOutcome==='Won'?' · Title change':''}</span>`:'';
    const play=guarded||!first?'':first.id&&ra21Recording(e,c)?.id===first.id?
      `<button class="er-play" data-event-play="${esc(id)}">${icon('play',14)} ${esc(media)}</button>`:
      external(first.url,media,'er-play');
    const names=c.entrants?.join(' vs. ');
    const extra=names&&c.title!==names&&c.entrants.length>2&&!guarded?`<span class="er-sub">${esc(c.entrants.join(' · '))}</span>`:'';
    const desc=[row.more,row.meta].filter(Boolean).join(' · ');
    if(row.db)return `<article class="er-bout"><button class="er-open" data-db-open="${esc(h)}">
      <span class="er-num">${String(pos+1).padStart(2,'0')}</span>${picture(row)}
      <span class="er-main"><span class="er-type">${belt?icon('trophy',15):''}${esc(desc)}</span>
      <strong>${esc(title)}</strong>${result}</span>${done?icon('check',17):''}${svg('right')}</button></article>`;
    return `<article class="er-bout ${done?'is-watched':''}" data-er-slot="${pos}">
       <a class="er-open" href="${esc(h)}" aria-label="Match details for ${esc(title)}">
        <span class="er-num">${String(pos+1).padStart(2,'0')}</span>
        ${picture(row)}
        <span class="er-main"><span class="er-type">${belt?icon('trophy',15):''}${esc(desc||'Match details')}</span>
        <strong>${esc(title)}</strong>${extra}${result}</span>
       </a>
       <div class="er-row-actions">${play}
        <button class="er-tool" data-ra29-save="${esc(h)}" aria-pressed="${press(saved)}" title="${saved?'Remove from watchlist':'Save match'}" aria-label="${saved?'Remove saved match':'Save match'} ${pos+1}">${icon('bookmark',17)}</button>
        <button class="er-tool" data-event-done="${esc(id)}" aria-pressed="${press(done)}" title="${done?'Unmark watched':'Mark watched'}" aria-label="${done?'Unmark':'Mark'} match ${pos+1} watched">${icon('check',17)}</button>
        <a href="${esc(h)}" aria-label="Open match ${pos+1}" class="er-next">${svg('right')}</a>
       </div></article>`;
  }
  function updateList(){
    const list=app.querySelector('.er-list');
    if(!list)return;
    const {view,group,original,q}=cardState,tokens=norm(q).split(' ').filter(Boolean);
    const visible=activeRows.filter(r=>(!window.ringFullOnly||r.watch.some(window.ringFullOption))&&(group==='All'||r.label===group)&&
      (view==='all'||(view==='video'&&r.watch.length)||(view==='belt'&&r.belt)||(view==='todo'&&!r.done))&&
      tokens.every(s=>r.query.includes(s)));
    if(original)visible.sort((a,b)=>a.i-b.i);
    list.querySelector('.er-counter').textContent=visible.length===activeRows.length?short(visible.length,'match'):visible.length+' of '+activeRows.length;
    let last='';
    list.querySelector('.er-rows').innerHTML=visible.map(r=>{
      const section=!original&&r.label!==last&&(r.label!=='Match list')&&(r.label!=='Main card'||activeRows.some(x=>x.label!=='Main card'));
      last=r.label;
      return (section?`<h3 class="er-group">${esc(last)} <span>${esc(calendar(r.date))}</span></h3>`:'')+bout(r);
    }).join('')||'<p class="er-none">No matches fit these filters. <button data-er-clear>Clear filters</button></p>';
    list.querySelectorAll('[data-er-group]').forEach(b=>b.setAttribute('aria-pressed',press(group===b.dataset.erGroup)));
    list.querySelectorAll('[data-er-view]').forEach(b=>b.setAttribute('aria-pressed',press(view===b.dataset.erView)));
    const reveal=list.querySelector('[data-er-results]');
    const changes=app.querySelector('.ra86-event-title-changes');
    if(changes&&reveal)changes.hidden=!cardState.results||activeRows.some(r=>r.guarded);
    if(reveal){
      reveal.setAttribute('aria-pressed',press(cardState.results));
      reveal.querySelector('span').textContent=cardState.results?'Hide results':'Show results';
    }
  }

  function materials(e){
    const sources=e.sources||[];
    if(!sources.length)return '';
    return `<section class="er er-sources">
      ${e.eventNote?`<p>${esc(e.eventNote)}</p>`:''}
      <details><summary>Event sources <span>${sources.length}</span>${svg('chev')}</summary>
        <p>Publisher pages may reveal results. External playback depends on the provider.</p>
        <div>${sources.map(s=>external(s.url,s.label)).join('')}</div>
      </details></section>`;
  }
  function edition(){
    const head=app.querySelector('.ra-event-hero');
    if(!head)return;
    const base=editionFor(state.slug,state.tab);
    if(!base)return;
    const e=archives[base.id]?{...base,...archives[base.id]}:base;
    if(cardState?.id!==e.id)cardState={id:e.id,q:'',view:'all',group:'All',results:false,original:false,years:false};
    activeRows=items(e);
    const oldList=app.querySelector('.event-match-list')||(e.records?app.querySelector('.event-empty-state'):null);
    if(activeRows.length&&!oldList)return;
    const priorMedia=app.querySelector('.ra43-edition-media');
    const gallery=app.querySelector('.ra-photo-deck');
    const shortCut=app.querySelector('.ra435-shortcut');
    const credit=app.querySelector('.event-status-bar');
    const playable=activeRows.filter(row=>!row.guarded&&row.watch.length&&ra21Recording(e,row.c));
    const first=(playable.find(row=>!row.done)||playable[0])?.i??-1;
    const count=activeRows.filter(x=>x.done).length;
    head.insertAdjacentHTML('beforebegin',eventHeader(e,activeRows));
    head.remove();
    app.querySelector('.phase76-back-link')?.remove();
    app.querySelector('.event-progress-area')?.remove();
    if(current.has(e.id)||e.scope||e.records){
      credit?.remove();
      app.querySelectorAll(':scope > .ra31-note').forEach(n=>n.remove());
      const changes=app.querySelector('.ra86-event-title-changes');
      if(changes){
        const caption=changes.querySelector('.ra41-note');
        if(caption)caption.textContent='Title histories linked to this event. The match card lists the results for this edition.';
        for(const holder of changes.querySelectorAll('.ra41-wrestler-title span'))
          holder.textContent=holder.textContent.split(' · ')[0];
      }
    }else if(credit)credit.classList.add('er-compact');
    if(!oldList)return;
    for(const node of app.querySelectorAll(':scope > .section-head,:scope > .ra433-edition-status:not(.ra433-roh-note)')){
      if(node.compareDocumentPosition(oldList)&Node.DOCUMENT_POSITION_FOLLOWING)node.remove();
    }
    if(e.records)app.querySelector('.event-footnote')?.remove();
    oldList.outerHTML=tools(e,activeRows);
    const list=app.querySelector('.er-list');
    const aux=list.querySelector('.er-utilities');
    if(first>=0)aux.insertAdjacentHTML('afterbegin',`<button data-event-play="${esc(e.id)}:${first}">${icon('play',15)} ${count?'Continue event':'Play first recording'}</button>`);
    if(shortCut)aux.append(shortCut);
    if(credit&&credit.isConnected)list.after(credit);
    if(gallery)list.after(gallery);
    if(priorMedia)list.after(priorMedia);
    list.insertAdjacentHTML('afterend',materials(e));
    updateList();
  }
  function match(){
    const ctx=ra22Resolve(state.slug,state.tab);
    if(!ctx||!ctx.e.displayOrder)return;
    const {e,c,i,cards}=ctx,order=e.displayOrder,pos=order.indexOf(i),safe=ra29Lock(ctx);
    const intro=app.querySelector('.ra22-hero .ra22-section-label');
    if(intro)intro.textContent=eventSeries(e.series).p+' · MATCH '+(pos+1)+' / '+cards.length;
    const crumb=app.querySelector('.ra22-crumb > span:last-child');
    if(crumb)crumb.textContent='Match '+(pos+1);
    const fact=Array.from(app.querySelectorAll('#ra22-overview dt')).find(n=>n.textContent==='Card position');
    if(fact)fact.nextElementSibling.textContent=(pos+1)+' of '+cards.length;
    const nav=app.querySelector('.ra22-neighbors');
    if(nav){
      const adjacent=(p,label)=>{
        const j=order[p];
        if(j==null)return '<span></span>';
        const cc=cards[j],h=ra22Href(e,cc,j,cards);
        return `<a class="ra22-neighbor" href="${esc(h)}"><small>${label}</small><strong>${esc(safe||ra29Get(h,'hidden')?'Match '+(p+1):cc.title)}</strong></a>`;
      };
      nav.innerHTML=adjacent(pos-1,'Previous match')+`<a class="btn" href="${esc(ra22EventHref(e))}">Full event card</a>`+adjacent(pos+1,'Next match');
    }
    if(safe)return;
    const hero=app.querySelector('.ra22-hero');
    if(c.photo&&hero){
      hero.dataset.erId=e.id;
      hero.classList.add('er-photo-hero');
      hero.insertAdjacentHTML('afterbegin',image(c.photo[0],'er-scene'));
      const credit=hero.querySelector('.ra22-art-credit');
      if(credit)credit.innerHTML=external(c.photo[1],'WWE photo');
    }
    if(c.clip&&hero){
      const menu=hero.querySelector('.ra22-hero-actions');
      const full=ra24Options(e,c).find(o=>o.kind==='Full match');
      if(menu)menu.insertAdjacentHTML('afterbegin',external(full?.url||c.clip,full?'Watch full match':'WWE highlights','btn primary'));
    }
    if(c.entrants&&c.entrants.join(' vs. ')!==c.title){
      app.querySelector('#ra22-overview .ra22-facts')?.insertAdjacentHTML('afterbegin',`<div><dt>Participants</dt><dd>${esc(c.entrants.join(' vs. '))}</dd></div>`);
    }
  }
  // A cross-event index for the visible profile, with direct date, card, match and footage links.
  function profile(){
    if(state.tab!=='overview')return;
    const rows=(ra26Index().people.get(state.slug)||[]).filter(r=>current.has(r.e.id)&&!ra29Lock(r));
    if(!rows.length)return;
    rows.sort((a,b)=>String(b.result?.date||b.e.date).localeCompare(String(a.result?.date||a.e.date))||a.i-b.i);
    const target=app.querySelector('.ra-rec')||app.querySelector('.tabs');
    if(!target)return;
    const html=rows.map(({e,c,href,result})=>{
      const watch=ra24Options(e,c)[0];
      return `<li><a class="er-context" href="${esc(ra22EventHref(e))}"><strong>${esc(nameOf(e))}</strong><span>${esc(calendar(result?.date||e.date))}</span></a>
        <a class="er-record" href="${esc(href)}"><strong>${esc(c.title)}</strong><span>${esc(c.championship||c.type)}</span></a>
        ${watch?external(watch.url,watch.kind,'er-play'):''}</li>`;
    });
    target.insertAdjacentHTML('afterend',`<section class="er er-records"><h2>From the event archive</h2>
      <ul>${html.slice(0,3).join('')}</ul>${html.length>3?`<details><summary>Show ${html.length-3} more</summary><ul>${html.slice(3).join('')}</ul></details>`:''}</section>`);
  }
  function enhance(){
    if(ra97Safe){cardState=null;activeRows=[];return;}
    if(state.view==='home'&&!state.slug){
      const original=app.querySelector('.ra-ed-lead');
      if(original){original.outerHTML=lineup();exposePick();}
    }else if(state.view==='events')directory();
    else if(state.view==='event')edition();
    else if(state.view==='match')match();
    else if(state.view==='wrestler')profile();
  }
  app.addEventListener('error',ev=>{
    const img=ev.target;
    if(!img.classList?.contains('er-image'))return;
    const frame=img.closest('.er-banner,.er-photo-hero');
    if(frame&&img.classList.contains('er-scene')){
      frame.querySelector('.er-credit,.ra22-art-credit')?.remove();
      frame.classList.remove('er-photo-hero');
    }
    img.remove();
  },true);
  app.addEventListener('toggle',ev=>{
    if(cardState&&ev.target.matches('.er-years')&&ev.target.isConnected)cardState.years=ev.target.open;
  },true);
  app.addEventListener('input',ev=>{
    if(!ev.target.matches('.er-search input'))return;
    cardState.q=ev.target.value;
    updateList();
  });
  app.addEventListener('click',ev=>{
    const b=ev.target.closest('button');
    if(!b||!b.closest('.er'))return;
    const d=b.dataset;
    if('erPick'in d||'erCycle'in d){
      featured='erPick'in d?Number(d.erPick):(featured+focusIds.length+Number(d.erCycle))%focusIds.length;
      app.querySelector('.er-stage').innerHTML=hero();
      for(const x of app.querySelectorAll('[data-er-pick]'))x.setAttribute('aria-pressed',press(Number(x.dataset.erPick)===featured));
      exposePick();
      return;
    }
    if(!cardState||state.view!=='event')return;
    if('erGroup'in d)cardState.group=d.erGroup;
    else if('erView'in d)cardState.view=d.erView;
    else if('erResults'in d)cardState.results=!cardState.results;
    else if('erOrder'in d){
      cardState.original=!cardState.original;
      b.setAttribute('aria-pressed',press(cardState.original));
      b.textContent=cardState.original?'Show event order':'Show original archive order';
    }else if('erClear'in d){
      Object.assign(cardState,{q:'',view:'all',group:'All'});
      const input=app.querySelector('.er-search input');input.value='';input.focus({preventScroll:true});
    }else return;
    if(b.closest('.er-summary')){
      cardState.group='All';cardState.q='';app.querySelector('.er-search input').value='';
      app.querySelector('.er-list')?.scrollIntoView({block:'start'});
    }
    updateList();
  });
  const before=render;
  document.addEventListener('close',ev=>{
    if(state.view==='event'&&archives[cardState?.id]&&ev.target.id==='sc-dialog'&&!ra97Safe){
      const trigger=document.activeElement?.dataset?.dbOpen;
      render();
      if(trigger)app.querySelector(`[data-db-open="${CSS.escape(trigger)}"]`)?.focus({preventScroll:true});
    }
  },true);
  render=function(...a){
    const active=document.activeElement;
    const restore=active?.closest('.er-bout')?{pos:active.closest('.er-bout').dataset.erSlot,save:active.hasAttribute('data-ra29-save')}:null;
    const out=before(...a);
    enhance();
    if(restore&&state.view==='event'){
      const node=app.querySelector(`[data-er-slot="${restore.pos}"] ${restore.save?'[data-ra29-save]':'[data-event-done]'}`);
      node?.focus({preventScroll:true});
    }
    return out;
  };
  render();
})();
