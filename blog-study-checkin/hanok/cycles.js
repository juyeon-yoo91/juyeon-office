// Supplements the original quests and feedback. Only the established POST endpoint gets a PIN.
(() => {
  'use strict';
  const taskHost = document.querySelector('#tab-tasks');
  const boardHost = document.querySelector('#tab-feedback');
  if (!taskHost || !boardHost || state.demo ||
      !getComputedStyle(document.documentElement).getPropertyValue('--cycles-loaded').trim()) return;

  const topics = {
    title:['제목','제목에서 어떤 내용이 기대됐나요?'], intro:['첫 문단','어떤 문장이 눈길을 끌었나요?'],
    keywords:['키워드','어떤 검색어로 이 글을 찾을 것 같나요?'], flow:['글 흐름','어디에서 흐름이 끊겼나요?'],
    photos:['사진 구성','어떤 사진을 더 보고 싶나요?'], info:['정보의 깊이','무엇이 더 궁금했나요?'],
    cta:['구매 유도','구매 결정에 어떤 정보가 더 필요할까요?'], trust:['신뢰감','어떤 대목에서 믿음이 갔나요?']
  };
  const root = document.createElement('section');
  root.id = 'cycles';
  root.setAttribute('aria-label','회차별 스터디');
  root.hidden = true;
  const homeHost = document.querySelector('#hkFeedbackCard');
  const fbPanel = boardHost.querySelector('#feedbackPanel');
  const homeCard = document.createElement('section');
  homeCard.id = 'cyHomeCard';
  homeCard.className = 'cy-paper cy-team';
  homeCard.setAttribute('aria-label','이번 달 우리 조');
  homeCard.hidden = true;
  homeHost?.append(homeCard);
  homeCard.addEventListener('click',e=>{
    if (!homeCard.hidden && !data) return;
    const b = e.target.closest('[data-cy]');
    if (b && b.dataset.cy === 'home-chat') return goChat();
    if (!b || b.dataset.cy === 'home-feedback') go('feedback');
  });
  const daily = document.createElement('button');
  daily.type = 'button';
  daily.id = 'cyDaily';
  daily.textContent = '오늘의 피드백 ↓';
  daily.hidden = true;
  daily.onclick = () => boardHost.querySelector('#feedbackPanel')?.scrollIntoView({block:'start'});
  boardHost.querySelector('.hk-return')?.after(daily);
  // v43: 피드백 선택은 화면 위 모달 창에서 — 기본은 피드백 안 받음(미요청).
  const fbModal = document.createElement('div');
  fbModal.id = 'cyFbModal';
  fbModal.className = 'ver-modal';
  fbModal.hidden = true;
  document.body.append(fbModal);

  const el = selector => root.querySelector(selector);
  const range = n => Array.from({length:n},(_,i)=>i+1);
  const pct = x => Math.max(0,Math.min(100,Number(x)||0));
  const score = x => pct(x).toFixed(1).replace(/\.0$/,'');
  const monthLabel = () => Number(month.slice(-2))+'월';
  const activeDay = () => Math.min(3,Math.ceil(Number(kstToday().slice(-2))/10));
  const sessionKey = () => state.me?.nickname && state.pin && state.summary?.study?.month;
  const active = () => data && data.active_cycle === cycle && activeDay() === cycle && kstToday().slice(0,7) === month;
  const mine = () => data.members.find(m=>m.nickname === owner);
  const task = id => data.tasks.find(t=>t.task_id === id);
  const isBoard = () => page === 'feedback';
  const button = (action,html,cls='',attrs='') =>
    `<button type="button" data-cy="${action}" class="${cls}" ${attrs}>${html}</button>`;
  const toggle = (action,label,on) => button(action,label,'',`aria-pressed="${on}"`);
  const segs = current => `<div class="cy-seg cy-board" role="group" aria-label="게시판 선택">
    ${toggle('team','우리 조',current==='team')}${toggle('chat','조 채팅',current==='chat')}${toggle('all','전체 게시판',current==='all')}</div>`;
  const tag = (label,cls='') => `<span class="cy-tag ${cls}">${label}</span>`;
  // A task is shown as required when the slot says so or its title is prefixed with [필수].
  const reqPrefix = /^\[필수\]\s*/;
  const isReq = t => !!(t.required || reqPrefix.test(String(t.content || '')));
  const taskTitle = t => String(t.content || '').replace(reqPrefix, '');
  const optionalTasks = () => data.tasks.filter(t => t.content && !isReq(t));
  const label = t => isReq(t) ? '필수' : '선택 '+(optionalTasks().indexOf(t)+1);
  const bar = (p,cls='') => `<span class="cy-track ${cls}" aria-hidden="true"><i style="width:${pct(p)}%"></i></span>`;
  const face = name => '<span class="cy-face" aria-hidden="true">'+avatarSvg(avEquipOfNick(name),{crop:'face'})+'</span>';
  const trophy = '<svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v5c0 9-12 9-12 0zM6 5H2c0 4 2 6 5 6m11-6h4c0 4-2 6-5 6M12 15v5m-5 1h10"/></svg>';
  let owner, month, page, cycle, day, data, failure, pending, busy, timer;
  let scope, openPost, rankMode, limit, goalEdit, picked, target, rev = 0;
  let chatMsgs = null, chatError = '', chatSending = false, chatDraft = '';
  let oldOpen = false, fbOpen = false, fbWork = null, fbEditPostId = null;
  const drafts = new Map();
  function clearView(){
    closeFbModal();
    scope = 'team'; rankMode = ''; openPost = ''; limit = 10; target = ''; goalEdit = false; picked = 0;
  }
  function signOut(){
    ++rev;
    clearTimeout(timer);
    busy = pending = root.inert = false;
    taskHost.classList.remove('cy-enabled','cy-old-open');
    oldOpen = false;
    root.removeAttribute('aria-busy');
    data = owner = month = page = failure = null;
    chatMsgs = null; chatError = ''; chatSending = false; chatDraft = '';
    root.hidden = daily.hidden = true;
    root.replaceChildren();
    root.remove();
    drafts.clear();
    clearView();
    homeState();
  }
  function go(tab){
    clearView();
    switchTab(tab);
    window.scrollTo(0,0);
  }
  // 홈 '이번 달 우리 조' 카드의 조 채팅 버튼: 게시판으로 이동하자마자 같은 조 채팅방을 연다.
  function goChat(){
    go('feedback');
    scope = 'chat';
    paint();
    if (chatMsgs === null) chatRequest();
    else chatScroll();
  }
  function sync(tab){
    const m = sessionKey();
    // Wait for the existing month switch. Never infer a new month from a device alone.
    if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(m) || m < '2027-01' || m !== kstToday().slice(0,7)) {
      signOut(); return;
    }
    const changed = owner !== state.me.nickname || month !== m;
    if (changed) {
      signOut();
      owner = state.me.nickname; month = m; day = activeDay(); cycle = day;
    }
    if (activeDay() !== day && !busy) {
      day = activeDay(); cycle = day; data = null; pending = false; ++rev; clearView();
    }
    if (tab !== 'feedback' && tab !== 'tasks') {
      const atHome = tab === 'home';
      const entering = atHome && page !== 'home';
      page = atHome ? 'home' : '';
      taskHost.classList.remove('cy-enabled','cy-old-open');
      root.hidden = true; clearTimeout(timer);
      // The home card always shows the round in progress, not a round picked on the board.
      if (entering && cycle !== activeDay() && !busy) {
        cycle = activeDay(); data = null; failure = ''; pending = false; ++rev; clearView();
      }
      homeState();
      if (atHome && !pending && !busy && (entering || (!data && !failure))) request();
      return;
    }
    if (page !== tab) {
      page = tab;
      clearView();
      if (isBoard()) boardHost.insertBefore(root,fbPanel || boardHost.querySelector('#feedbackPanel'));
      else taskHost.prepend(root);
      root.hidden = false;
      paint();
      if (!pending) request();
    } else if (!pending && !data && !failure) request();
    homeState();
  }
  async function post(payload) {
    const ctrl = new AbortController();
    const timer = setTimeout(()=>ctrl.abort(),30000);
    try {
      const res = await fetch(SCRIPT_URL,{
        method:'POST',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',
        body:JSON.stringify({...payload,nickname:owner,pin:state.pin,month,cycle}), signal:ctrl.signal
      });
      if (!res.ok) throw Error('network');
      return await res.json();
    } finally { clearTimeout(timer); }
  }
  function schedule(){
    clearTimeout(timer);
    if (page && page !== 'home' && !root.hidden && data && !document.hidden) timer = setTimeout(()=>{
      // The chat room refreshes only with its own button so typing is never interrupted.
      if (isBoard() && scope === 'chat') return schedule();
      if (!pending && !target && !openPost && !goalEdit) request();
      else schedule();
    },60000);
  }
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden && page && !pending && !busy &&
      (page === 'home' || (!target && !openPost && !goalEdit && !(isBoard() && scope === 'chat')))) request();
  });
  async function request(action='cycle_view',fields={}){
    const write = action !== 'cycle_view';
    if (busy || (!write && pending)) return;
    if (write && !active()) { toast('진행 중인 회차만 등록할 수 있어요.'); return; }
    const seq = ++rev, formKey = draftId();
    const goalBefore = action === 'cycle_goal' && data ? {goal: mine().goal, changes: Number(mine().goal_changes) || 0} : null;
    const anchor = write && openPost ? el('.cy-current') : null;
    const y = anchor?.getBoundingClientRect().top;
    pending = true; busy = write;
    clearTimeout(timer);
    root.setAttribute('aria-busy','true');
    if (write) root.inert = true;
    const msg = el('.cy-status');
    if (msg) msg.textContent = write ? '저장 중…' : '불러오는 중…';
    let ok = false;
    try {
      const res = await post({action,...fields});
      if (seq !== rev) return;
      if (!res?.ok || res.month !== month || res.cycle !== cycle || !Array.isArray(res.tasks) ||
        !res.members?.some(x=>x.nickname === owner) || !Array.isArray(res.posts) ||
        !Array.isArray(res.ranks) || !Array.isArray(res.monthly)) {
        if (['AUTH_REQUIRED','BAD_PIN','NOT_ASSIGNED','LOCKED','NO_MEMBER','NOT_READY'].includes(res?.error)) {
          data = null; drafts.clear(); clearView();
        }
        failure = res?.message || '회차 정보를 불러올 수 없어요. 잠시 후 다시 시도해 주세요.';
      } else {
        data = res;
        failure = '';
        ok = true;
        if (write) {
          if (action !== 'cycle_focus') drafts.delete(formKey);
          if (action === 'cycle_goal') {
            goalEdit = false; picked = 0;
            toast(goalBefore && goalBefore.goal && (Number(mine().goal_changes) || 0) > goalBefore.changes
              ? '목표를 변경했어요. 회차당 변경은 1번까지예요.' : '이번 회차 목표를 저장했어요.');
          }
          if (action === 'cycle_post') { target = ''; toast('과제를 제출했어요. 피드백 게시판에서 볼 수 있어요.'); }
          if (action === 'cycle_comment') toast('익명으로 댓글을 남겼어요.');
          if (action === 'cycle_focus') toast(fields.focus && fields.focus.length
            ? '피드백 요청을 저장했어요.' : '피드백 요청을 해제했어요.');
        }
      }
    } catch {
      if (seq !== rev) return;
      failure = write ? '저장 결과를 확인하지 못했어요. 새로고침으로 먼저 확인해 주세요.' : '연결을 확인한 뒤 다시 시도해 주세요.';
    } finally {
      if (seq === rev) {
        busy = pending = root.inert = false;
        root.setAttribute('aria-busy','false');
        if (page === 'home') {
          homeState();
        } else if (page) {
          if (write || !data || (!target && !openPost && !goalEdit)) paint();
          else if (msg) msg.textContent = failure || '';
          if (write && !ok) el('.cy-alert')?.scrollIntoView({block:'center'});
          else if (y != null && anchor && el('.cy-current')) window.scrollBy(0,el('.cy-current').getBoundingClientRect().top-y);
          schedule();
          homeState();
        }
      }
    }
  }
  function head(){
    const name = rankMode ? '조별 순위' : isBoard() ? '조별 피드백' : '회차 과제';
    // 과제제출 화면은 상단 조별 순위 카드가 전체 보기를 맡으므로 헤더의 조별 순위 버튼을 거둔다.
    const submit = page === 'tasks' && !rankMode;
    const links = rankMode ? button('close-ranks','‹ 돌아가기','cy-link') :
      submit ? '' : button('ranks',trophy+' 조별 순위','cy-link');
    return `<div class="cy-head"><h2>${monthLabel()} ${name}</h2>${links}</div>
      <div class="cy-seg${submit?' cy-submit':''}" role="group" aria-label="회차 선택">${range(3).map(i=>
        toggle('cycle-'+i,i+'회차'+(submit?' 제출':'')+(i===day?'<i aria-label="진행 중"></i>':''),i===cycle)).join('')}</div>
      <div class="cy-meta"><span>${data?fmtMD(data.start)+' ~ '+fmtMD(data.end):cycle+'회차'} · ${cycle===day?'진행 중':cycle<day?'종료':'예정'}</span>
      <span class="cy-status" role="status"></span>${button('reload','↻ 새로고침','cy-quiet')}</div>
      ${failure?`<p class="cy-alert" role="alert">${esc(failure)}</p>`:''}`;
  }
  function goals(){
    const me = mine(), goal = me.goal, changes = Number(me.goal_changes) || 0;
    // 최초 설정은 그대로, 중간 변경은 회차당 딱 1번만.
    const canChange = active() && (!goal || changes < 1);
    const editing = canChange && goalEdit;
    const control = canChange ? button('edit',editing?'취소':goal?'목표 변경 (1회 남음)':'목표 설정','cy-quiet')
      : goal ? '<span class="cy-goalused">변경 완료 (1/1)</span>' : '';
    const pick = editing ? `<div class="cy-picker" role="group" aria-label="목표 개수">${range(6).map(i=>
      toggle('pick-'+(i+1),i+1+'개',picked===i+1)).join('')}</div>
      ${goal ? '<p class="cy-goalhint">목표 변경은 회차당 1번만 가능해요.</p>' : ''}
      ${button('save-goal',picked ? picked+'개로 목표 저장' : '목표를 골라 주세요','cy-main',picked?'':'disabled')}` : '';
    const note = me.complete ? '필수 과제와 목표 개수를 모두 채웠어요.' :
      goal && me.done>=goal ? '목표 개수를 채웠어요. 필수 과제까지 제출하면 완주해요.' : '';
    return `<section class="cy-paper cy-goals">
      <div class="cy-row cy-goalhead"><h3>나의 목표</h3>${me.complete?tag('✓ 완주','cy-ok'):''}${control}</div>
      <div class="cy-goalprog"><span class="cy-total"><strong>${me.done}</strong> / ${goal||'미설정'}${goal?'개':''}</span>
        ${bar(goal ? me.done/goal*100 : 0)}
        <span class="cy-pct">${goal?Math.floor(pct(me.done/goal*100))+'%':'목표 2~7개'}</span></div>
      ${note?`<p class="cy-goalnote">${note}</p>`:''}${pick}
      <div class="cy-next">${button('feedback','우리 조 피드백 <span>›</span>','cy-text')}</div>
    </section>`;
  }
  // 과제제출 상단의 슬림 조별 순위 — 상위 3개 조와 3위 밖이면 우리 조만 덧붙이고, 전체 보기는 순위 표로 연다.
  function topRanks(){
    const rows = data.ranks, started = rows.some(r=>r.score>0);
    const top = started ? rows.slice(0,3) : [];
    const ours = rows.find(r=>r.team_id === data.team_id);
    const row = r => {
      const our = r.team_id === data.team_id, ranked = started && r.score > 0;
      return `<div class="cy-trrow${our?' cy-ourrow':''}">
        <b class="cy-trbadge${ranked&&r.rank<=3?' cy-medal cy-place-'+r.rank:''}" aria-label="${ranked?r.rank+'위':'집계 전'}">${ranked?r.rank+'위':'–'}</b>
        <b>${r.team_id}조</b>${our?'<em>우리 조</em>':''}<strong>${score(r.score)}점</strong></div>`;
    };
    const extra = ours && !top.includes(ours);
    return `<section class="cy-paper cy-topranks" aria-label="조별 순위">
      <div class="cy-row cy-trhead"><h3>🏆 조별 순위</h3><small>${started?cycle+'회차 점수':'집계 전'}</small>
        ${button('ranks','전체 보기 ›','cy-text cy-trall')}</div>
      ${rows.length?top.map(row).join('')+(extra?'<div class="cy-trmore">'+row(ours)+'</div>':'')
        :'<p>조별 순위가 준비되면 여기에 보여요.</p>'}
      ${rows.length&&!started?'<p class="cy-trnote">첫 점수가 나오면 상위 3개 조가 여기에 보여요.</p>':''}
    </section>`;
  }
  function closeFbModal(){
    fbOpen = false; fbWork = null; fbEditPostId = null;
    fbModal.hidden = true;
    fbModal.replaceChildren();
  }
  function renderFbModal(){
    // v44: fbEditPostId 가 있으면 이미 낸 내 글의 피드백 항목을 고치는 '수정 모드'.
    const edit = !!fbEditPostId;
    fbModal.innerHTML = `<div class="ver-backdrop" data-cy="fb-close"></div>
      <div class="ver-card cy-fbcard" role="dialog" aria-modal="true" aria-labelledby="cyFbTitle">
        <button type="button" class="ver-x" data-cy="fb-close" aria-label="닫기">×</button>
        <p class="cy-fbkicker">과제 피드백</p>
        <h2 id="cyFbTitle">${edit?'피드백 받을 부분 고르기':'피드백 받을 과제'}</h2>
        <p class="cy-fbsub">피드백 받고 싶은 부분 2개 선택 <b class="cy-count">${fbWork.length} / 2</b></p>
        <div class="cy-topics">${Object.entries(topics).map(([key,[name]])=>
          `<button type="button" data-cy="fb-chip" data-key="${key}" aria-pressed="${fbWork.includes(key)}">${name}</button>`).join('')}</div>
        <p class="cy-fbnote">두 가지를 고르면 질문이 함께 올라가요. 링크와 댓글은 반 전체가 볼 수 있어요.</p>
        <div class="cy-fbactions">
          <button type="button" data-cy="fb-off" class="cy-fboff">${edit?'피드백 안 받기':'피드백 안 받기(해제)'}</button>
          <button type="button" data-cy="fb-done" class="cy-fbdone"${fbWork.length===2?'':' disabled'}>${edit?'저장하기':'선택 완료'}</button>
        </div>
      </div>`;
  }
  function openFbModal(postId){
    if (!data) return;
    if (postId) {
      const p = data.posts.find(x=>x.post_id===postId);
      if (!p) return;
      fbEditPostId = postId;
      fbWork = p.focus.slice();
    } else {
      if (!target) return;
      fbEditPostId = null;
      fbWork = draft().pair.slice();
    }
    fbOpen = true;
    renderFbModal();
    fbModal.hidden = false;
    fbModal.querySelector('.ver-x')?.focus({preventScroll:true});
  }
  fbModal.addEventListener('click',e=>{
    const b = e.target.closest('[data-cy]');
    if (!b) return;
    const a = b.dataset.cy;
    if (a==='fb-close') return closeFbModal();
    if (a==='fb-chip'){
      const key = b.dataset.key;
      if (fbWork.includes(key)) fbWork.splice(fbWork.indexOf(key),1);
      else if (fbWork.length < 2) fbWork.push(key);
      else return toast('선택한 항목을 한 번 더 누르면 바꿀 수 있어요.');
      renderFbModal();
      return;
    }
    if (a==='fb-off'){
      if (fbEditPostId) {
        const id = fbEditPostId;
        closeFbModal();
        request('cycle_focus',{post_id:id,focus:[]});
        return;
      }
      const d = draft(); d.pair = []; d.wantFb = false;
      closeFbModal();
      if (page) paint();
      return;
    }
    if (a==='fb-done'){
      if (fbWork.length !== 2) return toast('피드백 받고 싶은 부분을 두 개 골라 주세요.');
      if (fbEditPostId) {
        const id = fbEditPostId, pair = fbWork.slice();
        closeFbModal();
        request('cycle_focus',{post_id:id,focus:pair});
        return;
      }
      const d = draft(); d.pair = fbWork.slice(); d.wantFb = true;
      closeFbModal();
      if (page) paint();
    }
  });
  document.addEventListener('keydown',e=>{ if (fbOpen && e.key === 'Escape') closeFbModal(); });
  const draftId = () => [cycle,target?'task':'post',target||openPost].join('/');
  function draft(){
    const id = draftId();
    if (!drafts.has(id)) drafts.set(id,{url:'',pair:[],answers:[],wantFb:false});
    return drafts.get(id);
  }
  function editor(){
    const d = draft(), on = !!d.wantFb && d.pair.length === 2;
    return `<form class="cy-form" data-type="post">
      <label>글 링크<input name="url" autocomplete="off" type="url" maxlength="2000" placeholder="https://" required value="${esc(d.url)}"></label>
      <div class="cy-fbrow">
        ${button('fb-open','피드백 받을 과제','cy-fbtoggle',`aria-pressed="${on}"`)}
        <span class="cy-fbstate${on?' cy-fbon':''}">${on?'요청함 · '+d.pair.map(k=>topics[k][0]).join(', '):'현재: 피드백 안 받음'}</span>
      </div>
      <button class="cy-main" type="submit">글 등록하기</button>
    </form>`;
  }
  function tasks(){
    const self = data.posts.filter(p=>p.nickname===owner);
    const rows = data.tasks.filter(t=>t.content || isReq(t) || self.some(p=>p.task_id===t.task_id));
    const cards = rows.map(t=>{
      const sent = self.find(p=>p.task_id===t.task_id);
      const selected = t.task_id === target;
      const req = isReq(t);
      const action = sent ? button('jump-'+esc(sent.post_id),'제출 완료 ›','cy-done') :
        t.content && active() ? button('task-'+t.task_id,selected?'닫기':'제출','cy-link') : '';
      return `<div class="cy-task${selected?' cy-current':''}${req?' cy-reqtask':''}">
        <div class="cy-row">${tag(label(t),req?'cy-star cy-req':'')}
          <div class="cy-copy">${esc(taskTitle(t)) || '<span>등록 전</span>'}</div>${action}</div>
        ${selected && !sent && t.content && active()?editor():''}</div>`;
    }).join('');
    const available = optionalTasks().length;
    const requiredCount = data.tasks.filter(t=>t.content && isReq(t)).length;
    return topRanks()+goals()+`<section class="cy-paper">
      <div class="cy-row"><h3>과제 목록</h3><small class="cy-taskcount">총 ${requiredCount+available}개 (필수 ${requiredCount} · 선택 ${available})</small></div>
      ${cards}${!available?'<p class="cy-empty">선택 과제가 등록되면 여기에 보여요.</p>':''}
      <p>회차 과제와 매일 글 체크는 따로 기록돼요.</p>
    </section>`;
  }


  const members = () => data.members.filter(m=>m.team_id===data.team_id).map(m=>{
    const self = m.nickname === owner;
    return `<div class="cy-member${self?' cy-self':''}">
      ${face(m.nickname)}<b>${esc(m.nickname)}${self?'<small> (나)</small>':''}</b>
      <div>${m.goal?m.done+' / '+m.goal: (m.done?m.done+' / ':'')+'미설정'}${m.complete?'<em> ✓ 완주</em>':''}</div>
      ${bar(m.goal?100*m.done/m.goal:0)}</div>`;
  }).join('');
  function team(){
    return `<section class="cy-paper cy-team"><div class="cy-row"><h3>이번 달 우리 조</h3>
      ${tag(data.team_id+'조','cy-ok')}<small>${cycle}회차 · 달성 / 목표</small></div>
      <div class="cy-members">${members()}</div>
      <div class="cy-row cy-personal"><span>내가 댓글을 남긴 반원 <b>${mine().participation} / 5명</b></span>
      ${button('tasks','과제 제출 ›','cy-text')}</div></section>`;
  }
  // The home card stays one slim block: a header row, six members across, and one footer line.
  const slimMembers = () => data.members.filter(m=>m.team_id===data.team_id).map(m=>{
    const self = m.nickname === owner;
    const value = m.goal ? m.done+'/'+m.goal : m.done ? m.done+'/–' : '–';
    return `<div class="cy-member${self?' cy-self':''}${m.complete?' cy-fin':''}">
      <span class="cy-ava">${face(m.nickname)}${m.complete?'<i class="cy-check" aria-hidden="true">✓</i>':''}</span>
      <b>${esc(m.nickname)}</b>
      <div>${self?'<em class="cy-me">나</em>':''}${value}${m.complete?'<em class="cy-sr"> 완주</em>':''}</div>
      ${bar(m.goal?100*m.done/m.goal:0)}</div>`;
  }).join('');
  // The home card takes the place of the daily feedback card while the January cycles are live.
  function paintHome(){
    homeCard.innerHTML = !data
      ? `<div class="cy-row"><h3>이번 달 우리 조</h3></div>
        <div class="cy-empty" role="status">우리 조 불러오는 중…</div>`
      : `<div class="cy-row"><h3>이번 달 우리 조</h3>${tag(data.team_id+'조','cy-ok')}
        <span class="cy-homelinks">${button('home-chat','<i class="cy-emoji" aria-hidden="true">💬</i> 조 채팅 <span aria-hidden="true">›</span>','cy-more')}${button('home-feedback','우리 조 피드백 <span aria-hidden="true">›</span>','cy-more')}</span></div>
        <div class="cy-members">${slimMembers()}</div>
        <div class="cy-row cy-foot"><span>${data.cycle}회차 · 댓글 남긴 반원 <b>${mine().participation}/5명</b></span></div>`;
  }
  function homeState(){
    const live = !!owner && (!!data || !failure);
    if (homeHost) {
      homeHost.classList.toggle('cy-home',live);
      homeHost.setAttribute('aria-label',live ? '이번 달 우리 조' : '오늘의 피드백');
    }
    homeCard.hidden = !live;
    if (fbPanel) fbPanel.hidden = live;
    daily.hidden = !owner || live;
    if (live) paintHome();
  }
  function thread(p){
    const sent = p.comments.some(c=>c.mine);
    const notes = p.comments.map(c=>`<div class="cy-reply">
      <small>${c.mine?'내 댓글':'익명 스터디원'} · ${esc(String(c.created_at).slice(5,16).replace('T',' '))}</small>
      <div class="cy-copy">${esc(c.comment)}</div></div>`).join('');
    const form = active() && !sent && p.nickname !== owner;
    const prompts = p.focus.length?p.focus.map(key=>topics[key]):[['댓글 달기','도움이 될 만한 의견을 남겨 주세요.']];
    return `<div class="cy-thread">${notes||'<p>아직 댓글이 없어요.</p>'}
      ${form?`<form class="cy-form" data-type="comment">
        ${prompts.map(([name,question],i)=>`<label>${name}
        <small>${question}</small><textarea name="answer${i}" rows="2" required maxlength="1000">${esc(draft().answers[i])}</textarea></label>`).join('')}
        <p>반 전체에 익명으로 보여요. 한 글에 한 번, 10~1,000자</p>
        <button type="submit" class="cy-main">댓글 등록하기</button>
      </form>`:''}</div>`;
  }
  function posts(){
    const own = scope === 'team';
    const entries = data.posts.filter(p=>!own || p.team_id===data.team_id);
    const shown = entries.slice(0,limit).map(p=>{
      const t = task(p.task_id);
      const expanded = openPost === p.post_id;
      const url = /^https?:\/\//i.test(p.url) ? esc(p.url) : '';
      const sent = p.comments.some(c=>c.mine);
      const self = p.nickname === owner;
      return `<article class="cy-paper cy-post${expanded?' cy-current':''}">
        <div class="cy-row">${face(p.nickname)}<b>${esc(p.nickname)}${self?' (나)':''}</b>
          ${tag(p.team_id+'조')}<small>${esc(String(p.created_at).slice(5,16).replace('T',' '))}</small></div>
        <div class="cy-copy cy-title"><em>${label(t)}</em> ${esc(taskTitle(t))}</div>
        ${p.focus.length
          ? '<p class="cy-prompts"><span>여기를 봐 주세요</span> '+p.focus.map(k=>tag(topics[k][0],'cy-ok')).join(' ')+(self&&active()?button('fb-edit-'+esc(p.post_id),'피드백 변경','cy-fbtoggle cy-fbedit'):'')+'</p>'
          : '<p class="cy-prompts cy-nofb">'+tag('피드백 미요청')+(self&&active()?button('fb-edit-'+esc(p.post_id),'피드백 고르기','cy-fbtoggle cy-fbedit'):'')+'</p>'}
        <div class="cy-actions">
          ${url?`<a class="cy-link" target="_blank" rel="noopener noreferrer" href="${url}">글 바로가기 ↗</a>`:''}
          ${button('thread-'+esc(p.post_id),expanded?'댓글 닫기':(sent?'참여 완료':self||!active()?'댓글 보기':'댓글 달기')+' · '+p.comments.length,'cy-main',`aria-expanded="${expanded}"`)}
        </div>${expanded?thread(p):''}</article>`;
    }).join('');
    return team()+segs(own?'team':'all')+`<div class="cy-meta"><b>${own?data.team_id+'조':'1~9조 전체'} · 글 ${entries.length}개</b>
        ${button('tasks','＋ 글 등록','cy-quiet')}</div>
      ${shown||'<div class="cy-empty cy-paper">이번 회차에 등록된 글이 없어요.</div>'}
      ${entries.length>limit?button('more','글 더 보기 ('+(entries.length-limit)+')','cy-wide cy-link'):''}`;
  }
  // Team chat: same-team room only. Every message is rendered through esc(), never as markup.
  const chatTime = iso => {
    const m = String(iso||'').match(/T(\d{2}):(\d{2})/);
    if (!m) return '';
    const h = Number(m[1]);
    return (h<12?'오전':'오후')+' '+(h%12||12)+':'+m[2];
  };
  function chatBubbles(){
    if (!chatMsgs) return chatError ? '' : '<div class="cy-chatempty" role="status">채팅을 불러오고 있어요…</div>';
    if (!chatMsgs.length) return '<div class="cy-chatempty">첫 안부를 남겨 보세요! 오늘 글 쓰는 조원 응원하기 ✨</div>';
    return chatMsgs.map(m=>{
      const time = `<time class="cy-time" datetime="${esc(m.created_at)}">${esc(chatTime(m.created_at))}</time>`;
      if (m.mine) return `<div class="cy-msg cy-mine">${time}<div class="cy-bubble">${esc(m.message)}</div></div>`;
      return `<div class="cy-msg">${face(m.nickname)}<div class="cy-msgbody"><div class="cy-msghead"><b>${esc(m.nickname)}</b>${time}</div><div class="cy-bubble">${esc(m.message)}</div></div></div>`;
    }).join('');
  }
  function chat(){
    const canSend = chatDraft.trim().length > 0 && !chatSending;
    return segs('chat')+`<section class="cy-paper cy-chat" aria-label="조 채팅">
      <div class="cy-chathead"><p>${data.team_id}조 ${data.members.length}명끼리만 보이는 수다방 · 새 글은 새로고침으로 확인</p>
      ${button('chat-reload','↻ 새로고침','cy-quiet')}</div>
      <div class="cy-chatlist" role="log" aria-live="polite" aria-label="조 채팅 메시지">${chatBubbles()}</div>
      ${chatError?`<p class="cy-alert" role="alert">${esc(chatError)}</p>`:''}
      <form class="cy-chatform" data-type="chat">
        <textarea name="chat" rows="1" maxlength="300" placeholder="조원에게 한마디" aria-label="메시지">${esc(chatDraft)}</textarea>
        <span class="cy-chatcount" aria-hidden="true">${chatDraft.length}/300</span>
        <button type="submit" class="cy-chatsend"${canSend?'':' disabled'}>${chatSending?'보내는 중…':'전송'}</button>
      </form>
    </section>`;
  }
  function chatScroll(){
    const l = el('.cy-chatlist');
    if (l) l.scrollTop = l.scrollHeight;
  }
  function sendChat(form){
    if (chatSending || busy) return;
    const raw = form.elements.chat.value;
    const message = raw.replace(/\r\n?/g,'\n').trim();
    if (!message) return toast('메시지를 입력해 주세요.');
    if (message.length > 300) return toast('메시지는 300자까지 쓸 수 있어요.');
    chatDraft = raw;
    chatRequest('cycle_chat_send',{message});
  }
  async function chatRequest(action='cycle_chat_list',fields={}){
    const write = action === 'cycle_chat_send';
    if (chatSending || busy || !data) return;
    const seq = ++rev;
    chatSending = true; chatError = '';
    root.setAttribute('aria-busy','true');
    if (write) { const b = el('.cy-chatsend'); if (b) { b.disabled = true; b.textContent = '보내는 중…'; } }
    let ok = false;
    try {
      const res = await post({action,...fields});
      if (seq !== rev) return;
      if (!res?.ok || !Array.isArray(res.messages)) {
        if (['AUTH_REQUIRED','BAD_PIN','NOT_ASSIGNED','LOCKED','NO_MEMBER','NOT_READY'].includes(res?.error)) {
          data = null; failure = res?.message || '조 채팅을 불러올 수 없어요.'; drafts.clear(); clearView();
        }
        chatError = res?.message || '채팅을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
      } else {
        chatMsgs = res.messages; chatError = ''; ok = true;
        if (write) chatDraft = '';
      }
    } catch {
      if (seq !== rev) return;
      chatError = write ? '메시지를 보내지 못했어요. 새로고침 후 확인해 주세요.' : '연결을 확인한 뒤 다시 시도해 주세요.';
    } finally {
      chatSending = false;
      if (seq === rev) {
        pending = false;
        root.setAttribute('aria-busy','false');
        if (page && page !== 'home' && !root.hidden) {
          paint();
          if (ok) chatScroll();
          if (write && ok) el('.cy-chatform textarea')?.focus();
          schedule();
          homeState();
        }
      }
    }
  }
  function ranks(){
    const monthly = rankMode==='month';
    const rows = monthly?data.monthly:data.ranks;
    const started = rows.some(r=>r.score>0);
    return `<div class="cy-seg cy-board" role="group" aria-label="순위 기준">
      ${toggle('round',cycle+'회차',!monthly)}${toggle('month',monthLabel()+' 누적',monthly)}</div>
      <section class="cy-paper cy-ranks">
        <div class="cy-rank"><small>순위</small><small>조</small><small>달성률</small><small>댓글 참여율</small><small>점수</small></div>
        ${rows.map(r=>`<div class="cy-rank ${r.team_id===data.team_id?'cy-mine':''}">
          <b class="${started && r.rank<=3?'cy-medal cy-place-'+r.rank:''}" aria-label="${started?r.rank+'위':'집계 전'}">${started?r.rank+'위':'–'}</b>
          <b>${r.team_id}조</b><span>${score(r.achievement)}%</span><span>${score(r.feedback)}%</span>
          <strong>${score(r.score)}</strong></div>`).join('')}
        ${!started?'<p>첫 점수가 나오면 순위가 표시돼요.</p>':''}
        <p>우리 조는 초록색이에요. 동점은 공동 순위예요.</p></section>
      <section class="cy-paper cy-method"><h3>점수는 이렇게 계산해요</h3>
        <p>여섯 명의 목표 달성률과 댓글 참여율을 각각 평균 내고, 두 항목을 50점씩 반영해요.</p>
        <p>목표 미설정은 달성률 0%, 초과 달성은 100%예요. 완주 배지는 필수 과제까지 제출해야 받아요.</p>
        <p>어느 조든 이번 회차에 서로 다른 반원 5명에게 댓글을 쓰면 참여율이 100%예요. 같은 사람에게는 한 번만 집계해요.</p>
        <p>월 누적은 시작한 회차들의 평균이에요. 이 화면을 열어 두면 1분마다 갱신돼요.</p></section>`;
  }
  // Lightweight cream skeleton while the January cycle data is on its way.
  function loading(){
    const what = isBoard() ? '피드백' : '과제';
    return `<section class="cy-paper cy-loading" role="status" aria-live="polite">
      <div class="cy-skel" aria-hidden="true"><i></i><i></i><i></i></div>
      <p class="cy-loadmsg">${what} 불러오는 중…</p></section>`;
  }
  function paint(){
    if (!page || page === 'home') return;
    const body = data
      ? (rankMode ? ranks() : isBoard() ? (scope==='chat' ? chat() : posts()) : tasks())
      : failure ? '' : loading();
    root.innerHTML = head()+body+(page==='tasks' && data && !rankMode ? oldToggle() : '');
    // The January screen owns the tasks tab from the first frame, so the legacy December card
    // never flashes while cycle_view is still pending. It comes back only via the 지난 과제 toggle.
    const onTasks = page === 'tasks';
    taskHost.classList.toggle('cy-enabled', onTasks);
    taskHost.classList.toggle('cy-old-open', onTasks && !!data && oldOpen);
  }
  // The old weekly quest card stays folded under the January cycle view; it is one tap away.
  function oldToggle(){
    return `<div class="cy-oldrow"><button type="button" class="cy-oldbtn" data-cy="toggle-old" aria-expanded="${oldOpen}">지난 과제(12월) ${oldOpen?'닫기':'보기 ›'}</button></div>`;
  }
  function reveal(){
    el('.cy-current')?.scrollIntoView({block:'nearest'});
  }
  root.addEventListener('click',e=>{
    const b = e.target.closest('[data-cy]');
    if (!b || busy) return;
    const a = b.dataset.cy;
    if (a==='toggle-old') { oldOpen = !oldOpen; paint(); return; }
    if (['tasks','feedback'].includes(a)) return go(a);
    if (a==='reload') {
      if (isBoard() && scope === 'chat') return chatRequest('cycle_chat_list');
      openPost = target = ''; goalEdit = false; paint(); return request();
    }
    if (a==='chat-reload') return chatRequest('cycle_chat_list');
    if (a.startsWith('cycle-')){
      cycle = Number(a.slice(6)); data = null; failure = ''; pending = false;
      const showRank = !!rankMode;
      clearView(); if (showRank) rankMode = 'round';
      paint(); return request();
    }
    if (!data) return;
    if (a==='fb-open') return openFbModal();
    if (a.startsWith('fb-edit-')) return openFbModal(a.slice(8));
    if (a==='ranks'||a==='round'||a==='month'||a==='close-ranks'){
      rankMode = a==='month'?'month':a==='close-ranks'?'':'round';
      openPost = target = ''; goalEdit = false;
      paint(); if (rankMode) request();
      return;
    }
    if (a==='save-goal') return request('cycle_goal',{goal:picked});
    if (a==='edit') { goalEdit = !goalEdit; picked = mine().goal; }
    if (a.startsWith('pick-')) picked = Number(a.slice(5));
    if (a==='all'||a==='team'){ scope=a; limit=10; openPost=''; }
    if (a==='chat'){ scope='chat'; openPost=''; limit=10; paint(); if (chatMsgs===null) return chatRequest(); return chatScroll(); }
    if (a==='more') limit+=10;
    if (a.startsWith('task-')) target = target===a.slice(5)?'':a.slice(5);
    if (a.startsWith('jump-')){
      const id = a.slice(5);
      go('feedback');
      openPost=id; limit=Math.max(10,data.posts.findIndex(p=>p.post_id===id)+1);
    }
    if (a.startsWith('thread-')) openPost = openPost===a.slice(7)?'':a.slice(7);
    paint();
    if (/^(task|thread|jump)-/.test(a)) reveal();
  });
  root.addEventListener('input',e=>{
    if (e.target.name==='url') draft().url=e.target.value;
    if (e.target.name?.startsWith('answer')) draft().answers[Number(e.target.name.slice(6))]=e.target.value;
    if (e.target.name==='chat') {
      chatDraft = e.target.value;
      const c = el('.cy-chatcount'); if (c) c.textContent = chatDraft.length+'/300';
      const b = el('.cy-chatsend'); if (b) b.disabled = !chatDraft.trim() || chatSending;
      // Grow to at most two lines, then scroll inside.
      e.target.style.height = 'auto';
      e.target.style.height = Math.min(84,Math.max(42,e.target.scrollHeight))+'px';
    }
  });
  root.addEventListener('submit',e=>{
    e.preventDefault();
    if (e.target.dataset.type==='chat') return sendChat(e.target);
    if (busy || !active()) return;
    if (e.target.dataset.type==='post'){
      const url=e.target.elements.url.value.trim(), d=draft();
      const focus=d.wantFb ? d.pair.slice() : [];
      if (!/^https?:\/\/\S+$/i.test(url)) return toast('http 또는 https로 시작하는 글 주소를 입력해 주세요.');
      if (d.wantFb && focus.length!==2) return toast('피드백 받고 싶은 부분을 두 개 골라 주세요.');
      request('cycle_post',{task_id:target,url,focus});
    } else {
      const p=data.posts.find(p=>p.post_id===openPost);
      const answers=Array.from(e.target.querySelectorAll('textarea'),t=>t.value.trim());
      if (answers.some(a=>!a)) return toast('빈 답변을 채워 주세요.');
      const comment=answers.map((a,i)=>p.focus.length?'【'+topics[p.focus[i]][0]+'】\n'+a:a).join('\n\n');
      if (answers.join('').length<10 || comment.length>1000) return toast('답변 합계 10자 이상, 항목 이름 포함 1,000자까지 적어 주세요.');
      request('cycle_comment',{post_id:openPost,comment});
    }
  });
  window.StudyCycles = {sync,signOut};
  sync(state.tab);
})();
