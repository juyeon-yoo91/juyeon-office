/**
 * Optional module for the class's existing Apps Script web app (V8).
 * At the very start of doPost(e), add:
 *   const incomeReply = incomeRequest_(e, doPost);
 *   if (incomeReply) return incomeReply;
 * Never route these actions from doGet or the public summary.
 */
function incomeSetup_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('INCOME_DB_ID')) throw Error('Income storage already configured');
  const db = SpreadsheetApp.create('으쌰으쌰반 수익 인증 · 관리자 전용');
  const members = db.getSheets()[0].setName('Members');
  members.appendRow(['승인 닉네임', '수익 회원 키 (자동 생성)']);
  members.getRange('A:B').setNumberFormat('@');
  const ledger = db.insertSheet('Income');
  ledger.appendRow(['record', 'image1', 'image2', 'image3', 'image4', 'image5', 'image6', 'image7']);
  props.setProperty('INCOME_DB_ID', db.getId());
}

function incomeRequest_(e, existingPost) {
  let p;
  try { p = JSON.parse(e.postData.contents); } catch (_) { return null; }
  if (!p || typeof p.action !== 'string' || !p.action.startsWith('income_')) return null;
  const reply = data => ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
  const error = code => reply({ ok:false, code });
  try {
    if (!['income_list','income_photo','income_save','income_delete','income_goal'].includes(p.action) ||
        e.postData.contents.length > 315000) return error('input');
    if (typeof p.nickname !== 'string' || !p.nickname.trim() || p.nickname.length > 64 ||
        typeof p.pin !== 'string' || !/^\d{4}$/.test(p.pin)) return error('auth');
    const dbId = PropertiesService.getScriptProperties().getProperty('INCOME_DB_ID');
    if (!dbId) return error('setup');

    // Reuse the server's login validation. Build a fresh, local event with no client
    // callback, role, subject, member ID, profile or external URL. Never store the PIN.
    const body = JSON.stringify({action:'login', nickname:p.nickname, pin:p.pin});
    const event = {parameter:{}, parameters:{}, queryString:null, contentLength:body.length,
      postData:{type:'text/plain', name:'postData', contents:body, length:body.length}};
    const verified = JSON.parse(existingPost(event).getContent());
    if (verified.ok !== true || verified.nickname !== p.nickname) return error('auth');

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(7000)) return error('busy');
    try {
      const db = SpreadsheetApp.openById(dbId);
      const members = db.getSheetByName('Members');
      // The general app accepts registrations. Require class approval as well as login.
      if (!members || members.getLastRow()<2) return error('member');
      const roster = members.getRange(2,1,members.getLastRow()-1,2).getValues();
      const positions = [];
      const names = new Map();
      const keys = new Set();
      for (let i=0; i<roster.length; i++) {
        const [name,key] = roster[i];
        if (!name) continue;
        if (keys.has(name) || (key && names.has(key))) return error('setup');
        keys.add(name);
        if (key) names.set(key,name);
        if (name === verified.nickname) positions.push(i);
      }
      if (positions.length!==1) return error('member');
      const index = positions[0];
      let subject = roster[index][1];
      if (!subject) {
        subject = Utilities.getUuid();
        members.getRange(index+2,2).setValue(subject);
        names.set(subject,verified.nickname);
      }
      if (p.action==='income_goal') return reply(incomeGoals_(db,subject,p));
      const sheet = db.getSheetByName('Income');
      if (!sheet || sheet.getRange(1,1).getValue()!=='record') return error('setup');
      const result=incomeLedger_(sheet,subject,names,p);
      // A missing or damaged optional goals tab must not hide the journal.
      if (p.action==='income_list' && result.ok) {
        try {
          const personal=incomeGoals_(db,subject);
          if (personal.ok) result.goals=personal.goals;
          else result.goalsUnavailable=true;
        } catch (_) { result.goalsUnavailable=true; }
      }
      return reply(result);
    } finally {
      try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
    }
  } catch (_) {
    // Never log a submitted payload or return a raw server exception.
    return error('server');
  }
}

function incomeLedger_(sheet,subject,names,p) {
  const fail = code => ({ok:false, code});
  const ok = data => Object.assign({ok:true, income:1},data);
  const last = sheet.getLastRow();
  const records = last<2 ? [] : sheet.getRange(2,1,last-1,1).getValues().map(row=>JSON.parse(row[0]));
  const readable = r => !r.deleted && names.has(r.person) && (r.person===subject || r.shared===true);
  // Anonymous class totals: private (shared:false) amounts join only this monthly sum.
  // Never add private records, names or counts per person to the readable list.
  const classSummary = () => {
    const classTotals = {};
    const classPeople = {};
    for (const r of records) {
      if (r.deleted || !names.has(r.person)) continue;
      const sum = (r.lines || []).reduce((n, l) => n + (l.won || 0), 0);
      if (!sum) continue;
      const ym = String(r.date || '').slice(0, 7);
      if (!/^20\d{2}-\d{2}$/.test(ym)) continue;
      if (!classTotals[ym]) classTotals[ym] = { '예상': 0, '확정': 0, '입금': 0 };
      if (classTotals[ym][r.status] !== undefined) classTotals[ym][r.status] += sum;
      if (!classPeople[ym]) classPeople[ym] = new Set();
      classPeople[ym].add(r.person);
    }
    const totalsOut = {};
    for (const ym of Object.keys(classTotals)) {
      totalsOut[ym] = { ...classTotals[ym], count: classPeople[ym].size };
    }
    return totalsOut;
  };
  const list = () => ok({records:records.filter(readable).map(r=>({
    id:r.id, person:r.person, name:names.get(r.person), mine:r.person===subject, rev:r.rev,
    date:r.date, lines:r.lines, shared:r.shared, status:r.status, created:r.created,
    note:r.note, hasPhoto:r.hasPhoto
  })), classTotals:classSummary()});
  if (p.action==='income_list') return list();

  const key = s => typeof s==='string' && /^[0-9a-f]{32}$/.test(s);
  if (!key(p.id) || !Number.isSafeInteger(p.rev) || p.rev<0) return fail('input');
  const i = records.findIndex(r=>r.id===p.id);
  const old = records[i];
  if (p.action==='income_photo') {
    if (!old || !readable(old) || !old.hasPhoto || old.rev!==p.rev) return fail('missing');
    const parts = sheet.getRange(i+2,2,1,7).getValues()[0];
    return ok({photo:parts.map(x=>x?x.slice(1):'').join('')});
  }
  if (!['income_save','income_delete'].includes(p.action) || !key(p.op)) return fail('input');
  if (old && old.person!==subject) return fail('missing');
  if (old && old.op===p.op && old.rev===p.rev+1) return list();
  if (old ? old.deleted || old.rev!==p.rev : p.rev!==0 || p.action==='income_delete') return fail('conflict');

  // One metadata cell + seven optional chunks. JSON starts with "{" and all image
  // chunks have a fixed prefix, so neither a nickname nor a note becomes a formula.
  const r = {id:p.id, person:subject, rev:p.rev+1, op:p.op};
  let replacePhoto = true;
  const parts = Array(7).fill('');
  if (p.action==='income_delete') {
    r.deleted=true; // Leave only a tombstone to reject stale saves and repeated deletes.
  } else {
    if (!incomeValid_(p)) return fail('input');
    replacePhoto = !old || p.photo!==undefined;
    const hasPhoto = replacePhoto ? !!p.photo : old.hasPhoto;
    if (!p.lines.length && !hasPhoto) return fail('input');
    if (replacePhoto && hasPhoto) {
      for (let n=0; n<p.photo.length; n+=44000) parts[n/44000]='~'+p.photo.slice(n,n+44000);
    }
    Object.assign(r,{date:p.date, status:p.status, shared:p.shared, note:p.note.trim(),
      created:old?old.created:Date.now(), lines:p.lines.map(l=>({source:incomeSource_(l.source),won:l.won})), hasPhoto});
  }
  const row = [JSON.stringify(r)].concat(replacePhoto?parts:[]);
  if (old) {
    sheet.getRange(i+2,1,1,row.length).setValues([row]);
    records[i]=r;
  } else {
    sheet.appendRow(row);
    records.push(r);
  }
  return list();
}

// 기본 4종은 그대로 두고, 사용자가 직접 추가한 플랫폼 이름도 저장을 허용한다.
// 이름은 앞뒤 공백을 뺀 1~20자, 제어문자·줄바꿈 없이, 수식 시작 문자(= + - @)로 시작하지 않아야 한다.
const incomeDefaultSources_ = ['애드포스트','여행 CPA','브랜드 커넥트','그외'];
const incomeMaxLines_ = 12;
function incomeSource_(value) {
  if (typeof value!=='string') return '';
  const s = value.trim();
  if (!s || Array.from(s).length>20) return '';
  if (/[\u0000-\u001f\u007f]/.test(s) || /^[=+\-@]/.test(s)) return '';
  return s;
}
function incomeValid_(p) {
  if (typeof p.date!=='string' || !/^20\d{2}-\d{2}-\d{2}$/.test(p.date) ||
      !Number.isFinite(Date.parse(p.date)) || new Date(p.date).toISOString().slice(0,10)!==p.date ||
      p.date>new Date(Date.now()+9*3600000).toISOString().slice(0,10)) return false;
  if (!['예상','확정','입금'].includes(p.status) || typeof p.shared!=='boolean' ||
      typeof p.note!=='string' || p.note.length>160 || !Array.isArray(p.lines) || p.lines.length>incomeMaxLines_) return false;
  const seen = new Set();
  for (const l of p.lines) {
    if (!l) return false;
    const source = incomeSource_(l.source);
    if (!source || seen.has(source) ||
        !Number.isSafeInteger(l.won) || l.won<1 || l.won>99999999999) return false;
    seen.add(source);
  }
  if (p.photo!=null) {
    const prefix='data:image/jpeg;base64,';
    if (typeof p.photo!=='string' || p.photo.length>300000 || !p.photo.startsWith(prefix+'/9j/') ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(p.photo.slice(prefix.length))) return false;
    let bytes;
    try { bytes=Utilities.base64Decode(p.photo.slice(prefix.length)); } catch (_) { return false; }
    if (bytes.length<100 || (bytes[bytes.length-2]&255)!==255 || (bytes[bytes.length-1]&255)!==217) return false;
  }
  return true;
}

// Called under the existing script lock. No goal is included in class totals or public records.
function incomeGoals_(db,subject,change) {
  const header=['person','month','won','revision'];
  const validMonth=ym=>typeof ym==='string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(ym);
  const validWon=n=>Number.isSafeInteger(n) && n>=0 && n<=99999999999;
  const invalid={ok:false,code:'setup'};
  if(change && (!validMonth(change.month) || !validWon(change.won) ||
      !Number.isSafeInteger(change.rev) || change.rev<0)) return {ok:false,code:'input'};
  const goals={};
  const result={ok:true,income:1,goals};
  let sheet=db.getSheetByName('IncomeGoals');
  if(!sheet) {
    if(!change) return result;
    if(change.rev!==0) return {ok:false,code:'conflict'};
    sheet=db.insertSheet('IncomeGoals');
    sheet.appendRow(header);
  }
  if(!sheet.getLastRow() || sheet.getRange(1,1,1,4).getValues()[0].join('|')!==header.join('|')) return invalid;
  const count=sheet.getLastRow()-1;
  const rows=count?sheet.getRange(2,1,count,4).getValues():[];
  let target=0;
  for(const [i,[who,key,won,rev]] of rows.entries()) {
    if(who!==subject) continue;
    const ym=String(key).slice(1);
    if(!validMonth(ym) || key!=='m'+ym || goals[ym] || !validWon(won) ||
        !Number.isSafeInteger(rev) || rev<1) return invalid;
    goals[ym]={won,rev};
    if(change && ym===change.month) target=i+2;
  }
  if(!change) return result;
  const {month,won,rev}=change;
  if((goals[month]?.rev||0)!==rev) return {ok:false,code:'conflict'};
  // Prefix the key to prevent Sheets from interpreting a year-month as a date.
  // A cleared goal retains its revision so that a stale device cannot restore it.
  if(target) sheet.getRange(target,3,1,2).setValues([[won,rev+1]]);
  else sheet.appendRow([subject,'m'+month,won,rev+1]);
  goals[month]={won,rev:rev+1};
  return result;
}
