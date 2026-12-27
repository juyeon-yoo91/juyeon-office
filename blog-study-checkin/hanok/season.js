/* Optional seasonal view. All counts are projections of the existing study summary.
   No extra network calls, storage, currency changes or inventory writes. */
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
  tools.innerHTML='<div class="hk-row"><h2>우리 반 출석부</h2>'+button('write','✎ 글 체크','hk-accent')+'</div>'+
    '<div class="hk-social" id="hkToday"></div>'+
    '<div class="hk-tabs">'+button('rows','전체 출석부')+button('ranks','이번 달 순위')+button('mine','내 기록')+'</div>'+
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
    show(own(m)?'내 기록':'친구의 출석부',
      '<div class="hk-profile">'+avatarSvg(avOfMember(m).equip,{})+'<div><strong>'+esc(n)+'</strong> '+badge+
      '<p>이번 달 최고 '+computeTreeStreak(m,s).best+'일 연속 완성</p></div></div>'+
      '<div class="hk-stats">'+metric((Number(m.total)||0)+'편','쓴 글')+
      metric((Number(m.feedback_count)||0)+'건','피드백')+metric(questWeeksCompletedOf(n)+'주','과제 완주')+'</div>'+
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
    show('출석부 읽는 법','<div class="hk-explain">'+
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
  const taskIcon='<svg class="hk-task-icon" viewBox="0 0 42 42" aria-hidden="true"><g transform="rotate(-9 20 20)" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="5" width="27" height="33" rx="4" fill="#448073" stroke="#295747" stroke-width=".9"/><rect x="9" y="7" width="21.5" height="28.5" rx="2" fill="#ffebc6" stroke="#d69e54"/><path d="M12 14h16M12 20h14M12 26h14M12 31h10" stroke="#cfb18d" stroke-width="1.4"/><path d="M13 13l2 2 3-4m-5 8 2 2 3-4" stroke="#cb422b" stroke-width="2" fill="none"/><rect x="14" y="3" width="11" height="5" rx="2" fill="#ffb937" stroke="#b8702c"/></g><g transform="rotate(32 30 24)"><path d="M27 8h6v22l-3 6-3-6Z" fill="#f6ae36" stroke="#af6129"/><path fill="#fbe1ae" d="M27 30h6l-3 6Z"/><path d="M28.5 33h3L30 36Z" fill="#342219"/><rect x="27" y="7" width="6" height="6" fill="#dc5435" rx="1"/><path d="M28 14h4" stroke="#fff3d5" stroke-width="2"/></g></svg>';
  const pen='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15 16 3q2-2 4 0t0 4L8 19l-5 1 1-5ZM14 5l4 4m-6 11h9"/></svg>';
  nav.querySelector('[data-tab="board"]').insertAdjacentHTML('beforebegin',
    '<button type="button" data-tab="tasks" class="tab" aria-controls="tab-tasks">'+taskIcon+'과제제출</button>');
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
    className:'backbtn',type:'button',id:'hkToTasks',textContent:'← 과제제출로 돌아가기',hidden:true
  }));
  $el('#hkToTasks').onclick=()=>{switchTab('tasks');window.scrollTo(0,0);};
  nav.querySelector('[data-tab="tasks"]').onclick=()=>switchTab('tasks');
  const labels={home:[6,'홈'],board:[1,'출석부'],resources:[2,'자료실'],shop:[3,'상점']};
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
  head.querySelector('h1').innerHTML=button('menu',icon(7)+'케넨 으쌰으쌰반 <small>⌄</small>','hk-brand','aria-expanded="false" aria-controls="hkMenu" aria-label="케넨 으쌰으쌰반 메뉴"');
  const menu=document.createElement('div');
  menu.id='hkMenu';menu.hidden=true;
  menu.append($el('#topAuthBtn'),$el('#btnMailbox'),$el('#verBadge'));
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
    coin.hidden=!state.me;
    if(state.me){
      const balance=meMember()?format(coinsOf(meMember()).balance):'–';
      coin.innerHTML='<span aria-hidden="true"></span><b>'+balance+'</b> 코인';
      coin.setAttribute('aria-label',balance+'코인 · 상점 열기');
      auth.title='내 정보와 글 체크 열기';
    }
  }
  home.insertAdjacentHTML('afterbegin','<section id="hkHome" aria-label="우리 반 공동 미션" hidden></section>');
  const original=document.createElement('div');
  original.id='hkExtra';original.hidden=true;
  original.append(hero.querySelector('.hero-top'),hero.querySelector('.hero-main'));
  original.insertAdjacentHTML('beforeend','<p>CPA를 한 편 이상 포함해 하루 3편을 체크하면 복주머니가 완성돼요.</p>'+button('class','친구들 출석부 보기 ›'));
  hero.prepend(original);
  original.insertAdjacentHTML('beforebegin','<div class="hk-pouch"><div class="hk-pocket-main">'+
    button('info','오늘의 복주머니 <span aria-hidden="true">ⓘ</span>','hk-info','aria-label="오늘의 복주머니 상세" aria-expanded="false" aria-controls="hkExtra"')+
    '<div id="hkStamps"></div><p id="hkNudge"></p></div><span class="hk-bag" data-step="0" role="img" aria-label="빈 복주머니">'+icon(1)+icon(1)+'</span></div>');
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
      !cpa?'CPA 한 편을 포함해 두 편 더 쓰면 완성이에요.':name+'두 편 더 쓰면 완성이에요.';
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
    return (...args)=>{try{fn(...args);}catch(err){console.warn('한옥마을 표시를 건너뜁니다.',err.name);}};
  }
  const refresh=safe(tab=>{
    header();
    if(tab==='home'){
      drawHome();pocket();
      document.body.classList.toggle('hk-finale',state.tab==='home'&&$el('#hkHome').classList.contains('hk-night'));
    }
    if(tab==='board')boardUpdate();
    if(tab==='checkin' && state.summary?.study){
      // Login can precede the first server response, leaving last month's date limits.
      const input=$el('#dateInput');
      input.min=monthStart();input.max=monthEnd();
    }
  });
  const navigate=safe(tab=>{pageMode(tab);header();});
  window.HanokStudy={refresh,navigate,signedOut:safe(()=>{
    close();find.value='';wasTasks=false;original.hidden=true;$el('.hk-info').setAttribute('aria-expanded','false');pageMode(state.tab);renderAvatarBits();invalidateTabs();renderTab(state.tab);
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
