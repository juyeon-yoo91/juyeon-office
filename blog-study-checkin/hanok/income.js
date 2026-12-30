/* Revenue journal. The shell supplies a signed-in viewer and a POST-only API. */
(() => {
  'use strict';
  const sources = [
    ['애드포스트','#ea8572','애드포스트'], ['세시간전 스튜디오','#4096a7','CPA'],
    ['쇼핑 커넥트','#eba64c','CPA'], ['마이리얼트립','#7d99dc','CPA'],
    ['여행 커넥트','#ad90ce','CPA'], ['원고료','#67a68a','기타'],
    ['기타','#a39082','기타']
  ];
  const types = ['예상','확정','입금'];
  const money = n => n.toLocaleString('ko-KR')+'원';
  const escape = x => String(x).replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const today = () => new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  const monthNumber = date => Number(date.slice(0,4))*12 + Number(date.slice(5,7))-1;
  const month = () => monthNumber(today());
  const steps = {month:1,quarter:3,year:12};
  const amount = r => r.lines.reduce((sum,l) => sum+l.won,0);
  const total = rows => rows.reduce((sum,r) => sum+amount(r),0);
  const tag = (label,cls='') => `<span class="ib-tag ${cls}">${escape(label)}</span>`;
  const icon = (path,w=18) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  const chevron = icon('<path d="m9 5 7 7-7 7"/>',16);
  const plus = icon('<path d="M12 5v14M5 12h14"/>');
  const cam = icon('<path d="m8 6 2-3h4l2 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="12.5" r="4"/>');
  const reload = icon('<path d="M20 4v6h-6M20 10a8.4 8.4 0 1 0 .1 4"/>',17);
  const coin = `<svg viewBox="0 0 40 40" width="31" height="31" aria-hidden="true">
    <g stroke="#a96a27" stroke-width="1.3" stroke-linejoin="round"><path fill="#dda13f" d="M3 22v10c0 6 22 6 22 0V22Z"/>
    <path d="M3 26c0 6 22 6 22 0M3 30c0 6 22 6 22 0" fill="none"/><ellipse cx="14" cy="22" rx="11" ry="4.5" fill="#ffdf84"/>
    <circle cx="24" cy="16" r="12" fill="#ffdf85"/><circle cx="24" cy="16" r="9" fill="#f9c352" stroke="#e79f37"/>
    <path stroke-width="2" stroke="#9b5b20" fill="none" d="m18.8 12 3.1 8.3 2.2-7 2.1 7 3-8.3M17.5 16h13"/>
    </g><path fill="#f3a538" d="m7 2 1.4 4.6L13 8l-4.6 1.4L7 14 5.6 9.4 1 8l4.6-1.4Zm26 24 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/></svg>`;
  const mascot = `<span class="ib-mascot" aria-hidden="true"><i class="hk-icon"></i>${coin}</span>`;
  const btn = (act,label,cls='',attrs='') =>
    `<button type="button" data-ib="${act}" class="${cls}" ${attrs}>${label}</button>`;
  const opt = (key,name,active) => `<option value="${key}"${key===active?' selected':''}>${name}</option>`;
  const time = () => new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Seoul'});
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const isJpeg = value => typeof value==='string' && value.length<=300000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/u.test(value);
  const fail = code => {
    const errors = {
      auth:'로그인을 다시 확인해 주세요.', member:'등록된 우리 반 멤버만 이용할 수 있어요.',
      conflict:'다른 화면에서 바뀐 기록이에요. 창을 닫고 최신 내역을 확인해 주세요.',
      missing:'공유가 취소됐거나 삭제된 기록이에요.', input:'날짜와 수익 항목, 사진을 확인해 주세요.',
      busy:'다른 기록을 저장 중이에요. 잠시 뒤 다시 시도해 주세요.',
      setup:'우리 반 수익 저장소를 연결하는 중이에요.'
    };
    return errors[code] || '수익 기록을 불러오지 못했어요. 연결을 확인해 주세요.';
  };

  // Re-encode locally. Strip EXIF, constrain payload, never send the original file.
  async function resize(file) {
    if (!file || file.size>20*1024*1024 || !/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) throw Error();
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      for (let bound=1600;bound>=500;bound*=0.79) {
        const scale = Math.min(1,bound/Math.max(img.width,img.height));
        canvas.width = Math.max(1,Math.round(img.width*scale));
        canvas.height = Math.max(1,Math.round(img.height*scale));
        ctx.fillStyle = 'white';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const jpeg = canvas.toDataURL('image/jpeg',0.85);
        if (isJpeg(jpeg)) return jpeg;
      }
      throw Error();
    } finally { URL.revokeObjectURL(url); }
  }

  // Group by member, not by receipt. Identical totals share the same place.
  function ranks(rows) {
    const map = new Map();
    for (const r of rows) {
      if (!r.shared || !amount(r)) continue;
      const person = map.get(r.person) || {person:r.person, name:r.name, mine:r.mine, sum:0, count:0};
      person.sum += amount(r);
      person.count++;
      map.set(r.person, person);
    }
    const list = [...map.values()].sort((a,b) => b.sum-a.sum || a.name.localeCompare(b.name,'ko'));
    list.forEach((p,i) => { p.rank = i && p.sum===list[i-1].sum ? list[i-1].rank : i+1; });
    return list;
  }

  function breakdown(rows) {
    const sum = total(rows);
    if (!sum) return '';
    const items = sources.map(([name,color,group]) => ({
      name,color,group,won:rows.reduce((n,r)=>n+r.lines.filter(l=>l.source===name).reduce((a,l)=>a+l.won,0),0)
    })).filter(s=>s.won).sort((a,b)=>b.won-a.won);
    const groups = ['CPA','애드포스트','기타'].map(g=>[g,items.filter(s=>s.group===g).reduce((n,x)=>n+x.won,0)]).filter(g=>g[1]);
    return `<div class="ib-list">${items.map(s=>`<div><i style="background:${s.color}"></i><span>${s.name}</span><b>${money(s.won)}</b></div>`).join('')}</div>
      <div class="ib-bar" aria-hidden="true">${items.map(s=>`<i style="background:${s.color};flex:${s.won}"></i>`).join('')}</div>
      <div class="ib-split">${groups.map(([g,n])=>`<span data-group="${g}">${g} <b>${(n*100/sum).toFixed(1)}%</b>${g==='CPA'?' · '+money(n):''}</span>`).join('')}</div>`;
  }

  function mount({root,strip,viewer,request,open,login,face,demo=false}) {
    let user='', records=[], classTotals=null, loaded=false, fetching=false, failure='', updated='', generation=0;
    let view='mine', cursor=month(), period='month', status='all', lastMonth=month(), lastSync=0;
    let page='', pending=false, refreshAfterDialog=false, inspected=null;
    const dialog=document.createElement('dialog');
    dialog.className='ib-dialog ib';
    dialog.setAttribute('aria-labelledby','ib-title');
    const toast=document.createElement('div');
    toast.className='ib-toast ib'; toast.hidden=true;
    toast.setAttribute('role','status');
    document.body.append(dialog,toast);
    root.classList.add('ib'); strip.classList.add('ib');
    let noticeTimer;
    function notice(msg) {
      clearTimeout(noticeTimer); toast.textContent=msg; toast.hidden=false;
      noticeTimer=setTimeout(()=>{toast.hidden=true;},3000);
    }
    const mine = () => records.filter(r=>r.mine);
    const start = () => Math.floor(cursor/steps[period])*steps[period];
    const matches = r => {
      const n=monthNumber(r.date);
      return (period==='all' || n>=start() && n<start()+steps[period]) &&
        (status==='all' || status==='earned' && r.status!=='예상' || status===r.status);
    };
    const selected = () => records.filter(matches);
    const shared = () => selected().filter(r=>r.shared);
    // 반 전체 합계는 서버가 준 익명 월별 classTotals(나만 보기 금액 포함)만 더한다.
    // 개인별 순위와 인증 목록에는 계속 공유 기록만 쓴다.
    function classSum(periodKey, statusKey, anchor=cursor) {
      const keys={all:['예상','확정','입금'],earned:['확정','입금'],'입금':['입금'],'예상':['예상']}[statusKey] || ['예상','확정','입금'];
      const includeExpected=keys.includes('예상');
      const step=steps[periodKey], from=periodKey==='all' ? 0 : Math.floor(anchor/step)*step;
      const inside=n => periodKey==='all' || (n>=from && n<from+step);
      if(!classTotals) {
        // 구버전 응답이면 공유 기록만으로 대신 계산한다.
        const rows=records.filter(r=>r.shared && inside(monthNumber(r.date)) &&
          (statusKey==='all' || statusKey==='earned' && r.status!=='예상' || statusKey===r.status));
        const people=new Set(rows.filter(r=>amount(r)).map(r=>r.person));
        return {won:total(rows),expected:includeExpected?total(rows.filter(r=>r.status==='예상')):0,count:people.size,includeExpected,fallback:true};
      }
      let won=0, expected=0, count=0;
      for(const ym of Object.keys(classTotals)) {
        const row=classTotals[ym];
        if(!row || !inside(monthNumber(ym+'-01'))) continue;
        for(const k of keys) won+=Number(row[k])||0;
        if(includeExpected) expected+=Number(row['예상'])||0;
        count=Math.max(count, Number(row.count)||0);
      }
      return {won,expected,count,includeExpected,fallback:false};
    }
    function periodTitle() {
      const year=Math.floor(cursor/12);
      if(period==='all') return '전체 기간';
      if(period==='year') return year+'년';
      if(period==='month') return year+'년 '+(cursor%12+1)+'월';
      return year+'년 '+(start()%12+1)+'~'+(start()%12+3)+'월';
    }
    function filters() {
      const off=period==='all';
      return `<div class="ib-filters">
        <div class="ib-range">
          ${btn('prev',chevron,'ib-prev','aria-label="이전 기간" '+(off||start()<=2000*12?'disabled':''))}
          <label class="ib-pick">${periodTitle()}<span>▾</span>
            <select aria-label="집계 기간" data-filter="period">${[['month','월별'],['quarter','분기별'],['year','연도별'],['all','전체 기간']].map(([k,v])=>opt(k,v,period)).join('')}</select>
          </label>
          ${btn('next',chevron,'','aria-label="다음 기간" '+(off||start()+steps[period]>month()?'disabled':''))}
        </div>
        <select class="ib-status" aria-label="수익 상태" data-filter="status">${[['all','전체 수익'],['earned','확정 + 입금'],['입금','입금만'],['예상','예상만']].map(([k,v])=>opt(k,v,status)).join('')}</select>
      </div>`;
    }
    const value = rows => {
      const sum=total(rows);
      return `<strong class="ib-value${sum>=1000000000?' ib-big':''}">${money(sum)}</strong>`;
    };
    function hint(rows) {
      const expected = total(rows.filter(r=>r.status==='예상'));
      const waiting = rows.filter(r=>!r.lines.length).length;
      return [expected && status==='all'?'예상 '+money(expected)+' 포함':'',waiting?'사진만 올린 '+waiting+'건은 합계 제외':''].filter(Boolean).join(' · ');
    }
    function hero(rows,label,detail='',chart=true) {
      const sub=[detail,hint(rows)].filter(Boolean).join(' · ');
      return `<section class="ib-card ib-summary"><div class="ib-head">
          <div><div class="ib-kicker">${label}</div>${value(rows)}</div>${mascot}
        </div>${sub?`<div class="ib-sub">${sub}</div>`:''}${chart?breakdown(rows):''}</section>`;
    }
    function faceFor(name) {
      const avatar=face?.(name);
      return `<span class="ib-face" aria-hidden="true">${avatar || escape(Array.from(name)[0]||'봄')}</span>`;
    }
    function renderStrip() {
      strip.hidden=!user;
      if(!user) { strip.replaceChildren(); return; }
      const rows=records.filter(r=>r.shared && monthNumber(r.date)===month());
      const cls=classSum('month','all',month());
      const count=Math.max(cls.count,ranks(rows).length);
      const info = failure?'새로고침 필요':!loaded?'불러오는 중':
        count+'명 참여'+(cls.fallback?'':' · 나만 보기 포함')+(demo?' <span class="ib-strip-demo">· 예시</span>':'');
      const detail = cls.fallback?'공유한 금액 기준':'나만 보기 금액도 익명으로 포함'+(cls.expected&&cls.includeExpected?' · 예상 '+money(cls.expected)+' 포함':'')+(demo?' · 예시 기록':'');
      strip.innerHTML=btn('class',`<span class="ib-strip-icon">${coin}</span><span class="ib-strip-amount"><span><span class="ib-strip-who">우리 반 </span>${month()%12+1}월 수익</span>
        <b>${loaded?money(cls.won):'—'}</b></span><span class="ib-strip-extra"><span><span class="ib-strip-rank">수익 </span>랭킹 ${chevron}</span><small>${info}</small></span>`,'ib-banner',`title="${escape(detail)}"`);
    }
    const empty = text => `<div class="ib-card ib-empty">${text}</div>`;
    const note = r => r.note ? `<p class="ib-note">${escape(r.note)}</p>` : '';
    const amtLabel = r => r.lines.length ? money(amount(r)) : '사진 인증';
    function entries(rows,feed=false) {
      if (!rows.length) return empty(feed?'이 기간에 공유된 인증이 없어요.':'이 기간에 등록한 수익이 없어요.');
      return `<div class="ib-entries">${rows.map(r=>{
        const source = r.lines[0]?.source || '금액 미입력';
        const title = escape(source)+(r.lines.length>1?' 외 '+(r.lines.length-1)+'곳':'');
        const who = escape(r.name)+(r.mine?' · 나':'');
        const color = sources.find(s=>s[0]===source)?.[1]||'#a39082';
        const visibility = r.shared?'반 공유':'나만 보기';
        return btn('entry',`<span class="ib-row">
          ${feed?faceFor(r.name):`<i class="ib-mark" style="background:${color}"></i>`}
          <span class="ib-grow"><b>${feed?who:title}</b><small>${r.date.replaceAll('-','.')} · ${feed?title:visibility}</small></span>
          <span class="ib-end"><b>${amtLabel(r)}</b><small>${r.hasPhoto?cam:''}${r.lines.length?escape(r.status):''}</small></span>
          ${chevron}</span>${feed?note(r):''}`,'ib-entry',`data-id="${escape(r.id)}"`);
      }).join('')}</div>`;
    }
    function rankings(rows) {
      const list=ranks(rows), self=list.find(p=>p.mine), cls=classSum(period,status);
      const sub=['나만 보기 익명 포함 · '+list.length+'명 랭킹 공개'+(self?' · 내 순위 '+self.rank+'위':''),
        status==='all'&&cls.expected?'예상 '+money(cls.expected)+' 포함':''].filter(Boolean).join(' · ');
      return `<section class="ib-card ib-summary"><div class="ib-head">
          <div><div class="ib-kicker">우리 반 전체 수익</div><strong class="ib-value${cls.won>=1000000000?' ib-big':''}">${money(cls.won)}</strong></div>${mascot}
        </div><div class="ib-sub">${sub}</div></section>`+
        `<h3>우리 반 랭킹 <small>공유한 금액 기준</small></h3>`+
        (list.length?`<div class="ib-entries">${list.map(p=>
          btn('person',`<span class="ib-row"><span class="ib-place" data-place="${p.rank}">${p.rank}</span>${faceFor(p.name)}
            <span class="ib-grow"><b>${escape(p.name)}${p.mine?tag('나','ib-self'):''}</b><small>수익 ${p.count}건</small></span>
            <b>${money(p.sum)}</b>${chevron}</span>`,'ib-entry'+(p.mine?' ib-mine':''),`data-person="${escape(p.person)}"`)).join('')}</div>`:empty('금액을 공유하면 순위가 생겨요.'))+
        `<p class="ib-guide">닉네임을 누르면 친구가 공유한 수익 내역을 볼 수 있어요.</p>`;
    }
    function render() {
      renderStrip();
      if (root.hidden) return;
      const heading=`<div class="ib-title"><h2>수익 인증</h2>${user&&loaded?btn('add',plus+'기록하기','ib-primary'):''}</div>`;
      if (!user) {
        root.innerHTML=heading+empty(mascot+'<b>우리 반만 보는 수익 인증</b>로그인하고 내 수익을 기록해 보세요.'+btn('login','로그인','ib-primary'));
        return;
      }
      const notice = failure?`<div class="ib-error" role="alert">${fail(failure)} ${btn('refresh','다시 시도')}</div>`:'';
      if (!loaded) {
        root.innerHTML=heading+(notice||empty('수익 내역을 불러오고 있어요.'));
        return;
      }
      const rows=mine().filter(matches);
      const panel=view==='mine'
        ? hero(rows,'내 총 수익',rows.some(r=>!r.shared)?'비공개 포함':'')+
          `<h3>내 수익 내역 <small>${rows.length}건</small></h3>`+entries(rows)
        : view==='rank'?rankings(shared())
        : '<h3>우리 반 인증 <small>최근 등록순</small></h3>'+entries(shared(),true);
      root.innerHTML=heading+
        `<div class="ib-tabs" role="group" aria-label="수익 메뉴">${[['mine','내 수익'],['feed','인증 구경'],['rank','우리 반 랭킹']].map(([id,title])=>btn(id,title,'',`aria-pressed="${id===view}"`)).join('')}</div>`+
        filters()+notice+panel+
        `<div class="ib-foot">${demo?'가상 기록 · 이 화면에서만 체험':'직접 입력한 수익 · '+updated+' 기준'} ${btn('refresh',reload,'','aria-label="수익 새로고침"')}</div>`;
    }

    function show(title,content,back='') {
      inspected=null;
      dialog.innerHTML=`<header>${back?btn('back',chevron,'ib-prev','aria-label="이전 화면"'):''}<h2 id="ib-title">${escape(title)}</h2>
        ${btn('close',icon('<path d="M6 6l12 12M6 18 18 6"/>',22),'','aria-label="닫기"')}</header>
        <div class="ib-body">${content}</div>`;
      dialog.scrollTop=0;
      dialog.querySelector('[data-ib="back"]')?.addEventListener('click',back);
      if (!dialog.open) dialog.showModal();
    }
    function close() {
      if (pending) return;
      inspected=null; dialog.close(); dialog.replaceChildren();
      if (refreshAfterDialog) { refreshAfterDialog=false; refresh(); }
    }
    dialog.addEventListener('cancel',e=>{ e.preventDefault(); close(); });
    const warn = () => '<p class="ib-warning" role="alert" hidden></p>';
    function warning(msg) {
      const el=dialog.querySelector('.ib-warning');
      if (!el) return;
      el.textContent=msg; el.hidden=!msg;
      if (msg) el.scrollIntoView({block:'nearest'});
    }
    function person(id) {
      const rows=shared().filter(r=>r.person===id);
      if(!rows.length) { close(); return; }
      show(rows[0].name+'님의 수익',hero(rows,periodTitle()+' 공유 수익')+
        '<h3>공유한 인증</h3>'+entries(rows));
      inspected=rows;
    }
    async function detail(r,fromPerson) {
      if(!r) return;
      show(r.name+'님의 인증',
        `<div class="ib-receipt">
          <div class="ib-row">${faceFor(r.name)}<div class="ib-grow"><b>${escape(r.name)}</b><small>${escape(r.date)}</small></div>
          ${tag(r.shared?'반 공유':'나만 보기')}${r.lines.length?tag(r.status,'ib-self'):''}</div>
          <strong class="ib-value">${amtLabel(r)}</strong>${breakdown([r])}
          ${note(r)}${r.hasPhoto?'<div class="ib-photo-wrap">사진을 불러오고 있어요.</div>':''}
        </div>
        ${r.mine?`<div class="ib-actions">${btn('delete','삭제','ib-danger') }${btn('edit','수정하기','ib-primary')}</div>`:''}`,
        fromPerson?()=>person(r.person):null);
      inspected=[r];
      dialog.querySelector('[data-ib=edit]')?.addEventListener('click',()=>edit(r));
      dialog.querySelector('[data-ib=delete]')?.addEventListener('click',()=>{
        show('수익 기록 삭제',`<p>${escape(r.date)}에 기록한 <b>${amtLabel(r)}</b> 내역과 첨부 사진을 삭제할까요?</p>${warn()}
          <div class="ib-actions">${btn('cancel','취소','ib-light')}${btn('remove','삭제하기','ib-danger')}</div>`);
        dialog.querySelector('[data-ib=cancel]').onclick=()=>detail(r,fromPerson);
        dialog.querySelector('[data-ib=remove]').onclick=()=>save({action:'income_delete',id:r.id,rev:r.rev,op:uid()});
      });
      if (!r.hasPhoto) return;
      const box=dialog.querySelector('.ib-photo-wrap');
      const result=await call({action:'income_photo',id:r.id,rev:r.rev});
      if (!box.isConnected || !result) return;
      if(result.code==='auth'||result.code==='member') { deny(result.code); return; }
      if(result.code==='missing') { close(); notice(fail('missing')); refresh(); return; }
      if (!isJpeg(result.photo)) {
        box.textContent='사진을 열지 못했어요. 다시 열어 주세요.';
        return;
      }
      const img=new Image();
      img.alt='첨부한 수익 인증 사진'; img.src=result.photo;
      box.replaceChildren(img);
    }

    function line({source='',won}={}) {
      return `<div class="ib-line">
        <select aria-label="플랫폼">${sources.map(([s])=>opt(s,s,source)).join('')}</select>
        <label><input inputmode="numeric" type="text" maxlength="15" placeholder="금액" aria-label="수익 금액" value="${won?won.toLocaleString('ko-KR'):''}">원</label>
        ${btn('minus',icon('<path d="M5 12h14"/>'),'','aria-label="플랫폼 삭제"')}</div>`;
    }
    function edit(r) {
      if (r&&!r.mine) return;
      let photo, resizing=false, fileSeq=0;
      const id=r?.id||uid(), op=uid();
      const lines=r?.lines?.length?r.lines:[{}];
      const initialDate=r?.date || (period==='all'||start()+steps[period]>month()?today():
        new Date(Date.UTC(Math.floor(cursor/12),cursor%12+1,0)).toISOString().slice(0,10));
      show(r?'기록 수정':'수익 기록하기',`<form class="ib-form" novalidate>
        <div class="ib-fields">
          <label>수익 날짜<input type="date" name="date" value="${initialDate}" min="2000-01-01" max="${today()}" required></label>
          <label>상태<select name="status">${types.map(t=>opt(t,t,r?.status || (types.includes(status)?status:'확정'))).join('')}</select></label>
        </div>
        <div class="ib-label">플랫폼별 수익 <output></output></div>
        <div class="ib-lines">${lines.map(line).join('')}</div>
        ${btn('more',plus+'플랫폼 추가','ib-more')}
        <div class="ib-attach">
          <input type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif" hidden>
          ${btn('file',cam+(r?.hasPhoto?'사진 바꾸기':'인증 사진 첨부'),'ib-light')}
          ${btn('clearPhoto','사진 삭제','ib-danger',r?.hasPhoto?'':'hidden')}
          <div class="ib-preview" aria-live="polite">${r?.hasPhoto?'기존 사진 1장 유지':''}</div>
        </div>
        <p class="ib-guide">사진만 올려도 돼요. 금액은 직접 입력해야 합산돼요. 이름과 계좌번호는 미리 가려 주세요.</p>
        <label>한마디 <span>(선택)</span><textarea name="note" rows="2" maxlength="160" placeholder="이번 달 첫 수익이 났어요!">${escape(r?.note||'')}</textarea></label>
        <label class="ib-consent"><input type="checkbox" name="shared" ${r?.shared?'checked':''}><span><b>우리 반에 공유하기</b>
          <small>체크하면 반 친구들이 닉네임, 금액, 사진과 한마디를 볼 수 있고 랭킹에 올라가요.</small></span></label>
        ${demo?'':'<p class="ib-guide">나만 보기 기록은 금액·사진·닉네임이 숨겨지고, 우리 반 전체 합계에만 익명으로 포함돼요. 저장소 관리자는 열람할 수 있어요.</p>'}
        ${warn()}
        <button class="ib-primary ib-submit" type="submit"></button>
      </form>`);
      const form=dialog.querySelector('form');
      const field=q=>form.querySelector(q);
      const file=field('[type=file]'), preview=field('.ib-preview'), add=field('[data-ib=more]');
      const removePhoto=field('[data-ib=clearPhoto]'), submit=field('[type=submit]');
      const items=()=>Array.from(form.querySelectorAll('.ib-line')).map(el=>{
        const input=el.querySelector('input').value.replaceAll(',','').trim();
        return {source:el.querySelector('select').value,won:/^\d*$/.test(input)?Number(input):NaN};
      });
      function change() {
        const data=items();
        const sum=data.reduce((n,x)=>n+x.won,0);
        field('output').value=Number.isSafeInteger(sum)?money(sum):'금액 확인';
        add.disabled=data.length>=sources.length;
        form.querySelectorAll('[data-ib=minus]').forEach(b=>b.disabled=data.length===1);
        submit.textContent=resizing?'사진 준비 중…':form.elements.shared.checked?'저장하고 반에 공유':'나만 보기로 저장';
        submit.disabled=resizing;
      }
      change();
      form.oninput=e=>{
        const input=e.target;
        if(input.type==='text' && /^[\d,\s]*원?$/.test(input.value)){
          const digits=input.value.replace(/\D/g,'');
          input.value=digits?Number(digits).toLocaleString('ko-KR'):'';
        }
        change();
      };
      form.onclick=e=>{
        const b=e.target.closest('[data-ib]');
        if (!b || pending) return;
        switch(b.dataset.ib) {
          case 'more': {
            const next=sources.find(([s])=>!items().some(l=>l.source===s));
            if(next) field('.ib-lines').insertAdjacentHTML('beforeend',line({source:next[0]}));
            break;
          }
          case 'minus': b.closest('.ib-line').remove(); break;
          case 'file': file.click(); break;
          case 'clearPhoto':
            fileSeq++; photo=null; resizing=false; file.value='';
            preview.replaceChildren(); removePhoto.hidden=true;
            field('[data-ib=file]').innerHTML=cam+'인증 사진 첨부'; break;
        }
        change();
      };
      file.onchange=async()=>{
        if (!file.files.length) return;
        const seq=++fileSeq;
        resizing=true; change(); warning('');
        try{
          const jpeg=await resize(file.files[0]);
          if(seq!==fileSeq||!form.isConnected) return;
          photo=jpeg;
          const img=new Image();
          img.alt='첨부 사진 미리보기'; img.src=photo;
          preview.replaceChildren(img); removePhoto.hidden=false;
          field('[data-ib=file]').innerHTML=cam+'사진 바꾸기';
        }catch{
          if(seq===fileSeq&&form.isConnected) warning('사진을 읽지 못했어요. 20MB 이하의 JPG나 PNG로 다시 첨부해 주세요.');
        }finally{
          if(seq===fileSeq){resizing=false; file.value=''; change();}
        }
      };
      form.onsubmit=e=>{
        e.preventDefault();
        if(pending||resizing) return;
        const data=items(), f=form.elements;
        if(!f.date.validity.valid) return warning('오늘까지의 날짜를 선택해 주세요.');
        if(data.length===1&&!field('.ib-line input').value.trim()&&(photo||photo===undefined&&r?.hasPhoto)) data.pop();
        if(data.some(l=>!Number.isSafeInteger(l.won))) return warning('수익 금액은 원 단위로 숫자만 입력해 주세요.');
        if(data.some(l=>!Number.isSafeInteger(l.won)||l.won<1||l.won>99999999999))
          return warning('금액을 입력하거나 인증 사진을 첨부해 주세요. 빈 줄은 빼 주세요.');
        if(new Set(data.map(l=>l.source)).size!==data.length) return warning('같은 플랫폼 금액은 한 줄로 합쳐 주세요.');
        save({action:'income_save',id,op,rev:r?.rev||0,date:f.date.value,status:f.status.value,
          shared:f.shared.checked,note:f.note.value.trim(),lines:data,photo});
      };
    }

    // Ignore responses to a previous login and stale reads that raced a mutation.
    async function call(payload) {
      const current=generation;
      let data;
      try{ data=await request(payload); } catch{ data={code:'network'}; }
      if (current!==generation || viewer()!==user) return null;
      return data?.ok===true && data.income===1?data:{code:data?.code||'setup'};
    }
    function install(data) {
      records=data.records;
      classTotals=data.classTotals && typeof data.classTotals==='object' ? data.classTotals : null;
      records.sort((a,b)=>b.created-a.created||b.id.localeCompare(a.id));
      updated=time(); lastSync=Date.now(); loaded=true; failure='';
      render();
    }
    async function save(payload) {
      if(pending) return;
      pending=true;
      const controls=[...dialog.querySelectorAll('button,input,select,textarea')].filter(el=>!el.disabled);
      controls.forEach(el=>el.disabled=true);
      dialog.setAttribute('aria-busy','true');
      generation++; fetching=false;
      const data=await call(payload);
      if(!data) return;
      pending=false;
      dialog.removeAttribute('aria-busy');
      controls.forEach(el=>el.disabled=false);
      if(!Array.isArray(data.records)) {
        if(data.code==='auth'||data.code==='member') { deny(data.code); return; }
        refreshAfterDialog=true;
        warning(data.code==='network'?'저장 결과를 확인하지 못했어요. 창을 닫고 내역을 먼저 확인해 주세요.':fail(data.code));
        return;
      }
      const removed=payload.action==='income_delete';
      if(!removed) {
        if(!matches(payload)) {period='month'; cursor=monthNumber(payload.date);status='all';}
        view='mine';
      }
      refreshAfterDialog=false; close(); install(data);
      if(!removed) window.scrollTo(0,0);
      notice(removed?'삭제했어요.':payload.shared?'우리 반에 공유했어요.':'나만 보는 기록으로 저장했어요.');
    }
    function deny(code) {
      records=[]; classTotals=null; loaded=false; failure=code; refreshAfterDialog=false; close(); render();
    }
    async function refresh() {
      if(!user || pending || fetching || document.hidden || !['home','income'].includes(page)) return;
      if(dialog.open && !inspected) {refreshAfterDialog=true;return;}
      fetching=true;
      const data=await call({action:'income_list'});
      if(!data) return;
      fetching=false;
      if (!Array.isArray(data.records)) {
        if(data.code==='auth'||data.code==='member') deny(data.code);
        else {failure=data.code; render();}
        return;
      }
      if (dialog.open) {
        if (!inspected) { refreshAfterDialog=true; return; }
        const current=new Map(data.records.map(r=>[r.id,r.rev]));
        if (inspected.some(r=>current.get(r.id)!==r.rev)) {
          refreshAfterDialog=false;
          close();
          notice('인증 내용이나 공개 범위가 변경됐어요.');
        }
      }
      install(data);
    }
    function signOut() {
      generation++; fetching=false; pending=false; refreshAfterDialog=false; close();
      dialog.removeAttribute('aria-busy');
      user=''; loaded=false; lastSync=0; records=[]; classTotals=null; failure=''; updated='';
      cursor=lastMonth=month(); view='mine'; period='month'; status='all';
      toast.hidden=true; root.replaceChildren(); strip.replaceChildren(); strip.hidden=true;
    }
    function sync(tab) {
      const next=viewer(), changed=user!==next, entered=tab!==page;
      if(changed) {signOut(); user=next;}
      page=tab; root.hidden=tab!=='income';
      if(month()!==lastMonth) {
        if(cursor===lastMonth) cursor=month();
        lastMonth=month();
      }
      if(changed||entered||!loaded) render();
      if((changed||entered||!loaded)&&Date.now()-lastSync>5000) refresh();
    }
    function action(e) {
      const b=e.target.closest('[data-ib]');
      if(!b || pending) return;
      if(user!==viewer()) {sync(page);return;}
      const act=b.dataset.ib;
      switch(act) {
        case 'mine':case 'feed':case 'rank':view=act;break;
        case 'prev':cursor-=steps[period];break;
        case 'next':cursor=Math.min(month(),cursor+steps[period]);break;
        case 'class':view='rank'; cursor=month(); period='month'; status='all'; open();break;
        case 'login':return login();
        case 'add':return edit();
        case 'person':return person(b.dataset.person);
        case 'entry':return detail(records.find(r=>r.id===b.dataset.id),dialog.contains(b));
        case 'close':return close();
        case 'refresh':return refresh();
        default:return;
      }
      render();
    }
    root.addEventListener('click',action);
    strip.addEventListener('click',action);
    dialog.addEventListener('click',action);
    root.addEventListener('change',e=>{
      if(e.target.dataset.filter==='period') {
        if(period==='all') cursor=month();
        period=e.target.value;
      } else if(e.target.dataset.filter==='status') status=e.target.value;
      render();
    });
    function tick() {
      if(document.hidden) return;
      sync(page);
      refresh();
    }
    document.addEventListener('visibilitychange',()=>{ if(!document.hidden) {sync(page);refresh();} });
    window.addEventListener('pageshow',e=>{if(e.persisted){sync(page);refresh();}});
    window.addEventListener('pagehide',signOut);
    setInterval(tick,30000);
    return {sync,signOut};
  }

  // Only called by the local preview or the app's existing ?demo mode.
  function sample() {
    const people=['다온','소담','여울','초록','모나','하루'];
    let store=[];
    const offset = (n,day) => {
      const date=new Date(Date.UTC(Math.floor(month()/12),month()%12+n,day)).toISOString().slice(0,10);
      return date>today()?today():date;
    };
    function slip(rows) {
      const c=document.createElement('canvas'); c.width=780; c.height=238+rows.length*72;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#edf6ef';ctx.fillRect(0,0,c.width,c.height);
      ctx.fillStyle='#fff';ctx.fillRect(20,20,c.width-40,c.height-40);
      ctx.fillStyle='#52685e';ctx.font='bold 25px sans-serif';ctx.fillText('블로그 수익 결산   ·   예시',60,85);
      ctx.fillStyle='#156849';ctx.font='bold 54px sans-serif';ctx.fillText(money(rows.reduce((n,v)=>n+v.won,0)),58,160);
      ctx.font='31px sans-serif';
      rows.forEach((v,i)=>{
        const y=230+i*72;
        ctx.fillStyle=sources.find(s=>s[0]===v.source)[1];ctx.fillRect(60,y-25,12,30);
        ctx.fillStyle='#203b36';ctx.textAlign='left';ctx.fillText(v.source,92,y);
        ctx.textAlign='right';ctx.fillText(money(v.won),715,y);
      });
      return c.toDataURL('image/jpeg',0.87);
    }
    function seed(name,n,day,status,values,note='',photo=false,shared=true) {
      const lines=values.flatMap((won,i)=>won?[{source:sources[i][0],won}]:[]);
      store.push({name,person:'sample-'+name,id:uid(),created:Date.parse(offset(n,day))+store.length,
        date:offset(n,day),status,lines,shared,rev:1,note,photo:photo?slip(lines):null});
    }
    seed('다온',0,7,'입금',[0,0,137000,0,42200]);
    seed('다온',0,19,'예상',[0,0,0,98600],'여행 글에서 예약이 들어왔어요.',false,false);
    seed('다온',0,27,'확정',[368500,218000],'꾸준히 쓴 글이 차곡차곡 쌓였어요.',true);
    seed('다온',-1,27,'확정',[226000,182000,62400,88600,23300]);
    seed('다온',-2,29,'입금',[193810,126400,58400,13200]);
    seed('소담',0,22,'입금',[425800,267000,279600,130000],'이번 달은 여행 글이 잘됐어요!',true);
    seed('소담',-1,12,'입금',[243000,211000]);
    seed('여울',0,29,'확정',[350100,0,138000,0,55000],'첫 쇼핑 커넥트 수익 인증해요.',true);
    seed('초록',0,18,'확정',[112500,113000]);
    seed('모나',0,28,'예상',[0,149000,0,0,0,250000],'첫 원고료도 같이 기록해 봐요.');
    seed('하루',0,20,'입금',[120000,64000]);
    return async (name,p) => {
      const visible=r=>r.name===name||r.shared;
      const classTotalsOf=()=>{
        const out={}, people={};
        for(const r of store) {
          const sum=(r.lines||[]).reduce((n,l)=>n+(l.won||0),0);
          if(!sum) continue;
          const ym=String(r.date||'').slice(0,7);
          if(!/^20\d{2}-\d{2}$/.test(ym)) continue;
          if(!out[ym]) out[ym]={'예상':0,'확정':0,'입금':0};
          if(out[ym][r.status]!==undefined) out[ym][r.status]+=sum;
          (people[ym]||(people[ym]=new Set())).add(r.person);
        }
        for(const ym of Object.keys(out)) out[ym].count=people[ym].size;
        return out;
      };
      const row=store.find(r=>r.id===p.id);
      if(p.action==='income_photo') return row && visible(row) && row.rev===p.rev?
        {ok:true,income:1,photo:row.photo}:{code:'missing'};
      if(p.action==='income_save'||p.action==='income_delete') {
        if(row && row.name!==name || (row?.rev||0)!==p.rev) return {code:'conflict'};
        if(p.action==='income_delete') store=store.filter(r=>r!==row);
        else {
          const updated={name,person:'sample-'+name,id:p.id,rev:p.rev+1,created:row?.created||Date.now(),
            date:p.date,status:p.status,lines:p.lines,shared:p.shared,note:p.note,
            photo:p.photo===undefined?row?.photo:p.photo};
          if(row) Object.assign(row,updated); else store.push(updated);
        }
      }
      return {ok:true,income:1,records:store.filter(visible).map(({photo,...r})=>({...r,hasPhoto:!!photo,mine:r.name===name})),classTotals:classTotalsOf()};
    };
  }
  window.IncomeBook=Object.freeze({mount,sample,coin});
})();
