// node server/Income.test.cjs — in-memory Apps Script doubles, no network or Google account.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const uuid = () => randomUUID().replaceAll('-','');
class Sheet {
  constructor(rows) { this.rows=rows; }
  getLastRow(){ return this.rows.length; }
  appendRow(row){ this.rows.push([...row]); }
  getRange(r,c,h=1,w=1) {
    const get=()=>this.rows.slice(r-1,r+h-1).map(row=>row.slice(c-1,c+w-1));
    const set=data=>{
      assert.equal(data.length,h);
      data.forEach((row,i)=>{
        assert.equal(row.length,w);
        row.forEach((v,j)=>{this.rows[r-1+i][c-1+j]=v;});
      });
    };
    return {getValues:get,getValue:()=>get()[0][0],setValues:set,setValue:x=>set([[x]])};
  }
}
function server() {
  const members=new Sheet([['nickname','key'],['다온',''],['여울',''],['소담','']]);
  const ledger=new Sheet([['record']]);
  const sheets = new Map([['Members',members],['Income',ledger]]);
  const db={
    getSheetByName:n=>sheets.get(n)||null,
    insertSheet:n=>{assert(!sheets.has(n));const sheet=new Sheet([]);sheets.set(n,sheet);return sheet;}
  };
  let held=false;
  const env=vm.createContext({
    PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'TEST'})},
    SpreadsheetApp:{
      openById:id=>{assert.equal(id,'TEST');return db;},
      flush:()=>{}
    },
    LockService:{getScriptLock:()=>({tryLock:()=>{assert(!held);held=true;return true;},releaseLock:()=>{held=false;}})},
    Utilities:{getUuid:randomUUID,base64Decode:data=>Array.from(Buffer.from(data,'base64'))},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})}
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,'Income.gs'),'utf8'),env);
  function dispatch(event) {
    const reply=env.incomeRequest_(event,dispatch);
    if(reply!==null) return reply;
    const p=JSON.parse(event.postData.contents);
    if(p.action!=='login') return null;
    assert.deepEqual(Object.keys(p).sort(),['action','nickname','pin']);
    return {getContent:()=>JSON.stringify({ok:p.pin==='0000',nickname:p.nickname})};
  }
  const post=payload=>dispatch({postData:{contents:JSON.stringify(payload)}});
  return {ledger,members,post,db};
}
if(require.main===module){
  {
    const s=server();
    const read=(nickname='다온')=>s.post({nickname,pin:'0000',action:'income_list'});
    const goal=(p={},nickname='다온')=>s.post({nickname,pin:'0000',action:'income_goal',
      month:'2026-12',won:1000000,rev:0,...p});
    assert.deepEqual(read().goals,{});
    assert.equal(s.db.getSheetByName('IncomeGoals'),null);
    assert.equal(goal({pin:'0001'}).code,'auth');
    assert.equal(goal({},'미승인').code,'member');
    for(const bad of [{month:'2026-00'},{month:'2026-1'},{month:'=A1'},{month:'2026-13'},
      {won:-1},{won:1.1},{won:'1'},{won:1e11},{rev:-1},{rev:null}]) {
      assert.equal(goal(bad).code,'input');
    }
    assert.equal(s.db.getSheetByName('IncomeGoals'),null);
    const first=goal({person:'ignored'});
    assert.deepEqual(first.goals,{'2026-12':{won:1000000,rev:1}});
    assert.equal(goal({won:1}).code,'conflict');
    assert.equal(goal({month:'2027-01',won:500000}).goals['2026-12'].won,1000000);
    assert.deepEqual(read('여울').goals,{});
    assert.deepEqual(read().classTotals,{});
    assert.equal(goal({won:13},'여울').ok,true);
    assert.equal(goal({won:0,rev:1}).goals['2026-12'].rev,2);
    assert.equal(goal({rev:1}).code,'conflict');
    assert.equal(read().goals['2026-12'].won,0);
    assert.equal(read('여울').goals['2026-12'].won,13);
    assert.equal(read().goals['2027-01'].won,500000);
    s.db.getSheetByName('IncomeGoals').rows[0][0]='wrong';
    assert.equal(goal().code,'setup');
    assert.equal(read().goalsUnavailable,true);
    assert.deepEqual(read().records,[]);
  }
  const {ledger,members,post}=server();
  const send=(p,nickname='다온')=>post({nickname,pin:'0000',...p});
  const list={action:'income_list'};
  assert.equal(send({action:'summary'}),null);
  assert.equal(send({...list,pin:'9999'}).code,'auth');
  assert.equal(send(list,'미승인').code,'member');
  assert.deepEqual(send(list).records,[]);
  const photo='data:image/jpeg;base64,'+Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(201002,100),Buffer.from([255,217])]).toString('base64');
  const a={action:'income_save',op:uuid(),id:uuid(),rev:0,shared:false,note:'=1+2',status:'예상',date:'2025-11-15',lines:[{source:'애드포스트',won:1000}],photo};
  for(const bad of [{date:'2025-02-30'},{date:'2099-01-01'},{shared:'false'},{status:'무효'},
    {photo:'https://example.invalid/a'},{photo:null,lines:[]},{lines:[{source:'=1+1',won:1}]},
    {lines:[...a.lines,...a.lines]},...[1.6,-1,0,'1',1e12].map(won=>({lines:[{source:'그외',won}]}))]){
    assert.equal(send({...a,...bad}).code,'input');
  }
  const first=send({...a,person:'ignored',name:'소담'}).records[0];
  assert(first.mine && first.hasPhoto && first.name==='다온');
  assert(!('photo' in first) && !('op' in first));
  assert.equal(send(a).records.length,1);
  assert(ledger.rows[1].every(v=>v.length<=44001 && !/^[=+@-]/.test(v)));
  const get={action:'income_photo',id:a.id,rev:1};
  assert.equal(send(get).photo,photo);
  assert.deepEqual(send(list,'여울').records,[]);
  // A private record is invisible to another member but joins the anonymous class total.
  assert.deepEqual(send(list,'여울').classTotals,{'2025-11':{'예상':1000,'확정':0,'입금':0,count:1}});
  assert.equal(send(get,'여울').code,'missing');
  const edit={...a,op:uuid(),rev:1,shared:true,status:'확정',photo:undefined};
  assert.equal(send(edit,'여울').code,'missing');
  assert.equal(send(edit).records[0].rev,2);
  assert.deepEqual(send(edit).classTotals,{'2025-11':{'예상':0,'확정':1000,'입금':0,count:1}});
  assert.equal(send({...edit,op:uuid()}).code,'conflict');
  const shared=send(list,'여울').records[0];
  assert(shared && !shared.mine && shared.shared && shared.status==='확정');
  assert.equal(send({...get,rev:2},'여울').photo,photo);
  const del={action:'income_delete',id:a.id,op:uuid(),rev:2};
  assert.equal(send(del,'여울').code,'missing');
  assert.equal(send({...edit,op:uuid(),rev:2,shared:false}).records[0].rev,3);
  assert.equal(send({...get,rev:2},'여울').code,'missing');
  assert.equal(send({...get,rev:3},'여울').code,'missing');
  const emptied=send({...edit,op:uuid(),rev:3,lines:[]});
  assert.equal(emptied.records[0].lines.length,0);
  assert.deepEqual(emptied.classTotals,{});
  assert.equal(send({...edit,op:uuid(),rev:4,photo:null}).records[0].hasPhoto,false);
  members.rows.splice(2,1);
  assert.equal(send(list,'여울').code,'member');
  const remove={...del,rev:5};
  assert.equal(send(remove).records.length,0);
  assert.equal(send(remove).records.length,0);
  assert.equal(send(a).code,'conflict');
  assert(ledger.rows[1].slice(1).every(x=>x===''));
  assert(!ledger.rows[1][0].includes('note'));

  // Anonymous class totals: private amounts are summed per month/status only.
  {
    const s=server();
    const send2=(p,nickname='다온')=>s.post({nickname,pin:'0000',...p});
    const save2=(nickname,shared,status,date,lines,photoArg)=>send2({action:'income_save',op:uuid(),id:uuid(),rev:0,
      shared,status,date,lines,note:'한마디',photo:photoArg},nickname);
    const priv=save2('다온',false,'예상','2025-11-03',[{source:'애드포스트',won:1200}]);
    assert.deepEqual(priv.classTotals,{'2025-11':{'예상':1200,'확정':0,'입금':0,count:1}});
    const other=send2({action:'income_list'},'여울');
    assert.deepEqual(other.records,[]);
    assert.deepEqual(other.classTotals,{'2025-11':{'예상':1200,'확정':0,'입금':0,count:1}});
    save2('여울',true,'확정','2025-11-10',[{source:'그외',won:300}]);
    save2('소담',true,'입금','2025-12-01',[{source:'애드포스트',won:500},{source:'그외',won:500}]);
    save2('소담',false,'입금','2025-12-02',[{source:'그외',won:100}]);
    const all=send2({action:'income_list'},'여울');
    assert.deepEqual(all.records.map(r=>r.name),['여울','소담']);
    assert.deepEqual(all.classTotals,{
      '2025-11':{'예상':1200,'확정':300,'입금':0,count:2},
      '2025-12':{'예상':0,'확정':0,'입금':1100,count:1}
    });
    // Photo-only records carry no amount, so they stay out of the totals.
    save2('여울',true,'확정','2025-12-05',[],photo);
    // A deleted record leaves the class totals as well.
    const row=all.records.find(r=>r.mine);
    send2({action:'income_delete',id:row.id,rev:row.rev,op:uuid()},'여울');
    // A member removed from the roster is excluded from everyone's totals.
    s.members.rows.splice(3,1);
    assert.deepEqual(send2({action:'income_list'},'여울').classTotals,{
      '2025-11':{'예상':1200,'확정':0,'입금':0,count:1}
    });
  }
  // v30: 기본 4종 분류(애드포스트/여행 CPA/브랜드 커넥트/그외)가 저장·조회되고, 같은 기록의 중복 분류는 거부한다.
  {
    const s=server();
    const send3=(p,nickname='다온')=>s.post({nickname,pin:'0000',...p});
    const save3=(lines)=>send3({action:'income_save',op:uuid(),id:uuid(),rev:0,shared:true,
      status:'확정',date:'2025-11-20',note:'',lines});
    const kinds=['애드포스트','여행 CPA','브랜드 커넥트','그외'];
    for(const [i,source] of kinds.entries()){
      const r=save3([{source,won:1000*(i+1)}]);
      assert.equal(r.ok,true);
      assert.equal(r.records.filter(x=>x.mine).length,i+1);
      assert.equal(r.records.find(x=>x.rev===1&&x.lines[0].source===source).lines[0].source,source);
    }
    // 기본 4종을 한 기록에 함께 담을 수 있고, 같은 분류가 겹치면 거부한다(v32에서 줄 수 한도는 12줄로 확장).
    assert.equal(save3(kinds.map((source,i)=>({source,won:100+i}))).ok,true);
    assert.equal(save3([...kinds.map((source,i)=>({source,won:100+i})),{source:'그외',won:1}]).code,'input');
    assert.equal(save3([{source:'애드포스트',won:1},{source:'애드포스트',won:2}]).code,'input');
    // v30에서는 기본 4종 외의 이름을 거부했지만 v32부터는 사용자 커스텀 이름으로 허용한다(아래 v32 블록에서 검증).
  }
  // v32: 기본 4종 유지 + 사용자가 직접 추가한 플랫폼 이름(1~20자) 허용, 한 기록 12줄까지.
  {
    const s=server();
    const send4=(p,nickname='다온')=>s.post({nickname,pin:'0000',...p});
    const save4=(lines,nickname='다온')=>send4({action:'income_save',op:uuid(),id:uuid(),rev:0,shared:true,
      status:'확정',date:'2025-11-21',note:'',lines},nickname);
    // 커스텀 이름도 본인 이름 그대로 저장·조회되고 반 전체 합계에도 포함된다.
    const custom=save4([{source:'쿠팡 파트너스',won:2500},{source:'애드포스트',won:1000}]);
    assert.equal(custom.ok,true);
    assert.deepEqual(custom.records.find(x=>x.mine).lines,
      [{source:'쿠팡 파트너스',won:2500},{source:'애드포스트',won:1000}]);
    assert.deepEqual(custom.classTotals,{'2025-11':{'예상':0,'확정':3500,'입금':0,count:1}});
    // 공유된 기록은 다른 회원에게도 커스텀 이름 그대로 보인다.
    assert.equal(send4({action:'income_list'},'여울').records[0].lines[0].source,'쿠팡 파트너스');
    assert.deepEqual(send4({action:'income_list'},'여울').classTotals,{'2025-11':{'예상':0,'확정':3500,'입금':0,count:1}});
    // 앞뒤 공백은 정리해 저장하고, 정리 후 같은 이름은 중복으로 거부한다.
    const spaced=save4([{source:'  인스타 협찬  ',won:100}]);
    assert.equal(spaced.ok,true);
    assert.equal(spaced.records.find(x=>x.mine&&x.lines.length===1&&x.lines[0].won===100).lines[0].source,'인스타 협찬');
    assert.equal(save4([{source:'쿠팡 파트너스',won:1},{source:' 쿠팡 파트너스 ',won:2}]).code,'input');
    assert.equal(save4([{source:'그외',won:1},{source:'그외 ',won:2}]).code,'input');
    // 이름은 20자까지 허용하고 21자부터 거부한다.
    assert.equal(save4([{source:'가'.repeat(20),won:10}]).ok,true);
    assert.equal(save4([{source:'가'.repeat(21),won:10}]).code,'input');
    // 빈 이름·제어문자·개행·탭·수식 시작 문자(= + - @)·문자열이 아닌 값은 거부한다.
    for(const source of ['','   ','=1+1','+SUM(A1)','-1','@cmd','a\nb','a\tb','a\u0000b','a\u007fb',123,null,{}])
      assert.equal(save4([{source,won:100}]).code,'input',JSON.stringify(source));
    // 예전 세부 플랫폼 이름도 이제는 사용자 커스텀 이름으로 저장된다.
    for(const source of ['세시간전 스튜디오','쇼핑 커넥트','마이리얼트립','여행 커넥트','원고료','기타'])
      assert.equal(save4([{source,won:1000}]).ok,true,source);
    // 한 기록에 12줄까지(기본 4종 + 커스텀 8종), 13줄은 거부한다.
    const twelve=[...['애드포스트','여행 CPA','브랜드 커넥트','그외'],
      ...Array.from({length:8},(_,i)=>'커스텀'+(i+1))].map((source,i)=>({source,won:100+i}));
    assert.equal(twelve.length,12);
    const full=save4(twelve);
    assert.equal(full.ok,true);
    assert.equal(full.records.find(x=>x.mine&&x.lines.length===12).lines.length,12);
    assert.equal(save4([...twelve,{source:'커스텀9',won:1}]).code,'input');
    assert.equal(save4([...twelve.slice(0,11),{source:'애드포스트',won:1}]).code,'input');
    assert.equal(save4([...twelve.slice(0,11),{source:'=cmd',won:1}]).code,'input');
  }
  console.log('Income server tests passed');
}
module.exports={server,uuid};
