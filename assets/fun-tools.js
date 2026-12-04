/* 쓸데있는 계산기 (회계 밖 생활 계산) 30종의 입력 폼·결과 화면 설정. 계산은 fun-rules.js·fun-stat-rules.js, 그리는 일은 tool-engine.js (2026-12-04, docs/67) */
(function () {
  'use strict';
  var E = window.ToolEngine, n = E.n, won = E.won, table = E.table, grid = E.grid;
  function F() { return window.FunRules; }
  function S() { return window.FunStatRules; }
  var FUN = '재미로 보는 참고용 계산입니다. 입력한 값과 가정에 따라 달라지며 법률·세무·투자 자문을 대신하지 않습니다.';
  var CONSULT = { topic: 'etc', label: '세금·회계 상담 신청', disclaimer: FUN };
  // 1,373,000,000 → 13억 7,300만원 (만원 미만은 버리지 않고 1억 미만은 원 단위 그대로)
  function kor(x) {
    x = Math.round(x);
    if (Math.abs(x) < 100000000) return won(x);
    var neg = x < 0 ? '−' : ''; x = Math.abs(x);
    var eok = Math.floor(x / 100000000), man = Math.round((x % 100000000) / 10000);
    if (man === 10000) { eok++; man = 0; }
    return neg + n(eok, 0) + '억' + (man ? ' ' + n(man, 0) + '만' : '') + '원';
  }
  function out(r, o) { for (var k in CONSULT) if (o[k] === undefined) o[k] = CONSULT[k]; o.r = r; return o; }
  function ym(months) { var y = Math.floor(months / 12), m = months % 12; return (y ? y + '년 ' : '') + (m || !y ? m + '개월' : '').trim(); }
  var RATE = { type: 'number', id: 'rate', label: '모은 돈을 굴린다면 연 수익률 (선택)', unit: '%', step: '0.1', placeholder: '예: 3', hint: '비워 두면 이자 없이 더하기만 합니다.' };

  // ── 그때 그 시절 ──
  E.register('money-then-now', {
    fields: [{ type: 'two', items: [
      { type: 'number', id: 'year', label: '그때 연도 (1965~2025)', unit: '년', step: '1', placeholder: '예: 1990' },
      { type: 'number', id: 'amount', label: '그때 금액', unit: '원', placeholder: '예: 10000' }] }],
    run: function (v) {
      var r = S().moneyThenNow(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([[r.year + '년 금액', won(Number(v.amount))], ['물가가 오른 배수', n(r.multiple, 2) + '배'], [r.latest + '년 물가로 바꾼 금액', kor(r.now), true],
        r.minWageThen ? ['그해 최저임금(시간급)', won(r.minWageThen) + ' → 2026년 ' + won(r.minWageNow)] : null,
        r.hoursThen ? ['그 돈을 벌려면 일해야 했던 시간(최저임금)', n(r.hoursThen, 1) + '시간'] : null]);
      return out(r, { cls: 'not-target', title: '지금 돈으로 약 ' + kor(r.now), sub: r.year + '년보다 물가가 ' + n(r.multiple, 2) + '배가 되었습니다', body: body });
    }
  });

  E.register('price-then-now', {
    fields: [
      { type: 'select', id: 'item', label: '무엇으로 볼까요', value: '짜장면', options: [['짜장면', '짜장면 (1975년부터)'], ['냉면', '냉면 (1975년부터)'], ['김밥', '김밥 (1995년부터)'], ['삼겹살(외식)', '삼겹살 200g (2000년부터)'], ['휘발유', '휘발유 1리터 (1990년부터)']] },
      { type: 'two', items: [
        { type: 'number', id: 'year', label: '그때 연도', unit: '년', step: '1', placeholder: '예: 2000' },
        { type: 'number', id: 'amount', label: '그때 가진 돈', unit: '원', placeholder: '예: 10000' }] }],
    run: function (v) {
      var r = S().priceThenNow(v);
      if (r.status === 'INVALID') return { r: r };
      var nm = r.item.replace('(외식)', '');
      var body = table([[r.year + '년 ' + nm + ' 가격(추정)', won(r.priceThen)], ['지금 ' + nm + ' 가격 (' + r.asof + ')', won(Math.round(r.priceNow))], [nm + ' 가격이 오른 배수', n(r.itemMultiple, 2) + '배'], ['같은 기간 전체 물가', n(r.cpiMultiple, 2) + '배'],
        ['그때 그 돈으로', n(r.countThen, 1) + '번', true], ['지금 그 돈으로', n(r.countNow, 1) + '번', true], ['그때만큼 사려면 지금 필요한 돈', kor(r.needNow)]]);
      return out(r, { cls: 'not-target', title: r.year + '년에는 ' + n(r.countThen, 1) + '번, 지금은 ' + n(r.countNow, 1) + '번', sub: nm + ' 가격은 ' + n(r.itemMultiple, 2) + '배, 전체 물가는 ' + n(r.cpiMultiple, 2) + '배가 되었습니다', body: body });
    }
  });

  E.register('birth-year-prices', {
    submit: '그해 물가 보기',
    fields: [{ type: 'number', id: 'year', label: '태어난 해 (1965~2025)', unit: '년', step: '1', placeholder: '예: 1985' }],
    run: function (v) {
      var r = S().birthYearPrices(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['전체 물가', n(r.multiple, 2) + '배', true], ['지금 1만원은 그해 돈으로', won(r.worth)],
        r.minWageThen ? ['최저임금(시간급)', won(r.minWageThen) + ' → ' + won(r.minWageNow) + ' (' + n(r.minWageMultiple, 1) + '배)'] : null]);
      if (r.items.length) body += grid(['품목', '오른 배수', '그해 가격(추정)', '지금 가격'], r.items.map(function (x) { return [x.name, n(x.multiple, 2) + '배', x.priceThen ? won(x.priceThen) : '', x.priceNow ? won(Math.round(x.priceNow)) : '']; }));
      return out(r, { cls: 'not-target', title: r.year + '년보다 물가가 ' + n(r.multiple, 2) + '배', sub: r.topItem ? '가장 많이 오른 품목은 ' + r.topItem + '입니다' : '품목별 지수는 1975년부터 있습니다', body: body });
    }
  });

  // ── 나는 상위 몇 % ──
  E.register('salary-rank', {
    submit: '순위 보기',
    fields: [{ type: 'number', id: 'salary', label: '연봉 (세전 총급여)', unit: '만원', placeholder: '예: 5000', hint: '비과세 수당을 뺀 1년 급여. 원천징수영수증의 총급여입니다.' }],
    run: function (v) {
      var r = S().salaryRank(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['추정 순위', '상위 ' + n(r.topPct, r.topPct < 1 ? 2 : 1) + '%' + (r.withinTop ? ' 이내' : ''), true], ['근로자 100명 중', r.rankOf100 + '번째쯤'], ['평균 총급여', kor(r.mean)], ['평균 대비', n(r.vsMeanPct, 1) + '%'],
        ['가운데 사람(중위)의 총급여', kor(r.medianLow) + ' ~ ' + kor(r.medianHigh) + ' 사이'], ['기준', r.year + '년 귀속 근로자 ' + n(r.count, 0) + '명']]);
      return out(r, { cls: 'not-target', title: '상위 약 ' + n(r.topPct, r.topPct < 1 ? 2 : 1) + '%' + (r.withinTop ? ' 이내' : '') + '로 추정됩니다', sub: r.year + '년 귀속 연말정산 근로자 기준', body: body });
    }
  });

  E.register('asset-rank', {
    submit: '순위 보기',
    fields: [{ type: 'number', id: 'net', label: '우리 집 순자산 (자산 − 부채)', unit: '만원', allowNeg: true, placeholder: '예: 30000', hint: '집·전월세 보증금·예금·주식·자동차를 더하고 대출과 받은 보증금을 뺍니다. 빚이 더 많으면 음수로 넣으세요.' }],
    run: function (v) {
      var r = S().assetRank(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['추정 순위', r.top10 ? '상위 10% 이내' : '상위 ' + n(r.topPct, 1) + '%', true], ['가구 순자산 평균', kor(r.mean)], ['가구 순자산 중앙값', kor(r.median)], ['중앙값 대비', n(r.vsMedianPct, 1) + '%'], ['기준', r.survey + '년 가계금융복지조사(가구)']]);
      return out(r, { cls: 'not-target', title: r.top10 ? '상위 10% 이내로 추정됩니다' : '상위 약 ' + n(r.topPct, 1) + '%로 추정됩니다', sub: '전국 가구 순자산 기준 (개인이 아니라 가구)', body: body });
    }
  });

  E.register('age-average', {
    submit: '평균 보기',
    fields: [
      { type: 'number', id: 'age', label: '나이 (만)', unit: '세', step: '1', placeholder: '예: 35' },
      { type: 'two', items: [
        { type: 'number', id: 'salary', label: '내 연봉 (선택)', unit: '만원', placeholder: '예: 4500' },
        { type: 'number', id: 'net', label: '우리 집 순자산 (선택)', unit: '만원', allowNeg: true, placeholder: '예: 20000' }] }],
    run: function (v) {
      var r = S().ageAverage(v);
      if (r.status === 'INVALID') return { r: r };
      var body = '<h3>' + r.wageBand + ' 임금근로자 (월, 세전)</h3>' + table([['평균', won(r.wageMean)], ['중위', won(r.wageMedian), true], ['연으로 바꾸면(중위 × 12)', kor(r.wageMedianYear)],
        r.salaryVsMedianPct !== null ? ['내 연봉은 중위의', n(r.salaryVsMedianPct, 1) + '%'] : null]) +
        '<h3>가구주 ' + r.houseBand + ' 가구</h3>' + table([['평균 자산', kor(r.asset)], ['평균 부채', kor(r.debt)], ['평균 순자산', kor(r.net)], ['순자산 중앙값', kor(r.netMedian), true], ['평균 가구소득(연)', kor(r.income)],
        r.netVsMedianPct !== null ? ['우리 집 순자산은 중앙값의', n(r.netVsMedianPct, 1) + '%'] : null]);
      return out(r, { cls: 'not-target', title: r.wageBand + ' 월급 중위 ' + n(r.wageMedian / 10000, 0) + '만원, 순자산 중앙값 ' + kor(r.netMedian), sub: '평균은 월 ' + n(r.wageMean / 10000, 0) + '만원, 순자산 ' + kor(r.net), body: body });
    }
  });

  E.register('lifetime-earnings', {
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'age', label: '지금 나이', unit: '세', step: '1', placeholder: '예: 30' },
        { type: 'number', id: 'retire', label: '은퇴 나이', unit: '세', step: '1', placeholder: '예: 60' }] },
      { type: 'number', id: 'salary', label: '지금 연봉 (세전)', unit: '만원', placeholder: '예: 4000' },
      { type: 'two', items: [
        { type: 'number', id: 'raise', label: '해마다 오르는 비율 (선택)', unit: '%', step: '0.1', placeholder: '예: 3' },
        { type: 'number', id: 'inflation', label: '물가상승률 (선택)', unit: '%', step: '0.1', placeholder: '예: 2' }] }],
    run: function (v) {
      var r = F().lifetimeEarnings(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['일하는 기간', r.years + '년'], ['은퇴까지 버는 돈(세전)', kor(r.total), true], ['지금 돈 가치로', kor(r.realTotal)], ['마지막 해 연봉', kor(r.lastSalary)], ['한 달 평균', won(r.monthlyAvg)]]);
      return out(r, { cls: 'not-target', title: '은퇴까지 약 ' + kor(r.total), sub: r.years + '년 동안, 지금 돈 가치로는 ' + kor(r.realTotal), body: body });
    }
  });

  // ── 티끌 모아 얼마 ──
  E.register('coffee-savings', {
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'price', label: '한 잔 가격', unit: '원', placeholder: '예: 4500' },
        { type: 'number', id: 'perDay', label: '하루에 몇 잔', unit: '잔', step: '0.5', placeholder: '예: 1' },
        { type: 'number', id: 'daysPerWeek', label: '일주일에 며칠', unit: '일', step: '1', placeholder: '예: 5' },
        { type: 'number', id: 'years', label: '기간', unit: '년', step: '1', placeholder: '예: 10' }] }, RATE],
    run: function (v) {
      var r = F().coffeeSavings(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['한 달', won(r.monthly)], ['1년', won(r.yearly)], ['마신 잔 수', n(r.cups, 0) + '잔'], ['쓴 돈 합계', kor(r.total), true], r.gain > 0 ? ['그 돈을 모아 굴렸다면', kor(r.future), true] : null, r.gain > 0 ? ['불어난 돈', kor(r.gain)] : null]);
      return out(r, { cls: 'not-target', title: v.years + '년이면 ' + kor(r.gain > 0 ? r.future : r.total), sub: '1년에 ' + won(r.yearly) + ', ' + n(r.cups, 0) + '잔', body: body });
    }
  });

  E.register('rule-72', {
    fields: [{ type: 'two', items: [
      { type: 'number', id: 'rate', label: '연 수익률 (또는 물가상승률)', unit: '%', step: '0.1', placeholder: '예: 6' },
      { type: 'number', id: 'amount', label: '지금 금액 (선택)', unit: '만원', placeholder: '예: 1000' }] }],
    run: function (v) {
      var r = F().rule72(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['72의 법칙 (72 ÷ 수익률)', n(r.years72, 1) + '년'], ['정확한 계산', n(r.exactYears, 1) + '년', true], ['3배가 되는 데', n(r.tripleYears, 1) + '년'], ['10배가 되는 데', n(r.tenfoldYears, 1) + '년'], r.doubled ? ['2배가 된 금액', kor(r.doubled)] : null]);
      return out(r, { cls: 'not-target', title: '약 ' + n(r.exactYears, 1) + '년 뒤 2배', sub: '72 ÷ ' + v.rate + ' = ' + n(r.years72, 1) + '년 (어림값)', body: body });
    }
  });

  E.register('save-100m', {
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'target', label: '목표 금액', unit: '만원', value: '10000', placeholder: '예: 10000' },
        { type: 'number', id: 'start', label: '지금 모은 돈', unit: '만원', placeholder: '예: 1000' },
        { type: 'number', id: 'monthly', label: '매달 모으는 돈', unit: '만원', placeholder: '예: 100' },
        { type: 'number', id: 'rate', label: '연 수익률 (선택)', unit: '%', step: '0.1', placeholder: '예: 3' }] }],
    run: function (v) {
      var r = F().saveTarget(v);
      if (r.status === 'INVALID') return { r: r };
      if (r.status === 'NEVER') return out(r, { cls: 'target', title: '이대로는 목표에 닿지 않습니다', sub: '매달 모으는 돈이나 수익률을 넣어 보세요', body: '' });
      var body = table([['걸리는 기간', ym(r.months), true], ['넣은 원금', kor(r.principal)], ['이자·수익', kor(r.interest)], ['그때 모인 돈', kor(r.finalAmount)]]);
      return out(r, { cls: 'not-target', title: kor(r.target) + '까지 ' + ym(r.months), sub: '원금 ' + kor(r.principal) + ' + 수익 ' + kor(r.interest), body: body });
    }
  });

  E.register('fire-target', {
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'expense', label: '은퇴 후 한 달 생활비', unit: '만원', placeholder: '예: 300' },
        { type: 'number', id: 'withdraw', label: '1년에 꺼내 쓰는 비율', unit: '%', step: '0.1', value: '4', placeholder: '예: 4' },
        { type: 'number', id: 'current', label: '지금 모은 돈 (선택)', unit: '만원', placeholder: '예: 10000' },
        { type: 'number', id: 'monthlySave', label: '매달 모으는 돈 (선택)', unit: '만원', placeholder: '예: 200' }] },
      { type: 'number', id: 'ret', label: '물가를 뺀 연 수익률 (선택)', unit: '%', step: '0.1', placeholder: '예: 3' }],
    run: function (v) {
      var r = F().fireTarget(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['목표 금액', kor(r.target), true], ['연 생활비의', n(r.multiple, 1) + '배'], ['아직 모자란 돈', kor(r.gap)], ['목표까지', r.reachable ? (r.months ? ym(r.months) : '이미 도달') : '지금 속도로는 닿지 않음']]);
      return out(r, { cls: 'not-target', title: '목표 금액 약 ' + kor(r.target), sub: r.reachable ? (r.months ? '지금 속도라면 ' + ym(r.months) + ' 뒤' : '이미 목표 금액을 모았습니다') : '매달 모으는 돈을 넣으면 걸리는 기간을 볼 수 있습니다', body: body });
    }
  });

  E.register('quit-savings', {
    fields: [
      { type: 'fieldset', legend: '담배', items: [{ type: 'two', items: [
        { type: 'number', id: 'packsPerDay', label: '하루 몇 갑', unit: '갑', step: '0.1', placeholder: '예: 1' },
        { type: 'number', id: 'packPrice', label: '한 갑 가격', unit: '원', value: '4500', placeholder: '예: 4500' }] }] },
      { type: 'fieldset', legend: '술', items: [{ type: 'two', items: [
        { type: 'number', id: 'drinksPerWeek', label: '일주일 술자리', unit: '회', step: '0.5', placeholder: '예: 2' },
        { type: 'number', id: 'drinkCost', label: '한 번에 쓰는 돈', unit: '원', placeholder: '예: 30000' }] }] },
      { type: 'number', id: 'years', label: '기간', unit: '년', step: '1', placeholder: '예: 10' }, RATE],
    run: function (v) {
      var r = F().quitSavings(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['담배 1년', won(r.cigYearly)], ['술 1년', won(r.drinkYearly)], ['1년 합계', won(r.yearly)], [v.years + '년 합계', kor(r.total), true], r.future > r.total ? ['그 돈을 모아 굴렸다면', kor(r.future), true] : null]);
      return out(r, { cls: 'not-target', title: v.years + '년이면 ' + kor(Math.max(r.future, r.total)), sub: '1년에 ' + won(r.yearly), body: body });
    }
  });

  // ── 살까 말까 ──
  E.register('subscription-cost', {
    fields: [{ type: 'rows', id: 'items', label: '구독 서비스', rows: 5, addLabel: '서비스 추가', hint: '영상, 음악, 쇼핑 멤버십, 클라우드, 소프트웨어 등 매달 나가는 요금을 넣어 보세요.',
      columns: [{ key: 'name', label: '이름', type: 'text', placeholder: '예: 영상 구독' }, { key: 'monthly', label: '월 요금(원)', placeholder: '예: 13900' }] }],
    run: function (v) {
      var r = F().subscriptions(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['서비스 수', r.count + '개'], ['한 달', won(r.monthly)], ['1년', won(r.yearly), true], ['10년', kor(r.tenYear)], ['하루로 치면', won(r.daily)]]) +
        grid(['이름', '월', '연'], r.items.map(function (x) { return [x.name, won(x.monthly), won(x.yearly)]; }));
      return out(r, { cls: 'not-target', title: '1년에 ' + won(r.yearly), sub: '한 달 ' + won(r.monthly) + ', 가장 큰 항목은 ' + r.top, body: body });
    }
  });

  E.register('car-cost', {
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'price', label: '차량 가격', unit: '만원', placeholder: '예: 3500' },
        { type: 'number', id: 'years', label: '타는 기간', unit: '년', step: '1', placeholder: '예: 7' },
        { type: 'number', id: 'resale', label: '되팔 때 가격', unit: '만원', placeholder: '예: 1200' },
        { type: 'number', id: 'km', label: '1년 주행거리', unit: 'km', placeholder: '예: 15000' },
        { type: 'number', id: 'eff', label: '연비', unit: 'km/L', step: '0.1', placeholder: '예: 12' },
        { type: 'number', id: 'fuelPrice', label: '기름값', unit: '원/L', placeholder: '예: 1850' },
        { type: 'number', id: 'insurance', label: '1년 보험료', unit: '만원', placeholder: '예: 90' },
        { type: 'number', id: 'tax', label: '1년 자동차세', unit: '만원', placeholder: '예: 40' },
        { type: 'number', id: 'maintenance', label: '1년 정비·소모품', unit: '만원', placeholder: '예: 60' },
        { type: 'number', id: 'parking', label: '한 달 주차·통행료', unit: '만원', placeholder: '예: 10' }] }],
    run: function (v) {
      var r = F().carCost(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['차값이 줄어드는 돈(1년)', won(r.depreciation)], ['기름값(1년)', won(r.fuel)], ['보험·세금·정비·주차(1년)', won(r.fixed)], ['1년 유지비', kor(r.yearly), true], ['한 달', won(r.monthly), true], ['1km당', won(r.perKm)], [v.years + '년 동안 합계', kor(r.totalOwn)]]);
      return out(r, { cls: 'not-target', title: '한 달에 약 ' + won(r.monthly), sub: '1년 ' + kor(r.yearly) + ', 1km에 ' + won(r.perKm), body: body });
    }
  });

  E.register('taxi-vs-car', {
    submit: '비교하기',
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'trips', label: '한 달 이동 횟수 (편도)', unit: '회', placeholder: '예: 40' },
        { type: 'number', id: 'fare', label: '한 번 택시비', unit: '원', placeholder: '예: 15000' },
        { type: 'number', id: 'kmPerTrip', label: '한 번 이동 거리', unit: 'km', step: '0.1', placeholder: '예: 10' },
        { type: 'number', id: 'carFixed', label: '차 고정비 (한 달)', unit: '만원', placeholder: '예: 50', hint: '차값 감소분·보험·세금·주차를 한 달로 나눈 금액' },
        { type: 'number', id: 'eff', label: '연비', unit: 'km/L', step: '0.1', placeholder: '예: 12' },
        { type: 'number', id: 'fuelPrice', label: '기름값', unit: '원/L', placeholder: '예: 1850' }] }],
    run: function (v) {
      var r = F().taxiVsCar(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['택시만 탈 때(한 달)', won(r.taxiMonthly)], ['자가용(한 달)', won(r.carMonthly)], ['차이(한 달)', won(r.diff), true], ['차이(1년)', kor(r.yearlyDiff)], ['자가용이 유리해지는 횟수', r.breakEven ? '한 달 ' + n(r.breakEven, 0) + '회부터' : '택시가 항상 유리']]);
      return out(r, { cls: 'not-target', title: (r.cheaper === 'taxi' ? '택시' : '자가용') + '가 한 달 ' + won(r.diff) + ' 덜 듭니다', sub: r.breakEven ? '한 달 ' + n(r.breakEven, 0) + '회 넘게 타면 자가용이 유리합니다' : '', body: body });
    }
  });

  E.register('discount-check', {
    submit: '따져 보기',
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'price', label: '정가 (1개)', unit: '원', placeholder: '예: 10000' },
        { type: 'number', id: 'need', label: '실제로 필요한 개수', unit: '개', step: '1', placeholder: '예: 1' }] },
      { type: 'radio', id: 'deal', label: '어떤 할인인가요', value: 'pct', options: [['pct', '몇 % 할인'], ['nplus', 'N+1 (덤)']] },
      { type: 'number', id: 'pct', label: '할인율', unit: '%', step: '0.1', placeholder: '예: 30', when: function (v) { return v.deal !== 'nplus'; } },
      { type: 'two', id: 'nplusBox', when: function (v) { return v.deal === 'nplus'; }, items: [
        { type: 'number', id: 'buy', label: '사는 개수 (N)', unit: '개', step: '1', value: '1' },
        { type: 'number', id: 'free', label: '덤으로 주는 개수', unit: '개', step: '1', value: '1' }] },
      { type: 'two', items: [
        { type: 'number', id: 'coupon', label: '쿠폰·적립금 (선택)', unit: '원', placeholder: '예: 1000' },
        { type: 'number', id: 'shipping', label: '배송비 (선택)', unit: '원', placeholder: '예: 3000' }] }],
    run: function (v) {
      var r = F().discountCheck(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['실제 내는 돈', won(r.paid), true], ['필요한 만큼 정가로 사면', won(r.normal)], ['아끼는 돈', won(r.saved)], ['필요한 개수 기준 할인율', n(r.realPct, 1) + '%', true], ['받는 개수', r.got + '개' + (r.extra ? ' (필요보다 ' + r.extra + '개 더)' : '')], ['받은 개수 기준 1개 값', won(r.perUnit)], ['받은 개수 기준 할인율', n(r.labelPct, 1) + '%']]);
      var gain = r.status === 'OK';
      return out(r, { cls: gain ? 'not-target' : 'target', title: gain ? '실제 할인은 ' + n(r.realPct, 1) + '%입니다' : '필요한 만큼만 보면 이득이 아닙니다', sub: gain ? won(r.saved) + '을 아낍니다' + (r.extra ? ', 덤 ' + r.extra + '개는 쓸 때만 이득' : '') : '정가로 필요한 만큼 사는 것과 같거나 더 듭니다', body: body });
    }
  });

  E.register('direct-buy-tax', {
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'price', label: '물품 가격', unit: '달러', step: '0.01', placeholder: '예: 180' },
        { type: 'number', id: 'shipping', label: '해외 배송비', unit: '달러', step: '0.01', placeholder: '예: 15' },
        { type: 'number', id: 'rate', label: '환율', unit: '원/달러', step: '0.01', placeholder: '예: 1400' },
        { type: 'select', id: 'origin', label: '어디서 오나요', value: 'other', options: [['other', '미국 외 (150달러 기준)'], ['us', '미국 (200달러 기준)']] }] },
      { type: 'select', id: 'category', label: '물품 종류', value: 'etc', options: [['etc', '그 밖 (전자제품·화장품·가방 등) 15%'], ['clothes', '의류·신발 18%'], ['fur', '모피 제품 19%']] }],
    run: function (v) {
      var r = F().directBuyTax(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['면세 기준', r.limit + '달러 이하'], ['물품 가격(원)', won(r.goodsKrw)], ['과세가격(물품 + 배송비)', won(r.taxable)], ['적용 간이세율', r.exempt ? '면세' : r.ratePct + '%'], ['예상 세금', won(r.tax), true], ['세금 포함 총액', won(r.totalCost)]]);
      return out(r, { cls: r.exempt ? 'not-target' : 'target', title: r.exempt ? '면세 범위로 판단됩니다' : '예상 세금 약 ' + won(r.tax), sub: r.exempt ? '물품 가격이 ' + r.limit + '달러 이하입니다' : r.limit + '달러를 넘으면 전체 금액에 세금이 붙습니다', body: body });
    }
  });

  E.register('fx-loss', {
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'amount', label: '바꿀 외화 금액', unit: '달러 등', placeholder: '예: 1000' },
        { type: 'number', id: 'baseRate', label: '매매기준율', unit: '원', step: '0.01', placeholder: '예: 1400' },
        { type: 'number', id: 'spread', label: '환전 수수료율 (스프레드)', unit: '%', step: '0.01', placeholder: '예: 1.75', hint: '은행 고시의 현찰 살 때 환율과 매매기준율의 차이' },
        { type: 'number', id: 'pref', label: '환율 우대', unit: '%', step: '1', placeholder: '예: 90' }] }],
    run: function (v) {
      var r = F().fxLoss(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['적용 환율(살 때)', n(r.appliedRate, 2) + '원'], ['내는 원화', won(r.cost)], ['환전 수수료', won(r.fee), true], ['우대가 없었다면', won(r.feeNoPref)], ['우대로 아낀 돈', won(r.saved)], ['남은 외화를 다시 원화로 바꾸면 손해(왕복)', won(r.roundTripLoss)]]);
      return out(r, { cls: 'not-target', title: '환전 수수료 약 ' + won(r.fee), sub: '우대가 없으면 ' + won(r.feeNoPref) + ', 전부 다시 바꾸면 ' + won(r.roundTripLoss) + ' 손해', body: body });
    }
  });

  // ── 나눠 내기 ──
  E.register('dutch-pay', {
    submit: '나누기',
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'total', label: '총 금액', unit: '원', placeholder: '예: 187000' },
        { type: 'number', id: 'people', label: '인원', unit: '명', step: '1', placeholder: '예: 5' },
        { type: 'number', id: 'alcohol', label: '그중 술값 (선택)', unit: '원', placeholder: '예: 45000' },
        { type: 'number', id: 'nonDrinkers', label: '술 안 마신 사람 (선택)', unit: '명', step: '1', placeholder: '예: 2' }] },
      { type: 'select', id: 'unit', label: '올림 단위', value: '100', options: [['1', '1원'], ['10', '10원'], ['100', '100원'], ['1000', '1,000원']] }],
    run: function (v) {
      var r = F().dutchPay(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([r.nonDrinker !== null ? ['술 마신 사람', won(r.drinker), true] : ['1인당', won(r.perPerson), true], r.nonDrinker !== null ? ['술 안 마신 사람', won(r.nonDrinker), true] : null, ['걷히는 돈', won(r.collected)], ['올림으로 남는 돈', won(r.surplus)]]);
      return out(r, { cls: 'not-target', title: r.nonDrinker !== null ? '마신 사람 ' + won(r.drinker) + ', 안 마신 사람 ' + won(r.nonDrinker) : '1인당 ' + won(r.perPerson), sub: r.surplus ? '올림으로 ' + won(r.surplus) + '이 남습니다' : '딱 맞게 나뉩니다', body: body });
    }
  });

  E.register('trip-settle', {
    submit: '정산하기',
    fields: [{ type: 'rows', id: 'people', label: '누가 얼마 냈나요', rows: 4, addLabel: '사람 추가', hint: '한 푼도 안 낸 사람은 0을 넣어 주세요. 이름은 비워도 됩니다.',
      columns: [{ key: 'name', label: '이름', type: 'text', placeholder: '예: 민수' }, { key: 'paid', label: '낸 돈(원)', placeholder: '예: 120000' }] }],
    run: function (v) {
      var r = F().tripSettle(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['총 경비', won(r.total)], ['인원', r.count + '명'], ['1인 몫', won(r.share), true]]) +
        (r.transfers.length ? grid(['보내는 사람', '받는 사람', '금액'], r.transfers.map(function (t) { return [t.from, t.to, won(t.amount)]; })) : '<p>모두 같은 금액을 내서 보낼 돈이 없습니다.</p>');
      return out(r, { cls: 'not-target', title: '1인 ' + won(r.share) + ', 송금 ' + r.transferCount + '번이면 끝', sub: '총 ' + won(r.total) + '을 ' + r.count + '명이 나눕니다', body: body });
    }
  });

  E.register('rent-split', {
    submit: '나누기',
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'rent', label: '월세', unit: '원', placeholder: '예: 1200000' },
        { type: 'number', id: 'utilities', label: '관리비·공과금 (선택)', unit: '원', placeholder: '예: 180000' }] },
      { type: 'radio', id: 'mode', label: '월세를 어떻게 나눌까요', value: 'area', options: [['area', '방 크기 비율로'], ['equal', '똑같이']] },
      { type: 'number', id: 'people', label: '인원', unit: '명', step: '1', placeholder: '예: 3', when: function (v) { return v.mode === 'equal'; } },
      { type: 'rows', id: 'rooms', label: '방 크기', rows: 3, addLabel: '방 추가', hint: '평이든 ㎡든 같은 단위로만 넣으면 됩니다.', when: function (v) { return v.mode !== 'equal'; },
        columns: [{ key: 'name', label: '쓰는 사람', type: 'text', placeholder: '예: 큰방' }, { key: 'area', label: '방 크기', placeholder: '예: 4' }] }],
    run: function (v) {
      var r = F().rentSplit(v);
      if (r.status === 'INVALID') return { r: r };
      var body = grid(['사람', '월세', '관리비', '합계'], r.shares.map(function (x) { return [x.name, won(x.rent), won(x.utilities), won(x.total)]; })) + table([['합계', won(r.total), true]]);
      return out(r, { cls: 'not-target', title: r.maxShare === r.minShare ? '1인당 ' + won(r.maxShare) : won(r.minShare) + ' ~ ' + won(r.maxShare), sub: r.count + '명이 ' + won(r.total) + '을 나눕니다', body: body });
    }
  });

  // ── 혹시 당첨되면 ──
  E.register('lotto-net', {
    fields: [{ type: 'number', id: 'prize', label: '당첨금 (세전)', unit: '만원', placeholder: '예: 200000', hint: '20억원이면 200000' }],
    run: function (v) {
      var r = F().lottoNet(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['당첨금', kor(r.prize)], ['소득세 (20%, 3억원 초과분 30%)', kor(r.incomeTax)], ['지방소득세 (소득세의 10%)', kor(r.localTax)], ['세금 합계', kor(r.tax) + ' (' + n(r.ratePct, 1) + '%)'], ['실제 받는 돈', kor(r.net), true]]);
      return out(r, { cls: 'not-target', title: '실수령액 약 ' + kor(r.net), sub: r.taxFree ? '200만원 이하는 세금이 없습니다' : '세금 ' + kor(r.tax) + ' (당첨금의 ' + n(r.ratePct, 1) + '%)', body: body, topic: 'tax' });
    }
  });

  E.register('lotto-lifetime', {
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'games', label: '일주일에 사는 게임 수', unit: '게임', step: '1', placeholder: '예: 5', hint: '1게임 1,000원' },
        { type: 'number', id: 'years', label: '기간', unit: '년', step: '1', placeholder: '예: 30' }] }, RATE],
    run: function (v) {
      var r = F().lottoLifetime(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['산 게임 수', n(r.totalGames, 0) + '게임'], ['쓴 돈', kor(r.spent), true], ['평균적으로 돌려받는 돈(판매액의 50%)', kor(r.expectedBack)], ['1등이 한 번이라도 될 확률', n(r.winPct, 4) + '% (약 ' + n(r.oneIn, 0) + '분의 1)', true], ['확률이 절반이 되려면', n(r.yearsForHalf, 0) + '년'], r.future > r.spent ? ['같은 돈을 모아 굴렸다면', kor(r.future)] : null]);
      return out(r, { cls: 'not-target', title: v.years + '년 동안 ' + kor(r.spent), sub: '1등이 한 번이라도 될 확률 ' + n(r.winPct, 4) + '%', body: body });
    }
  });

  E.register('pension-vs-lotto', {
    submit: '비교하기',
    fields: [{ type: 'two', items: [
      { type: 'number', id: 'lotto', label: '비교할 로또 당첨금 (세전)', unit: '만원', placeholder: '예: 200000' },
      { type: 'number', id: 'discount', label: '연 할인율 (선택)', unit: '%', step: '0.1', placeholder: '예: 3', hint: '나중에 받는 돈을 지금 가치로 바꿀 때 쓰는 비율' }] }],
    run: function (v) {
      var r = F().pensionVsLotto(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['연금복권 1등 월 수령액(세후)', won(r.pensionMonthlyNet)], ['20년 동안 받는 돈', kor(r.pensionTotal)], ['지금 가치', kor(r.pensionPV), true], ['로또 실수령액', kor(r.lottoNet), true], ['차이', kor(r.diff)], r.breakEvenLotto ? ['둘이 같아지는 로또 당첨금(세전)', kor(r.breakEvenLotto)] : null]);
      return out(r, { cls: 'not-target', title: (r.bigger === 'lotto' ? '로또' : '연금복권') + '가 ' + kor(r.diff) + ' 더 큽니다', sub: '연금복권 ' + kor(r.pensionPV) + ' vs 로또 ' + kor(r.lottoNet), body: body, topic: 'tax' });
    }
  });

  E.register('prize-tax', {
    fields: [
      { type: 'number', id: 'amount', label: '경품·상금 금액 (물건은 시가)', unit: '만원', step: '0.1', placeholder: '예: 100' },
      { type: 'radio', id: 'kind', label: '어떤 돈인가요', value: 'draw', options: [['draw', '추첨·이벤트 경품, 사례금'], ['contest', '공모전·대회 입상 상금']] }],
    run: function (v) {
      var r = F().prizeTax(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['받는 금액', kor(r.amount)], ['필요경비', won(r.expense)], ['기타소득금액', won(r.income)], ['소득세 20%', won(r.incomeTax)], ['지방소득세', won(r.localTax)], ['세금 합계', won(r.tax) + ' (' + n(r.ratePct, 1) + '%)', true], ['실제 받는 돈', kor(r.net), true]]);
      return out(r, { cls: 'not-target', title: r.taxFree ? '세금이 없습니다' : '세금 ' + won(r.tax) + ', 실수령 ' + kor(r.net), sub: r.taxFree ? '기타소득금액이 5만원 이하입니다' : '받는 금액의 ' + n(r.ratePct, 1) + '%', body: body, topic: 'tax' });
    }
  });

  // ── 월급쟁이 계산 ──
  E.register('my-hourly-wage', {
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'salary', label: '연봉 (세전)', unit: '만원', placeholder: '예: 4500' },
        { type: 'number', id: 'weeklyHours', label: '1주 근로시간', unit: '시간', step: '0.5', value: '40', placeholder: '예: 40' }] },
      { type: 'number', id: 'price', label: '사고 싶은 물건 가격 (선택)', unit: '원', placeholder: '예: 1500000' }],
    run: function (v) {
      var r = F().hourlyWage(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['월 환산 시간', r.monthlyHours + '시간'], ['시급', won(r.hourly), true], ['1분', won(r.perMinute)], ['하루(8시간)', won(r.daily)],
        r.hoursNeeded !== null ? ['그 물건을 사려면', n(r.hoursNeeded, 1) + '시간 (' + n(r.daysNeeded, 1) + '일)', true] : null]);
      return out(r, { cls: 'not-target', title: '내 시급은 약 ' + won(r.hourly), sub: r.hoursNeeded !== null ? '그 물건은 ' + n(r.hoursNeeded, 1) + '시간 일한 값입니다' : '1분에 ' + won(r.perMinute), body: body });
    }
  });

  E.register('money-until-leave', {
    submit: '지금까지 번 돈',
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'monthly', label: '월급', unit: '만원', placeholder: '예: 300' },
        { type: 'number', id: 'workDays', label: '한 달 근무일', unit: '일', step: '1', value: '21', placeholder: '예: 21' },
        { type: 'number', id: 'start', label: '출근 시각', unit: '시', step: '0.5', value: '9', placeholder: '예: 9' },
        { type: 'number', id: 'end', label: '퇴근 시각', unit: '시', step: '0.5', value: '18', placeholder: '예: 18' }] },
      { type: 'number', id: 'now', label: '지금 시각 (비우면 현재 시각)', unit: '시', step: '0.1', hint: '오후 2시 30분은 14.5' }],
    run: function (v) {
      if (v.now === '' || v.now === undefined) { var d = new Date(); v.now = d.getHours() + d.getMinutes() / 60; }
      var r = F().moneyUntilLeave(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['오늘 버는 돈', won(r.daily)], ['지금까지 번 돈', won(r.earned), true], ['퇴근까지 더 벌 돈', won(r.remaining)], ['퇴근까지', Math.floor(r.minutesLeft / 60) + '시간 ' + (r.minutesLeft % 60) + '분'], ['1시간', won(r.perHour)], ['1분', n(r.perMinute, 1) + '원'], ['1초', n(r.perSecond, 2) + '원']]);
      return out(r, { cls: 'not-target', title: '오늘 지금까지 ' + won(r.earned), sub: '하루의 ' + n(r.progressPct, 1) + '%가 지났습니다. 1초에 ' + n(r.perSecond, 2) + '원', body: body });
    }
  });

  E.register('meeting-cost', {
    fields: [
      { type: 'two', items: [
        { type: 'number', id: 'people', label: '참석 인원', unit: '명', step: '1', placeholder: '예: 6' },
        { type: 'number', id: 'salary', label: '참석자 평균 연봉', unit: '만원', placeholder: '예: 6000' },
        { type: 'number', id: 'minutes', label: '회의 시간', unit: '분', step: '5', placeholder: '예: 60' },
        { type: 'number', id: 'perWeek', label: '일주일에 몇 번', unit: '회', step: '0.5', value: '1', placeholder: '예: 1' }] },
      { type: 'number', id: 'overhead', label: '간접비 비율 (선택)', unit: '%', step: '1', placeholder: '예: 20', hint: '회사가 내는 4대 보험·퇴직급여 등' }],
    run: function (v) {
      var r = F().meetingCost(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['1인 시간당 인건비', won(r.hourly)], ['회의 1분', won(r.perMinute)], ['회의 한 번', won(r.cost), true], ['1년', kor(r.yearly), true], ['1년 동안 쓰는 시간', n(r.personHours, 1) + '시간(사람 수 × 시간)']]);
      return out(r, { cls: 'not-target', title: '회의 한 번에 약 ' + won(r.cost), sub: '1분에 ' + won(r.perMinute) + ', 1년이면 ' + kor(r.yearly), body: body });
    }
  });

  // 그때 그 주식 샀다면: 자료(FunData.stocks)가 있을 때만 등록
  var ST = window.FunData && window.FunData.stocks;
  if (ST) E.register('stock-then', {
    fields: [
      { type: 'select', id: 'stock', label: '종목', options: Object.keys(ST.items).map(function (k) { var ys = Object.keys(ST.items[k].yearend); return [k, k + ' (' + ys[0] + '년부터)']; }) },
      { type: 'two', items: [
        { type: 'number', id: 'year', label: '산 해 (그해 마지막 거래일)', unit: '년', step: '1', placeholder: '예: 2010' },
        { type: 'number', id: 'amount', label: '산 금액', unit: '만원', placeholder: '예: 100' }] }],
    run: function (v) {
      var r = S().stockThen(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([[r.year + '년 말 주가(수정주가)', won(r.buyPrice)], [r.nowDate + ' 종가', won(r.nowPrice)], ['주가 배수', n(r.multiple, 2) + '배'], ['지금 평가액', kor(r.now), true], ['늘어난 돈', kor(r.gain)], r.annualPct !== null ? ['연평균 상승률', n(r.annualPct, 1) + '%'] : null, r.cpiNow ? ['같은 돈의 물가 환산액', kor(r.cpiNow)] : null]);
      return out(r, { cls: 'not-target', title: '지금 약 ' + kor(r.now), sub: r.stock + ' 주가는 ' + n(r.multiple, 2) + '배가 되었습니다 (배당 제외)', body: body, disclaimer: '지난 주가로 계산한 참고용 값이며 투자 권유가 아닙니다. 앞으로의 수익을 뜻하지 않습니다.' });
    }
  });
  if (window.FunData && window.FunData.housing) E.register('house-then', {
    fields: [
      { type: 'radio', id: 'region', label: '지역', value: '서울', options: [['서울', '서울 아파트'], ['전국', '전국 아파트']] },
      { type: 'two', items: [
        { type: 'number', id: 'year', label: '산 해 (2003~2025, 그해 12월)', unit: '년', step: '1', placeholder: '예: 2010' },
        { type: 'number', id: 'price', label: '그때 집값', unit: '만원', placeholder: '예: 50000' }] }],
    run: function (v) {
      var r = S().houseThen(v);
      if (r.status === 'INVALID') return { r: r };
      var body = table([['아파트값 지수 배수', n(r.multiple, 2) + '배'], ['지금 추정 가격 (' + r.latestKey + ')', kor(r.now), true], ['오른 금액', kor(r.gain)], r.cpiNow ? ['같은 돈의 물가 환산액', kor(r.cpiNow)] : null]);
      return out(r, { cls: 'not-target', title: '지금 약 ' + kor(r.now) + '로 추정됩니다', sub: r.region + ' 아파트 매매가격지수는 ' + n(r.multiple, 2) + '배가 되었습니다', body: body });
    }
  });
})();
