// node server/ocr.test.cjs — synthetic OCR fragments only, no CDN, photos or member data.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const env = {window:{}};
vm.runInNewContext(fs.readFileSync(process.argv[2] || path.join(__dirname,'../hanok/income.js'),'utf8'),env);
const parse = env.window.IncomeBook.classify;
const rows = [
  ['네이버 애드포스트\n수익 리포트\n2026.12.01 ~ 2026.12.30\n오늘의 수입\n16,021원\n전일 대비\n+8.2%\n클릭 수 12,324회','애드포스트',16021],
  ['NAVER AdPost\n이번 달 총 수입\n₩ 9,020','애드포스트',9020],
  ['애 드 포 스 트 수 입 １１， ３５０ 원','애드포스트',11350],
  ['세시간전 스튜디오\n2026-12-10\n주문금액\n2,600,000원\n예상 수익\n72,856원','여행 CPA',72856],
  ['3 hours ahead Studio\n주문 금액 2,300,000원 예상 수익 5,420원','여행 CPA',5420],
  ['3시간전 스튜디오\n확정 수익 58000원','여행 CPA',58000],
  ['여기어때 파트너스\n예약 금액\n950,000원\n확정 수수료\n19,800원\n클릭 수 8,909회','여행 CPA',19800],
  ['여기어때 파트너스\n수익 리포트\n2026.12.01 ~ 2026.12.30\n예약 금액\n950,000원\n확정 수수\n19,800원','여행 CPA',19800],
  ['Yeogi Eottae\n판매액 110,000원\n예상 수수료 6,200원','여행 CPA',6200],
  ['브랜드 커넥트\n총 주문금액\n1,128,000원\n정산 예정 금액\n93,700원','브랜드 커넥트',93700],
  ['Brand Connect\n리포트\n수수료율 6%\n커미션 ￦1.000','브랜드 커넥트',1000],
  ['세시간전 6,500원\n마이리얼트립 9,500원\n여기어때 5,000원\n합계 21,000원','여행 CPA',21000],
  ['애드포스트 16,021원\n애드포스트\n총 수입 16,021원','애드포스트',16021],
  ['쿠팡파트너스 2,510원','그외',2510],
  ['원고료 200,000원','그외',200000]
];
for (const [text,name,won] of rows) {
  const parsed = parse(text);
  assert.equal(parsed.ambiguous,false,text);
  assert.equal(parsed.items.length,1,text);
  assert.equal(parsed.items[0].source,name,text);
  assert.equal(parsed.total,won,text);
}
const mixed=parse('수익 결산\n총 집계 수익\n약 102,000원\n애드포스트 12,000원\n세시간전 스튜디오 23,000원\n쇼핑 커넥트 30,000원\n마이리얼트립 26,000원\n여행 커넥트 11,000원\nCPA 88.2% · 90,000원 애드포스트 11.8%');
assert.equal(mixed.total,102000);
assert.equal(mixed.items.length,3);
assert.equal(mixed.items[1].won,60000);
const ignore = [
  '여기어때 예약 금액 9,000,000원', '브랜드 커넥트\n결제액\n5,000,000원', '세시간전\n주문 수 2,440건',
  '세시간전 수수료율 25.1%', '애드포스트 12,450회','애드포스트 2026.12.31', '애드포스트 20261231',
  '쿠팡파트너스 -22,000원','여기어때 ₩0','세시간전 3,400,0502원','여기어때 12,47원','브랜드 커넥트 23.01원',
  '브랜드 커넥트 23,44,001원','애드포스트 1,1931,889원','애드포스트 2026년 12월 31일','애드포스트 123만원',
  '여기어때\n쿠폰 5,000원','세시간전\n클릭수 20,000','여기어때\n할인 19,000원','세시간전 $43,212',
  'knowledge 56,400원','3시간 전 2,700원','월 예상 수익 45,000원',''
];
for (const text of ignore) assert.equal(parse(text).total,0,text);
const checkManually = ['세시간전\n예상 수익 9,000원\n확정 수익 6,500원','애드포스트 20,000원 40,000원','여기어때 1 500원'];
for (const text of checkManually) assert.equal(parse(text).ambiguous,true,text);
console.log('OCR parser checks passed:',rows.length+1+ignore.length+checkManually.length);
