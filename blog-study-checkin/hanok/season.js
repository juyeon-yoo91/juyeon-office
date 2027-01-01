/* Optional seasonal view. All counts are projections of the existing study summary.
   Annual sticker progress uses local storage. Ticket redemption requires explicit server support. */
(() => {
  'use strict';
  const $el = selector => document.querySelector(selector);
  if (!document.createElement('dialog').showModal || typeof renderTab !== 'function' ||
      !getComputedStyle(document.documentElement).getPropertyValue('--hk-loaded').trim()) return;
  const stages = [
    [0,'눈 쌓인 빈터','눈길 끝에 우리 반의 집터가 생겼어요.'],
    [50,'돌계단 놓기','눈을 치우고 단단한 돌계단을 놓았어요.'],
    [100,'기둥 세우기','붉은 기둥 네 개가 지붕을 기다려요.'],
    [150,'기와지붕 얹기','기와를 한 장씩 올려 지붕을 덮었어요.'],
    [200,'첫 한옥 완성','창호 너머로 따뜻한 불빛이 새어 나와요.'],
    [400,'소나무 심기','마당 왼편에 푸른 소나무가 자랐어요.'],
    [600,'매화 피우기','눈 속에서 분홍 매화가 피어났어요.'],
    [800,'색동 연 날리기','지붕 위로 색동 연이 날아올랐어요.'],
    [1000,'한옥마을 완성','이웃집에도 불이 켜지고 밤하늘에 불꽃이 피어요.']
  ];
  const format = n => n.toLocaleString('ko-KR');
  const position = i => (i % 3 * 50) + '% ' + (Math.floor(i / 3) * 50) + '%';
  const icon = i => '<i aria-hidden="true" class="hk-icon" style="background-position:'+position(i)+'"></i>';
  const art = i => '<span class="hk-land" aria-hidden="true"><span style="background-position:'+position(i)+'"></span></span>';
  const button = (action, label, cls='', attrs='') => '<button type="button" class="hk-button '+cls+'" data-hk="'+action+'" '+attrs+'>'+label+'</button>';
  const shortDate = d => Number(d.slice(5,7)) + '/' + Number(d.slice(8));
  const own = m => !!m && m.nickname === meMember()?.nickname;
  const OPEN = '2027-01-01';
  const midnightKST = Date.parse(OPEN+'T00:00:00+09:00');
  const locked = () => Date.now() < midnightKST;
  // Keep campaign time separate from the 02:00 check-in rollover.
  // Sum posted articles by date, never category ticks, shields or December totals.
  function mission() {
    const s=state.summary;
    if(!s?.study?.end || !s.study.start || !s.study.today || !Array.isArray(s.members)) return null;
    const {start, end, today}=s.study;
    if(start>OPEN || end<OPEN || today<OPEN) return null;
    const last=[today,end,new Date(Date.now()+9*3600000).toISOString().slice(0,10)].sort()[0];
    const days=[];
    for(let d=OPEN; d<=last; d=addDays(d,1)) days.push(d);
    const contribution=m=>{
      // Older January summaries without per-day counts may supply only the monthly total.
      if(start===OPEN && !m.day_posts && Number.isInteger(m.total) && m.total>=0) return m.total;
      return days.reduce((sum,d)=>sum+postCountOf(m,d),0);
    };
    const total=s.members.reduce((sum,m)=>sum+contribution(m),0);
    const progress=Math.min(1000,total);
    const index=stages.filter(([min])=>min<=progress).length-1;
    const mine=meMember();
    return {index,total,progress,range:'1/1부터',contribution:mine?contribution(mine):null};
  }
  const lockIcon='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/></svg>';
  function classmates() {
    const s = state.summary;
    if (!s?.study?.today) return '';
    const d = s.study.today;
    const group = s.members.filter(m => isTreeDay(m,d));
    const few = group.slice(0,3).map(m=>avFaceHtml(m)).join('');
    return '<span class="hk-faces">'+few+'</span><span>오늘 <strong>' +group.length+'명</strong>이 '+(d<BOK_START_DATE?'트리를':'복주머니를')+' 완성했어요.'+'</span>';
  }
  function drawHome(){
    const wrap=$el('#hkHome');
    const before=locked();
    const v=before?null:mission();
    wrap.hidden=false;
    wrap.classList.toggle('hk-locked',before);
    wrap.classList.toggle('hk-started',!!v);
    if(!v){
      wrap.classList.remove('hk-night');
      wrap.innerHTML=before
        ? '<div class="hk-teaser" aria-disabled="true">'+art(6)+'<div>'+lockIcon+'<h2>같이 한옥 만들기는<br>1월 1일에 열려요</h2><small>우리 반 공동 미션 · 1,000편</small></div></div>'
        : '<div class="hk-wait">'+icon(0)+'<div><b>우리 반 한옥마을</b><p>1월 출석 기록을 기다리고 있어요.</p></div>'+button("album","앨범 ›")+'</div>';
      return;
    }
    const {index:i,total,progress}=v;
    const done = i===8;
    const next=stages[i+1],left=next?next[0]-total:0;
    const hints=['돌계단을 놓을 수 있어요.','기둥을 세울 수 있어요.','기와지붕을 얹어요.','첫 한옥이 완성돼요.','소나무가 자라요.','매화가 피어요.','색동 연을 띄워요.','밤하늘에 불꽃이 피어요.'];
    const line = done?button('album',icon(3)+'<b>마을 완성</b> · 설날 밤 다시 보기 ›','hk-ending'):'<span><b>'+(left===1?'한 편':format(left)+'편')+'</b> 더 쓰면 '+hints[i]+'</span>';
    wrap.classList.toggle('hk-night',done);
    wrap.hidden = false;
    wrap.innerHTML = '<div class="hk-scene"><div class="hk-kicker">설맞이 공동 미션</div>'+
      '<h2>'+(done?'천 편으로 지은 마을':'우리 반 한옥마을')+'</h2>'+
      button('album',art(i),'hk-wide','aria-label="한옥마을 성장 앨범 열기 · 현재 '+stages[i][1]+'"')+'</div>'+
      '<div class="hk-tally"><div class="hk-row"><div><b class="hk-number">'+format(total)+'</b> / 1,000편</div>'+
      button('album','마을 앨범 <span aria-hidden="true">›</span>','hk-more')+'</div>'+
      '<div class="hk-bar" role="progressbar" aria-label="한옥마을 공동 미션" aria-valuenow="'+progress+'" aria-valuemin="0" aria-valuemax="1000"><span style="width:'+progress/10+'%">'+icon(7)+'</span></div>'+
      '<div class="hk-row hk-desc">'+line+'</div></div>';
  }
  const modal=document.createElement('dialog');
  modal.className='hk-dialog';
  modal.setAttribute('aria-labelledby','hkTitle');
  document.body.append(modal);
  let timer=0;
  function stop(){ clearInterval(timer); timer=0; }
  function close(){ stop(); modal.close(); }
  modal.addEventListener('close',stop);
  modal.addEventListener('click',e=>{
    if(e.target!==modal) return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) close();
  });
  function show(title,html) {
    modal.innerHTML = '<div class="hk-row hk-title"><h2 id="hkTitle">'+title+'</h2>'+
      button('close','×','hk-close','aria-label="닫기" autofocus')+'</div>'+html;
    modal.showModal();
    modal.scrollTop=0;
  }
  function album(){
    if(locked())return;
    const v=mission();
    let scene=v?.index ?? 0;
    show('마을 성장 앨범','<div class="hk-album"><div id="hkFrame"></div>'+
      '<div class="hk-row hk-play">'+button('previous','‹','','aria-label="이전 장면"')+
      button('play','처음부터 보기')+button('next','›','','aria-label="다음 장면"')+'</div>'+
      '<div class="hk-thumbs">'+stages.map(([goal,name],i)=>button('view',art(i)+'<b>'+format(goal)+'편</b>','',
        'data-index="'+i+'" aria-label="'+name+' '+goal+'편"')).join('')+'</div></div>'+
      '<div class="hk-explain"><b>'+(v?v.range+' · 우리 반 '+format(v.total)+'편'+(v.contribution===null?'':' · 나 '+v.contribution+'편'):'1월 출석 기록을 기다리고 있어요.')+'</b>'+
      '<p>1월 1일부터 우리 반이 체크한 모든 글을 모아요. 하루에 몇 편을 쓰든 전부 쌓여요. 방어권은 편수에 포함되지 않아요.</p></div>');
    const play=modal.querySelector('[data-hk="play"]');
    const paint=()=>{
      const [goal,name,caption]=stages[scene];
      $el('#hkFrame').innerHTML = art(scene)+'<div class="hk-row"><strong>'+name+'</strong><span class="hk-tag">'+
        (!v||scene>v.index?'미리보기':scene===v.index?'현재 단계':'달성')+' · '+format(goal)+'편</span></div><p>'+caption+'</p>';
      play.textContent=timer?'일시 정지':scene>0&&scene<8?'이어서 보기':'처음부터 보기';
      modal.querySelector('[data-hk="previous"]').disabled=scene===0;
      modal.querySelector('[data-hk="next"]').disabled=scene===8;
      modal.querySelectorAll('[data-index]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===scene)));
    };
    modal.querySelector('.hk-album').onclick = e=>{
      const b=e.target.closest('[data-hk]');
      if(!b)return;
      const was=timer;
      stop();
      if(b.dataset.hk==='play'&&!was){
        if(scene===8) scene=0;
        timer=setInterval(()=>{scene++; if(scene>=8)stop(); paint();},1450);
      } else if(b.dataset.hk==='view') scene=Number(b.dataset.index);
      else if(b.dataset.hk==='previous') scene--;
      else if(b.dataset.hk==='next') scene++;
      paint();
    };
    paint();
  }
  const grid=$el('#gridScroll'), board=$el('#tab-board');
  const boardCard=$el('#boardPodiumCard');
  const sub=$el('#boardSide').parentElement;
  const tools=document.createElement('div');
  tools.id='hkTools';
  tools.innerHTML='<div class="hk-row"><h2>우리 반 복주머니</h2>'+button('write','✎ 글 체크','hk-accent')+'</div>'+
    '<div class="hk-social" id="hkToday"></div>'+
    '<div class="hk-tabs">'+button('rows','전체 복주머니')+button('ranks','이번 달 순위')+button('mine','내 기록')+'</div>'+
    '<div id="hkFilter"><div class="hk-row"><label><input id="hkFind" type="search" placeholder="이름 찾기" aria-label="스터디원 이름 찾기"></label>'+
    button('today','오늘로')+button('legend','배지 안내')+'</div><p id="hkHint">이름이나 날짜 칸을 눌러 기록을 확인해 보세요.</p></div>';
  board.prepend(tools);
  function view(rank) {
    boardCard.hidden=rank===false;
    $el('#recapEntry').hidden=!rank;
    sub.hidden=grid.parentElement.hidden=$el('#hkFilter').hidden=rank;
    tools.querySelector('[data-hk="rows"]').setAttribute('aria-pressed',String(!rank));
    tools.querySelector('[data-hk="ranks"]').setAttribute('aria-pressed',String(rank));
    if (!rank) scrollBoardToToday();
  }
  const find = $el('#hkFind');
  // Only take over single-finger horizontal drags. Keep taps, zoom and
  // vertical scrolling native, even when a search leaves only one row.
  let swipe=null;
  grid.addEventListener('touchstart',e=>{
    const t=e.touches[0];
    swipe=e.touches.length===1 ? {x:t.clientX,y:t.clientY,left:grid.scrollLeft,locked:false} : null;
  },{passive:true});
  grid.addEventListener('touchmove',e=>{
    if(!swipe || e.touches.length!==1 || !e.cancelable){swipe=null;return;}
    const t=e.touches[0],dx=t.clientX-swipe.x,dy=t.clientY-swipe.y;
    if(!swipe.locked){
      if(Math.max(Math.abs(dx),Math.abs(dy))<5)return;
      if(Math.abs(dy)>=Math.abs(dx)){swipe=null;return;}
      swipe.locked=true;
    }
    e.preventDefault();
    grid.scrollLeft=swipe.left-dx;
  },{passive:false});
  for(const type of ['touchend','touchcancel']){
    grid.addEventListener(type,()=>{swipe=null;},{passive:true});
  }
  // Discard vertical drift on sideways trackpad gestures, not zoom events.
  grid.addEventListener('wheel',e=>{
    if(!e.cancelable || e.ctrlKey || e.shiftKey || e.deltaMode!==0 ||
       !e.deltaY || Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;
    e.preventDefault();
    grid.scrollLeft+=e.deltaX;
  },{passive:false});
  if(window.ResizeObserver){
    const sizing=new ResizeObserver(([entry])=>{
      if(!entry.contentRect.width) return;
      const table=grid.querySelector('table'), name=grid.querySelector('th.nick');
      if(!name || !table) return;
      const remaining=grid.clientWidth-name.offsetWidth;
      const day=Math.floor(remaining/(remaining<175 ? 4 : remaining>330 ? 8 : 5));
      grid.style.setProperty('--hk-size',Math.max(34,Math.min(54,day))+'px');
      if(!grid.dataset.hkAligned){scrollBoardToToday();grid.dataset.hkAligned='yes';}
    });
    sizing.observe(grid);
  }
  function filter(){
    const key=find.value.trim().toLowerCase();
    let hits=0;
    for(const r of grid.querySelectorAll('tbody tr')){
      const match=r.cells[0].title.toLowerCase().includes(key);
      if(match)hits++;
      r.hidden=!match&&!r.classList.contains('me');
    }
    $el('#hkHint').textContent=key ? (hits?hits+'명 찾았어요.':'일치하는 이름이 없어요.') : '이름이나 날짜 칸을 눌러 기록을 확인해 보세요.';
  }
  find.addEventListener('input',()=>{filter();grid.scrollTop=0;});
  function boardUpdate() {
    const s=state.summary;
    if(!s?.study || !grid.querySelector('table')) return;
    grid.setAttribute('aria-label','월간 출석 기록');
    $el('#hkToday').innerHTML=classmates();
    const td=grid.querySelector('[data-today="1"]')?.cellIndex;
    for(const row of grid.querySelectorAll('tbody tr')){
      const cell=row.cells[0];
      const name=cell.querySelector('.nickin');
      name.tabIndex=0;
      name.setAttribute('role','button');
      name.setAttribute('aria-label',cell.title+'님 출석 기록 보기');
      if(td) row.cells[td].classList.add('hk-current');
    }
    filter();
  }
  function person(m,date) {
    const s=state.summary.study, n=m.nickname, t=s.today;
    const shields=computeTreeShields(m,s).shieldedDates;
    const end=t<s.start?s.start:t>s.end?s.end:t;
    const d=date||end;
    const earliest=addDays(s.end,-6);
    const pivot=addDays(d,d>=end?-6:-3);
    const start=pivot<s.start?s.start:pivot>earliest?earliest:pivot;
    const days=Array.from({length:7},(_,i)=>addDays(start,i)).filter(x=>x>=s.start&&x<=s.end);
    const badge=heartBadgeNick(n)+fireBadge(m)+questMedalBadge(n);
    const metric=(v,k)=>'<div><strong>'+v+'</strong><small>'+k+'</small></div>';
    show(own(m)?'내 기록':'친구의 복주머니',
      '<div class="hk-profile">'+avatarSvg(avOfMember(m).equip,{})+'<div><strong>'+esc(n)+'</strong> '+badge+
      '<p>이번 달 최고 '+computeTreeStreak(m,s).best+'일 연속 완성</p></div></div>'+
      '<div class="hk-stats">'+metric((Number(m.total)||0)+'편','쓴 글')+
      metric(questWeeksCompletedOf(n)+'주','과제 완주')+'</div>'+
      '<div id="hkDetail" aria-live="polite"></div><div class="hk-days"></div>'+
      (own(m) ? button('closet','내 캐릭터와 옷장 열기','hk-accent hk-wide') : ''));
    const dayState=x=>x>t?'아직 오지 않은 날':shields.has(x)?'방어권 사용':isTreeDay(m,x)?
      (x<BOK_START_DATE?'트리':'복주머니')+' 완성':postCountOf(m,x)?'글 체크':'기록 없음';
    function detail(x){
      const count=postCountOf(m,x), arr=typesOfDay(m,x);
      $el('#hkDetail').innerHTML='<div class="hk-row"><b>'+esc(fmtMDW(x))+'</b><b>'+dayState(x)+'</b></div><p>'+
        (x>t?'해당 날짜부터 기록할 수 있어요.':count?count+'편 · '+esc(arr.join(' · ')):'이날 체크한 글이 없어요.')+'</p>';
      for(const b of modal.querySelectorAll('[data-date]')) b.setAttribute('aria-pressed',String(b.dataset.date===x));
    }
    const week=modal.querySelector('.hk-days');
    week.innerHTML=days.map(x=>{
      const types=typesOfDay(m,x);
      const mark=x<=t&&isTreeDay(m,x,shields)?'<span class="dot v3 '+(shields.has(x)?'c-shield':'c-all')+'">'+markForDate(x)+'</span>':
        types.length?'<span class="dot '+cellV(types)+' '+comboCls(types)+'">'+esc(cellLabel(types))+'</span>':'<span>·</span>';
      return button('day',Number(x.slice(8))+mark,'','data-date="'+esc(x)+'" aria-label="'+esc(fmtMDW(x)+' '+dayState(x))+'"');
    }).join('');
    week.onclick=e=>{const x=e.target.closest('[data-date]')?.dataset.date;if(x)detail(x);};
    detail(d);
  }
  function openRow(cell){
    const row=cell.parentElement;
    const m=state.summary?.members.find(m=>m.nickname===row.cells[0].title);
    if(!m)return;
    const date=cell.classList.contains('day')?state.summary.study.month+'-'+pad2(cell.cellIndex):null;
    person(m,date);
  }
  grid.addEventListener('click',e=>{
    const cell=e.target.closest('td.nick,td.day');
    if(cell) openRow(cell);
  });
  grid.addEventListener('keydown',e=>{
    if((e.key==='Enter'||e.key===' ')&&e.target.matches('.nickin')){
      e.preventDefault();openRow(e.target.closest('td'));
    }
  });
  function legend(){
    show('복주머니 읽는 법','<div class="hk-explain">'+
      '<b>💖 피드백 왕</b><p>피드백을 한 번 이상 쓴 친구 중 누적 횟수 상위 3명이에요. 동점이면 피드백 코인, 이름순으로 정해요.</p>'+
      '<b>🔥 연속 완성</b><p>이번 달에 5일 이상 연속으로 완성한 적이 있으면 불꽃이 남아요. 방어권으로 채운 날도 포함돼요.</p>'+
      '<b>🏅 과제 완주</b><p>메달 옆 숫자는 주간 과제를 모두 마친 주의 수예요.</p>'+
      '<b>하루에 CPA 포함 3편 이상</b><p>완성한 날에는 '+shortDate(BOK_START_DATE)+'부터 복주머니가, 그전에는 트리가 보여요. C는 CPA, 홈은 홈피드, 검은 검색형이에요.</p></div>');
  }
  // Re-use the app's actual cards so submitting a mission still uses the same check-in.
  const nav=$el('.tabs-box'), home=$el('#tab-home'), hero=$el('#heroCard');
  if(window.ResizeObserver){
    // Measure the controls, not the height we are setting on the calendar.
    const fitBoard=new ResizeObserver(()=>{
      if(!grid.clientWidth)return;
      const frame=Math.ceil(grid.getBoundingClientRect().top+window.scrollY+nav.offsetHeight)+8;
      grid.style.setProperty('--hk-frame',frame+'px');
    });
    for(const part of [tools,nav,$el('.holiday-head'),$el('#banner')]) fitBoard.observe(part);
  }
  const shelf=document.createElement('section');
  shelf.id='tab-awards';shelf.hidden=true;
  home.after(shelf);
  const ribbonIcon='<span class="aj-ribbon" aria-hidden="true">'+icon(7)+'</span>';
  nav.querySelector('[data-tab="resources"]').insertAdjacentHTML('afterend',
    '<button type="button" data-tab="awards" class="tab" aria-controls="tab-awards">'+ribbonIcon+'업적함</button>');
  nav.classList.add('aj-nav');
  const awardButton=nav.querySelector('[data-tab="awards"]');
  awardButton.onclick=()=>switchTab('awards');
  // A dated entry is [posts, CPA/home/search bitmask, shield]. No names of classmates, URLs or content.
  const yearStart='2027-01-01',yearEnd='2027-12-31';
  let selectedFilter=0,awards=[],shelfOwner='',archive={},seen='',synced=false,canSave=true;
  function saveBook(){
    if(!shelfOwner||state.demo)return;
    try{localStorage.setItem(shelfOwner,JSON.stringify({days:archive,seen}));canSave=true;}catch{canSave=false;}
  }
  function updateJournal(){
    const m=meMember(),s=state.summary?.study;
    const key=m?'hk-annual-2027:'+encodeURIComponent(m.nickname.toLowerCase()):'';
    if(key!==shelfOwner){
      shelfOwner=key;archive={};seen='';selectedFilter=0;nearly=false;preview=false;canSave=true;
      if(key&&!state.demo)try{
        const saved=JSON.parse(localStorage.getItem(key));
        if(saved?.days&&typeof saved.days==='object'&&!Array.isArray(saved.days)){archive=saved.days;seen=saved.seen||'';}
      }catch{}
    }
    synced=false;
    if(m&&s?.start&&s.end&&s.today&&s.today>=yearStart){
      // Prefer the server's complete, authenticated yearly history if present.
      const book=m.year_book_2027;
      const original=JSON.stringify(archive);
      if(book?.complete===true&&book.days&&typeof book.days==='object'&&!Array.isArray(book.days)){
        archive={};
        for(const [date,row] of Object.entries(book.days)){
          if(/^2027-\d\d-\d\d$/.test(date)&&date<=s.today&&Array.isArray(row)&&Number.isSafeInteger(row[0])&&row[0]>=0)
            archive[date]=[row[0],Number(row[1])&7,row[2]?1:0];
        }
        synced=true;
      }
      const shields=computeTreeShields(m,s).shieldedDates;
      for(let date=s.start<yearStart?yearStart:s.start;date<=s.today&&date<=s.end&&date<=yearEnd;date=addDays(date,1)){
        const n=postCountOf(m,date),types=typesOfDay(m,date),shield=shields.has(date);
        const mask=(types.includes('CPA')?1:0)+(types.includes('홈피드')?2:0)+(types.includes('검색형')?4:0);
        if(n||shield)archive[date]=[n,mask,shield?1:0];
        else delete archive[date];
      }
      if(JSON.stringify(archive)!==original)saveBook();
    }
    awards=marksFor(archive,s?.today||'');
    const ids=awards.filter(a=>a.done).map(a=>a.id).join();
    awardButton.classList.toggle('aj-new',!!ids&&seen!==ids&&state.tab!=='awards');
  }
  function marksFor(records,today){
    let days=0,posts=0,run=0,best=0,full=0,cpa=0,homeDays=0,searchDays=0,variety=0,weekends=0,marathon=0,last='';
    for(const d of Object.keys(records).sort()){
      if(d<yearStart||d>yearEnd||d>today||!Array.isArray(records[d]))continue;
      const [n,mask,shield]=records[d];
      if(!Number.isSafeInteger(n)||n<0)continue;
      if((n>=3&&(mask&1))||shield)full++;
      if(!n)continue;
      const adjacent=!!last&&addDays(last,1)===d;
      days++;posts+=n;run=adjacent?run+1:1;best=Math.max(run,best);
      if(mask&1)cpa++;
      if(mask&2)homeDays++;
      if(mask&4)searchDays++;
      if(mask===7&&n>=3)variety++;
      if(n>=5)marathon++;
      if(dowOf(d)===0&&adjacent)weekends++;
      last=d;
    }
    const rows=[];
    const add=(group,name,value,target,unit,goal)=>rows.push({id:rows.length,group,name,value,target,unit,goal,done:value>=target});
    function set(group,value,goals,names,unit,goal){
      goals.forEach((n,i)=>add(group,names[i],value,n,unit,goal(n)));
    }
    set('매일 한 편',days,[1,30,100,200,300,365],
      ['첫 장을 열어요','쑥쑥 한 달','백 일의 조각','달빛 단골','포근한 삼백 일','일 년 개근상'],'일',
      n=>n===365?'하루도 빠짐없이 365일 쓰기':n===1?'첫 글 한 편 쓰기':'하루 한 편 이상 쓴 날 '+n+'일');
    set('연속 글쓰기',best,[3,7,30,100,200,300],
      ['삼일빵','폴짝 일주일','딸기우유 한 달','백 일의 질주','비가 와도 총총','우주로 출발!'],'일',
      n=>n+'일 연속으로 한 편 이상 쓰기');
    set('하루 미션',full,[3,10,30,100,200,300],
      ['푸딩 한 입','딸기 저글링','오븐 장갑','백 층 팬케이크','딸기 한가득','파티를 열자!'],'일',
      n=>'하루 미션 '+n+'일 완성하기');
    set('차곡차곡 쓴 글',posts,[10,50,100,200,500,1000],
      ['다람쥐 메모장','수달의 노트북','백 장의 추억','꼬마 도서관','타자기의 달인','천 편의 작가'],'편',
      n=>'올해 쓴 글 '+format(n)+'편 모으기');
    const special='나만의 글 습관';
    add(special,'주말 소풍',weekends,30,'회','토·일 모두 글 쓴 주말 30번');
    add(special,'세 가지 물감',variety,50,'일','세 종류를 모두 쓴 날 50일');
    add(special,'반짝이는 별',cpa,200,'일','CPA 글 쓴 날 200일');
    add(special,'홈피드 편지',homeDays,100,'일','홈피드 글 쓴 날 100일');
    add(special,'검색어 풍선',searchDays,100,'일','검색형 글 쓴 날 100일');
    add(special,'다섯 편의 선물',marathon,100,'일','하루 다섯 편 이상 쓴 날 100일');
    return rows;
  }
  // Crop the original pencil sheets with CSS. Incomplete stickers show the actual fraction.
  const stationery=[
    [12,17,299,312],[348,27,595,306],[624,31,922,304],[924,28,1253,301],
    [17,317,305,627],[326,333,590,622],[684,315,870,625],[939,344,1243,620],
    [6,636,300,928],[309,647,601,938],[608,631,923,936],[936,634,1252,935],
    [7,945,301,1249],[306,972,601,1235],[615,950,920,1250],[940,975,1251,1243]
  ];
  const animals=[
    [12,8,232,238],[242,12,449,238],[456,9,680,239],[684,12,911,239],[916,11,1134,240],[1137,9,1370,240],
    [10,257,230,474],[232,259,456,472],[457,256,670,475],[674,250,905,472],[918,258,1132,475],[1133,244,1370,475],
    [10,487,236,706],[237,479,440,706],[450,490,677,707],[681,487,904,707],[905,490,1128,706],[1132,486,1366,706],
    [3,721,231,926],[232,720,446,920],[453,720,671,926],[687,713,894,923],[904,714,1131,923],[1146,711,1368,922],
    [2,939,235,1142],[244,931,445,1143],[447,930,677,1143],[681,940,905,1138],[908,929,1119,1143],[1135,928,1370,1143]
  ];
  // A negative number indexes the stationery sheet, starting with -1.
  const stickers=[-1,1,-3,3,-4,5, -5,7,-7,9,-6,11, -9,13,-10,15,-8,-11, 18,19,-14,21,-15,23, -12,25,26,-16,28,29];
  const notes=[
    '첫 장을 살짝 넘겨 볼까?','한 달만큼 자란 새싹이야!','백 일을 한 땀씩 꿰맸어.','이백 밤, 달님도 내 독자야.','삼백 일을 포근히 걸쳤어.','빈칸 하나 없는 나의 일 년!',
    '작심삼일, 벌써 해냈어!','일주일을 폴짝 뛰어넘었어.','한 달 내내 달달했어.','백 일을 쉬지 않고 달렸어!','비가 와도 이백 일 내내 총총.','삼백 일째, 우주까지 날아갈래!',
    '세 번의 완성은 푸딩 한 입.','열 번을 가볍게 톡톡!','서른 번 구워 낸 하루.','백 겹을 쌓고 꿀을 사르르.','이백 일의 딸기가 한가득!','삼백 번째 촛불을 켜자!',
    '열 편을 볼에 쏙쏙.','쉰 편째도 타닥타닥.','백 편의 순간을 찰칵!','이백 편이면 내 방이 도서관.','오백 편째, 엔터를 탁!','천 편을 쓴 작가님께 박수를!',
    '토요일도 일요일도 같이 썼어.','글 세 종류를 한 팔레트에!','이백 개의 별을 꼭 안았어.','백 일의 기록에 리본을 묶었어.','백 일의 검색어가 둥실둥실.','백 번이나 다섯 편을 해냈어!'
  ];
  function sketch(index){
    const paper=index<0;
    const [l,t,r,b]=paper?stationery[-1-index]:animals[index];
    const [w,h]=paper?[1254,1254]:[1374,1145];
    const x=r-l,y=b-t,k=100/Math.max(x,y);
    return '<span aria-hidden="true" class="aj-art"><i class="'+(paper?'stationery':'animals')+'" style="width:'+x*k+'%;height:'+y*k+'%;background-size:'+w/x*100+'% '+h/y*100+'%;background-position:'+l/(w-x)*100+'% '+t/(h-y)*100+'%"></i></span>';
  }
  function medallion(a){
    const n=Math.min(a.value,a.target),fill=n/a.target*100;
    const ring='<span class="aj-ring" aria-hidden="true"><svg viewBox="0 0 108 108"><circle cx="54" cy="54" r="47"/>'+
      (n?'<circle cx="54" cy="54" r="47" pathLength="100" stroke-dasharray="'+fill+' 100" transform="rotate(-90 54 54)"/>':'')+'</svg>'+
      '<span><strong>'+format(n)+'</strong><span>'+format(a.target)+a.unit+'</span></span></span>';
    return '<span class="aj-paper shade'+(a.id%6)+'">'+sketch(stickers[a.id])+
      (a.done?'<span class="aj-tick" aria-hidden="true">✓</span>':ring)+'</span>';
  }
  const ratio=a=>Math.min(a.value,a.target)+' / '+a.target+a.unit;
  const pct=a=>Math.min(1,a.value/a.target);
  let nearly=false,preview=false;

  function drawJournal(){
    const member=meMember(),study=state.summary?.study;
    const ids=awards.filter(a=>a.done).map(a=>a.id).join();
    if(ids!==seen&&member&&study?.today){seen=ids;saveBook();}
    awardButton.classList.remove('aj-new');
    const list=awards,earned=list.filter(a=>a.done).length;
    const shown=list.filter(a=>!selectedFilter || a.done===(selectedFilter===1));
    const useSort=nearly&&selectedFilter!==1;
    if(useSort)shown.sort((a,b)=>Number(a.done)-Number(b.done)||pct(b)-pct(a)||a.id-b.id);
    const tiles=items=>'<div class="aj-tiles">'+items.map(a=>
        '<button class="aj-stamp'+(a.done?' got':'')+'" type="button" data-award="'+a.id+'" aria-label="'+a.name+' · '+(a.done?'획득':ratio(a))+' · '+a.goal+'">'+medallion(a)+
        '<b>'+a.name+'</b><small>'+(a.done?notes[a.id]:a.goal)+'</small></button>').join('')+'</div>';
    const groups=[...new Set(list.map(a=>a.group))];
    const rows=useSort?tiles(shown):groups.map((group,i)=>{
      const items=shown.filter(a=>a.group===group);if(!items.length)return '';
      const total=list.filter(a=>a.group===group&&a.done).length;
      return '<section class="aj-group"><h3>'+group+' <span>'+total+' / 6</span></h3>'+tiles(items)+'</section>';
    }).join('');
    const sortIcon='<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true"><path d="M5 17V3L1.5 7M5 3l3.6 4M15 3v14l-3.6-4M15 17l3.6-4"/></svg>';
    shelf.classList.toggle('aj-preview',preview);
    shelf.innerHTML='<div class="aj-title"><h2>업적 수집함</h2><span>'+earned+' / 30</span><button type="button" class="hk-button" data-preview aria-pressed="'+preview+'">'+sketch(-3)+(preview?'진행률 보기':'그림 보기')+'</button></div>'+
      '<div class="aj-filters">'+['전체','모았어요 '+earned,'도전 중 '+(30-earned)].map((t,i)=>'<button class="hk-button" type="button" data-filter="'+i+'" aria-pressed="'+(selectedFilter===i)+'">'+t+'</button>').join('')+'</div>'+
      '<div class="aj-line"><span>2027년 · 1. 1 ~ 12. 31</span>'+
       (selectedFilter===1?'<span>수집 완료</span>':'<button type="button" class="hk-button" data-sort aria-label="정렬 변경" aria-pressed="'+useSort+'">'+sortIcon+(useSort?'달성 임박순':'종류별')+'</button>')+'</div>'+
      (!state.me?'<div class="aj-intro">'+button('write','로그인하고 스티커 모으기')+'</div>':!member||!study?.today?'<div class="aj-intro">출석 기록을 기다리고 있어요.</div>':!study?.today||study.today<yearStart?'<div class="aj-intro">1월 1일부터 한 해 동안 모아요.</div>':'')+
      (shown.length?rows:'<div class="aj-empty">'+sketch(0)+(earned?'전부 모았어요!':'한 편만 쓰면 첫 스티커가 열려요.')+'</div>')+
      '<p class="aj-foot">스티커를 누르면 달성 조건을 볼 수 있어요. '+(synced?'올해의 출석 기록으로 집계해요.':canSave?'월별 출석 기록을 이 브라우저에 모아요. 다른 기기에서 접속하거나 저장 데이터를 지우면 지난달 기록이 빠질 수 있어요.':'기기에 저장할 수 없어 창을 닫으면 이전 기록이 사라질 수 있어요.')+'</p>';
  }

  shelf.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-preview')){preview=!preview;drawJournal();shelf.querySelector('[data-preview]')?.focus({preventScroll:true});return;}
    if(b.hasAttribute('data-sort')){nearly=!nearly;drawJournal();shelf.querySelector('[data-sort]')?.focus({preventScroll:true});return;}
    if(b.hasAttribute('data-filter')){
      selectedFilter=Number(b.dataset.filter);drawJournal();
      shelf.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});return;
    }
    const a=awards[Number(b.dataset.award)];if(!a)return;
    const member=meMember(),study=state.summary?.study;
    const info=a.id<6?'직접 글을 쓴 날만 세요. 하루에 여러 편을 써도 하루예요.':a.id<12?'월이 바뀌어도 이어져요. 방어권을 쓴 날에는 글을 한 편 이상 써야 해요.':a.id<18?'CPA 포함 3편 이상 쓴 날과 방어권으로 채운 날을 세요.':a.id<24?'하루에 여러 편을 써도 모두 세요.':a.id===25?'하루에 CPA와 홈피드, 검색형을 모두 체크해요.':'';
    const text=a.done?notes[a.id]:!member?'로그인하면 내 기록을 볼 수 있어요.':!study?.today||study.today<yearStart?'2027년 1월 1일부터 모아요.':(a.id>=6&&a.id<12?'최고 연속 기록 · '+ratio(a):'앞으로 '+format(a.target-a.value)+a.unit+' 더!');
    show('업적 상세','<div class="aj-detail aj-preview'+(a.done?' got':'')+'">'+medallion(a)+
      '<h3>'+a.name+'</h3><strong>'+a.goal+'</strong><p>'+(member&&!a.done?ratio(a)+'<br>':'')+info+'</p><b>'+text+'</b></div>');
  });

  // The public calendar has totals per day, not per-post times or feedback authors.
  const liveBar=document.createElement('div');
  liveBar.className='aj-extras';
  liveBar.innerHTML='<button type="button" class="aj-news" aria-label="우리 반 실시간 활동 보기"><span class="aj-live">실시간</span><span id="ajStory"></span><span class="aj-more">›</span></button>';
  const feedbackCard=document.createElement('section');
  feedbackCard.id='hkFeedbackCard';
  feedbackCard.setAttribute('aria-label','오늘의 피드백');
  feedbackCard.append($el('#btnHeroFb'));
  hero.after(feedbackCard);
  const news=liveBar.querySelector('.aj-news');
  let snapshot=null,feedDay='',previous=new Map(),queue=[],cursor=0,updated=0,failed=false,activity=null,activitySig='';
  // Real activity times from the server. Events are shown newest first (ts descending) when present.
  const ACTIVITY_TYPES=new Set(['first_post','pouch','achievement','ticket_win']);
  function activityText(e){
    const label=typeof e.label==='string'?esc(e.label.trim()):'';
    if(e.type==='first_post')return label||'오늘 첫 글을 썼어요!';
    if(e.type==='pouch')return label||'복주머니 완성!';
    if(e.type==='achievement')return '업적 달성'+(label?' · '+label:'');
    if(e.type==='ticket_win')return e.prize_code==='miss'?'세뱃돈 뽑기'+(label?' · '+label:' · 꽝'):'세뱃돈 뽑기 · '+(label||'당첨');
    return '';
  }
  function activityItems(s,act){
    const members=new Map(s.members.map(m=>[m.nickname.toLowerCase(),m]));
    return act.events.map((e,i)=>{
      if(!e||!ACTIVITY_TYPES.has(e.type))return null;
      const m=members.get(String(e.nickname||'').toLowerCase());
      const text=m?activityText(e):'';
      if(!text)return null;
      const ms=typeof e.ts==='string'?Date.parse(e.ts):NaN;
      return {m,n:0,done:e.type==='pouch',text,type:e.type,ts:Number.isFinite(ms)?ms:0,i,
        date:/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')?e.date:''};
    }).filter(Boolean).sort((a,b)=>b.ts-a.ts||a.i-b.i);
  }
  function noteSummary(s){
    if(!s?.study?.today || !Array.isArray(s.members)||s===snapshot)return;
    const d=s.study.today;
    const rows=[],now=new Map(),changed=[];
    const comparable=d===feedDay && !!snapshot;
    for(const m of s.members){
      const n=postCountOf(m,d),done=isTreeDay(m,d);
      const was=previous.get(m.nickname);
      now.set(m.nickname,{n,done});
      if(!n)continue;
      const fresh=comparable&&(!was||n>was.n||(done&&!was.done));
      const text=done && n===3?'복주머니 완성!':done?'복주머니 완성 · '+n+'편':n===1?'오늘 첫 글을 썼어요!':'오늘 '+n+'편을 썼어요!';
      (fresh?changed:rows).push({m,n,done,text});
    }
    previous=now;feedDay=d;snapshot=s;
    if(!comparable||changed.length)cursor=0;
    queue=changed.concat(rows);
    // Use the server's hanok_activity.events when it has any; otherwise keep the day-count rows above.
    const act=s.hanok_activity,items=act&&Array.isArray(act.events)?activityItems(s,act):[];
    const sig=items.map(x=>x.ts+'|'+x.type+'|'+x.m.nickname).join('>');
    activity=null;
    if(items.length){
      if(sig!==activitySig)cursor=0;
      activity={day:/^\d{4}-\d{2}-\d{2}$/.test(act.date||'')?act.date:d,
        writers:items.filter(x=>x.type==='first_post').length,
        complete:items.filter(x=>x.type==='pouch').length};
      queue=items;
    }
    activitySig=sig;
  }
  const feedActive=()=>updated>0&&!failed&&Date.now()-updated<115000&&feedDay===dailyDate();
  function story(){
    if(state.tab!=='home'||document.hidden)return;
    const live=feedActive();
    news.querySelector('.aj-live').textContent=live?'실시간':'반 소식';
    news.classList.toggle('is-live',live);
    const item=queue[cursor%queue.length];
    $el('#ajStory').innerHTML=item?(avFaceHtml(item.m)+'<strong>'+esc(item.m.nickname)+'</strong><span>'+item.text+'</span>'):
      ('<span>'+(!snapshot?'복주머니를 불러오고 있어요.':'오늘 첫 글의 주인공을 기다려요.')+'</span>');
  }
  function newsList(){
    const box=$el('#ajStories');
    if(!box||!modal.open)return;
    const count=activity?activity.complete:queue.filter(x=>x.done).length;
    const friends=activity?activity.writers:queue.length;
    const day=activity?activity.day:feedDay;
    const msg=feedActive()?'1분마다 새 소식을 확인해요.':failed?'연결이 끊겨 마지막 기록을 보여 드려요.':'마지막으로 불러온 기록이에요.';
    box.innerHTML='<div class="aj-summary"><b>'+(day?shortDate(day)+' · ':'')+'글 쓴 친구 '+friends+'명</b><b>완성 '+count+'명</b></div><p>'+msg+'</p>'+
      (queue.map(({m,text,done},i)=>'<button type="button" data-profile="'+i+'">'+avFaceHtml(m)+'<span><b>'+esc(m.nickname)+'</b><small>'+text+'</small></span>'+icon(done?1:7)+'<span aria-hidden="true">›</span></button>').join('')||'<p>아직 등록된 글이 없어요.</p>');
  }
  news.onclick=()=>{
    show('우리 반 활동','<div id="ajStories"></div>');
    newsList();
    $el('#ajStories').onclick=e=>{
      const b=e.target.closest('button[data-profile]'),item=b&&queue[b.dataset.profile];if(item)person(item.m,item.date||feedDay);
    };
  };
  setInterval(()=>{
    if(document.hidden||state.tab!=='home'||modal.open||news.matches(':focus-visible'))return;
    if(queue.length)cursor=(cursor+1)%queue.length;
    story();
  },5200);
  function receivedSummary(s){
    failed=!s;
    if(s){updated=Date.now();noteSummary(s);}
    story(); newsList(); drawInvitation();
  }
  // The server is authoritative for ticket redemption. Never fall back to the paid endpoint.
  const cutover='2027-01-01';
  function ticketStatus(){
    const m=meMember(),s=state.summary?.study;
    if(Date.now()<midnightKST)return {hint:'1월 1일 시작',label:'하루 한 편 쓰면 뽑기권 한 장',state:'before'};
    if(!m)return {hint:state.me?'확인 중':'로그인',label:'하루 한 편 쓰면 뽑기권 한 장',state:state.me?'sync':'login'};
    if(!s?.today || s.today<cutover || s.today>s.end || s.today<s.start)return {hint:'확인 중',label:'새해 복주머니를 기다리고 있어요',state:'sync'};
    const dates=Object.keys({...m.days,...m.day_posts}).filter(d=>d>=cutover&&d>=s.start&&d<=s.today&&postCountOf(m,d)>0);
    const today=dates.includes(s.today);
    const wallet=m.seollal_tickets;
    const connected=state.summary.ticket_draw_version===1 && Number.isSafeInteger(wallet?.balance)&&wallet.balance>=0;
    const n=connected?wallet.balance:dates.length;
    const hint=n>0?(connected?'무료 뽑기 '+n+'장':'예정 '+n+'장'):today?'오늘 완료':'글 체크';
    return {hint,label:today?(connected?'오늘의 뽑기권 한 장을 받았어요':'오늘 한 편 달성 · 발급 예정'):'오늘 한 편 쓰면 뽑기권 한 장',state:connected?'ready':'pending',n,today};
  }
  function drawInvitation(){
    const t=ticketStatus();
    const badge=t.state==='before'?'세뱃돈 1/1':t.state==='ready'&&t.n?'뽑기 '+t.n+'장':
      t.state==='pending'&&t.n?'발급 예정':t.today===false?'세뱃돈':t.hint;
    eventButton.querySelector('b').textContent=badge+' ›';
    eventButton.title='세뱃돈 뽑기 · '+t.label+' · '+t.hint;
    eventButton.setAttribute('aria-label', eventButton.querySelector('.hk-bag').getAttribute('aria-label')+' · '+eventButton.title);
    drawBoostBadge();
  }
  function drawBoostBadge(){
    const el=$el('#hkBoostBadge'); if(!el) return;
    const n=Number(meMember()?.booster_active)||0;
    el.hidden=!(state.me&&n>0);
    el.textContent='⚡ 2배 부스터 ON'+(n>1?' ×'+n:'');
  }
  // Invite only after a successful check-in and a newly issued ticket in the server wallet.
  function beforeCheckin(date){
    const t=ticketStatus();
    if(t.state==='ready'&&!t.today&&date===state.summary.study.today)
      return {date,who:state.me.nickname,balance:t.n};
  }
  function afterCheckin(before,result){
    if(!before||!result?.ok||result.mode==='deduped'||result.mode==='updated')return;
    // The check-in handler clears its busy flag in finally before this runs.
    queueMicrotask(safe(()=>{
      const t=ticketStatus();
      if(state.me?.nickname!==before.who||state.summary?.study?.today!==before.date||
        t.state!=='ready'||!t.today||t.n<=before.balance||!meMember()?.seollal_tickets?.next||
        state.busy||state.tab!=='checkin'||document.hidden||
        $el('dialog[open],.ver-modal:not([hidden]),.gacha-modal:not([hidden])'))return;
      openTickets();
    }));
  }
  let redeeming=false;
  // Never replay a successful or uncertain draw from a stale wallet.
  const sentTickets=new Set();
  const ticketKey=(who,id)=>JSON.stringify([who,id]);
  function openTickets(){
    const t=ticketStatus(),canDraw=t.state==='ready'&&t.n>0;
    const id=meMember()?.seollal_tickets?.next,who=state.me?.nickname;
    const stale=canDraw&&sentTickets.has(ticketKey(who,id));
    const msg=t.state==='before'?'1월 1일부터 시작해요.':t.state==='sync'?'새해 출석 기록을 확인하고 있어요.':
      t.state==='login'?'로그인하고 오늘의 글을 체크하세요.':t.state==='pending'?'이번 달 발급 대상 '+t.n+'장 · 무료 사용 준비 중':
      stale?'뽑기권 사용 내역을 확인하고 있어요.':'남은 뽑기권 '+t.n+'장';
    const boostN=Number(meMember()?.booster_active)||0;
    show('세뱃돈 뽑기','<div class="aj-gift">'+icon(5)+'<h3>'+msg+'</h3><p>1월 1일부터 글을 한 편 이상 체크한 날마다<br>뽑기권 한 장을 받아요. 글 종류는 상관없어요.</p>'+
      '<small>기존 상점의 3코인 뽑기와 별개예요 · 새해 덕담 뽑기 확률은 아래와 같아요.</small></div>'+
      (boostN>0?'<div class="d41-boost-line">⚡ 2배 부스터 ON'+(boostN>1?' ×'+boostN:'')+' · 다음 글 1편 2배 적립 대기 중</div>':'')+
      '<div class="d41-odds"><span class="d41-odd gold">✨ 한정판 5%</span><span class="d41-odd team">🎉 조 전원 +2 5%</span><span class="d41-odd boost">⚡ 2배 부스터 5%</span><span class="d41-odd">🛡️ 방어권 3%</span><span class="d41-odd">🪙 +5·+10 12%</span><span class="d41-odd">🥠 덕담 70%</span></div>'+
      (canDraw?'<button type="button" id="ajRedeem" class="hk-button hk-wide hk-accent">뽑기권 1장 사용 · 0코인</button>':
       t.state==='login'||(['ready','pending'].includes(t.state)&&!t.today)?'<button type="button" id="ajPost" class="hk-button hk-wide hk-accent">'+(t.state==='login'?'로그인하기':'오늘 글 체크하기')+'</button>':''));
    const post=$el('#ajPost'),draw=$el('#ajRedeem');
    if(post)post.onclick=()=>{close();gotoCheck();};
    if(draw){
      draw.disabled=redeeming||state.busy;
      if(redeeming)draw.textContent='복주머니를 열고 있어요…';
      else if(stale)draw.textContent='남은 뽑기권 다시 확인';
      draw.onclick=async()=>{
        if(!stale)return redeem(draw,who,id);
        draw.disabled=true;
        draw.textContent='사용 내역을 확인하고 있어요…';
        await loadSummary();
        if(state.me?.nickname===who&&modal.open&&modal.contains(draw)){
          openTickets();
          if(meMember()?.seollal_tickets?.next===id){
            modal.querySelector('.aj-gift p').textContent='아직 사용 기록이 바뀌지 않았어요. 잠시 후 화면을 새로고침해 주세요.';
          }
        }
      };
    }
  }
  // v41 — 세뱃돈 뽑기 결과 카드 (한정판 황금 · 조 전원 쏘기 팀 배너 · 2배 부스터 ON · 덕담 쪽지)
  function drawResult(r){
    const reward=Number(r.reward)||0;
    const cat=r.category||'';
    const foot='<p class="d41-foot">뽑기권 1장 사용 · 0코인 차감'+(reward>0?' · <b>🪙 +'+reward+'코인</b>':'')+'</p>';
    if(cat==='limited'||r.item){
      const it=r.item||{code:r.item_code,name:r.item_name,slot:r.item_slot,duplicate:r.item_duplicate,refund:r.item_refund};
      const dup=!!it.duplicate;
      const nm=it.name||r.item_name||'한정판';
      return '<div class="d41-card d41-gold">'+
        '<div class="d41-kicker">'+(dup?'✨ 한정판 중복 환급!':'✨ 한정판 획득!')+'</div>'+
        '<div class="d41-medal d41-item'+(dup?' d41-dim':'')+'">'+avItemSvg(it.code)+'</div>'+
        '<div class="d41-tagrow"><span class="d41-pill gold">✨ 뽑기 전용 한정판</span><span class="d41-pill">'+esc(nm)+'</span></div>'+
        '<h3 class="d41-title">'+esc(dup?nm+' 이미 보유 중':nm+' GET!')+'</h3>'+
        (dup?'<div class="d41-refund">🪙 +'+(Number(r.item_refund)||15)+'코인 환급!</div>':'')+
        '<p class="d41-desc">'+esc(r.message||'')+'</p>'+
        (dup?'':'<button type="button" class="hk-button hk-accent hk-wide" data-hk="closet">👗 옷장에서 보기</button>')+
        foot+'</div>';
    }
    if(cat==='team_treat'){
      const t=r.team||{};
      if(t.fallback){
        return '<div class="d41-card d41-team">'+
          '<div class="d41-kicker">🎉 세뱃돈 쏘기권</div>'+
          '<div class="d41-medal">🎉</div>'+
          '<h3 class="d41-title">아직 조 배정 전!</h3>'+
          '<div class="d41-refund">🪙 내 몫 +'+(Number(t.gift_each)||6)+'코인</div>'+
          '<p class="d41-desc">'+esc(r.message||'')+'</p>'+foot+'</div>';
      }
      const mates=(t.members||[]).map(n=>{
        const mm=(state.summary?.members||[]).find(x=>x.nickname===n);
        return '<span class="d41-mate">'+(mm?avFaceHtml(mm):'')+'<b>'+esc(n)+'</b><small>+'+esc(String(Number(t.gift_each)||2))+'</small></span>';
      }).join('');
      return '<div class="d41-card d41-team">'+
        '<div class="d41-kicker">🎉 우리 조 전원 세뱃돈!</div>'+
        '<div class="d41-medal">🎉</div>'+
        '<div class="d41-banner">'+esc(r.label||'')+'</div>'+
        '<h3 class="d41-title">'+(Number(t.member_count)||6)+'명 모두 +'+(Number(t.gift_each)||2)+'코인!</h3>'+
        '<div class="d41-mates">'+mates+'</div>'+
        '<p class="d41-desc">'+esc(r.message||'')+'</p>'+foot+'</div>';
    }
    if(cat==='booster'){
      return '<div class="d41-card d41-boost">'+
        '<div class="d41-kicker">⚡ 코인 2배 부스터</div>'+
        '<div class="d41-medal d41-pulse">⚡</div>'+
        '<div class="d41-boost-on">⚡ 2배 부스터 ON</div>'+
        '<h3 class="d41-title">다음 글 1편이 2배!</h3>'+
        '<p class="d41-desc">'+esc(r.message||'')+'</p>'+foot+'</div>';
    }
    if(cat==='shield'){
      return '<div class="d41-card d41-shield">'+
        '<div class="d41-kicker">🛡️ 방어권 당첨!</div>'+
        '<div class="d41-medal">🛡️</div>'+
        '<h3 class="d41-title">방어권 1장</h3>'+
        '<p class="d41-desc">'+esc(r.message||'')+'</p>'+foot+'</div>';
    }
    if(cat==='coin'){
      return '<div class="d41-card d41-coin">'+
        '<div class="d41-kicker">🪙 중박!</div>'+
        '<div class="d41-medal">🪙</div>'+
        '<h3 class="d41-title">+'+reward+'코인!</h3>'+
        '<p class="d41-desc">'+esc(r.message||'')+'</p>'+foot+'</div>';
    }
    if(cat==='fortune'){
      const f=r.fortune||{text:r.message||'',coin:reward};
      return '<div class="d41-card d41-note">'+
        '<div class="d41-kicker">🥠 덕담 쪽지</div>'+
        '<div class="d41-paper"><span class="d41-quote" aria-hidden="true">🥠</span>'+
        '<p class="d41-fortune">'+esc(String(f.text||'').replace(/^🥠\s*/,''))+'</p>'+
        '<div class="d41-coinchip">🪙 +'+(Number(f.coin)||reward)+'코인</div></div>'+
        '<p class="d41-desc">새해 덕담 한 장이 뽑기권에서 나왔어요.</p>'+foot+'</div>';
    }
    return '<div class="aj-gift">'+icon(3)+'<h3>'+esc(r.label||'선물을 확인해 보세요!')+'</h3><p>뽑기권 1장 사용 · 0코인 차감</p></div>';
  }
  async function redeem(draw,who,id){
    const t=ticketStatus(),member=meMember();
    if(redeeming||state.busy)return;
    if(!member||t.state!=='ready'||t.n<=0)return openTickets();
    const key=ticketKey(who,id);
    if(state.me.nickname!==who||member.seollal_tickets.next!==id||sentTickets.has(key))return openTickets();
    if(!id){toast('뽑기권을 확인한 후 다시 시도해 주세요.');return;}
    sentTickets.add(key);
    redeeming=true;state.busy=true;draw.disabled=true;draw.textContent='복주머니를 열고 있어요…';
    const waiting=setTimeout(()=>{
      if(modal.open&&modal.contains(draw))draw.textContent='결과 대기 중 · 창을 닫아도 돼요';
    },10000);
    let r;
    try{
      r=await api('play_ticket_gacha',{nickname:who,pin:state.pin,ticket_id:id,compact:true});
      if(r?.ok===false)sentTickets.delete(key);
    }catch{}
    finally{clearTimeout(waiting);redeeming=false;state.busy=false;}
    if(state.me?.nickname!==who){
      if(modal.open&&modal.querySelector('#ajRedeem'))openTickets();
      return;
    }
    // The result comes directly from the draw. A slow summary must not delay it.
    const ok=r?.ok===true&&r.cost===0&&r.ticket_id===id;
    const title=ok?(r.label||'선물을 확인해 보세요!'):'사용 기록을 확인해 주세요';
    const contents=ok?drawResult(r):'<div class="aj-gift">'+icon(5)+'<h3>사용 기록을 확인해 주세요</h3><p>'+
      '처리 결과를 확인하지 못했어요. 잠시 후 세뱃돈 뽑기에서 남은 뽑기권을 확인하세요.'+'</p></div>';
    if(modal.open&&modal.querySelector('#ajRedeem'))show('세뱃돈 뽑기',contents);
    else toast(title);
    void loadSummary();
  }

  const taskIcon='<svg class="hk-task-icon" viewBox="0 0 42 42" aria-hidden="true"><g transform="rotate(-9 20 20)" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="5" width="27" height="33" rx="4" fill="#448073" stroke="#295747" stroke-width=".9"/><rect x="9" y="7" width="21.5" height="28.5" rx="2" fill="#ffebc6" stroke="#d69e54"/><path d="M12 14h16M12 20h14M12 26h14M12 31h10" stroke="#cfb18d" stroke-width="1.4"/><path d="M13 13l2 2 3-4m-5 8 2 2 3-4" stroke="#cb422b" stroke-width="2" fill="none"/><rect x="14" y="3" width="11" height="5" rx="2" fill="#ffb937" stroke="#b8702c"/></g><g transform="rotate(32 30 24)"><path d="M27 8h6v22l-3 6-3-6Z" fill="#f6ae36" stroke="#af6129"/><path fill="#fbe1ae" d="M27 30h6l-3 6Z"/><path d="M28.5 33h3L30 36Z" fill="#342219"/><rect x="27" y="7" width="6" height="6" fill="#dc5435" rx="1"/><path d="M28 14h4" stroke="#fff3d5" stroke-width="2"/></g></svg>';
  const pen='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15 16 3q2-2 4 0t0 4L8 19l-5 1 1-5ZM14 5l4 4m-6 11h9"/></svg>';
  nav.querySelector('[data-tab="board"]').insertAdjacentHTML('beforebegin',
    '<button type="button" data-tab="tasks" class="tab" aria-controls="tab-tasks">'+taskIcon+'과제</button>');
  const tasks=document.createElement('section'), feedback=document.createElement('section');
  tasks.id='tab-tasks'; tasks.hidden=true;
  feedback.id='tab-feedback'; feedback.hidden=true;
  home.after(tasks,feedback);
  tasks.innerHTML='<div class="hk-page-title"><h2>과제 제출</h2>'+button('past','지난 과제 ›','hk-past')+'</div>'+
    '<p class="hk-intro">과제를 고르면 글 체크 화면에 자동으로 연결돼요.</p>'+
    '<div id="hkEmpty" hidden></div>';
  tasks.append($el('#questCard'));
  feedback.innerHTML=button('home','‹ 홈으로','hk-return');
  feedback.append($el('#feedbackPanel'),$el('#fbBoxPanel'));
  // Recap and weekly rank stay together. The existing two recap entry points still work.
  boardCard.after($el('#recapEntry'));
  $el('#recapEntry').hidden=boardCard.hidden;
  const taskEmpty=()=>{
    const empty=$el('#hkEmpty'),missing=$el('#questCard').hidden;
    empty.hidden=!missing;
    if(missing)empty.innerHTML=icon(2)+'<b>'+(state.summary?'이번 주 과제가 아직 없어요.':'과제를 불러오고 있어요.')+'</b>';
  };
  TAB_RENDERS.awards=()=>{};
  TAB_RENDERS.tasks=()=>{renderQuest();taskEmpty();};
  TAB_RENDERS.feedback=()=>{renderFeedback();renderMyFeedback();};
  invalidateTabs();
  let wasTasks=false;
  function leaveCheck(){
    if(!state.busy && state.questPick){
      state.questPick=0;
      if(state.dirtyTabs)state.dirtyTabs.checkin=true;
    }
  }
  const back=$el('#btnBackHome');
  back.before(Object.assign(document.createElement('button'),{
    className:'backbtn',type:'button',id:'hkToTasks',textContent:'← 과제로 돌아가기',hidden:true
  }));
  $el('#hkToTasks').onclick=()=>{switchTab('tasks');window.scrollTo(0,0);};
  nav.querySelector('[data-tab="tasks"]').onclick=()=>switchTab('tasks');
  const labels={home:[6,'홈'],board:[1,'복주머니'],resources:[2,'자료실'],shop:[3,'상점']};
  for(const b of nav.querySelectorAll('[data-tab]')){
    const item=labels[b.dataset.tab];
    if(item){
      b.title=b.textContent;
      b.innerHTML=icon(item[0])+item[1];
    }
    b.addEventListener('click',()=>{if(b.dataset.tab==='board')view(false);window.scrollTo(0,0);});
  }
  nav.setAttribute('role','navigation');
  nav.querySelectorAll('.tab').forEach(b=>b.removeAttribute('role'));
  const head=$el('.holiday-head'),hd=head.querySelector('.hd'),coin=$el('#heroCoin');
  head.querySelector('h1').innerHTML=button('menu',icon(7)+'케넨11월x제이 스터디 <small>⌄</small>','hk-brand','aria-expanded="false" aria-controls="hkMenu" aria-label="케넨11월x제이 스터디 메뉴"');
  const menu=document.createElement('div');
  menu.id='hkMenu';menu.hidden=true;
  const profileBtn=document.createElement('button');
  profileBtn.type='button';profileBtn.id='btnProfileMenu';profileBtn.textContent='🔑 비밀번호 변경';profileBtn.hidden=true;
  profileBtn.onclick=()=>{toggleMenu(false);if(typeof window.openProfileModal==='function')window.openProfileModal();};
  menu.append($el('#topAuthBtn'),profileBtn,$el('#btnMailbox'),$el('#verBadge'));
  hd.append(coin,$el('#btnMyAvatar'),menu);
  function toggleMenu(open){
    menu.hidden=!open;
    $el('.hk-brand').setAttribute('aria-expanded',String(open));
  }
  document.addEventListener('keydown',e=>{if(!menu.hidden&&e.key==='Escape'){toggleMenu(false);$el('.hk-brand').focus();}});
  document.addEventListener('click',e=>{if(!e.target.closest('.hk-brand')&&!menu.hidden)toggleMenu(false);});
  function header(){
    const auth=$el('#topAuthBtn');
    if(!state.me && auth.parentNode!==hd)coin.before(auth);
    if(state.me && auth.parentNode!==menu)menu.prepend(auth);
    profileBtn.hidden=!state.me;
    coin.hidden=!state.me;
    if(state.me){
      const balance=meMember()?format(coinsOf(meMember()).balance):'–';
      coin.innerHTML='<span aria-hidden="true"></span><b>'+balance+'</b> 코인';
      coin.setAttribute('aria-label',balance+'코인 · 상점 열기');
      auth.title='내 정보와 글 체크 열기';
    }
  }
  home.insertAdjacentHTML('afterbegin','<section id="hkHome" aria-label="우리 반 공동 미션" hidden></section>');
  home.prepend(liveBar);
  const original=document.createElement('div');
  original.id='hkExtra';original.hidden=true;
  original.append(hero.querySelector('.hero-top'),hero.querySelector('.hero-main'));
  const deadlineLabel='한국 시간 새벽 '+STUDY_ROLLOVER_HOUR+'시 마감';
  original.insertAdjacentHTML('beforeend','<p>CPA를 한 편 이상 포함해 하루 3편을 체크하면 복주머니가 완성돼요. 매일 '+deadlineLabel+'이에요.</p>'+button('class','친구들 복주머니 보기 ›'));
  hero.prepend(original);
  original.insertAdjacentHTML('beforebegin','<div class="hk-pouch"><div class="hk-pocket-main"><div class="hk-pocket-heading">'+
    button('info','오늘의 복주머니 <span aria-hidden="true">ⓘ</span>','hk-info','aria-label="오늘의 복주머니 상세" aria-expanded="false" aria-controls="hkExtra"')+
    '<span class="hk-countdown" role="timer" aria-live="off" aria-label="'+deadlineLabel+'까지 남은 시간" title="'+deadlineLabel+'">'+
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13.5" r="8.5"/><path d="M10 2h4M12 2v3M19 7l1.5-1.5M12 9v4.5l3 1.5"/></svg>'+
    '<span id="hkTimeLeft"></span></span>'+
    '<span class="hk-boost" id="hkBoostBadge" hidden>⚡ 2배 부스터 ON</span></div>'+
    '<div id="hkStamps"></div><p id="hkNudge"></p></div>'+
    '<button type="button" id="ajEvent" aria-haspopup="dialog"><span class="hk-bag" data-step="0" role="img" aria-label="빈 복주머니">'+
      icon(1)+icon(1)+'</span><b></b></button></div>');
  const eventButton=$el('#ajEvent');
  eventButton.onclick=openTickets;
  const timeLeft=$el('#hkTimeLeft');
  let countdownTimer;
  function updateCountdown(){
    clearTimeout(countdownTimer);
    if(document.hidden || state.tab!=='home')return;
    // Same KST study day as kstToday(). Recalculate after sleep instead of counting ticks.
    const now=Date.now();
    const elapsed=(now+(9-STUDY_ROLLOVER_HOUR)*3600000)%86400000;
    const seconds=86400-Math.floor(elapsed/1000);
    timeLeft.textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad2).join(':');
    countdownTimer=setTimeout(updateCountdown,1000-now%1000);
  }
  document.addEventListener('visibilitychange',updateCountdown);
  window.addEventListener('pageshow',updateCountdown);
  $el('#btnHeroFb').innerHTML=icon(5)+'<span>피드백 남기기 <b>+2코인</b></span> <span aria-hidden="true">›</span>';
  function pocket(){
    const m=meMember(),d=dailyDate();
    const count=m?postCountOf(m,d):0, cpa=!!m&&hasCpaOf(m,d), complete=!!m&&isTreeDay(m,d);
    // The third flower and the drawstring unlock together, only on a completed day.
    const step=complete ? 3 : Math.min(count,2);
    const bag=hero.querySelector('.hk-bag');
    bag.dataset.step=String(step);
    bag.setAttribute('aria-label',['빈 복주머니','복주머니 3분의 1 채움','복주머니 3분의 2 채움','복주머니 완성'][step]);
    const tally=count>3 || (count===3&&!complete) ? count+'편' : count+' / 3편';
    const name=m?m.nickname+'님, ':'';
    const note=!state.me?'로그인하고 오늘의 첫 글을 체크해 보세요.':
      !m?'오늘 기록을 불러오고 있어요.':
      complete?name+'오늘의 복주머니를 완성했어요!':
      !count?name+'첫 번째 꽃도장을 찍어 보세요.':
      !cpa && count>=2?name+'CPA 글 한 편이면 완성이에요.':
      count===2?name+'마지막 꽃도장을 찍어 보세요.':
      !cpa?'CPA 포함 두 편 더 쓰면 완성이에요.':name+'두 편 더 쓰면 완성이에요.';
    $el('#hkStamps').innerHTML='<span aria-hidden="true">'+[0,1,2].map(i=>i<step?icon(7):'<i class="hk-blank">+</i>').join('')+'</span>'+
      '<b>'+tally+'</b><small class="'+(cpa?'hk-has-cpa':'')+'">'+(cpa?'✓ CPA 완료':'CPA 필요')+'</small>';
    $el('#hkNudge').textContent=note;
    $el('#btnHeroCheck').innerHTML=pen+(complete?'한 편 더 체크하기':'오늘 글 체크하기');
  }
  function openFeedback(){
    switchTab('feedback');window.scrollTo(0,0);
  }
  $el('#btnHeroFb').addEventListener('click',openFeedback,true);
  $el('#btnFbModalGo')?.addEventListener('click',openFeedback);
  function pageMode(tab){
    shelf.hidden=tab!=='awards';
    tasks.hidden=tab!=='tasks';
    feedback.hidden=tab!=='feedback';
    if(tab==='checkin'&&document.body.dataset.hkPage==='tasks')wasTasks=true;
    if(tab!=='checkin'){
      if(wasTasks)leaveCheck();
      wasTasks=false;
    }
    back.hidden=wasTasks;
    $el('#hkToTasks').hidden=!wasTasks;
    document.body.dataset.hkPage=tab;
    updateCountdown();
    document.body.classList.toggle('hk-finale',tab==='home'&&$el('#hkHome').classList.contains('hk-night'));
    if(tab!=='home')toggleMenu(false);
    for(const b of nav.querySelectorAll('[data-tab]')){
      const on=b.dataset.tab===(tab==='feedback'?'home':tab==='checkin'?(wasTasks?'tasks':'home'):tab);
      b.classList.toggle('on',on);
      if(on)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    }
  }

  const go={
    album,close,legend,write:gotoCheck,
    home(){switchTab('home');window.scrollTo(0,0);},
    menu(){toggleMenu(menu.hidden);},past(){openQuestModal();},
    info(){original.hidden=!original.hidden;$el('.hk-info').setAttribute('aria-expanded',String(!original.hidden));},
    mine(){const m=meMember(); if(m)person(m);else gotoCheck();},
    rows(){view(false);}, ranks(){view(true);},
    class(){switchTab('board');find.value='';filter();view(false);grid.scrollTop=0;window.scrollTo(0,0);},
    today(){scrollBoardToToday();},
    closet(){close();$el('#btnMyAvatar').click();}
  };
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-hk]');
    if(b&&Object.prototype.hasOwnProperty.call(go,b.dataset.hk))go[b.dataset.hk]();
  });
  function safe(fn){
    return (...args)=>{try{return fn(...args);}catch(err){console.warn('한옥마을 표시를 건너뜁니다.',err.name);}};
  }
  const refresh=safe(tab=>{
    noteSummary(state.summary);updateJournal();
    if(tab==='awards')drawJournal();
    header();
    if(tab==='home'){
      drawHome();pocket();drawInvitation();story();
      document.body.classList.toggle('hk-finale',state.tab==='home'&&$el('#hkHome').classList.contains('hk-night'));
    }
    if(tab==='board')boardUpdate();
    if(tab==='checkin' && state.summary?.study){
      // Login can precede the first server response, leaving last month's date limits.
      const input=$el('#dateInput');
      input.min=monthStart();input.max=monthEnd();
    }
  });
  const navigate=safe(tab=>{pageMode(tab);header();if(tab==='awards')drawJournal();if(tab==='home'){drawInvitation();story();}});
  window.HanokStudy={refresh,navigate,beforeCheckin:safe(beforeCheckin),afterCheckin:safe(afterCheckin),receivedSummary:safe(receivedSummary),signedOut:safe(()=>{
    shelf.replaceChildren();close();find.value='';wasTasks=false;original.hidden=true;$el('.hk-info').setAttribute('aria-expanded','false');pageMode(state.tab);renderAvatarBits();invalidateTabs();renderTab(state.tab);
  })};
  document.body.classList.add('hk');
  view(false);
  function unlock(){
    if(locked()){
      setTimeout(unlock,Math.min(2147483000,midnightKST-Date.now()+50));
    } else {refresh('home');}
  }
  if(locked())unlock();
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && $el('#hkHome').classList.contains('hk-locked') && !locked()) refresh('home');
  });
  refresh(state.tab);
  navigate(state.tab);
})();
