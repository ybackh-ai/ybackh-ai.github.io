/*
 * 쓸데있는 계산기 — 공식 통계 표를 쓰는 계산(순수 함수, 브라우저·Node 공용). 통계 값은 fun-data.js(docs/67_fun/*.json에서 생성)가 단일 출처.
 * 근거·조회일: docs/67_fun/cpi_근거.md, income_assets_근거.md, stocks_housing_근거.md. 브라우저에서는 fun-data.js 뒤에 로드.
 */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var D = node ? require('./fun-data.js') : root.FunData;
  var VERSION = '2026-12-04';
  var MAN = 10000;
  var CPI = D.cpi, LATEST = CPI.latest, FIRST = Math.min.apply(null, Object.keys(CPI.total).map(Number));
  function blank(v) { return v === undefined || v === null || v === ''; }
  function r1(x) { return Math.round(x * 10) / 10; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function reader(errors) {
    return function (v, label, opt) {
      opt = opt || {};
      if (blank(v)) { if (opt.optional) return opt.def !== undefined ? opt.def : 0; errors.push(label + '을(를) 입력해 주세요.'); return 0; }
      var x = Number(String(v).replace(/,/g, ''));
      if (!isFinite(x) || (!opt.neg && x < 0) || (opt.positive && x <= 0)) { errors.push(label + '은(는) ' + (opt.positive ? '0보다 큰' : '0 이상의') + ' 숫자로 입력해 주세요.'); return 0; }
      return x;
    };
  }
  function base() { return { version: VERSION, status: null, errors: [], notes: [], basis: [] }; }
  function bad(r) { if (r.errors.length) { r.status = 'INVALID'; return true; } return false; }
  function yearOf(v, errors, first, last, label) {
    var y = Math.floor(Number(v));
    if (blank(v) || !isFinite(y) || y < first || y > last) { errors.push((label || '연도') + '는 ' + first + '~' + last + '년 사이로 입력해 주세요.'); return 0; }
    return y;
  }
  var CPI_SRC = '국가데이터처(옛 통계청) 「소비자물가조사」 소비자물가지수(2020=100, KOSIS)';

  // 그 시절 돈, 지금 얼마 — year(1965~), amount 원 → 소비자물가지수 총지수 비율
  function moneyThenNow(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var y = yearOf(input.year, r.errors, FIRST, LATEST);
    var amount = num(input.amount, '그때 금액', { positive: true });
    if (bad(r)) return r;
    r.year = y; r.latest = LATEST;
    r.multiple = r2(CPI.total[LATEST] / CPI.total[y]);
    r.now = Math.round(amount * CPI.total[LATEST] / CPI.total[y]);
    r.minWageThen = D.minwage[y] || null;
    r.minWageNow = D.minwage[2026];
    r.hoursThen = r.minWageThen ? r1(amount / r.minWageThen) : null;
    r.status = 'OK';
    r.basis.push(CPI_SRC + ' 총지수 연평균: ' + y + '년 ' + CPI.total[y] + ', ' + LATEST + '년 ' + CPI.total[LATEST] + '. 지금 가치 = 그때 금액 × (' + LATEST + '년 지수 ÷ ' + y + '년 지수).');
    r.notes.push(LATEST + '년 연평균 물가 기준입니다. 물가지수는 여러 품목의 평균이라 집값이나 특정 물건값의 변화와는 다를 수 있습니다. 총지수는 1965년부터 있습니다.');
    if (r.minWageThen) r.basis.push('최저임금위원회 연도별 최저임금: ' + y + '년 시간급 ' + r.minWageThen + '원, 2026년 ' + r.minWageNow + '원.');
    return r;
  }

  // 그때 짜장면값으로 지금 뭘 살까 — year, amount 원, item(실제 가격이 확인된 품목)
  function priceThenNow(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var it = CPI.items[input.item || '짜장면'];
    if (!it || !it.price) { r.errors.push('품목을 골라 주세요.'); r.status = 'INVALID'; return r; }
    var first = Math.min.apply(null, Object.keys(it.index).map(Number));
    var y = yearOf(input.year, r.errors, first, LATEST);
    var amount = num(input.amount, '그때 금액', { positive: true });
    if (bad(r)) return r;
    r.item = input.item || '짜장면'; r.year = y; r.unit = it.price.unit; r.asof = it.price.asof;
    r.priceNow = it.price.won;
    r.priceThen = Math.round(it.price.won * it.index[y] / it.index[LATEST]);
    r.countThen = r1(amount / (it.price.won * it.index[y] / it.index[LATEST]));
    r.countNow = r1(amount / it.price.won);
    r.itemMultiple = r2(it.index[LATEST] / it.index[y]);
    r.cpiMultiple = r2(CPI.total[LATEST] / CPI.total[y]);
    r.needNow = Math.round(amount * it.index[LATEST] / it.index[y]);
    r.status = 'OK';
    r.basis.push(CPI_SRC + ' 품목별 지수 「' + r.item + '」: ' + y + '년 ' + it.index[y] + ', ' + LATEST + '년 ' + it.index[LATEST] + '. 지금 가격 ' + it.price.won.toLocaleString('ko-KR') + '원(' + it.price.unit + ', ' + it.price.asof + ' 기준, ' + (r.item === '휘발유' ? '한국석유공사 오피넷' : '한국소비자원 참가격 서울 평균') + ').');
    r.notes.push('그때 가격은 지금 가격에 품목 지수 비율을 곱한 추정값입니다. 실제 그해 가게 가격과 다를 수 있고, 지금 가격의 기준 시점과 지수의 기준 연도(' + LATEST + '년 평균)가 달라 몇 % 차이가 날 수 있습니다.');
    return r;
  }

  // 내가 태어난 해 물가 — year → 그해 대비 물가·품목·최저임금
  function birthYearPrices(input) {
    input = input || {};
    var r = base();
    var y = yearOf(input.year, r.errors, FIRST, LATEST, '태어난 해');
    if (bad(r)) return r;
    r.year = y; r.latest = LATEST;
    r.multiple = r2(CPI.total[LATEST] / CPI.total[y]);
    r.worth = Math.round(10000 * CPI.total[y] / CPI.total[LATEST]); // 지금 1만원이 그해 돈으로
    r.items = Object.keys(CPI.items).filter(function (k) { return CPI.items[k].index[y] !== undefined; }).map(function (k) {
      var it = CPI.items[k];
      return { name: k, multiple: r2(it.index[LATEST] / it.index[y]), priceNow: it.price ? it.price.won : null, priceThen: it.price ? Math.round(it.price.won * it.index[y] / it.index[LATEST]) : null };
    }).sort(function (a, b) { return b.multiple - a.multiple; });
    r.itemCount = r.items.length;
    r.topItem = r.items.length ? r.items[0].name : null;
    r.minWageThen = D.minwage[y] || null;
    r.minWageNow = D.minwage[2026];
    r.minWageMultiple = r.minWageThen ? r1(r.minWageNow / r.minWageThen) : null;
    r.status = 'OK';
    r.basis.push(CPI_SRC + ' 총지수(' + y + '년 ' + CPI.total[y] + ', ' + LATEST + '년 ' + CPI.total[LATEST] + ')와 품목별 지수. 품목별 지수는 1975년부터 있고 품목마다 시작 연도가 다릅니다.');
    if (r.minWageThen) r.basis.push('최저임금위원회 연도별 최저임금(시간급): ' + y + '년 ' + r.minWageThen + '원, 2026년 ' + r.minWageNow + '원. 최저임금 제도는 1988년에 시작했습니다.');
    r.notes.push('품목별 "몇 배"는 지수의 비율입니다. 그때 가격은 지금 가격이 확인된 품목만 지수 비율로 추정한 값입니다.');
    return r;
  }

  // 점 목록 [[x, p]]에서 x의 누적 % 선형 보간
  function interp(points, x) {
    if (x <= points[0][0]) return points[0][1];
    for (var i = 1; i < points.length; i++) {
      if (x <= points[i][0]) { var a = points[i - 1], b = points[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    }
    return points[points.length - 1][1];
  }

  // 내 연봉은 상위 몇 %(베타) — salary 만원(총급여) → 국세청 백분위 구간 평균으로 추정
  function salaryRank(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var s = num(input.salary, '연봉(총급여)', { positive: true });
    if (bad(r)) return r;
    var S = D.salary, prev = 0;
    // 구간 (prev, end]의 평균 총급여를 구간 가운데 지점의 값으로 보고 보간
    var pts = S.bands.map(function (b) { var mid = (prev + b[0]) / 2; prev = b[0]; return [mid, b[1]]; });
    var top;
    if (s >= pts[0][1]) top = pts[0][0];
    else if (s <= pts[pts.length - 1][1]) top = pts[pts.length - 1][0];
    else for (var i = 1; i < pts.length; i++) {
      if (s >= pts[i][1]) { var a = pts[i - 1], b = pts[i]; top = a[0] + (b[0] - a[0]) * (a[1] - s) / (a[1] - b[1]); break; }
    }
    r.topPct = top < 1 ? r2(top) : r1(top);
    r.withinTop = s >= pts[0][1];
    r.rankOf100 = Math.max(1, Math.round(top));
    r.mean = Math.round(S.mean * MAN);
    r.vsMeanPct = r1(s / S.mean * 100);
    r.medianLow = Math.round(S.medianRange[0] * MAN); r.medianHigh = Math.round(S.medianRange[1] * MAN);
    r.aboveMedian = s >= S.medianRange[1] ? true : s <= S.medianRange[0] ? false : null;
    r.year = S.year; r.count = S.count;
    r.status = 'OK';
    r.basis.push('국세청 「근로소득 백분위(천분위) 자료」 ' + S.year + '년 귀속 연말정산 신고 근로자 ' + S.count.toLocaleString('ko-KR') + '명의 구간별 1인당 평균 총급여(공공데이터포털). 평균 총급여 ' + S.mean.toLocaleString('ko-KR') + '만원.');
    r.notes.push('국세청은 구간의 경계값이 아니라 구간별 합계만 공개합니다. 그래서 구간 평균을 그 구간 가운데 값으로 보고 사이를 이어 추정했습니다. 실제 순위와 1%포인트 안팎 차이가 날 수 있습니다.');
    r.notes.push('총급여는 비과세 소득을 뺀 연간 급여입니다. 연말정산을 한 근로자 기준이라 사업소득자와 소득이 없는 사람은 들어 있지 않고, 한 해 중 일부만 일한 사람이 포함되어 낮은 구간이 넓습니다.');
    return r;
  }

  // 내 자산은 상위 몇 %(베타) — net 만원(가구 순자산, 음수 가능) → 가계금융복지조사 경계값·구간 분포 보간
  function assetRank(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var net = num(input.net, '가구 순자산', { neg: true });
    if (bad(r)) return r;
    var A = D.assets, pts = [], cum = 0;
    A.brackets.forEach(function (b) { cum += b[2]; if (b[1] !== null) pts.push([b[1], Math.round(cum * 10) / 10]); });
    A.deciles.forEach(function (d) { pts.push([d[1], d[0] * 10]); });
    pts.sort(function (a, b) { return a[0] - b[0]; });
    var p90 = A.deciles[A.deciles.length - 1][1];
    r.top10 = net >= p90;
    var below = interp(pts, net);
    r.bottomPct = r.top10 ? null : r1(below);
    r.topPct = r.top10 ? 10 : r1(100 - below);
    r.mean = A.mean * MAN; r.median = A.median * MAN;
    r.vsMedianPct = A.median ? r1(net / A.median * 100) : null;
    r.aboveMean = net >= A.mean;
    r.survey = A.survey;
    r.status = 'OK';
    r.basis.push('국가데이터처·한국은행·금융감독원 「' + A.survey + '년 가계금융복지조사」(' + A.asof + ' 기준): 가구 순자산 평균 ' + A.mean.toLocaleString('ko-KR') + '만원, 중앙값 ' + A.median.toLocaleString('ko-KR') + '만원, 순자산 경계값(하위 10%~90% 지점)과 순자산 구간별 가구 비율.');
    r.notes.push('개인이 아니라 가구 기준이며, 순자산 = 자산(부동산은 시가, 전월세 보증금 포함) − 부채입니다. 공표된 경계값 사이를 직선으로 이어 추정했고, 상위 10% 안쪽(약 11억원 이상)은 세부 경계가 공표되지 않아 "상위 10% 이내"로만 표시합니다.');
    r.notes.push('표본 조사라 고액 자산 가구가 덜 잡힐 수 있습니다. 1인 가구와 4인 가구를 같은 줄에 세운 순위라는 점도 감안하세요.');
    return r;
  }

  // 내 나이 평균 연봉·평균 자산 — age 세, salary 만원(선택), net 만원(선택)
  function ageAverage(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var age = Math.floor(num(input.age, '나이', { positive: true }));
    var salary = num(input.salary, '내 연봉', { optional: true });
    var net = blank(input.net) ? null : num(input.net, '우리 집 순자산', { neg: true });
    if (!r.errors.length && age > 110) r.errors.push('나이를 다시 확인해 주세요.');
    if (bad(r)) return r;
    var wk = age <= 19 ? '19세 이하' : age >= 70 ? '70세 이상' : (Math.floor(age / 5) * 5) + '~' + (Math.floor(age / 5) * 5 + 4) + '세';
    var hk = age <= 29 ? '29세 이하' : age >= 60 ? '60세 이상' : (Math.floor(age / 10) * 10) + '~' + (Math.floor(age / 10) * 10 + 9) + '세';
    var w = D.wage.age5[wk], h = D.assets.age[hk];
    r.wageBand = wk; r.houseBand = hk;
    r.wageMean = w.mean * MAN; r.wageMedian = w.median * MAN;          // 월, 세전
    r.wageMeanYear = w.mean * 12 * MAN; r.wageMedianYear = w.median * 12 * MAN;
    r.allMean = D.wage.all.mean * MAN; r.allMedian = D.wage.all.median * MAN;
    r.asset = h.asset * MAN; r.debt = h.debt * MAN; r.net = h.net * MAN; r.netMedian = h.net_median * MAN; r.income = h.income * MAN;
    r.salaryVsMedianPct = salary > 0 ? r1(salary / (w.median * 12) * 100) : null;
    r.netVsMedianPct = net !== null && h.net_median ? r1(net / h.net_median * 100) : null;
    r.status = 'OK';
    r.basis.push('국가데이터처 「2024년 임금근로일자리 소득(보수) 결과」: ' + wk + ' 월 평균소득 ' + w.mean + '만원, 중위소득 ' + w.median + '만원(세전, 2024년 12월 기준. 전체 평균 ' + D.wage.all.mean + '만원, 중위 ' + D.wage.all.median + '만원).');
    r.basis.push('「' + D.assets.survey + '년 가계금융복지조사」 가구주 ' + hk + ' 가구 평균: 자산 ' + h.asset.toLocaleString('ko-KR') + '만원, 부채 ' + h.debt.toLocaleString('ko-KR') + '만원, 순자산 ' + h.net.toLocaleString('ko-KR') + '만원(중앙값 ' + h.net_median.toLocaleString('ko-KR') + '만원), 가구소득 ' + h.income.toLocaleString('ko-KR') + '만원.');
    r.notes.push('임금은 일자리 기준 월 보수(세전)라 연봉은 12를 곱한 어림값입니다. 자산은 개인이 아니라 가구주 나이로 묶은 가구 기준입니다. 평균은 소수의 높은 값에 끌려 올라가므로 중위·중앙값과 함께 보세요.');
    return r;
  }

  // 그때 그 주식 샀다면 — stock, year, amount 만원 → 연말 종가(분할·무상증자 반영, 배당 제외) 비율
  function stockThen(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var S = D.stocks && D.stocks.items[input.stock];
    if (!S) { r.errors.push('종목을 골라 주세요.'); r.status = 'INVALID'; return r; }
    var years = Object.keys(S.yearend).map(Number);
    var y = yearOf(input.year, r.errors, Math.min.apply(null, years), Math.max.apply(null, years), '산 해');
    var amount = num(input.amount, '산 금액', { positive: true });
    if (!r.errors.length && !S.yearend[y]) r.errors.push(y + '년 연말 주가 자료가 없습니다.');
    if (bad(r)) return r;
    r.stock = input.stock; r.year = y;
    r.buyPrice = S.yearend[y]; r.nowPrice = S.latest.close; r.nowDate = S.latest.date;
    r.multiple = r2(r.nowPrice / r.buyPrice);
    r.now = Math.round(amount * MAN * r.nowPrice / r.buyPrice);
    r.gain = r.now - Math.round(amount * MAN);
    var span = Number(String(S.latest.date).slice(0, 4)) + (Number(String(S.latest.date).slice(5, 7)) - 12) / 12 - y;
    r.annualPct = span > 0 ? r1((Math.pow(r.nowPrice / r.buyPrice, 1 / span) - 1) * 100) : null;
    r.cpiNow = CPI.total[y] ? Math.round(amount * MAN * CPI.total[LATEST] / CPI.total[y]) : null;
    r.status = 'OK';
    r.basis.push(r.stock + ' ' + y + '년 마지막 거래일 종가 ' + r.buyPrice.toLocaleString('ko-KR') + '원(액면분할·무상증자를 반영한 수정주가), ' + r.nowDate + ' 종가 ' + r.nowPrice.toLocaleString('ko-KR') + '원. 출처와 교차 확인은 사이트 「기준일·변경 이력」에 적었습니다.');
    r.notes.push('그해 마지막 거래일 종가에 사서 지금까지 가지고 있었다고 가정한 값입니다. 배당금, 거래 수수료와 세금, 유상증자 참여는 반영하지 않았습니다.');
    r.notes.push('지난 주가를 보여 주는 계산이며 앞으로의 수익을 뜻하지 않습니다. 특정 종목의 매수나 매도를 권하는 내용이 아닙니다.');
    return r;
  }

  // 그때 그 집 샀다면(베타) — region 서울|전국, year(2003~), price 만원 → 한국부동산원 아파트 매매가격지수 비율
  function houseThen(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var H = D.housing && D.housing.index[input.region === '전국' ? '전국' : '서울'];
    if (!H) { r.errors.push('지역을 골라 주세요.'); r.status = 'INVALID'; return r; }
    var keys = Object.keys(H), latestKey = keys.filter(function (k) { return k.indexOf('-') > 0; })[0] || String(Math.max.apply(null, keys.map(Number)));
    var years = keys.filter(function (k) { return k.indexOf('-') < 0; }).map(Number);
    var y = yearOf(input.year, r.errors, Math.min.apply(null, years), Math.max.apply(null, years), '산 해');
    var price = num(input.price, '그때 집값', { positive: true });
    if (bad(r)) return r;
    r.region = input.region === '전국' ? '전국' : '서울'; r.year = y; r.latestKey = latestKey;
    r.multiple = r2(H[latestKey] / H[y]);
    r.now = Math.round(price * H[latestKey] / H[y] * MAN);
    r.gain = r.now - Math.round(price * MAN);
    r.cpiNow = CPI.total[y] ? Math.round(price * MAN * CPI.total[LATEST] / CPI.total[y]) : null;
    r.status = 'OK';
    r.basis.push('한국부동산원 「전국주택가격동향조사」 ' + r.region + ' 아파트 매매가격지수(R-ONE): ' + y + '년 12월 ' + H[y] + ', ' + latestKey + ' ' + H[latestKey] + '. 지금 추정 가격 = 그때 집값 × 지수 비율.');
    r.notes.push(r.region + ' 아파트 전체의 평균적인 가격 변화를 그 집에 그대로 적용한 값입니다. 단지·평형·연식에 따라 실제 시세는 크게 다를 수 있으니 실거래가를 함께 확인하세요.');
    r.notes.push('지수는 2003년 12월부터 있고 표본이 바뀔 때마다 이어 붙인 값입니다. 취득세·중개보수·대출 이자·보유세·양도세는 반영하지 않았습니다.');
    return r;
  }

  var api = { moneyThenNow: moneyThenNow, priceThenNow: priceThenNow, birthYearPrices: birthYearPrices, salaryRank: salaryRank, assetRank: assetRank, ageAverage: ageAverage, stockThen: stockThen, houseThen: houseThen, DATA: D, VERSION: VERSION };
  if (node) module.exports = api;
  else root.FunStatRules = api;
})(this);
