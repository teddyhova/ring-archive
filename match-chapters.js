/* Ring Archive: source timestamps for two WWE Vault broadcasts. */
(()=>{
'use strict';
const data=[{"route":"#/match/summerslam-1991/m-snk8b4-2njltg-0","id":"E6I3qX1QPA0","at":145},{"route":"#/match/summerslam-1991/m-kr3c01-m7yget-0","id":"E6I3qX1QPA0","at":968},{"route":"#/match/summerslam-1991/m-j3hoxw-1vidryk-0","id":"E6I3qX1QPA0","at":2288},{"route":"#/match/summerslam-1991/m-1l0cbx0-1ju6tgc-0","id":"E6I3qX1QPA0","at":3125},{"route":"#/match/summerslam-1991/m-eh9428-d60kig-0","id":"E6I3qX1QPA0","at":4299},{"route":"#/match/summerslam-1991/m-1uyqte4-kfr2hc-0","id":"E6I3qX1QPA0","at":5230},{"route":"#/match/summerslam-1991/m-115ae4g-pjl8m8-0","id":"E6I3qX1QPA0","at":6706},{"route":"#/match/summerslam-1991/m-1s97x4x-yk71ox-0","id":"E6I3qX1QPA0","at":7290},{"route":"#/match/wrestlemania-1987/m-u0hthn-1u3ogpz-0","id":"ep-lB_GJxNo","at":376},{"route":"#/match/wrestlemania-1987/m-d4h4b5-6fxqr5-0","id":"ep-lB_GJxNo","at":879},{"route":"#/match/wrestlemania-1987/m-1to3jac-1c9l48s-0","id":"ep-lB_GJxNo","at":1768},{"route":"#/match/wrestlemania-1987/m-7virl7-501uqf-0","id":"ep-lB_GJxNo","at":2312},{"route":"#/match/wrestlemania-1987/m-880fzk-nfhyw-0","id":"ep-lB_GJxNo","at":2840},{"route":"#/match/wrestlemania-1987/m-1l7yxjy-d4qkrq-0","id":"ep-lB_GJxNo","at":3555},{"route":"#/match/wrestlemania-1987/m-hstn3t-vc4ab5-0","id":"ep-lB_GJxNo","at":4452},{"route":"#/match/wrestlemania-1987/m-13y6ojc-6st33c-0","id":"ep-lB_GJxNo","at":5349},{"route":"#/match/wrestlemania-1987/m-j4vfbq-wokavm-0","id":"ep-lB_GJxNo","at":6063},{"route":"#/match/wrestlemania-1987/m-1wj3g1z-1asitnr-0","id":"ep-lB_GJxNo","at":7413},{"route":"#/match/wrestlemania-1987/m-437x31-14k68j9-0","id":"ep-lB_GJxNo","at":8300},{"route":"#/match/wrestlemania-1987/m-1ih8e02-am0cpe-0","id":"ep-lB_GJxNo","at":8991}];
const map=new Map(data.map(r=>[r.route,r]));
const editions=new Set(data.map(r=>r.route.split('/')[2]));
function locate(edition,card){
 if(!edition||!card||!editions.has(edition.id))return null;
 const cards=eventComputedCards(edition);
 let i=cards.indexOf(card);
 if(i<0){
  const indices=cards.flatMap((entry,j)=>entry.title===card.title&&String(entry.night||'')===String(card.night||'')?[j]:[]);
  if(indices.length!==1)return null;
  [i]=indices;
 }
 return map.get(ra22Href(edition,card,i,cards))||null;
}
function chapterUrl(row){return 'https://www.youtube.com/watch?v='+row.id+'&t='+row.at+'s';}
const previousOptions=ra24Options;
ra24Options=function(edition,card){
 const options=previousOptions(edition,card);
 const row=locate(edition,card);
 if(!row)return options;
 const url=chapterUrl(row);
 if(options.some(x=>x.url===url))return options;
 return [...options,{kind:'Event / chapter',publisher:'WWE Vault',url,start:row.at,label:'Match chapter in the full broadcast',source:'Publisher chapter'}]
  .sort((a,b)=>ra24Groups.indexOf(a.kind)-ra24Groups.indexOf(b.kind));
};
// Keep the existing format filter, focus behavior, spoiler logic and Watch Hub.
const previousCards=ra24Cards;
ra24Cards=function(edition,card,i,safe,filter='All'){
 const html=previousCards(edition,card,i,safe,filter);
 const row=locate(edition,card);
 if(!row)return html;
 return html.replace('href="'+esc(chapterUrl(row))+'" target="_blank" rel="noopener noreferrer">Open source',
  'href="'+esc(chapterUrl(row))+'" target="_blank" rel="noopener noreferrer">Watch at '+esc(ra96Clock(row.at))+' on YouTube');
};
render();
})();
