/* Revenue journal. The shell supplies a signed-in viewer and a POST-only API. */
(() => {
  'use strict';
  const sources = [
    ['애드포스트','#d97b6c'], ['여행 CPA','#3c8d93'],
    ['브랜드 커넥트','#d49a4c'], ['그외','#8f8498']
  ];
  // 기본 4종은 그대로 두고, 사용자가 직접 추가한 플랫폼 이름도 '본인 이름 그대로' 쓴다.
  // 커스텀 이름은 목록에 붙은 순서(가나다)대로 팔레트 색을 돌려 쓴다.
  const baseSourceNames = new Set(sources.map(s=>s[0]));
  const customPalette = ['#5b8dd6','#c46d9a','#6fa86b','#b9834e','#7f7fd0','#c77d5b','#4fa3a5','#a38b4a'];
  const MAX_LINES = 12;
  const ADD_SOURCE = '__add__';
  let customSources = [];
  const allSourceNames = () => [...sources.map(s=>s[0]), ...customSources];
  const sourceColor = name => {
    const base = sources.find(s=>s[0]===name);
    if (base) return base[1];
    const i = customSources.indexOf(name);
    return i<0 ? '#8f8498' : customPalette[i%customPalette.length];
  };
  // 기본 4종이 먼저, 그 뒤에 커스텀 항목이 금액 큰 순서로.
  const groupedBySource = list => list.slice().sort((a,b) =>
    (baseSourceNames.has(a.name)?0:1)-(baseSourceNames.has(b.name)?0:1) || b.won-a.won);
  const validSourceName = value => {
    if (typeof value!=='string') return false;
    const s = value.trim();
    return !!s && Array.from(s).length<=20 && !/[\u0000-\u001f\u007f]/.test(s) && !/^[=+\-@]/.test(s);
  };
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
  const opt = (key,name,active) => `<option value="${escape(key)}"${key===active?' selected':''}>${escape(name)}</option>`;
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

  // 스샷 글자 읽기: tesseract.js v5(무료 CDN)를 첨부할 때에만 불러온다. 이미지는 브라우저 안에서만 읽는다.
  const OCR_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
  const OCR_LANG_PATH = 'https://tessdata.projectnaptha.com/4.0.0_fast';
  let ocrLoader = null;
  function loadOcr() {
    if (window.Tesseract && typeof window.Tesseract.recognize === 'function') return Promise.resolve(window.Tesseract);
    if (!ocrLoader) {
      ocrLoader = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = OCR_CDN; s.async = true;
        s.onload = () => window.Tesseract && typeof window.Tesseract.recognize === 'function' ? resolve(window.Tesseract) : reject(Error('ocr'));
        s.onerror = () => { ocrLoader = null; reject(Error('ocr')); };
        document.head.appendChild(s);
      });
    }
    return ocrLoader;
  }
  // OCR용 캔버스. 1차는 최대 1400px, 2차는 최대 2800px(최대 2배 확대)로 다시 읽어 숫자 오인을 줄인다.
  // 서버로 보내는 사진은 기존처럼 resize()가 300KB 이하 JPEG로 따로 만든다.
  async function ocrImage(file, zoom=1) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const longest = Math.max(img.width, img.height);
      const scale = zoom===1 ? Math.min(1, 1400/longest) : Math.min(2, 2800/longest);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/png');
    } finally { URL.revokeObjectURL(url); }
  }
  async function readScreenshot(file, onProgress) {
    const job = ocrChain.then(() => recognizeShot(file, onProgress), () => recognizeShot(file, onProgress));
    ocrChain = job.catch(() => {});
    return job;
  }
  let ocrWorker = null, ocrProgress = null, ocrChain = Promise.resolve();
  async function recognizeShot(file, onProgress) {
    const T = await loadOcr();
    const image = await ocrImage(file, 1);
    if (!ocrWorker) {
      ocrWorker = T.createWorker('kor+eng', 1, {
        langPath: OCR_LANG_PATH,
        logger: m => { if (ocrProgress && m && m.status) ocrProgress(m.status, m.progress || 0); }
      }).catch(err => { ocrWorker = null; throw err; });
    }
    const worker = await ocrWorker;
    const prev = ocrProgress;
    ocrProgress = (status, progress) => onProgress?.(status, progress);
    try {
      // 단일 컬럼 모드가 라벨·금액 줄을 한 줄씩 안정적으로 읽는다.
      await worker.setParameters({ tessedit_pageseg_mode: '4' });
      const first = (await worker.recognize(image))?.data?.text || '';
      // 집계·비율 줄에 섞인 OCR 잡음보다 유효한 플랫폼 개수를 우선한다.
      const score = result => result.items.reduce((n,item)=>n+item.labels.length,0);
      const parsed = classifyIncomeText(first);
      if (parsed.daily) {
        // 네이버 애드포스트 일별 화면은 글자가 작아 고해상도(2배)로 한 번 더 읽고,
        // 읽힌 행이 더 많거나 같은 쪽을 쓴다(보통 위아래 흐름이 더 정확하다).
        ocrProgress?.('reread', 0);
        const second = (await worker.recognize(await ocrImage(file, 2)))?.data?.text || '';
        const alternate = classifyIncomeText(second);
        return alternate.daily && alternate.daily.count >= parsed.daily.count ? second : first;
      }
      if (parsed.ambiguous || (parsed.items.length && !/,[0-9]{4,}|,[0-9]{1,2}(?![0-9])/.test(first))) return first;
      ocrProgress?.('reread', 0);
      const second = (await worker.recognize(await ocrImage(file, 2)))?.data?.text || '';
      const alternate = classifyIncomeText(second);
      if (alternate.ambiguous || score(alternate)>score(parsed)) return second;
      if (parsed.items.length) return first;
      await worker.setParameters({ tessedit_pageseg_mode: '3' });
      return (await worker.recognize(image))?.data?.text || '';
    } catch (err) {
      ocrWorker = null;
      worker.terminate().catch(() => {});
      throw err;
    } finally {
      ocrProgress = prev;
    }
  }

  // 스샷 텍스트 → 4종(애드포스트/여행 CPA/브랜드 커넥트/그외) 자동 분류.
  // 규칙: [분류, 표시 이름, 스샷에 보이는 이름들(대소문자·공백 무시)]
  const classifyRules = [
    ['애드포스트','애드포스트',['애드포스트','adpost']],
    ['여행 CPA','세시간전',['세시간전','3시간전스튜디오','3hoursahead','3ha']],
    ['여행 CPA','여기어때',['여기어때','yeogi','yeogieottae']],
    ['여행 CPA','마이리얼트립',['마이리얼트립','myrealtrip']],
    ['여행 CPA','클룩',['클룩','klook']],
    ['여행 CPA','아고다',['아고다','agoda']],
    ['여행 CPA','트립닷컴',['트립닷컴','trip.com','tripcom']],
    ['여행 CPA','여행 커넥트',['여행커넥트']],
    ['여행 CPA','유심사',['유심사']],
    ['여행 CPA','부킹닷컴',['부킹닷컴']],
    ['여행 CPA','익스피디아',['익스피디아']],
    ['여행 CPA','호텔스닷컴',['호텔스닷컴']],
    ['여행 CPA','KKday',['kkday','케이케이데이']],
    ['여행 CPA','야놀자',['야놀자']],
    ['여행 CPA','NOL',['nol']],
    ['여행 CPA','여행 CPA',['여행cpa']],
    ['브랜드 커넥트','브랜드 커넥트',['브랜드커넥트','brandconnect']],
    ['브랜드 커넥트','쇼핑 커넥트',['쇼핑커넥트','shoppingconnect']],
    ['그외','원고료',['원고료']],
    ['그외','체험단',['체험단']],
    ['그외','쿠팡',['쿠팡']],
    ['그외','파트너스',['파트너스']],
    ['그외','기타',['기타']]
  ];
  const classifyNeedles = [];
  for (const [cat,label,names] of classifyRules)
    for (const name of names) classifyNeedles.push({cat,label,needle:name.toLowerCase().replace(/\s+/g,'')});
  classifyNeedles.sort((a,b)=>b.needle.length-a.needle.length);
  const isAlpha = ch => !!ch && /[a-z]/.test(ch);

  function lineKeywords(line) {
    const lower = line.toLowerCase();
    let norm = ''; const map = [];
    for (let i=0;i<lower.length;i++) { if (/\s/.test(lower[i])) continue; norm += lower[i]; map.push(i); }
    const taken = new Array(norm.length).fill(false);
    const hits = [];
    for (const {cat,label,needle} of classifyNeedles) {
      let from = 0;
      while (from <= norm.length - needle.length) {
        const at = norm.indexOf(needle, from);
        if (at < 0) break;
        from = at + 1;
        let blocked = false;
        for (let k=at;k<at+needle.length;k++) if (taken[k]) { blocked = true; break; }
        if (blocked) continue;
        // 영문 키워드는 글자 경계에서만 읽는다 (예: nol이 knowledge 안에서 잡히지 않게).
        if (isAlpha(needle[0]) && isAlpha(lower[map[at]-1])) continue;
        if (isAlpha(needle[needle.length-1]) && isAlpha(lower[map[at+needle.length-1]+1])) continue;
        for (let k=at;k<at+needle.length;k++) taken[k] = true;
        hits.push({cat,label,start:map[at],end:map[at+needle.length-1]+1});
      }
    }
    hits.sort((a,b)=>a.start-b.start);
    const merged = [];
    for (const h of hits) {
      const last = merged[merged.length-1];
      // '쿠팡파트너스'처럼 붙어 있는 키워드는 한 이름으로 묶는다.
      if (last && h.start <= last.end) last.end = Math.max(last.end,h.end);
      else merged.push({...h});
    }
    return merged;
  }

  // 잘못 읽힌 숫자 묶음(1,1971,968)의 일부나 여러 금액 중 최댓값을 수익으로 오인하지 않도록 한다.
  function amountIn(segment) {
    const values = new Set();
    for (const match of segment.matchAll(/(₩\s*)?(\d(?:[\d.,]*\d)?)(\s*원)?/g)) {
      const [,cur,num,won] = match;
      const before = segment.slice(0,match.index).trimEnd();
      const after = segment.slice(match.index+match[0].length).trimStart();
      if (/[-−–~/#¥$.,]$/.test(before) || /^[-~:/%년월일회개명층호차번건만원억천배점]/.test(after)) continue;
      if (/\d$/.test(before) || /^\d/.test(after)) return 'ambiguous';
      if (!/^\d+$/.test(num) && !/^\d{1,3}([,.])\d{3}(?:\1\d{3})*$/.test(num)) continue;
      if (!cur && !won && /^\d+$/.test(num)) {
        // 연도, 날짜, 식별번호 등 화폐 단위가 없는 숫자를 보수적으로 처리한다.
        if (/^(?:19|20)\d\d$/.test(num) || num.length<4 || num.length>=8 || /[a-z]/i.test(before+after)) continue;
      }
      const value = Number(num.replace(/[.,]/g,''));
      if (value > 0 && value <= 99999999999) values.add(value);
    }
    return values.size > 1 ? 'ambiguous' : [...values][0];
  }

  // 네이버 애드포스트 앱의 '일별 예상수익' 화면: 화면에 '애드포스트' 글자는 없고
  // [예상수익 | 광고 노출수 | 수익 기여 콘텐츠] 탭 아래 '12. 28. (월)  ₩329' 같은 날짜·금액 행이 이어진다.
  // 탭 글자가 1개 이상 보이고 날짜 행이 2개 이상이면 이 화면으로 보고, 행별 금액을 모두 더해 애드포스트로 분류한다.
  // 글자가 작아 OCR이 화폐 기호(₩)나 숫자를 비슷한 글자로 읽는 경우(S→3, A→4, O→0…)를 되돌린다.
  const dailyDigitFix = {O:'0',o:'0',Q:'0',D:'0',I:'1',l:'1',i:'1','|':'1','!':'1',Z:'2',z:'2',S:'3',s:'3',A:'4',a:'4',G:'6',b:'6',r:'7',T:'7',B:'8',g:'9',q:'9'};
  function dailyAmount(tail) {
    const t = String(tail || '').replace(/\s+/g, '').replace(/[^0-9A-Za-z₩¥￥#\\.,|!]+$/g, '');
    if (!t) return null;
    // 화폐 기호는 ₩ 또는 오인식된 W/w/#/\/¥ 로 올 수 있다.
    const cur = t.match(/^[₩Ww¥￥#\\]/);
    let body = cur ? t.slice(1).replace(/[^0-9A-Za-z.,|!]/g, '') : t;
    if (!body) return null;
    if (cur) body = Array.from(body, ch => dailyDigitFix[ch] ?? ch).join('');
    body = body.replace(/[.,]+$/, '');
    if (!/^\d+$/.test(body) && !/^\d{1,3}(?:[.,]\d{3})+$/.test(body)) return null;
    const value = Number(body.replace(/[.,]/g, ''));
    return Number.isSafeInteger(value) && value >= 0 && value <= 99999999999 ? value : null;
  }
  function readDailyAdpost(text) {
    const lines = String(text || '').split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);
    const header = lines.filter(l=>/예상\s*수익|광고\s*노출수|수익\s*기여\s*콘텐츠/.test(l)).length;
    if (!header) return null;
    const rows = [];
    for (const line of lines) {
      const m = line.match(/^(\d{1,2})\s*\.\s*(\d{1,2})\s*\.?\s*(?:[(\[{]\s*[^)\]}\s]{0,3}\s*[)\]}]?\s*)?(.*)$/);
      if (!m) continue;
      const month = Number(m[1]), day = Number(m[2]);
      if (month < 1 || month > 12 || day < 1 || day > 31) continue;
      rows.push({month, day, won: dailyAmount(m[3])});
    }
    if (rows.length < 2) return null;
    const known = rows.filter(r=>r.won!==null);
    if (!known.length) return null;
    const missing = rows.length - known.length;
    const total = known.reduce((n,r)=>n+r.won,0);
    const key = r=>r.month*100+r.day;
    const from = known.reduce((a,r)=>key(r)<key(a)?r:a);
    const to = known.reduce((a,r)=>key(r)>key(a)?r:a);
    const pad = n=>String(n).padStart(2,'0');
    const range = `${from.month}.${pad(from.day)}~${to.month}.${pad(to.day)}`;
    const note = `네이버 애드포스트 일별 ${known.length}일치 합산 감지 (${range}) · ${missing?`가려진 금액 ${missing}건이 있어 확인이 필요해요.`:'가려진 금액이 있으면 확인해 주세요.'}`;
    return {
      items: total>0 ? [{source:'애드포스트', won:total, labels:['애드포스트']}] : [],
      total, ambiguous:false,
      daily: {rows: rows.length, count: known.length, missing, score: known.length*10-missing},
      note
    };
  }

  function classifyIncomeText(text) {
    const normalized = String(text || '').normalize('NFKC').replace(/\r/g,'').replace(/(\d)[ \t]*([.,])[ \t]*(?=\d)/g,'$1$2');
    const daily = readDailyAdpost(normalized);
    if (daily) return daily;
    // OCR에서 주문 금액과 수익 행이 한 줄로 붙은 경우도 구분한다.
    const lines = normalized
      .replace(/원[ \t]*(?=(?:예상|확정|발생|누적)?[ \t]*(?:수익|수입|수수료|커미션|정산|주문|예약|거래|매출|결제|판매|취소|환불))/g,'원\n')
      .split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);
    const metrics = /수익|수입|수수료|확정수수$|커미션|정산(?:예정|완료|금액|액)|지급(?:예정|금액|액)|리워드|보상금|원고료/;
    const exclude = /주문|예약|구매|결제|판매|거래|매출|상품|할인|쿠폰|환불|취소|가격|결산|수익률|수수료율|노출|클릭|조회|전환|대비|잔액|비율|퍼센트|기준|포함|한도|건수|연락처|계좌|번호|세액|세금|[%¥$]|약[\d₩]/;
    const parsed = lines.map(line=>{
      const compact = line.replace(/\s/g,'');
      let hits = lineKeywords(line);
      // '여기어때 파트너스'의 접미사를 다른 플랫폼으로 중복 인식하지 않는다.
      if (hits.some(h=>h.label==='여기어때')) hits = hits.filter(h=>h.label!=='파트너스');
      return {line,hits,metric:metrics.test(compact),excluded:exclude.test(compact),summary:/총|집계|소계|합계/.test(compact)};
    });
    const platforms = new Map(parsed.flatMap(p=>p.hits.map(h=>[h.label,h])));
    const sole = platforms.size===1 ? [...platforms.values()][0] : null;
    const found = new Map();
    const add = (hit,won) => {
      if (!won) return;
      const prev = found.get(hit.label);
      // 같은 수익이 머리글과 상세에 반복되면 한 번만 기록한다.
      found.set(hit.label,{...hit,won:prev && prev.won!==won?'ambiguous':won});
    };
    for (let i=0;i<parsed.length;i++) {
      const {line,hits,metric,excluded,summary} = parsed[i];
      if (excluded || (summary && !(sole && metric))) continue;
      // 단일 앱 대시보드는 로고와 수익 칸 사이에 기간, 주문액 등이 있을 수 있다.
      const labels = !hits.length && sole && metric ? [sole] : hits;
      for (const [k,h] of labels.entries()) {
        const segment = hits.length ? line.slice(h.end,labels[k+1]?.start) : line;
        let won = amountIn(segment);
        if (!won && hits.length && k===0) won = amountIn(line.slice(0,h.start));
        if (!won && labels.length===1 && !/\d/.test(segment)) {
          const next = parsed[i+1];
          if (next && !next.excluded && !next.summary && !next.hits.length) {
            if (next.metric || /^[\s₩+\d.,원!]+$/.test(next.line)) won = amountIn(next.line);
            if (next.metric && !/\d/.test(next.line) && /^[\s₩+\d.,원!]+$/.test(lines[i+2]||'')) won = amountIn(lines[i+2]);
          }
        }
        add(h,won);
      }
    }
    const groups = new Map();
    let ambiguous = false;
    for (const {cat,label,won} of found.values()) {
      if (won==='ambiguous') { ambiguous=true; continue; }
      const entry = groups.get(cat) || {source:cat,won:0,labels:[]};
      entry.won+=won; entry.labels.push(label);
      if (entry.won>99999999999) ambiguous=true;
      groups.set(cat,entry);
    }
    const items = sources.map(([name])=>groups.get(name)).filter(Boolean);
    return {items,total:items.reduce((n,x)=>n+x.won,0),ambiguous};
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
    // 내가 쓰지 않은 다른 사람의 커스텀 이름도 '그외'에 뭉개지 않고 그 이름 그대로 보여 준다.
    const names = allSourceNames();
    for (const r of rows) for (const l of r.lines||[])
      if (l.source && !names.includes(l.source)) names.push(l.source);
    const items = names.map(name => ({
      name,color:sourceColor(name),won:rows.reduce((n,r)=>n+r.lines.filter(l=>l.source===name).reduce((a,l)=>a+l.won,0),0)
    }));
    const shown = groupedBySource(items.filter(s=>s.won));
    const groups = shown.map(s=>[s.name,s.won]);
    return `<div class="ib-list">${shown.map(s=>`<div><i style="background:${s.color}"></i><span>${escape(s.name)}</span><b>${money(s.won)}</b></div>`).join('')}</div>
      <div class="ib-bar" aria-hidden="true">${shown.map(s=>`<i style="background:${s.color};flex:${s.won}"></i>`).join('')}</div>
      <div class="ib-split">${groups.map(([g,n])=>`<span data-group="${escape(g)}">${escape(g)} <b>${(n*100/sum).toFixed(1)}%</b>${g==='여행 CPA'?' · '+money(n):''}</span>`).join('')}</div>`;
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
    // 직접 추가한 플랫폼: 서버 기록(mine) + 이 기기 임시 목록(localStorage)을 합쳐 복원한다.
    let tempSources = [];
    const customKey = () => 'study-income-sources:'+user;
    function localSources() {
      if (demo) return [];
      try {
        const list = JSON.parse(localStorage.getItem(customKey()) || '[]');
        return Array.isArray(list) ? list.filter(validSourceName).map(s=>s.trim()) : [];
      } catch { return []; }
    }
    function syncCustomSources() {
      const set = new Set();
      for (const r of records) if (r.mine) for (const l of r.lines||[])
        if (typeof l.source==='string' && validSourceName(l.source) && !baseSourceNames.has(l.source.trim())) set.add(l.source.trim());
      for (const s of tempSources) set.add(s);
      for (const s of localSources()) if (!baseSourceNames.has(s)) set.add(s);
      customSources = [...set].sort((a,b)=>a.localeCompare(b,'ko'));
    }
    function rememberSource(name) {
      const s = String(name||'').trim();
      if (!validSourceName(s) || baseSourceNames.has(s)) return;
      if (!tempSources.includes(s)) tempSources.push(s);
      if (!customSources.includes(s)) customSources = [...customSources, s].sort((a,b)=>a.localeCompare(b,'ko'));
      if (demo) return;
      try {
        const list = localSources();
        if (!list.includes(s)) { list.push(s); localStorage.setItem(customKey(), JSON.stringify(list)); }
      } catch {}
    }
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
        const color = sourceColor(source);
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
    // Private monthly goals. Older servers omit "goals" and keep working locally.
    let goals=null, goalError=false, trendMode='day', focusDay=0;
    const ym = k => Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0');
    const monthLabel = k => Math.floor(k/12)+'년 '+(k%12+1)+'월';
    const myRows = k => mine().filter(r=>r.date.startsWith(ym(k)+'-'));
    const goalKey = k => 'study-income-month:'+ym(k)+':'+user;
    function localGoal(k) {
      try {
        let raw=localStorage.getItem(goalKey(k));
        if(raw===null && k===month()){
          const legacy='study-income-goal:'+user;
          raw=localStorage.getItem(legacy);
          if(raw!==null) {
            try { localStorage.setItem(goalKey(k),raw); localStorage.removeItem(legacy); } catch {}
          }
        }
        const v=Number(raw);
        return Number.isSafeInteger(v)&&v>0&&v<=99999999999?v:0;
      } catch { return 0; }
    }
    function goalFor(k) {
      const saved=goals?.[ym(k)];
      const won=saved?.won ?? (demo?0:localGoal(k));
      const location=demo?'체험용':goalError?'서버 확인 필요':saved?'서버 저장':won||!goals?'이 기기':'서버 동기화';
      return {won,rev:saved?.rev||0,location};
    }
    function goalEditor() {
      const key=cursor, goal=goalFor(key);
      const info=demo?'가상 목표예요. 화면을 닫으면 사라져요.':goalError?'목표를 불러오지 못했어요. 닫고 새로고침해 주세요.':
        goals?'저장하면 이 달의 목표가 내 계정에만 동기화돼요.':'지금은 이 기기에만 저장돼요. 서버가 연결되면 다시 저장해 동기화할 수 있어요.';
      show(monthLabel(key)+' 목표',`<form class="ib-form ib-goal-form">
        <label>월 목표 금액 (원)<input class="ib-goal-input" type="text" inputmode="numeric" autocomplete="off"
          placeholder="1,000,000" value="${goal.won?goal.won.toLocaleString('ko-KR'):''}" required></label>
        <div class="ib-presets">${[10,50,100,300].map(n=>btn('preset',n+'만 원','',`data-won="${n*10000}"`)).join('')}</div>
        <small>${info} 예상·확정·입금 금액을 모두 합쳐 달성률을 계산해요.</small>${warn()}
        <div class="ib-actions">${goal.won?btn('clearGoal','목표 삭제','ib-danger'):''}
        <button class="ib-primary" type="submit">목표 저장</button></div></form>`);
      const form=dialog.querySelector('form'), input=form.querySelector('input');
      if(goalError) form.querySelectorAll('button,input').forEach(el=>el.disabled=true);
      form.querySelectorAll('[data-won]').forEach(b=>b.onclick=()=>{input.value=Number(b.dataset.won).toLocaleString('ko-KR');});
      input.oninput=()=>{
        const v=input.value.replaceAll(',','');
        if(/^\d+$/.test(v) && v.length<=11) input.value=Number(v).toLocaleString('ko-KR');
      };
      const clear=form.querySelector('[data-ib=clearGoal]');
      if(clear) clear.onclick=()=>persist(0);
      form.onsubmit=e=>{
        e.preventDefault();
        const v=input.value.trim().replaceAll(',','');
        if(!/^\d{1,11}$/.test(v)||!Number(v)) return warning('1원부터 99,999,999,999원까지 숫자로 입력해 주세요.');
        persist(Number(v));
      };
      async function persist(won) {
        if(pending || goalError || viewer()!==user) return;
        if(goals) {
          generation++; fetching=false; pending=true;
          const controls=form.querySelectorAll('button,input');
          controls.forEach(el=>el.disabled=true);
          form.setAttribute('aria-busy','true');
          const data=await call({action:'income_goal',month:ym(key),rev:goal.rev,won});
          if(!data) return;
          pending=false; form.removeAttribute('aria-busy');
          controls.forEach(el=>el.disabled=false);
          if(data.code==='auth'||data.code==='member') return deny(data.code);
          if(!data.goals || data.goals[ym(key)]?.won!==won) {
            refreshAfterDialog=true;
            if(data.code==='conflict'||data.code==='network') {
              controls.forEach(el=>el.disabled=true);
              return warning((data.code==='conflict'?'다른 기기에서 목표가 바뀌었어요.':'저장 결과를 확인하지 못했어요.')+' 창을 닫으면 다시 확인해요.');
            }
            return warning(fail(data.code));
          }
          goals=data.goals;
        }
        if(!demo) {
          try {
            localStorage.setItem(goalKey(key),String(won));
            if(key===month()) localStorage.removeItem('study-income-goal:'+user);
          } catch {
            if(!goals) return warning('기기 저장 공간을 확인해 주세요. 목표를 저장하지 못했어요.');
          }
        }
        close();render();
        notice(won?monthLabel(key)+' 목표를 '+money(won)+'으로 정했어요.':'목표를 지웠어요.');
      }
    }

    // Decorative moonlit mountains and pavilion. No external graphics or chart dependencies.
    const landscape=`<svg class="ib-land" viewBox="0 0 200 132" aria-hidden="true">
      <circle cx="132" cy="51" r="37" fill="#ffdd8a" opacity=".08"/><circle cx="132" cy="51" r="28" fill="#ffdd8a" opacity=".13"/>
      <circle cx="132" cy="51" r="21" fill="#ffdf99"/>
      <g fill="#fff0b3"><path d="M77 19l1.8 5.4L84 26l-5.2 1.6L77 33l-1.6-5.4L70 26l5.4-1.6zM169 30l1.4 4.5L175 36l-4.6 1.5L169 42l-1.4-4.5L163 36l4.6-1.5z"/>
        <circle cx="101" cy="11" r="1.4"/><circle cx="185" cy="20" r="1.2"/><circle cx="56" cy="49" r="1.4"/></g>
      <path d="M88 59h26m-10-4h17m33-7h34m-9 4h-20" stroke="#ffeab3" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>
      <path d="M0 117Q33 100 63 77T117 69Q144 80 166 60T210 42V132H0Z" fill="#438377"/>
      <path d="M30 132Q67 66 104 83T171 78T207 62V132Z" fill="#28675e"/>
      <path d="M70 132Q120 87 145 89Q182 91 200 75V132Z" fill="#144e48"/>
      <g transform="translate(130 53)">
        <path d="M9 20h32v20H9z" fill="#9a5d40"/><path d="M13 22h10v13H13zm14 0h10v13H27z" fill="#ffdf95"/>
        <path d="M18 22v14m14-14v14M10 28h30M5 38h40" stroke="#825437" stroke-width="1.5"/>
        <path d="M0 16Q7 17 18 5H32Q42 16 50 16L46 21H4Z" fill="#0c3638" stroke="#f4d58e" stroke-linejoin="round"/>
        <path d="M16 5h18M4 37h42" stroke="#ffcf7c" stroke-width="2" stroke-linecap="round"/>
      </g>
      <path d="M20 132Q64 113 99 115T160 102T209 92V132Z" fill="#103d39"/>
      <path d="M22 118q19-9 41-8t45-8M81 110h27m-55 9h21" fill="none" stroke="#83ba96" stroke-linecap="round" opacity=".6"/>
    </svg>`;
    const shortWon=n=>n>=1e8?+(n/1e8).toFixed(1)+'억':n>=10000?+(n/10000).toFixed(1)+'만':n.toLocaleString('ko-KR');
    function manageNav() {
      return `<div class="ib-filters"><div class="ib-range">
        ${btn('mprev',chevron,'ib-prev','aria-label="이전 달" '+(cursor<=2000*12?'disabled':''))}
        <span class="ib-pick ib-pick-fixed">${monthLabel(cursor)}</span>
        ${btn('mnext',chevron,'','aria-label="다음 달" '+(cursor>=month()?'disabled':''))}
      </div>${cursor===month()?'<span class="ib-private">'+icon('<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',14)+'나만 보는 가계부</span>':btn('mnow','이번 달로','ib-mnow')}</div>`;
    }
    function incomeDays(k,rows) {
      const end=new Date(Date.UTC(Math.floor(k/12),k%12+1,0)).getUTCDate();
      const days=Array(end).fill(0);
      rows.forEach(r=>days[Number(r.date.slice(-2))-1]+=amount(r));
      return days;
    }
    function trendChart(days) {
      const toggle=`<div class="ib-toggle">${[['day','일별 누적'],['month','6개월']].map(([k,v])=>btn('trendMode',v,'',`data-mode="${k}" aria-pressed="${trendMode===k}"`)).join('')}</div>`;
      const head=`<div class="ib-section"><h3>수익 흐름</h3>${toggle}</div>`;
      if(trendMode==='month'){
        const months=Array.from({length:6},(_,i)=>cursor-5+i).filter(k=>k>=2000*12);
        const values=months.map(k=>total(myRows(k)));
        const peak=Math.max(1,...values);
        return head+`<div class="ib-cols">${values.map((won,i)=>btn('monthJump',
          `<b>${shortWon(won)}</b><i style="height:${won?Math.max(2,won/peak*94):2}px"></i><span>${months[i]%12+1}월</span>`,'',
          `data-month="${months[i]}" aria-pressed="${months[i]===cursor}" aria-label="${monthLabel(months[i])} ${money(won)}"`)).join('')}</div>
          <small>${values.some(Boolean)?'막대를 누르면 그달의 가계부로 이동해요.':'최근 6개월에 기록한 수익이 아직 없어요.'}</small>`;
      }
      const until=cursor===month()?Math.min(days.length,Number(today().slice(-2))):days.length;
      const accumulate=series=>{let s=0;return series.map(n=>s+=n);};
      const series=accumulate(days.slice(0,until)), prev=accumulate(incomeDays(cursor-1,myRows(cursor-1)).slice(0,days.length));
      const peak=Math.max(1,...series,...prev);
      const day=Math.min(focusDay||until,until);
      const x=i=>+(5+i*300/(days.length-1)).toFixed(2);
      const y=n=>+(105-94*n/peak).toFixed(2);
      const line=data=>'M'+data.map((v,i)=>x(i)+' '+y(v)).join(' L');
      const current=line(series);
      return head+`<div class="ib-readout"><b>${day}일 누적 <strong>${money(series[day-1])}</strong></b><span>당일 ${money(days[day-1])}</span></div>
        <div class="ib-curve">
          <svg viewBox="0 0 310 115" aria-hidden="true">
            <defs><linearGradient id="ib-fill" x2="0" y2="1"><stop stop-color="#32bd96" stop-opacity=".38"/><stop offset="1" stop-color="#32bd96" stop-opacity=".02"/></linearGradient></defs>
            <path d="M5 11H305M5 58H305M5 105H305" stroke="#e7ece9" stroke-dasharray="3 3"/>
            <path d="${current} V105 H5Z" fill="url(#ib-fill)"/>
            <path d="${line(prev)}" stroke="#afa8c8" stroke-width="2" stroke-dasharray="4 4" fill="none"/>
            <path d="${current}" stroke="#078664" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
            <line x1="${x(day-1)}" x2="${x(day-1)}" y1="7" y2="105" stroke="#358975" stroke-dasharray="2 3"/>
            <circle cx="${x(day-1)}" cy="${y(series[day-1])}" r="5" fill="#098466" stroke="white" stroke-width="2"/>
          </svg>
          <input type="range" min="1" max="${until}" value="${day}" aria-label="일별 누적 수익" aria-valuetext="${day}일 ${money(series[day-1])}" style="width:${Math.max(6,100*(until-1)/(days.length-1))}%">
        </div>
        <div class="ib-axis">${[1,8,15,22,days.length].map(d=>`<span>${d}일</span>`).join('')}</div>
        <small class="ib-legend"><i></i>선택한 달 <i></i>지난달 ${prev.at(-1)?'':'기록 없음'}</small>`;
    }
    function mixChart(rows,sum) {
      const names=allSourceNames();
      const parts=names.map((name,i)=>({name,color:sourceColor(name),i,won:rows.reduce((n,r)=>n+r.lines.filter(l=>l.source===name).reduce((a,l)=>a+l.won,0),0)}));
      const other=sum-parts.reduce((n,p)=>n+p.won,0);
      if(other) parts.push({name:'이전 분류',color:'#658cc7',won:other,i:-1});
      const group=p=>p.i<0?2:baseSourceNames.has(p.name)?0:1;
      const shown=parts.slice().sort((a,b)=>group(a)-group(b)||b.won-a.won);
      let start=0;
      const arcs=shown.filter(p=>p.won).map(p=>{
        const offset=start;start+=p.won*100/sum;
        return `${p.color} ${offset}% ${start}%`;
      }).join(',');
      const count=shown.filter(p=>p.won).length;
      return `<section class="ib-card ib-panel"><div class="ib-section"><h3>수익 비중</h3><small>항목을 눌러 내역 보기</small></div>
        <div class="ib-mix">
          <div class="ib-pie" aria-hidden="true" style="background:${arcs?'conic-gradient('+arcs+')':'#eef0ea'}">
            <div><small>수익원</small><b>${count}개</b></div>
          </div>
          <div class="ib-sources">${shown.map(p=>btn('sourceDetail',
            `<i style="background:${p.color}"></i><span>${escape(p.name)}</span><small>${sum?(p.won*100/sum).toFixed(1):0}%</small><b>${money(p.won)}</b>`,
            '',`data-index="${p.i}" ${!p.won?'disabled':''}`)).join('')}</div>
        </div>${sum?'':'<p class="ib-guide">이 달에 기록한 수익이 없어요. 기록하기로 첫 수익을 남겨 보세요.</p>'}</section>`;
    }
    function calendar(rows,days) {
      const first=new Date(ym(cursor)+'-01T00:00:00Z').getUTCDay();
      const max=Math.max(1,...days);
      const photos=new Set(rows.filter(r=>!r.lines.length).map(r=>Number(r.date.slice(-2))));
      return `<section class="ib-card ib-panel"><div class="ib-section"><h3>수익 달력</h3><small>수익이 생긴 날 ${days.filter(Boolean).length}일</small></div>
        <div class="ib-calendar">${[...'일월화수목금토'].map(w=>'<span>'+w+'</span>').join('')}
          ${'<i></i>'.repeat(first)}${days.map((v,i)=>{
            const date=ym(cursor)+'-'+String(i+1).padStart(2,'0');
            const photo=photos.has(i+1);
            return btn('dayDetail',`<span>${i+1}</span><b>${v?shortWon(v):photo?'사진':''}</b>`,
              `ib-level-${v?Math.ceil(v*4/max):0}`,`data-day="${i+1}" aria-label="${i+1}일 ${money(v)}${photo?' 사진 인증':''}" ${!v&&!photo?'disabled':''} ${date===today()?'aria-current="date"':''}`);
          }).join('')}</div><small>날짜를 누르면 그날의 기록을 볼 수 있어요.</small></section>`;
    }
    function manage() {
      const rows=myRows(cursor),sum=total(rows),goal=goalFor(cursor),days=incomeDays(cursor,rows);
      const prev=total(myRows(cursor-1)),diff=sum-prev;
      const pct=goal.won?sum*100/goal.won:0;
      const percent=(pct>999?'999+':(sum<goal.won?Math.min(99.9,Math.round(pct*10)/10):Math.round(pct*10)/10))+'%';
      const gap=goal.won-sum;
      const delta=!prev?'지난달 수익 기록 없음':!diff?'지난달과 같아요':'지난달보다 '+money(Math.abs(diff))+(diff>0?' 많아요':' 적어요');
      const statusTotals=types.map(t=>total(rows.filter(r=>r.status===t)));
      const photoCount=rows.filter(r=>!r.lines.length).length;
      return `<div class="ib-manage">
        <section class="ib-goal">
          ${landscape}
          <div class="ib-kicker">${cursor%12+1}월 총수익 · 예상 포함</div>
          <strong class="ib-value${sum>=1e9?' ib-big':''}">${money(sum)}</strong>
          <div class="ib-diff">${prev&&diff?'<b>'+(diff>0?'▲':'▼')+' '+(Math.abs(diff)*100/prev).toFixed(1)+'%</b>':''}${delta}</div>
          ${btn('goalEdit',`<span>월 목표 ${goal.won?money(goal.won):'설정하기'} ${chevron}</span><b>${goal.won?percent:'＋'}</b>`,'ib-goal-edit')}
          <div class="ib-gauge"><i style="width:${Math.min(100,pct)}%"></i></div>
          <div class="ib-goal-foot"><span>${!goal.won?'목표를 정하면 달성률이 보여요':gap===0?'목표 달성!':gap>0?money(gap)+' 남았어요':money(-gap)+' 초과 달성!'}</span>
          <span>${goal.location}</span></div>
        </section>
        <div class="ib-status3">${types.map((k,i)=>btn('statusDetail',`<span><i></i>${k}</span><b>${money(statusTotals[i])}</b>`,'',`data-index="${i}"`)).join('')}</div>
        <div class="ib-wait"><span>입금 전 <b>${money(sum-statusTotals[2])}</b></span><small>예상 + 확정</small></div>
        <section class="ib-card ib-panel ib-trend-wrap">${trendChart(days)}</section>
        ${mixChart(rows,sum)}${calendar(rows,days)}
        <div class="ib-section"><h3>${cursor%12+1}월 내역 <small>${rows.length}건</small></h3>${btn('csv',icon('<path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 20h16"/>')+'전체 CSV','ib-light ib-csv')}</div>
        ${photoCount?`<small>금액을 입력하지 않은 사진 ${photoCount}건은 합계에서 뺐어요.</small>`:''}
        ${entries(rows.slice().sort((a,b)=>b.date.localeCompare(a.date)))}
      </div>`;
    }
    function drill(act,index) {
      const rows=myRows(cursor);
      let title,items;
      if(act==='sourceDetail') {
        const name=index<0?null:allSourceNames()[index];
        title=name||'이전 분류';
        items=rows.map(r=>({...r,lines:r.lines.filter(l=>name?l.source===name:!allSourceNames().includes(l.source))})).filter(r=>r.lines.length);
      } else if(act==='statusDetail') {
        title=types[index];
        items=rows.filter(r=>r.status===title);
      } else {
        title=(cursor%12+1)+'월 '+index+'일';
        items=rows.filter(r=>Number(r.date.slice(-2))===index);
      }
      show(title+' 수익',`<div class="ib-sub">${monthLabel(cursor)} · ${items.length}건</div>
        <strong class="ib-value">${money(total(items))}</strong>
        ${act==='sourceDetail'?'<small>선택한 항목의 금액이에요. 내역을 누르면 전체 기록이 열려요.</small>':''}
        <div class="ib-drill">${entries(items)}</div>`);
      inspected=items;
      dialog.querySelectorAll('[data-ib=entry]').forEach(b=>b.onclick=e=>{
        e.stopPropagation();
        detail(mine().find(r=>r.id===b.dataset.id),()=>drill(act,index));
      });
    }
    function csvText() {
      const names=allSourceNames();
      const head=['날짜','상태','공유여부',...names,'합계','한마디'];
      const esc=v=>{let t=String(v??'');if(/^[=+\-@]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"';};
      const lines=mine().slice().sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created).map(r=>{
        const pick=s=>r.lines.filter(l=>l.source===s).reduce((n,l)=>n+l.won,0);
        return [r.date,r.status,r.shared?'공유':'나만 보기',...names.map(pick),amount(r),r.note||''].map(esc).join(',');
      });
      return '\uFEFF'+[head.map(esc).join(','),...lines].join('\r\n')+'\r\n';
    }
    function downloadCsv() {
      const blob=new Blob([csvText()],{type:'text/csv;charset=utf-8'});
      const url=URL.createObjectURL(blob), a=document.createElement('a');
      a.href=url; a.download='수익인증_'+user+'_'+today()+'.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),5000);
      notice(mine().length?'CSV 파일을 내려받았어요.':'기록이 없어 머리글만 담았어요.');
    }
    function render() {
      renderStrip();
      if (root.hidden) return;
      const heading=`<div class="ib-title"><h2>${view==='manage'?'내 수익 가계부':'수익 인증'}</h2>${user&&loaded?btn('add',plus+'기록하기','ib-primary'):''}</div>`;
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
        : view==='manage'?manage()
        : view==='rank'?rankings(shared())
        : '<h3>우리 반 인증 <small>최근 등록순</small></h3>'+entries(shared(),true);
      root.innerHTML=heading+
        `<div class="ib-tabs" role="group" aria-label="수익 메뉴">${[['mine','내 수익'],['manage','가계부'],['feed','인증 구경'],['rank','우리 반 랭킹']].map(([id,title])=>btn(id,title,'',`aria-pressed="${id===view}"`)).join('')}</div>`+
        (view==='manage'?manageNav():filters())+notice+panel+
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
        typeof fromPerson==='function'?fromPerson:fromPerson?()=>person(r.person):null);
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

    function sourceOptions(selected) {
      const names=allSourceNames();
      if (selected && selected!==ADD_SOURCE && !names.includes(selected)) names.push(selected);
      return names.map(s=>opt(s,s,selected)).join('')+opt(ADD_SOURCE,'+ 직접 추가…',selected===ADD_SOURCE);
    }
    function line({source='',won}={}) {
      const selected=source||allSourceNames()[0];
      return `<div class="ib-line">
        <select aria-label="플랫폼" data-prev="${escape(selected)}">${sourceOptions(selected)}</select>
        <label><input inputmode="numeric" type="text" maxlength="15" placeholder="금액" aria-label="수익 금액" value="${won?won.toLocaleString('ko-KR'):''}">원</label>
        ${btn('minus',icon('<path d="M5 12h14"/>'),'','aria-label="플랫폼 삭제"')}</div>`;
    }
    function edit(r) {
      if (r&&!r.mine) return;
      let photo, resizing=false, ocrBusy=false, fileSeq=0, filled=false, edited=false;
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
        <div class="ib-addbar" hidden>
          <label class="ib-addfield">새 플랫폼 이름<input class="ib-addname" type="text" maxlength="20" autocomplete="off" enterkeyhint="done" placeholder="예: 쿠팡 파트너스 (1~20자)" aria-label="새 플랫폼 이름"></label>
          <div class="ib-addrow">${btn('addConfirm','추가','ib-primary')}${btn('addCancel','취소','ib-light')}</div>
          <p class="ib-adderr" role="alert" hidden></p>
        </div>
        ${btn('more',plus+'플랫폼 추가','ib-more')}
        <div class="ib-attach">
          <input type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif" hidden>
          ${btn('file',cam+(r?.hasPhoto?'사진 바꾸기':'인증 사진 첨부'),'ib-light')}
          ${btn('clearPhoto','사진 삭제','ib-danger',r?.hasPhoto?'':'hidden')}
          <div class="ib-preview" aria-live="polite">${r?.hasPhoto?'기존 사진 1장 유지':''}</div>
        </div>
        <div class="ib-ocr" aria-live="polite" hidden></div>
        <p class="ib-guide">스샷만 올려도 바로 인증돼요. 숫자가 있는 스샷은 자동으로 읽어 4종 칸에 채워 줘요. 이름과 계좌번호는 미리 가려 주세요.</p>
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
      const removePhoto=field('[data-ib=clearPhoto]'), submit=field('[type=submit]'), ocrBox=field('.ib-ocr');
      const items=()=>Array.from(form.querySelectorAll('.ib-line')).map(el=>{
        const input=el.querySelector('input').value.replaceAll(',','').trim();
        const selected=el.querySelector('select').value;
        return {source:selected===ADD_SOURCE?'':selected,won:/^\d*$/.test(input)?Number(input):NaN};
      });
      const addbar=field('.ib-addbar'), addname=field('.ib-addname'), adderr=field('.ib-adderr');
      let addRow=null;
      function addError(msg) {
        adderr.textContent=msg; adderr.hidden=!msg;
        if (msg) addname.focus();
      }
      function closeAdd() {
        addRow=null; addbar.hidden=true; addname.value='';
        adderr.hidden=true; adderr.textContent='';
      }
      function openAdd(sel) {
        addRow=sel.closest('.ib-line');
        const prev=sel.dataset.prev;
        sel.value=prev && prev!==ADD_SOURCE ? prev : allSourceNames()[0];
        addbar.hidden=false; addname.value='';
        adderr.hidden=true; adderr.textContent='';
        addname.focus();
      }
      function confirmAdd() {
        const name=addname.value.trim();
        if (!name) return addError('플랫폼 이름을 입력해 주세요.');
        if (Array.from(name).length>20) return addError('플랫폼 이름은 20자까지 입력할 수 있어요.');
        if (/[\u0000-\u001f\u007f]/.test(name)) return addError('줄바꿈이나 제어문자는 이름에 쓸 수 없어요.');
        if (/^[=+\-@]/.test(name)) return addError('=, +, -, @로 시작하는 이름은 쓸 수 없어요.');
        rememberSource(name);
        form.querySelectorAll('.ib-line select').forEach(sel=>{
          const keep=sel.closest('.ib-line')===addRow ? name : (sel.value && sel.value!==ADD_SOURCE ? sel.value : sel.dataset.prev);
          sel.innerHTML=sourceOptions(keep);
          sel.value=keep; sel.dataset.prev=keep;
        });
        closeAdd(); edited=true; change();
      }
      addname.onkeydown=e=>{ if (e.key==='Enter') { e.preventDefault(); confirmAdd(); } };
      addname.oninput=()=>{ if (!adderr.hidden) addError(''); };
      function ocrSay(title,detail='',spin=false) {
        ocrBox.hidden=!title;
        ocrBox.innerHTML=title?`<p class="ib-ocr-title${spin?' ib-ocr-busy':''}">${title}</p>${detail?`<small>${detail}</small>`:''}`:'';
      }
      function applyOcr(found) {
        if (found.ambiguous) {
          ocrSay('수익 금액을 확인해 주세요','기간과 예상·확정 여부를 확인하고 사용할 금액을 직접 입력해 주세요.');
          return;
        }
        const list=found.items;
        if (!list.length) {
          ocrSay('스샷에서 금액을 찾지 못했어요','스샷만으로도 인증 저장돼요. 필요하면 금액을 직접 입력해 주세요.');
          return;
        }
        const untouched=!edited && !r?.lines?.length && !field('.ib-line input').value;
        const chips=list.map(it=>{
          const color=sourceColor(it.source);
          const from=it.labels.length>1||it.labels[0]!==it.source?`<small>(${it.labels.map(escape).join('·')})</small>`:'';
          return `<span class="ib-ocr-chip"><span class="ib-ocr-main"><i style="background:${color}"></i>${escape(it.source)} <b>${money(it.won)}</b></span>${from}</span>`;
        }).join('');
        ocrBox.hidden=false;
        ocrBox.innerHTML=`<p class="ib-ocr-title">스샷에서 읽었어요 <small>맞는지 확인 후 저장해 주세요</small></p>
          <div class="ib-ocr-chips">${chips}</div>
          ${found.note?`<p class="ib-ocr-note">${escape(found.note)}</p>`:''}
          <small>${untouched?'금액을 채웠어요. ':'기존 입력은 유지했어요. '}수익 날짜와 상태도 확인해 주세요.</small>`;
        if (!untouched) return;
        filled=true;
        field('.ib-lines').innerHTML=list.map(it=>line({source:it.source,won:it.won})).join('');
        change();
      }
      function clearAutofill() {
        if (filled && !edited) field('.ib-lines').innerHTML=line();
        filled=false;
      }
      function change() {
        const data=items();
        const sum=data.reduce((n,x)=>n+x.won,0);
        field('output').value=Number.isSafeInteger(sum)?money(sum):'금액 확인';
        add.disabled=data.length>=MAX_LINES;
        form.querySelectorAll('[data-ib=minus]').forEach(b=>b.disabled=data.length===1);
        submit.textContent=resizing?'사진 준비 중…':ocrBusy?'스샷 읽는 중…':form.elements.shared.checked?'저장하고 반에 공유':'나만 보기로 저장';
        submit.disabled=resizing||ocrBusy;
      }
      change();
      form.oninput=e=>{
        const input=e.target;
        if (input.classList.contains('ib-addname')) return;
        if (input.closest('.ib-line')) edited=true;
        if(input.type==='text' && /^[\d,\s]*원?$/.test(input.value)){
          const digits=input.value.replace(/\D/g,'');
          input.value=digits?Number(digits).toLocaleString('ko-KR'):'';
        }
        change();
      };
      form.addEventListener('change',e=>{
        const sel=e.target.closest('.ib-line select');
        if(!sel) return;
        if(sel.value===ADD_SOURCE) { openAdd(sel); edited=true; change(); return; }
        sel.dataset.prev=sel.value;
        edited=true; change();
      });
      form.onclick=e=>{
        const b=e.target.closest('[data-ib]');
        if (!b || pending) return;
        switch(b.dataset.ib) {
          case 'more': {
            edited=true;
            const next=allSourceNames().find(s=>!items().some(l=>l.source===s));
            if(next) field('.ib-lines').insertAdjacentHTML('beforeend',line({source:next}));
            break;
          }
          case 'addConfirm': confirmAdd(); break;
          case 'addCancel': closeAdd(); break;
          case 'minus': edited=true; b.closest('.ib-line').remove(); break;
          case 'file': file.click(); break;
          case 'clearPhoto':
            clearAutofill();
            fileSeq++; photo=null; resizing=false; ocrBusy=false; file.value='';
            preview.replaceChildren(); removePhoto.hidden=true; ocrSay('');
            field('[data-ib=file]').innerHTML=cam+'인증 사진 첨부'; break;
        }
        change();
      };
      file.onchange=async()=>{
        if (!file.files.length) return;
        const chosen=file.files[0];
        const seq=++fileSeq;
        resizing=true; ocrBusy=true; change(); warning('');
        ocrSay('스샷에서 금액을 읽고 있어요…','',true);
        // 1) OCR은 원본 화질로 병렬 실행 (서버 전송과 무관, 브라우저 안에서만)
        const ocrRun=readScreenshot(chosen,(status,progress)=>{
          if(seq!==fileSeq||!form.isConnected) return;
          ocrSay(/recogniz/i.test(status)?`스샷에서 금액을 읽고 있어요… ${Math.round(progress*100)}%`:/reread/.test(status)?'숫자를 한 번 더 확인하고 있어요…':'스샷을 준비하고 있어요…','',true);
        }).then(text=>({text}),()=>({failed:true}));
        let ocrDone=false;
        // 3) OCR 결과를 4종 칸에 자동 반영 (실패해도 저장은 그대로 가능)
        const showOcr=ocr=>{
          if(ocrDone||seq!==fileSeq||!form.isConnected||pending) return;
          ocrDone=true; ocrBusy=false;
          if(ocr.failed) ocrSay('스샷 글자를 읽지 못했어요','스샷만으로도 인증 저장돼요. 필요하면 금액을 직접 수정해 주세요.');
          else applyOcr(classifyIncomeText(ocr.text));
          file.value=''; change();
        };

        // 2) 서버로 보내는 사진은 기존처럼 300KB 이하 JPEG로 리사이즈
        try{
          const jpeg=await resize(chosen);
          if(seq!==fileSeq||!form.isConnected) return;
          clearAutofill();
          photo=jpeg;
          const img=new Image();
          img.alt='첨부 사진 미리보기'; img.src=photo;
          preview.replaceChildren(img); removePhoto.hidden=false;
          field('[data-ib=file]').innerHTML=cam+'사진 바꾸기';
        }catch{
          if(seq===fileSeq&&form.isConnected) {
            fileSeq++; file.value=''; resizing=false; ocrBusy=false; ocrSay(''); change();
            warning('사진을 읽지 못했어요. 20MB 이하의 JPG나 PNG로 다시 첨부해 주세요.');
          }
          return;
        }finally{
          if(seq===fileSeq){resizing=false; change();}
        }
        // 사진 교체가 성공했을 때만 해당 사진의 금액을 적용한다.
        ocrRun.then(showOcr);
        // 첫 사용·느린 인터넷에서는 오래 걸릴 수 있다: 45초 뒤엔 저장 잠금을 풀고, 결과는 늦게 오면 그때 칸에 채운다.
        setTimeout(()=>{
          if(ocrDone||seq!==fileSeq||!form.isConnected) return;
          ocrBusy=false; change();
          ocrSay('스샷에서 금액을 읽고 있어요…','인터넷이 느려 조금 더 걸려요. 결과가 나오면 칸에 채워 드릴게요.',true);
        },45000);
      };
      form.onsubmit=e=>{
        e.preventDefault();
        if(pending||resizing||ocrBusy) return;
        const data=items(), f=form.elements;
        if(!f.date.validity.valid) return warning('오늘까지의 날짜를 선택해 주세요.');
        if(data.length===1&&!field('.ib-line input').value.trim()&&(photo||photo===undefined&&r?.hasPhoto)) data.pop();
        if(data.some(l=>!l.source)) return warning('플랫폼을 선택해 주세요.');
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
      if (data.goals || data.goalsUnavailable) {
        goalError=!!data.goalsUnavailable;
        goals=data.goals || null;
      }
      records=data.records;
      classTotals=data.classTotals && typeof data.classTotals==='object' ? data.classTotals : null;
      records.sort((a,b)=>b.created-a.created||b.id.localeCompare(a.id));
      syncCustomSources();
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
      goals=null; goalError=false; records=[]; classTotals=null; loaded=false; failure=code; refreshAfterDialog=false; close(); render();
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
      goals=null; goalError=false; focusDay=0; trendMode='day';
      user=''; loaded=false; lastSync=0; records=[]; classTotals=null; failure=''; updated='';
      customSources=[]; tempSources=[];
      cursor=lastMonth=month(); view='mine'; period='month'; status='all';
      toast.hidden=true; root.replaceChildren(); strip.replaceChildren(); strip.hidden=true;
    }
    function sync(tab) {
      const next=viewer(), changed=user!==next, entered=tab!==page;
      if(changed) {signOut(); user=next;}
      page=tab; root.hidden=tab!=='income';
      if(month()!==lastMonth) {
        focusDay=0;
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
        case 'mine':case 'feed':case 'rank': view=act;break;
        case 'manage':
          view=act; focusDay=0;
          if(period!=='month') { cursor=Math.min(month(),cursor); period='month'; }
          break;
        case 'mprev':focusDay=0; cursor=Math.max(2000*12,cursor-1);break;
        case 'mnext':focusDay=0; cursor=Math.min(month(),cursor+1);break;
        case 'mnow':focusDay=0; cursor=month();break;
        case 'trendMode':trendMode=b.dataset.mode;break;
        case 'monthJump':focusDay=0; cursor=Number(b.dataset.month); window.scrollTo(0,0);break;
        case 'goalEdit':return goalEditor();
        case 'dayDetail':return drill(act,Number(b.dataset.day));
        case 'sourceDetail':case 'statusDetail':return drill(act,Number(b.dataset.index));
        case 'csv':return downloadCsv();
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
      else return;
      render();
    });
    root.addEventListener('input',e=>{
      const el=e.target;
      if(!el.matches('.ib-curve input')) return;
      focusDay=Number(el.value);
      const wrap=el.closest('.ib-trend-wrap');
      // Keep the slider mounted during drags so the user can scrub the curve.
      const next=document.createElement('div');
      next.innerHTML=trendChart(incomeDays(cursor,myRows(cursor)));
      for (const selector of ['.ib-readout','.ib-curve svg']) {
        wrap.querySelector(selector).replaceWith(next.querySelector(selector));
      }
      el.setAttribute('aria-valuetext',next.querySelector('input').getAttribute('aria-valuetext'));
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
    const demoGoals=new Map();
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
    demoGoals.set('다온',{[today().slice(0,7)]:{won:1500000,rev:1}});
    seed('다온',-5,11,'확정',[56000,134000,0,15000]);
    seed('다온',-4,19,'입금',[185000,70000,50000,50000]);
    seed('다온',-3,12,'입금',[105000,66000,92000,17000]);
    seed('다온',0,2,'입금',[38000,0,0,0]);
    seed('다온',0,10,'확정',[0,0,144000,0]);
    seed('다온',0,14,'입금',[0,0,0,65000]);
    seed('다온',0,22,'입금',[48000,0,0,0]);
    seed('다온',0,7,'입금',[137000,42200,0,0]);
    seed('다온',0,19,'예상',[0,98600,0,0],'여행 글에서 예약이 들어왔어요.',false,false);
    seed('다온',0,27,'확정',[368500,218000,0,0],'꾸준히 쓴 글이 차곡차곡 쌓였어요.',true);
    seed('다온',-1,27,'확정',[226000,182000,62400,23300]);
    seed('다온',-2,29,'입금',[193810,126400,58400,13200]);
    seed('소담',0,22,'입금',[425800,267000,279600,130000],'이번 달은 여행 글이 잘됐어요!',true);
    seed('소담',-1,12,'입금',[243000,211000,0,0]);
    seed('여울',0,29,'확정',[350100,0,138000,55000],'첫 브랜드 커넥트 수익 인증해요.',true);
    seed('초록',0,18,'확정',[112500,113000,0,0]);
    seed('모나',0,28,'예상',[0,149000,0,250000],'첫 원고료도 같이 기록해 봐요.');
    seed('하루',0,20,'입금',[120000,64000,0,0]);
    return async (name,p) => {
      const visible=r=>r.name===name||r.shared;
      const goals={...demoGoals.get(name)};
      if(p.action==='income_goal'){
        if((goals[p.month]?.rev||0)!==p.rev) return {code:'conflict'};
        goals[p.month]={won:p.won,rev:p.rev+1};
        demoGoals.set(name,goals);
        return {ok:true,income:1,goals};
      }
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
      return {ok:true,income:1,goals,records:store.filter(visible).map(({photo,...r})=>({...r,hasPhoto:!!photo,mine:r.name===name})),classTotals:classTotalsOf()};
    };
  }
  window.IncomeBook=Object.freeze({mount,sample,coin,classify:classifyIncomeText});
})();
