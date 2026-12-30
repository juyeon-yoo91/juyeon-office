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

// v32: 네이버 애드포스트 앱 '일별 예상수익' 화면. '애드포스트' 글자 없이 탭 이름과 날짜·금액 행만으로 인식한다.
const dailyAll = ['예상수익   광고 노출수   수익 기여 콘텐츠','2026. 12. 29.',
  '12. 28. (월) ₩329','12. 27. (일) ₩252','12. 26. (토) ₩0','12. 25. (금) ₩3',
  '12. 24. (목) ₩1','12. 23. (수) ₩3','12. 22. (화) ₩82','12. 21. (월) ₩711',
  '12. 20. (일) ₩78','12. 19. (토) ₩1,109','12. 18. (금) ₩242','12. 17. (목) ₩4',
  '12. 16. (수) ₩571'].join('\n');
{
  const r = parse(dailyAll);
  assert.equal(r.ambiguous,false);
  assert.equal(r.total,3385);
  assert.equal(r.items.length,1);
  assert.equal(r.items[0].source,'애드포스트');
  assert.equal(r.items[0].won,3385);
  assert.equal(r.daily.count,13);
  assert.equal(r.daily.missing,0);
  assert.match(r.note,/네이버 애드포스트 일별 13일치 합산 감지/);
  assert.match(r.note,/12\.16~12\.28/);
  assert.match(r.note,/가려진 금액이 있으면 확인해 주세요/);
  // 12.16(가려진 마지막 행)을 뺀 12일치 합은 2,814원.
  const r12 = parse(dailyAll.split('\n').slice(0,-1).join('\n'));
  assert.equal(r12.total,2814);
  assert.equal(r12.daily.count,12);
  assert.equal(r12.daily.missing,0);
}
// 실제 IMG_8354 스샷을 tesseract.js(kor+eng, PSM 4)로 읽은 두 결과.
// 1차(1400px): 탭이 '광고노출수 수익기여콘텐츠'로 붙고 요일이 (2)처럼 오인되고 W/w/\ 로 읽힌다.
const dailyOcr1 = ['8:14                                             all 5G (','<                    2026.12.29. 더',
  '   광고노출수 수익기여콘텐츠','12. 28.(월)                                               \\329',
  '12. 27. (2)                                                  W252','12. 26. (=)                                WO',
  '12. 25. (2)                                \\3','12. 24. (8)                                wi',
  '12. 23. (4)                                \\3','12. 22.(화)                                                   \\82',
  '12. 21. (월)                                                wri','12. 20. (2)                               \\78',
  '12.19.[토)                                                 \\1109','12.18. (2)                                                  W242',
  '12.17. (2)                                wa','12. 16. (4)                        a i','<       Se   21   ×'].join('\n');
// 2차(2800px, 고해상도): 요일이 대부분 읽히고 금액이 정확해진다. 12.16은 떠 있는 ↑ 버튼에 가려 'a'로만 읽힌다.
const dailyOcr2 = ['8:14                             al 5G (','<                      2026.12. 29. 더',
  '     광고 노출수        수익 기여 콘텐츠','12. 28. (월)                                                     \\329',
  '12. 27. (일                                                   W252','12. 26. (=)                                                  \\0',
  '12. 25. (금)                                                  \\3','12. 24. (목)                                                  \\1',
  '12. 23. (수)                                                  WS','12. 22. (St)                                                   W82',
  '12. 21. (월)                                                   W711','12. 20. (2)                                                 W78',
  '12. 19. (=)                                                 1,109','12. 18. (2)                                                  W242',
  '12. 17. (3)                                                   WA','12. 16. (수)                                                a',
  '<       C   때   x'].join('\n');
{
  const r1 = parse(dailyOcr1);
  assert.equal(r1.ambiguous,false);
  assert.equal(r1.items[0].source,'애드포스트');
  assert.equal(r1.daily.count,12);
  assert.equal(r1.daily.missing,1);
  assert.match(r1.note,/12일치/);
  const r2 = parse(dailyOcr2);
  assert.equal(r2.ambiguous,false);
  assert.equal(r2.total,2814);
  assert.equal(r2.items[0].won,2814);
  assert.equal(r2.daily.count,12);
  assert.equal(r2.daily.missing,1);
  assert.match(r2.note,/네이버 애드포스트 일별 12일치 합산 감지 \(12\.17~12\.28\)/);
  assert.match(r2.note,/가려진 금액 1건/);
  // 2차(고해상도) 결과가 1차보다 정확하므로 화면은 더 많은 행/같은 행 수면 2차를 고른다.
  assert.ok(r2.daily.score >= r1.daily.score);
  assert.equal(r2.total > r1.total,true);
}
// 다른 화폐 기호 오인식(W/#/\\)과 예상수익 탭만 있는 경우, 날짜와 금액이 붙은 경우도 읽는다.
{
  const r = parse('광고 노출수\n12.28 W329\n12.27 #252\n12.26 \\0');
  assert.equal(r.total,581);
  assert.equal(r.items[0].source,'애드포스트');
  assert.equal(r.daily.count,3);
  const only = parse('예상수익\n12. 28. (월) ₩329\n12. 27. (일) ₩252');
  assert.equal(only.total,581);
  // 탭 글자가 없거나 날짜 행이 1개뿐이면 이 화면으로 보지 않는다.
  assert.equal(parse('12. 28. (월) ₩329\n12. 27. (일) ₩252').daily,undefined);
  assert.equal(parse('예상수익\n12. 28. (월) ₩329').daily,undefined);
  // 기존 결산 스샷(IMG_8335)에는 이 탭 글자·날짜 행이 없으므로 일별 판독기가 끼어들지 않는다.
  const settle = parse('2026년 10~12월 블로그 수익 결산\n총 집계 수익\n약 2,423,106원\n애드포스트 1,191,968원\n세시간전 스튜디오 412,761원\n쇼핑 커넥트 363,000원\n마이리얼트립 326,377원\n여행 커넥트 129,000원\n12.30 기준');
  assert.equal(settle.daily,undefined);
  assert.equal(settle.total,2423106);
}
console.log('OCR parser checks passed:',rows.length+1+ignore.length+checkManually.length+5);
