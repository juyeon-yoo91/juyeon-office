/* Home feedback card, requests and anonymous replies. Rewards are decided by the server. */
(() => {
  'use strict';
  const topics = {
    title: ['제목','제목만 보고 어떤 정보가 궁금해졌나요?'],
    intro: ['첫 문단','어떤 문장에서 더 읽고 싶었나요?'],
    keywords: ['키워드','어떤 검색어로 이 글을 찾을 것 같나요?'],
    flow: ['글 흐름','읽다가 흐름이 끊긴 부분이 있었나요?'],
    photos: ['사진 구성','어떤 사진이 더 있으면 좋을까요?'],
    info: ['정보의 깊이','읽고 나서도 궁금한 점이 있나요?'],
    cta: ['구매 유도','어떤 설명이 있으면 구매를 결정하기 쉬울까요?'],
    trust: ['신뢰감','어떤 대목에서 믿음이 갔거나 아쉬웠나요?']
  };
  const valid = pair => Array.isArray(pair) && pair.length === 2 && pair[0] !== pair[1] &&
    pair.every(id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(topics,id));
  const nick = name => String(name || '').trim().toLowerCase();
  const viewer = () => nick(state.me?.nickname);
  const native = () => state.summary?.feedback?.focus_version === 1;
  // Older deployments persist only post_url. Keep the original anchor, and never
  // pass the two study-only labels to the blog, the link editor or the archive.
  function decode(slot) {
    let url = String(slot.post_url || '').trim();
    const hash = url.indexOf('#');
    const suffix = hash < 0 ? null : url.slice(hash).match(/([#&])study-focus=([a-z]+)(?:,|%2[cC])([a-z]+)$/);
    let focus = valid(slot.focus) ? slot.focus : [];
    if (suffix && valid(suffix.slice(2))) {
      if (!focus.length) focus = suffix.slice(2);
      url = url.slice(0,hash + suffix.index);
    }
    if (!/^https?:\/\/\S+$/i.test(url)) url = '';
    return {...slot, post_url:url, focus};
  }
  const key = (fb,s) => JSON.stringify([viewer(),fb.date,s.slot,nick(s.nickname)]);
  const draftKey = (fb,s) => JSON.stringify([key(fb,s),s.post_url,s.focus]);
  const pending = new Set(), sent = new Set();
  const card = $('#hkFeedbackCard'), button = $('#btnHeroFb');
  const envelope = '<i class="hk-icon sf-envelope" aria-hidden="true"></i>';
  const counts = s => Math.max(0,Number(s.comment_count ?? s.comments?.length) || 0);
  function home(unavailable=false) {
    if (!card || !button) return;
    const fb = state.summary?.feedback ? feedbackSlotsFromSummary() : null;
    const slots = fb && fb.started !== false ? fb.slots : [];
    const goal = s => Math.max(1, Number(s.required_comments || fb.min_comments) || 15);
    const own = slots.find(s => nick(s.nickname) === viewer());
    const mine = fbBoxValid() && state.fbBox.ok && Array.isArray(state.fbBox.participated)
      ? state.fbBox.participated : null;
    const answered = s => sent.has(key(fb,s)) || mine?.some(p => p.date === fb.date &&
      Number(p.slot) === Number(s.slot) && nick(p.target_nickname) === nick(s.nickname));
    const done = slots.some(answered) || !!(!mine && !fb?.carried && meMember()?.feedback_round_done);
    const targets = slots.filter(s => s !== own && s.post_url && !answered(s))
      .sort((a,b) => counts(a)/goal(a) - counts(b)/goal(b));
    const target = targets.find(s => counts(s) < goal(s));
    const register = own && !own.post_url;
    const badge = !fb ? (unavailable ? '연결 확인' : '불러오는 중') :
      !slots.length ? '준비 중' : !viewer() ? '로그인' : done ? '참여 완료' :
      register ? '내 차례' : fb.carried && !mine ? '연장 중' : '참여 전';
    const lead = !fb ? (unavailable ? '피드백 현황을 불러오지 못했어요.' : '이번 라운드를 확인하고 있어요.') :
      fb.started === false ? (fb.start_date ? fmtMDW(fb.start_date)+'부터 시작해요.' : '곧 시작해요.') :
      !slots.length ? '다음 피드백 차례를 기다리고 있어요.' :
      register ? '글 링크와 피드백 받을 두 가지를 골라 주세요.' :
      !slots.some(s => s.post_url) ? '글이 올라오면 피드백을 남길 수 있어요.' :
      slots.every(s => counts(s) >= goal(s)) ? '이번 라운드 목표를 채웠어요!' :
      '이번 라운드에서 피드백을 기다리고 있어요.';
    const rows = slots.slice(0,2).map(s => {
      const n = counts(s), g = goal(s);
      const face = avatarSvg(avEquipOfNick(s.nickname),{crop:'face'});
      return `<button type="button" class="sf-person" data-to="${Number(s.slot)}">
        <span class="sf-face" aria-hidden="true">${face}</span>
        <strong>${esc(s.nickname)}${s === own ? ' (나)' : '님'}</strong>
        <span class="sf-count">${!s.post_url ? '글 대기' : n+' / '+g+'개'}</span>
        <span class="sf-track" aria-hidden="true"><i style="width:${Math.min(100,n/g*100)}%"></i></span>
      </button>`;
    }).join('');
    let panel = card.querySelector('.sf-panel');
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'sf-panel';
      card.prepend(panel);
      card.classList.add('sf-ready');
    }
    panel.innerHTML = `<button type="button" class="sf-head" data-to="0">
      ${envelope}<strong>오늘의 피드백</strong><span class="sf-badge${done ? ' done' : ''}">${badge}</span><span aria-hidden="true">›</span>
      </button><p class="sf-lead">${esc(lead)}</p><div class="sf-rows">${rows}</div>`;
    const destination = register ? own : target;
    const label = register ? '내 글 등록하고 질문 고르기' :
      target ? '<span class="sf-nick">'+esc(target.nickname)+'</span>님 글에 한마디 남기기' : '피드백 현황과 내 보관함 보기';
    const reward = !register && target && viewer() && (mine || (!done && !fb.carried));
    button.dataset.to = String(Number(destination?.slot) || 0);
    button.innerHTML = `${envelope}<span class="sf-action">${label}</span>${reward ? '<b>+2코인</b>' : ''}<span aria-hidden="true">›</span>`;
    let hint = card.querySelector('.sf-note');
    if (!hint) { hint = document.createElement('p'); hint.className='sf-note'; card.append(hint); }
    hint.textContent = register ? '선택한 두 가지가 글과 함께 보여요' : '피드백은 익명으로 전달돼요';
  }
  card?.addEventListener('click', e => {
    const el = e.target.closest('[data-to]');
    if (!el) return;
    e.stopPropagation();
    const slot = Number(el.dataset.to);
    const s = feedbackSlotsFromSummary()?.slots.find(x => Number(x.slot) === slot);
    const owner = s && nick(s.nickname) === viewer();
    const edit = owner && !s.post_url;
    const inbox = owner && s.post_url && fbBoxValid() && state.fbBox.rounds?.some(r =>
      r.date === state.summary?.feedback?.date && r.comments?.length);
    if (s?.post_url) state.openCommentSlots[slot] = true;
    invalidateTabs();
    switchTab('feedback');
    window.scrollTo(0,0);
    const target = edit ? $('#fbForm') : inbox ? $('#fbBoxPanel') : s && $('#fbDuties .fb-thread[data-slot="'+slot+'"]')?.parentElement;
    if (target) target.scrollIntoView({block:'start'});
  },true);

  const input = $('#fbUrlInput'), chooser = document.createElement('fieldset');
  chooser.id='sfTopics';
  input.before(chooser);
  let request = null;
  function choices() {
    chooser.innerHTML = '<legend>어떤 부분이 궁금하세요? <span aria-live="polite"></span></legend>'+
      Object.entries(topics).map(([id,[name]]) => `<button type="button" data-topic="${id}" aria-pressed="false">${name}</button>`).join('')+
      '<small>두 가지를 고르면 피드백을 쓰는 사람에게 질문으로 보여요.</small>';
    paintChoices();
  }
  function paintChoices() {
    chooser.querySelector('legend span').textContent = request.pair.length+' / 2';
    chooser.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',String(request.pair.includes(b.dataset.topic))));
  }
  chooser.addEventListener('click',e => {
    const id = e.target.closest('[data-topic]')?.dataset.topic;
    if (!id || !request) return;
    const pair = request.pair;
    if (pair.includes(id)) pair.splice(pair.indexOf(id),1);
    else if (pair.length < 2) pair.push(id);
    else return toast('선택한 항목을 한 번 더 누르면 바꿀 수 있어요.');
    request.dirty = true;
    paintChoices();
  });
  input.addEventListener('input',()=>{ if (request) request.dirty=true; });
  function editor(fb,s) {
    if (!s) { request=null; input.value=''; chooser.replaceChildren(); return; }
    const id = key(fb,s), saved = draftKey(fb,s);
    if (request?.id !== id || (!request.dirty && request.saved !== saved)) {
      request = {id,saved,pair:[...s.focus],dirty:false,busy:false};
      input.value=s.post_url;
      choices();
    }
    input.disabled = chooser.disabled = $('#btnFbSubmit').disabled = request.busy;
  }
  function submission(url) {
    const fb = feedbackSlotsFromSummary();
    const s = fb?.slots.find(x=> nick(x.nickname) === viewer());
    if (!s || !request || request.id !== key(fb,s) || request.saved !== draftKey(fb,s)) {
      toast('등록된 글이 바뀌었어요. 페이지를 새로고침해 주세요.'); return;
    }
    if (request.busy) return;
    if (!valid(request.pair)) { toast('피드백 받고 싶은 부분 두 가지를 골라 주세요.'); return; }
    const href = decode({post_url:url}).post_url;
    if (!href) { toast('글 주소를 확인해 주세요.'); return; }
    const data = {date:fb.date,slot:String(s.slot),post_url:href};
    if (native()) data.focus = [...request.pair];
    else data.post_url += (href.includes('#') ? '&' : '#')+'study-focus='+request.pair.join(',');
    request.busy = input.disabled = chooser.disabled = true;
    const current = request;
    return {data, end(ok){
      if (current !== request) return;
      request.busy = input.disabled = chooser.disabled = false;
      if (ok) request = null;
    }};
  }
  function prompts(s) {
    return s.focus.map(id => `<label class="sf-question"><strong>${topics[id][0]}</strong> ${topics[id][1]}
      <textarea class="fb-cmt-input" rows="2" maxlength="1000" placeholder="이 부분에 대한 의견을 적어 주세요"></textarea></label>`).join('');
  }
  function tags(s) {
    return s.focus.length ? '<div class="sf-tags">여기를 봐 주세요 '+s.focus.map(id=>'<b>'+topics[id][0]+'</b>').join('')+'</div>' : '';
  }
  function reply(wrap,fb) {
    const s = fb?.slots.find(x=>Number(x.slot)===Number(wrap.dataset.slot));
    if (!s?.post_url || nick(s.nickname) === viewer() || wrap.dataset.key !== draftKey(fb,s)) {
      toast('글이 바뀌었어요. 다시 확인해 주세요.'); return;
    }
    const id = wrap.dataset.key;
    if (pending.has(id)) return;
    const inputs = [...wrap.querySelectorAll('textarea')];
    const empty = inputs.find(el => !el.value.trim());
    if (empty) { empty.focus(); toast(s.focus.length ? '두 질문에 모두 답해 주세요.' : '피드백 내용을 입력해 주세요.'); return; }
    const comment = inputs.map((el,i)=>(s.focus.length ? '【'+topics[s.focus[i]][0]+'】\n' : '')+el.value.trim()).join('\n\n');
    if (comment.length>1000) { toast('항목 이름을 포함해 1,000자까지 등록할 수 있어요.'); return; }
    const data = {comment};
    if (native()) Object.assign(data,{target_nickname:s.nickname,post_url:s.post_url,focus:s.focus});
    pending.add(id);
    const who = key(fb,s);
    inputs.forEach(el=>el.readOnly=true);
    return {data,end(ok) {
      pending.delete(id);
      if (ok) sent.add(who);
      document.querySelectorAll('.fb-cmt-form').forEach(f=>{
        if (f.dataset.key !== id) return;
        f.querySelectorAll('textarea').forEach(el=>{el.readOnly=false; if(ok) el.value='';});
        f.querySelector('button').disabled=false;
      });
    }};
  }
  function thanks(c) {
    if (c.helpful === true) return '<span class="sf-thanked">♥ 도움이 됐어요</span>';
    if (c.can_helpful !== true || !c.id) return '';
    return `<button type="button" class="sf-help" data-comment="${esc(c.id)}">♡ 도움이 됐어요</button><small>작성자에게 +1코인 · 같은 글과 사람당 한 번</small>`;
  }
  $('#fbBoxList')?.addEventListener('click',async e=>{
    const b=e.target.closest('.sf-help');
    if (!b || !fbBoxValid() || !state.fbBox.ok) return;
    const id=b.dataset.comment, owner=viewer();
    if (pending.has(id)) return;
    pending.add(id);
    b.disabled=true;
    try {
      const res=await api('mark_feedback_helpful',{nickname:state.me.nickname,pin:state.pin,comment_id:id});
      if (viewer()!==owner) return;
      if (!res?.ok || res.helpful!==true) return toast(res?.message || '도움을 표시하지 못했어요.');
      b.textContent='♥ 도움이 됐어요';
      toast('도움이 됐다고 표시했어요.');
      await loadMyFeedback(true);
    } catch {
      toast('저장 결과를 확인하지 못했어요. 보관함을 다시 확인해 주세요.');
      if (owner===viewer()) await loadMyFeedback(true);
    } finally {
      pending.delete(id); b.disabled=false;
    }
  });
  window.StudyFeedback={home,decode,draftKey,editor,submission,prompts,tags,reply,thanks,pending};
  renderFeedback();
  renderMyFeedback();
})();
