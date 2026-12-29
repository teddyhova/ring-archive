/* Ring Archive: static, sourced recommendations for selected wrestler profiles. */
(() => {
  'use strict';
  const picks = [{"route":"#/match/wrestlemania-1994/m-1whx3n3-6vbfgf-0","event":"WrestleMania X · 1994","title":"Razor Ramon vs. Shawn Michaels","profiles":["scott-hall","shawn-michaels"],"evidence":{"source":"CAGEMATCH","kind":"Fan reviews","url":"https://www.cagematch.net/?id=111&nr=84","checked":"2026-12-07"},"why":"Fans point to how much drama they get out of a single ladder.","viewing":{"kind":"Full match","publisher":"FOX Sports","url":"https://www.foxsports.com/watch/1714383427948"}},{"route":"#/match/summerslam-1992/m-a8ktc0-12kwzow-0","event":"SummerSlam 1992","title":"Bret Hart vs. British Bulldog","profiles":["bret-hart","the-british-bulldog"],"evidence":{"source":"CAGEMATCH","kind":"Fan reviews","url":"https://www.cagematch.net/?id=111&nr=66","checked":"2026-12-07"},"why":"A favorite for the Wembley crowd and how they build suspense without rushing.","viewing":{"kind":"Full match","publisher":"FOX Sports","url":"https://www.foxsports.com/watch/1769204803822"}},{"route":"#/match/summerslam-1992/m-1hzv8c-10g1oi8-0","event":"SummerSlam 1992","title":"Randy Savage vs. Ultimate Warrior","profiles":["randy-savage","the-ultimate-warrior"],"evidence":{"source":"CAGEMATCH","kind":"Fan reviews","url":"https://www.cagematch.net/?id=111&nr=65","checked":"2026-12-07"},"why":"Worth seeing how Savage and Warrior work a slower, more tense match than their WrestleMania meeting.","viewing":{"kind":"Full match","publisher":"WWE","url":"https://www.wwe.com/videos/full-match-randy-savage-vs-ultimate-warrior-wwe-title-match-summerslam-1992"}},{"route":"#/match/wrestlemania-1987/m-j4vfbq-wokavm-0","event":"WrestleMania III · 1987","title":"Ricky Steamboat vs. Randy Savage","profiles":["ricky-steamboat","randy-savage"],"evidence":{"source":"CAGEMATCH","kind":"Fan reviews","url":"https://www.cagematch.net/?id=111&nr=16","checked":"2026-12-07"},"why":"The fast counters and near-falls are what fans still bring up.","viewing":{"kind":"Event chapter","publisher":"WWE Vault","url":"https://www.youtube.com/watch?v=ep-lB_GJxNo&t=6063s"}},{"route":"#/match/summerslam-1991/m-kr3c01-m7yget-0","event":"SummerSlam 1991","title":"Bret Hart vs. Mr. Perfect","profiles":["bret-hart","mr-perfect"],"evidence":{"source":"CAGEMATCH","kind":"Fan reviews","url":"https://www.cagematch.net/?id=111&nr=58","checked":"2026-12-07"},"why":"A technical showcase: Hart’s holds meet Perfect’s sharp pacing and expressive selling.","viewing":{"kind":"Event chapter","publisher":"WWE Vault","url":"https://www.youtube.com/watch?v=E6I3qX1QPA0&t=968s"}},{"route":"#/match/wrestlemania-1994/m-1s9y49x-1dew8wd-0","event":"WrestleMania X · 1994","title":"Bret Hart vs. Owen Hart","profiles":["bret-hart","owen-hart"],"evidence":{"source":"CAGEMATCH","kind":"Fan reviews","url":"https://www.cagematch.net/?id=111&nr=85","checked":"2026-12-07"},"why":"Fans single out the clean counters and how naturally the sibling rivalry comes through.","viewing":{"kind":"Official listing","publisher":"WWE","url":"https://www.youtube.com/watch?v=rsY_MaBuzeY"}},{"route":"#/match/revolution-2020/m-xwmcpn-s6fg5z-0","event":"AEW Revolution 2020","title":"Hangman Page & Kenny Omega vs. The Young Bucks","profiles":["hangman-adam-page","kenny-omega","matt-jackson","nick-jackson"],"evidence":{"source":"CAGEMATCH","kind":"Fan reviews","url":"https://www.cagematch.net/?id=111&nr=12150","checked":"2026-12-07"},"why":"The in-ring callbacks and tension between teammates make the tag wrestling hit harder.","viewing":{"kind":"Official listing","publisher":"AEW","url":"https://www.youtube.com/watch?v=ooYS5qHmZSA"}},{"route":"#/match/full-gear-2020/m-71fe17-3vva7f-0","event":"AEW Full Gear 2020","title":"Hangman Page vs. Kenny Omega","profiles":["hangman-adam-page","kenny-omega"],"evidence":{"source":"CAGEMATCH","kind":"Fan reviews","url":"https://www.cagematch.net/?id=111&nr=23570","checked":"2026-12-07"},"why":"Former partners who know each other’s moves turn a tournament final into a rivalry match.","viewing":{"kind":"Official listing","publisher":"AEW","url":"https://www.youtube.com/watch?v=NWEOsf6YKxo"}},{"route":"#/match/evolution-2018/m-f868ud-9r5pdh-0","event":"WWE Evolution 2018","title":"Becky Lynch vs. Charlotte Flair","profiles":["becky-lynch","charlotte-flair"],"evidence":{"source":"CAGEMATCH","kind":"Fan reviews","url":"https://www.cagematch.net/?id=111&nr=9807","checked":"2026-12-07"},"why":"Fans and WWE’s own year-end list singled out the intensity of their Last Woman Standing match.","editorial":{"source":"WWE’s 2018 list","url":"https://www.wwe.com/article/top-25-matches-of-2018"}}];
  const grouped = new Map();
  const ranks = new Map([['Full match', 0], ['Highlights', 1], ['Event chapter', 2], ['Official listing', 3]]);
  for (const pick of picks) {
    for (const id of pick.profiles) {
      if (!grouped.has(id)) grouped.set(id, []);
      grouped.get(id).push(pick);
    }
  }
  function ext(url, label, css = '') {
    return '<a class="'+css+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
  }
  function card(pick) {
    const media = pick.viewing;
    const viewLabel = media && (media.kind === 'Official listing' || media.kind === 'Event chapter'
      ? media.kind+' · '+media.publisher : media.kind+' at '+media.publisher);
    return '<li class="ra-rec-row">'+
      '<div class="ra-rec-copy"><span class="ra-rec-context">'+esc(pick.event)+'</span>'+
      '<h3><a href="'+esc(pick.route)+'">'+esc(pick.title)+'</a></h3>'+
      '<p>'+esc(pick.why)+'</p>'+
      '<div class="ra-rec-evidence">'+ext(pick.evidence.url, pick.evidence.kind+' on '+pick.evidence.source)+
      (pick.editorial ? ext(pick.editorial.url, pick.editorial.source) : '')+'</div></div>'+
      (media ? '<div class="ra-rec-view">'+ext(media.url,viewLabel,'ra-rec-cta')+'</div>'
        : '<span class="ra-rec-status">Match details only</span>')+'</li>';
  }
  function section(id) {
    const rows = grouped.get(id);
    if (!rows?.length) return '';
    const ordered = [...rows].sort((a,b)=>(ranks.get(a.viewing?.kind)??4)-(ranks.get(b.viewing?.kind)??4));
    return '<section class="ra-rec" aria-labelledby="ra-rec-title">'+
      '<div class="ra-rec-head"><h2 id="ra-rec-title">Recommended matches</h2>'+
      '<p>Selected from fan discussion. Viewing options are labeled separately.</p></div>'+
      '<ul class="ra-rec-list">'+ordered.map(card).join('')+'</ul></section>';
  }
  const previous = renderWrestler;
  renderWrestler = function () {
    const html = previous.apply(this, arguments);
    if (state.tab !== 'overview' || (typeof ra97Safe !== 'undefined' && ra97Safe)) return html;
    const recommendation = section(slug(state.slug || ''));
    if (!recommendation) return html;
    // Place after native profile tabs, before the overview content.
    const at = html.indexOf('</div>', html.indexOf('<div class="tabs" role="tablist">'));
    if (!html.includes('<div class="tabs" role="tablist">') || at < 0) return html;
    return html.slice(0, at+6) + recommendation + html.slice(at+6);
  };
  if (state.view === "wrestler") render();
})();
