/* Install the compiled, source-backed card data before search, API reconciliation and media discovery. */
(() => {
  'use strict';
  const ids = new Set(editionSupplement.events.map(e=>e.id));
  for (const w of [...editionSupplement.profiles,...(editionSupplement.update.recentProfiles||[])]) {
    if (WBY[w.id]) throw Error('Duplicate profile '+w.id);
    W.push(w);
    WBY[w.id]=w;
    WRESTLER_ALIASES[w.id]=[];
    RA107_ALIAS_IDS.set(w.id,w.id);
    ra875Add(RA875_NAMES,ra875Norm(w.name),w.id);
  }
  for (const [name,id] of Object.entries(editionSupplement.aliases)) {
    if (!WBY[id]) throw Error('Missing identity '+id);
    const identity=WRESTLER_IDENTITIES[id] || (WRESTLER_IDENTITIES[id]={ring:[],nick:[],wiki:''});
    if (!identity.ring.includes(name)) identity.ring.push(name);
    if (!WRESTLER_ALIASES[id].includes(name)) WRESTLER_ALIASES[id].push(name);
    if (!RA107_ALIAS_IDS.has(slug(name))) RA107_ALIAS_IDS.set(slug(name),id);
  }
  RA107_PEOPLE=null;
  RA107_SEARCH_CACHE.clear();

  const beforeCards=eventComputedCards, beforeToken=ra22Token, beforePeople=ra21People;
  const beforeTitle=ra26Title, beforeParticipants=ra26Participants, beforeWatch=ra24Options;
  eventComputedCards=function(e){return ids.has(e.id)?e.cards:beforeCards(e);};
  ra22Token=function(e,c,i,cards){return c.stableRoute && ids.has(e.id)?c.stableRoute.split('/').pop():beforeToken(e,c,i,cards);};
  ra21People=function(c){return c.people?{w:c.people.slice(),g:c.groups.slice()}:beforePeople(c);};
  ra26Participants=function(c,r){return c.people?{...ra21People(c),explicit:[]}:beforeParticipants(c,r);};
  ra26Title=function(e,c,r){
    if(!c.people)return beforeTitle(e,c,r);
    const t=RA_TITLE_BY_ID[c.titleId];
    return t?{title:t,label:c.championship,from:'Event results'}:null;
  };
  ra24Options=function(e,c){
    const options=beforeWatch(e,c);
    if(!c.clip || options.some(o=>o.url===c.clip))return options;
    const clip={kind:'Highlights',publisher:'WWE',url:c.clip,label:'Official match highlights',source:'WWE event results',thumb:c.photo?.[0]||''};
    return [...options,clip].sort((a,b)=>ra24Groups.indexOf(a.kind)-ra24Groups.indexOf(b.kind));
  };
  const update=editionSupplement.update;
  for(const [id,bio] of Object.entries(update.bios)){
    if(WBY[id])WBY[id].bio=bio;
  }
  const dateKey=(t,r)=>JSON.stringify(r.slice(0,3));
  for(const series of update.recentSeries||[]){
    if(EVENT_SERIES.some(s=>s.id===series.id))throw Error('Duplicate series '+series.id);
    EVENT_SERIES.push(series);
    eventIndexBySeries.set(series.id,[]);
  }
  for(const [id,note] of Object.entries(update.seriesNotes||{})){
    const series=EVENT_SERIES.find(s=>s.id===id);
    if(series)series.note=note;
  }
  for(const t of update.recentTitles||[]){
    const {id,p,name,category,source}=t;
    if(!RA_TITLE_BY_ID[id]){
      const item={id,p,name,category,source,since:t.rows[0][0].slice(0,4),
        summary:'Publisher-recognized reigns. Vacancies are not counted as reigns.',videoIds:[],moments:[],curated:false};
      RA_ALL_TITLES.push(item);
      RA_TITLE_BY_ID[id]=item;
      RA_REIGN_SETS[id]={rows:[],source,note:item.summary};
      RA86_COVERAGE[id]={status:'Publisher title history',gaps:[]};
      RA86_END_DATES[id]={};
    }
    for(const [day,holder,end,event] of t.rows){
      if(RA_REIGN_SETS[id].rows.some(r=>r[0]===day&&r[1]===holder))throw Error('Duplicate title reign '+id+'/'+day);
      const r=[day,holder,event];
      RA_REIGN_SETS[id].rows.push(r);
      if(end)(RA86_END_DATES[id]??={})[dateKey(id,r)]={date:end,source,kind:'documented source date'};
    }
  }
  for(const [id,start,date,source] of update.recentEnds||[]){
    const rows=RA_REIGN_SETS[id]?.rows.filter(r=>r[0]===start)||[];
    if(rows.length!==1)throw Error('Missing title reign '+id+'/'+start);
    (RA86_END_DATES[id]??={})[dateKey(id,rows[0])]={date,source,kind:'documented source date'};
  }

  const titlesByDay=new Map();
  for(const t of update.titles){
    const {id,name,category,source}=t;
    if(!RA_TITLE_BY_ID[id]){
      const item={id,p:'WWE',name,category,source,since:t.rows[0][0].slice(0,4),
        summary:'WWE recognition dates. Vacancies are excluded from the reign count.',videoIds:[],moments:[],curated:false};
      RA_ALL_TITLES.push(item);
      RA_TITLE_BY_ID[id]=item;
      RA_REIGN_SETS[id]={rows:[],source,note:item.summary};
      RA86_COVERAGE[id]={status:'WWE title history',gaps:[]};
      RA86_END_DATES[id]={};
    }
    for(const [day,holder,end] of t.rows){
      const r=[day,holder,'WWE title history'];
      RA_REIGN_SETS[id].rows.push(r);
      if(end)(RA86_END_DATES[id]??={})[dateKey(id,r)]={date:end,source,kind:'documented source date'};
    }
  }
  for(const [id,start,date,source] of update.ends){
    const row=RA_REIGN_SETS[id].rows.find(r=>r[0]===start);
    if(row){
      if(row[3]?.includes('end date and event pending'))row[3]='WWE lists the end of this reign on '+date+'.';
      (RA86_END_DATES[id]??={})[dateKey(id,row)]={date,source,kind:'documented source date'};
    }
  }
  for(const [k,t] of Object.entries(RA_REIGN_SETS))for(const r of t.rows){
    titlesByDay.set(JSON.stringify([k,r[0],r[1]]),true);
  }
  for(const [k,p] of Object.entries(update.photos)){
    if(!RA_OFFICIAL_PHOTOS[k])RA_OFFICIAL_PHOTOS[k]=p;
    if(WBY[k])WBY[k].portrait=p;
  }
  const all=new Map(EVENT_EDITIONS.map(e=>[e.id,e]));
  const noteResult=(e,c,winner,method,duration,sourceImportId)=>({
    eventId:e.id,title:c.title,night:c.night||'',date:e.date,venue:[e.venue,e.city].filter(Boolean).join(' · '),
    winner,method,duration,championship:c.championship||'',stipulation:c.type||'',sourceImportId,
    titleOutcome:titlesByDay.has(JSON.stringify([c.titleId,e.date,winner]))?'Won':''
  });
  const additions=[];
  for(const record of update.recentRecords||[]){
    const e=all.get(record.id);
    if(e && e.cards.length)throw Error('Edition collision '+record.id);
    ids.add(record.id);
    additions.push(record);
    all.set(record.id,record);
  }
  for(const [id,d] of Object.entries(update.events)){
    const e=all.get(id);
    if(!e||e.cards.length)throw Error('Edition collision '+id);
    const results={};
    Object.assign(e,{date:d.d,venue:d.v,city:d.c,source:d.s,sources:[{label:d.label,url:d.s}],scope:d.scope,
      complete:false,pending:false,coverage:'partial',summary:d.scope,eventNote:d.scope+'. Other matches or nights may be missing.'});
    if(d.t)e.editionTitle=d.t;
    e.cards=d.r.map(([title,type,duration,winner,method,segment,championship,mid,people,titleId],i)=>{
      const sourceImportId=mid||'history-'+id+'-'+(i+1);
      const c={title,type,duration,championship,people,titleId,groups:[],night:'',matchDate:d.d,entrants:title.split(' vs. '),
        sourceImportId,preshow:segment==='P',session:segment==='D'?'Dark matches':segment==='P'?'Pre-show':'Selected bouts'};
      if(winner)results[i]=noteResult(e,c,winner,method,duration,sourceImportId);
      return c;
    });
    e.displayOrder=e.cards.map((_,i)=>i);
    additions.push({...e,results});
    ids.add(id);
  }
  for(const [id,other] of Object.entries(update.shared))all.get(id).sharedCard=other;
  const originalEdition=editionFor;
  editionFor=function(...args){
    const e=originalEdition(...args);
    return e?.sharedCard?all.get(e.sharedCard):e;
  };
  // Some events contain legitimate immediate rematches. Identical titles do not
  // distinguish them. Resolve those rows by the original card object and slot.
  const indexedResults=new WeakMap(), priorRecord=ra23Record;
  ra23Record=function(e,c){return indexedResults.get(c)||priorRecord(e,c)};
  for(const [id,list] of Object.entries(update.results)){
    const e=all.get(id);
    const cards=eventComputedCards(e);
    for(const [i,winner,method,mid,time] of list){
      const c=cards[i];
      const r=noteResult(e,c,winner,method,time||c.duration||'','rs-'+mid);
      r.sources=[{label:'Ringside Analytics',url:e.source}];
      const key=JSON.stringify([id,r.title,r.night]);
      if(indexedResults.has(c))throw Error('Result collision '+id+'/'+i);
      indexedResults.set(c,r);
      if(!ra23Index.has(key))ra23Index.set(key,r);
      RA23_RESULTS.push(r);
    }
  }
  // Keep previously saved match IDs and title chronology links intact.
  const moreTitles={'Women\'s World Championship':'wwe-womens-world',"WWE Women's Tag Team Championship":'wwe-womens-tag',
    'WWE Tag Team Championship':'wwe-tag-2016',"NXT Women's Championship":'wwe-nxt-womens','NXT North American Championship':'wwe-nxt-north-american'};
  for(const e of editionSupplement.events)for(const c of e.cards)
    if(!c.titleId&&moreTitles[c.championship])c.titleId=moreTitles[c.championship];

  for(const {results,...record} of [...editionSupplement.events,...additions]){
    let e=EVENT_EDITIONS.find(x=>x.id===record.id);
    if(e)Object.assign(e,record);
    else {
      e=record;
      EVENT_EDITIONS.push(e);
      eventIndexBySeries.get(e.series).push(e);
    }
    for(const [i,r] of Object.entries(results)){
      r.sources=e.sources;
      const key=JSON.stringify([e.id,r.title,r.night]);
      if(ra23Index.has(key))throw Error('Duplicate result '+key);
      ra23Index.set(key,r);
      RA23_RESULTS.push(r);
    }
    const prior=moEditions.get(e.id);
    const rows=e.cards.map((card,index)=>({
      ...prior?.rows[index],index,title:card.title,night:card.night || '',
      date:card.matchDate || e.aired || e.date,
      segment:card.night?'Main card':card.session || (card.preshow?'Pre-show':prior?.rows[index]?.segment||'Main card')
    }));
    const groups=[];
    for(const i of e.displayOrder){
      const r=rows[i];
      if(!groups.length||groups.at(-1).night!==r.night||groups.at(-1).segment!==r.segment)
        groups.push({night:r.night,segment:r.segment,date:r.date,indexes:[],order_basis:'Event listing'});
      groups.at(-1).indexes.push(i);
    }
    moEditions.set(e.id,{...prior,id:e.id,rows,groups});
  }
  RA875_INDEX=null;
  ra26Cache=null;
  ra29Apply();
  const previous=ra23Results;
  ra23Results=function(e,c,i,safe){
    const key=ra23Key(e,c,i),r=ra23Record(e,c);
    if(!r||(!c.people&&!r.sourceImportId?.startsWith("rs-"))||safe||ra23Hidden.has(key)||ra29Get(ra22Href(e,c,i),'hidden'))return previous(e,c,i,safe);
    const facts=[['Finish',r.method],['Stipulation',r.stipulation],['Time',r.duration],
      ['Championship',r.championship],['Entering champion',r.enteringChampion],
      ['Title outcome',r.titleOutcome==='Won'?'New champion':r.titleOutcome]];
    return '<section class="ra22-panel ra23-result" id="ra23-result"><div class="ra23-result-head">'+
      '<h2>Match result</h2><button class="btn slim" data-ra23-reveal="'+esc(key)+'">Hide result</button></div>'+
      '<div class="ra23-winner"><div><small>'+(r.winner?'WINNER':'OUTCOME')+'</small><strong>'+esc(r.winner||r.outcome)+'</strong></div></div>'+
      '<dl class="ra22-facts ra23-facts">'+facts.filter(x=>x[1]).map(([name,val])=>'<div><dt>'+name+'</dt><dd>'+esc(val)+'</dd></div>').join('')+'</dl>'+
      (r.context?'<p>'+esc(r.context)+'</p>':'')+'<div class="ra23-sources"><h3>Result sources</h3>'+
      r.sources.map(s=>'<a class="ra23-source" rel="noopener noreferrer" target="_blank" href="'+esc(s.url)+'">'+esc(s.label)+'</a>').join('')+
      '<p class="ra22-note">External pages may reveal other results.</p></div></section>';
  };
})();
