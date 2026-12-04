/*
 * 쓸데있는 계산기 (회계 밖 생활 계산) — 순수 함수, 브라우저·Node 공용. 근거: docs/67_쓸데있는_계산기_로직.md, docs/67_fun/
 * 일반 산식 18종 + 법령 4종(복권·경품·직구, docs/67_fun/law_근거.md 2026-12-04 법제처 원문 확인).
 * 통계가 필요한 8종은 fun-stat-rules.js. 금액 단위는 함수마다 주석(생활 금액은 원, 큰 금액은 만원). 결과는 원.
 */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var VERSION = '2026-12-04';
  var MAN = 10000, EOK = 100000000;
  var LOTTO_ODDS = 8145060; // 45개 중 6개 조합 수 C(45,6)
  function blank(v) { return v === undefined || v === null || v === ''; }
  function fl(x) { return Math.floor(x + 1e-6); }
  function r1(x) { return Math.round(x * 10) / 10; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function reader(errors) {
    return function (v, label, opt) {
      opt = opt || {};
      if (blank(v)) { if (opt.optional) return opt.def !== undefined ? opt.def : 0; errors.push(label + '을(를) 입력해 주세요.'); return 0; }
      var x = Number(String(v).replace(/,/g, ''));
      if (!isFinite(x) || x < 0 || (opt.positive && x <= 0)) { errors.push(label + '은(는) ' + (opt.positive ? '0보다 큰' : '0 이상의') + ' 숫자로 입력해 주세요.'); return 0; }
      if (opt.max !== undefined && x > opt.max) { errors.push(label + '은(는) ' + opt.max + ' 이하로 입력해 주세요.'); return 0; }
      return x;
    };
  }
  function base() { return { version: VERSION, status: null, errors: [], notes: [], basis: [] }; }
  function bad(r) { if (r.errors.length) { r.status = 'INVALID'; return true; } return false; }
  var GEN = '법령이 아닌 일반 산식입니다. ';
  // 매달 말 m원씩 n개월, 연 ratePct% 월복리 → 만기 금액
  function fvMonthly(m, months, ratePct) {
    var i = ratePct / 100 / 12;
    return i === 0 ? m * months : m * (Math.pow(1 + i, months) - 1) / i;
  }
  function rowsOf(list, key) {
    return (Array.isArray(list) ? list : []).map(function (x, i) {
      var v = blank(x && x[key]) ? NaN : Number(String(x[key]).replace(/,/g, ''));
      return { name: String((x && x.name) || '').trim() || (i + 1) + '번', v: v };
    }).filter(function (x) { return isFinite(x.v) && x.v >= 0; });
  }

  // 커피값 모으면 얼마 — price 원, perDay 잔, daysPerWeek 일, years 년, rate 연 %
  function coffeeSavings(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var price = num(input.price, '한 잔 가격', { positive: true });
    var perDay = num(input.perDay, '하루 잔 수', { optional: true, def: 1 }) || 1;
    var days = num(input.daysPerWeek, '일주일에 마시는 날', { optional: true, def: 5, max: 7 }) || 5;
    var years = num(input.years, '기간', { positive: true, max: 60 });
    var rate = num(input.rate, '연 수익률', { optional: true, max: 30 });
    if (bad(r)) return r;
    r.yearly = Math.round(price * perDay * days * 52);
    r.monthly = Math.round(r.yearly / 12);
    r.total = r.yearly * years;
    r.future = Math.round(fvMonthly(r.yearly / 12, years * 12, rate));
    r.gain = r.future - r.total;
    r.cups = Math.round(perDay * days * 52 * years);
    r.status = 'OK';
    r.basis.push(GEN + '1년을 52주로 보고 한 잔 가격 × 하루 잔 수 × 주당 일수 × 52주로 계산했고, 수익률을 넣으면 매달 말에 같은 금액을 넣는 월복리 적립으로 계산했습니다.');
    r.notes.push('이자·투자 수익에 붙는 세금(이자소득세 등)과 커피값 인상은 반영하지 않았습니다. 수익률은 보장된 값이 아니라 가정입니다.');
    return r;
  }

  // 72의 법칙 — rate 연 %, amount 만원
  function rule72(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var rate = num(input.rate, '연 수익률', { positive: true, max: 100 });
    var amount = num(input.amount, '지금 금액', { optional: true });
    if (bad(r)) return r;
    var g = Math.log(1 + rate / 100);
    r.years72 = r1(72 / rate);
    r.exactYears = r1(Math.log(2) / g);
    r.tripleYears = r1(Math.log(3) / g);
    r.tenfoldYears = r1(Math.log(10) / g);
    r.doubled = Math.round(amount * MAN * 2);
    r.status = 'OK';
    r.basis.push(GEN + '72 ÷ 연 수익률(%)은 연복리로 원금이 2배가 되는 햇수의 어림값이고, 정확한 값은 ln 2 ÷ ln(1 + 수익률)입니다.');
    r.notes.push('같은 식에 물가상승률을 넣으면 돈의 가치가 절반이 되는 데 걸리는 햇수를 볼 수 있습니다. 세금과 수수료는 반영하지 않았습니다.');
    return r;
  }

  // 1억 모으기 — target·start·monthly 만원, rate 연 %
  function saveTarget(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var target = num(input.target, '목표 금액', { optional: true, def: 10000 }) || 10000;
    var start = num(input.start, '지금 모은 돈', { optional: true });
    var monthly = num(input.monthly, '매달 모으는 돈', { optional: true });
    var rate = num(input.rate, '연 수익률', { optional: true, max: 30 });
    if (bad(r)) return r;
    var i = rate / 100 / 12, bal = start, m = 0;
    while (bal < target - 1e-9 && m < 1200) { bal = bal * (1 + i) + monthly; m++; }
    r.target = target * MAN;
    if (bal < target - 1e-9) {
      r.status = 'NEVER'; r.months = null;
      r.notes.push('100년 안에 목표에 닿지 않습니다. 매달 모으는 돈이나 수익률을 넣어 보세요.');
    } else {
      r.status = 'OK'; r.months = m; r.years = Math.floor(m / 12); r.restMonths = m % 12;
      r.principal = Math.round((start + monthly * m) * MAN);
      r.finalAmount = Math.round(bal * MAN);
      r.interest = r.finalAmount - r.principal;
    }
    r.basis.push(GEN + '매달 말에 같은 금액을 넣고 연 수익률을 12로 나눈 월복리로 불어난다고 보고, 목표 금액에 닿는 달을 셌습니다.');
    r.notes.push('이자·배당에 붙는 세금과 물가 상승은 반영하지 않았습니다. 수익률은 가정입니다.');
    return r;
  }

  // 조기 은퇴 목표 금액 — expense·current·monthlySave 만원, withdraw·ret %
  function fireTarget(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var expense = num(input.expense, '은퇴 후 한 달 생활비', { positive: true });
    var withdraw = num(input.withdraw, '연 인출률', { optional: true, def: 4, max: 20 }) || 4;
    var current = num(input.current, '지금 모은 돈', { optional: true });
    var save = num(input.monthlySave, '매달 모으는 돈', { optional: true });
    var ret = num(input.ret, '물가를 뺀 연 수익률', { optional: true, max: 20 });
    if (bad(r)) return r;
    var target = expense * 12 / (withdraw / 100);
    r.target = Math.round(target * MAN);
    r.multiple = r1(100 / withdraw);
    var i = ret / 100 / 12, bal = current, m = 0;
    while (bal < target - 1e-9 && m < 1200) { bal = bal * (1 + i) + save; m++; }
    r.reachable = bal >= target - 1e-9;
    r.months = r.reachable ? m : null;
    r.years = r.reachable ? r1(m / 12) : null;
    r.gap = Math.max(0, Math.round((target - current) * MAN));
    r.status = 'OK';
    r.basis.push(GEN + '목표 금액 = 연 생활비 ÷ 연 인출률입니다. 인출률 4%는 미국 주식·채권의 과거 수익률을 쓴 연구(이른바 4% 규칙)에서 나온 어림값이며, 한국 시장이나 앞으로의 수익률에 그대로 맞는다고 볼 수는 없습니다.');
    r.notes.push('국민연금·퇴직연금, 세금, 건강보험료, 주거비 변화는 반영하지 않았습니다. 수익률은 물가를 뺀 실질 수익률로 넣어야 지금 돈 가치로 볼 수 있습니다.');
    return r;
  }

  // 담배·술값 끊으면 — packPrice·drinkCost 원
  function quitSavings(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var packs = num(input.packsPerDay, '하루 담배', { optional: true });
    var packPrice = num(input.packPrice, '한 갑 가격', { optional: true, def: 4500 });
    var drinks = num(input.drinksPerWeek, '일주일 술자리', { optional: true });
    var drinkCost = num(input.drinkCost, '한 번 술값', { optional: true });
    var years = num(input.years, '기간', { positive: true, max: 60 });
    var rate = num(input.rate, '연 수익률', { optional: true, max: 30 });
    if (!r.errors.length && packs * packPrice + drinks * drinkCost <= 0) r.errors.push('담배나 술 가운데 하나는 입력해 주세요.');
    if (bad(r)) return r;
    r.cigYearly = Math.round(packs * packPrice * 365);
    r.drinkYearly = Math.round(drinks * drinkCost * 52);
    r.yearly = r.cigYearly + r.drinkYearly;
    r.total = r.yearly * years;
    r.future = Math.round(fvMonthly(r.yearly / 12, years * 12, rate));
    r.status = 'OK';
    r.basis.push(GEN + '담배는 하루 갑 수 × 한 갑 가격 × 365일, 술은 주당 횟수 × 한 번 비용 × 52주로 계산했습니다. 가격은 이용자가 넣은 값입니다.');
    r.notes.push('가격 인상과 세금은 반영하지 않았습니다. 건강에 드는 비용은 계산에 넣지 않았습니다.');
    return r;
  }

  // 구독료 1년 합계 — items [{name, monthly 원}]
  function subscriptions(input) {
    input = input || {};
    var r = base();
    var items = rowsOf(input.items, 'monthly').filter(function (x) { return x.v > 0; });
    if (!items.length) r.errors.push('구독 서비스의 월 요금을 하나 이상 입력해 주세요.');
    if (bad(r)) return r;
    r.count = items.length;
    r.monthly = Math.round(items.reduce(function (a, x) { return a + x.v; }, 0));
    r.yearly = r.monthly * 12;
    r.tenYear = r.yearly * 10;
    r.daily = Math.round(r.yearly / 365);
    r.items = items.map(function (x) { return { name: x.name, monthly: x.v, yearly: x.v * 12 }; }).sort(function (a, b) { return b.monthly - a.monthly; });
    r.top = r.items[0].name;
    r.status = 'OK';
    r.basis.push(GEN + '월 요금 합계 × 12개월로 계산했습니다. 연 결제 할인과 요금 인상은 반영하지 않았습니다.');
    return r;
  }

  // 내 시급으로 환산 — salary 만원(연봉), weeklyHours 시간, price 원
  function hourlyWage(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var salary = num(input.salary, '연봉(세전)', { positive: true });
    var hours = num(input.weeklyHours, '1주 근로시간', { optional: true, def: 40, max: 100 }) || 40;
    var price = num(input.price, '사고 싶은 물건 가격', { optional: true });
    if (bad(r)) return r;
    var holiday = hours >= 15 ? Math.min(hours, 40) / 40 * 8 : 0;
    r.monthlyHours = Math.round((hours + holiday) * 365 / 7 / 12);
    var exact = salary * MAN / 12 / r.monthlyHours;
    r.hourly = Math.round(exact);
    r.daily = r.hourly * 8;
    r.perMinute = Math.round(exact / 60);
    r.hoursNeeded = price > 0 ? r1(price / exact) : null;
    r.daysNeeded = price > 0 ? r1(price / exact / 8) : null;
    r.status = 'OK';
    r.basis.push('월 환산 시간은 (1주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12를 반올림한 값입니다(주 40시간이면 209시간, 「근로기준법 시행령」 제6조제2항). 시급 = 연봉 ÷ 12 ÷ 월 환산 시간.');
    r.notes.push('세전 기준입니다. 4대 보험과 소득세를 뺀 실제 받는 돈으로 보면 시급은 더 낮습니다. 연봉에 상여금·성과급이 섞여 있으면 통상임금 기준 시급과 다를 수 있습니다.');
    return r;
  }

  // 차 한 대 유지비 — price·resale·insurance·tax·maintenance·parking 만원, fuelPrice 원/L
  function carCost(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var price = num(input.price, '차량 가격', { positive: true });
    var years = num(input.years, '타는 기간', { positive: true, max: 30 });
    var resale = num(input.resale, '되팔 때 가격', { optional: true });
    var km = num(input.km, '연 주행거리', { positive: true });
    var eff = num(input.eff, '연비', { positive: true });
    var fuel = num(input.fuelPrice, '기름값', { positive: true });
    var ins = num(input.insurance, '연 보험료', { optional: true });
    var tax = num(input.tax, '연 자동차세', { optional: true });
    var maint = num(input.maintenance, '연 정비·소모품', { optional: true });
    var park = num(input.parking, '월 주차·통행료', { optional: true });
    if (!r.errors.length && resale > price) r.errors.push('되팔 때 가격은 차량 가격보다 클 수 없습니다.');
    if (bad(r)) return r;
    r.depreciation = Math.round((price - resale) * MAN / years);
    r.fuel = Math.round(km / eff * fuel);
    r.fixed = Math.round((ins + tax + maint + park * 12) * MAN);
    r.yearly = r.depreciation + r.fuel + r.fixed;
    r.monthly = Math.round(r.yearly / 12);
    r.perKm = Math.round(r.yearly / km);
    r.totalOwn = r.yearly * years;
    r.status = 'OK';
    r.basis.push(GEN + '연 유지비 = (차량 가격 − 되팔 때 가격) ÷ 타는 기간 + 연 주행거리 ÷ 연비 × 기름값 + 보험료 + 자동차세 + 정비비 + 주차비 × 12로 계산했습니다.');
    r.notes.push('할부·리스 이자, 취득세, 사고 수리비, 차 살 돈을 다른 곳에 굴렸을 때의 수익은 넣지 않았습니다. 전기차는 연비 칸에 1kWh당 주행거리(km), 기름값 칸에 1kWh 충전 요금을 넣으면 됩니다.');
    return r;
  }

  // 택시 vs 자가용 — fare 원, carFixed 만원/월, fuelPrice 원/L
  function taxiVsCar(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var trips = num(input.trips, '한 달 이동 횟수', { positive: true });
    var fare = num(input.fare, '한 번 택시비', { positive: true });
    var kmTrip = num(input.kmPerTrip, '한 번 이동 거리', { positive: true });
    var fixed = num(input.carFixed, '차 고정비(월)', { positive: true });
    var eff = num(input.eff, '연비', { positive: true });
    var fuel = num(input.fuelPrice, '기름값', { positive: true });
    if (bad(r)) return r;
    var fuelTrip = kmTrip / eff * fuel;
    r.taxiMonthly = Math.round(trips * fare);
    r.carMonthly = Math.round(fixed * MAN + trips * fuelTrip);
    r.diff = Math.abs(r.taxiMonthly - r.carMonthly);
    r.cheaper = r.taxiMonthly <= r.carMonthly ? 'taxi' : 'car';
    r.breakEven = fare > fuelTrip ? Math.ceil(fixed * MAN / (fare - fuelTrip)) : null;
    r.yearlyDiff = r.diff * 12;
    r.status = 'OK';
    r.basis.push(GEN + '택시 = 횟수 × 한 번 요금, 자가용 = 월 고정비(감가·보험·세금·주차) + 횟수 × 거리 ÷ 연비 × 기름값으로 비교했습니다. 손익분기 횟수 = 고정비 ÷ (택시비 − 한 번 기름값).');
    r.notes.push('차 고정비는 「차 한 대 유지비」 계산기에서 기름값을 뺀 금액을 12로 나눠 넣으면 됩니다. 시간·편의·짐 같은 값은 계산에 넣지 않았습니다.');
    return r;
  }

  // 할인 진짜 이득일까 — price·coupon·shipping 원, deal: pct | nplus
  function discountCheck(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var price = num(input.price, '정가(1개)', { positive: true });
    var need = Math.floor(num(input.need, '필요한 개수', { optional: true, def: 1 }) || 1);
    var deal = input.deal === 'nplus' ? 'nplus' : 'pct';
    var pct = deal === 'pct' ? num(input.pct, '할인율', { optional: true, max: 100 }) : 0;
    var buy = deal === 'nplus' ? Math.floor(num(input.buy, '사는 개수(N)', { optional: true, def: 1 }) || 1) : 0;
    var free = deal === 'nplus' ? Math.floor(num(input.free, '덤 개수', { optional: true, def: 1 }) || 1) : 0;
    var coupon = num(input.coupon, '쿠폰', { optional: true });
    var ship = num(input.shipping, '배송비', { optional: true });
    if (bad(r)) return r;
    var k = need;
    if (deal === 'nplus') { k = 1; while (k + Math.floor(k / buy) * free < need) k++; }
    r.payUnits = k;
    r.got = deal === 'nplus' ? k + Math.floor(k / buy) * free : need;
    r.paid = Math.max(0, Math.round(k * price * (1 - pct / 100) - coupon)) + Math.round(ship);
    r.normal = price * need;
    r.perUnit = Math.round(r.paid / r.got);
    r.realPct = r1((1 - r.paid / r.normal) * 100);
    r.labelPct = r1((1 - r.paid / (price * r.got)) * 100);
    r.extra = r.got - need;
    r.saved = r.normal - r.paid;
    r.status = r.saved > 0 ? 'OK' : 'NO_GAIN';
    r.basis.push(GEN + '실제 할인율 = 1 − 실제 낸 돈 ÷ (정가 × 필요한 개수)입니다. 필요한 개수보다 많이 받게 되는 덤은 할인으로 치지 않았습니다.');
    r.notes.push('덤으로 받은 물건을 다 쓴다면 받은 개수 기준 할인율이 맞고, 안 쓴다면 필요한 개수 기준이 맞습니다. 같은 물건의 다른 가게 가격과도 비교해 보세요.');
    return r;
  }

  // 환전 얼마 손해 — amount 외화, baseRate 원(매매기준율), spread %, pref %
  function fxLoss(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var amount = num(input.amount, '바꿀 외화 금액', { positive: true });
    var rate = num(input.baseRate, '매매기준율', { positive: true });
    var spread = num(input.spread, '환전 수수료율', { positive: true, max: 20 });
    var pref = num(input.pref, '환율 우대', { optional: true, max: 100 });
    if (bad(r)) return r;
    var s = spread / 100 * (1 - pref / 100);
    r.appliedRate = r2(rate * (1 + s));
    r.cost = Math.round(amount * rate * (1 + s));
    r.fee = Math.round(amount * rate * s);
    r.feeNoPref = Math.round(amount * rate * spread / 100);
    r.saved = r.feeNoPref - r.fee;
    r.sellBack = Math.round(amount * rate * (1 - s));
    r.roundTripLoss = r.cost - r.sellBack;
    r.status = 'OK';
    r.basis.push(GEN + '살 때 환율 = 매매기준율 × (1 + 수수료율 × (1 − 우대율)), 팔 때 환율 = 매매기준율 × (1 − 수수료율 × (1 − 우대율))로 계산했습니다. 수수료율과 우대율은 이용자가 넣은 값입니다.');
    r.notes.push('수수료율(스프레드)은 은행·통화·현찰 여부에 따라 다릅니다. 은행 환율 고시의 「현찰 살 때」와 「매매기준율」 차이로 확인할 수 있습니다. 카드 해외 결제 수수료는 다른 방식입니다.');
    return r;
  }

  // 더치페이·모임 정산 — total·alcohol 원, unit 올림 단위
  function dutchPay(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var total = num(input.total, '총 금액', { positive: true });
    var people = Math.floor(num(input.people, '인원', { positive: true }));
    var alcohol = num(input.alcohol, '술값', { optional: true });
    var non = Math.floor(num(input.nonDrinkers, '술 안 마신 사람', { optional: true }));
    var unit = Math.floor(num(input.unit, '올림 단위', { optional: true, def: 100 }) || 100);
    if (!r.errors.length) {
      if (people < 1) r.errors.push('인원은 1명 이상으로 입력해 주세요.');
      if (alcohol > total) r.errors.push('술값은 총 금액보다 클 수 없습니다.');
      if (non >= people && alcohol > 0) r.errors.push('술 안 마신 사람은 전체 인원보다 적어야 합니다.');
    }
    if (bad(r)) return r;
    if (!(alcohol > 0 && non > 0)) { alcohol = 0; non = 0; }
    function up(x) { return Math.ceil(x / unit - 1e-9) * unit; }
    var food = (total - alcohol) / people;
    r.nonDrinker = non ? up(food) : null;
    r.drinker = up(food + (alcohol ? alcohol / (people - non) : 0));
    r.perPerson = r.drinker;
    r.collected = r.drinker * (people - non) + (non ? r.nonDrinker * non : 0);
    r.surplus = r.collected - Math.round(total);
    r.status = 'OK';
    r.basis.push(GEN + '술값을 뺀 금액은 모두가 똑같이, 술값은 마신 사람끼리 나눈 뒤 정한 단위로 올림했습니다. 올림으로 남는 돈은 따로 표시합니다.');
    return r;
  }

  // 여행 경비 정산 — people [{name, paid 원}]
  function tripSettle(input) {
    input = input || {};
    var r = base();
    var people = rowsOf(input.people, 'paid');
    if (people.length < 2) r.errors.push('두 명 이상의 이름과 낸 돈을 입력해 주세요(안 낸 사람은 0).');
    if (bad(r)) return r;
    r.count = people.length;
    r.total = Math.round(people.reduce(function (a, x) { return a + x.v; }, 0));
    r.share = Math.floor(r.total / r.count);
    var bal = people.map(function (x) { return { name: x.name, b: Math.round(x.v) - r.share }; });
    var debt = bal.filter(function (x) { return x.b < 0; }).sort(function (a, b) { return a.b - b.b; });
    var cred = bal.filter(function (x) { return x.b > 0; }).sort(function (a, b) { return b.b - a.b; });
    r.transfers = [];
    var i = 0, j = 0;
    while (i < debt.length && j < cred.length) {
      var amt = Math.min(-debt[i].b, cred[j].b);
      if (amt > 0) r.transfers.push({ from: debt[i].name, to: cred[j].name, amount: amt });
      debt[i].b += amt; cred[j].b -= amt;
      if (debt[i].b === 0) i++;
      if (j < cred.length && cred[j].b === 0) j++;
    }
    r.transferCount = r.transfers.length;
    r.firstAmount = r.transfers.length ? r.transfers[0].amount : 0;
    r.status = 'OK';
    r.basis.push(GEN + '총 경비 ÷ 인원을 1인 몫으로 하고, 덜 낸 사람이 더 낸 사람에게 보내는 금액을 큰 금액부터 짝지었습니다. 1원 미만 끝수는 버립니다.');
    r.notes.push('모두 똑같이 나누는 경우의 계산입니다. 일부만 쓴 비용(예: 둘만 탄 택시)은 따로 정산해 주세요.');
    return r;
  }

  // 월세·관리비 나누기 — rent·utilities 원, rooms [{name, area}], mode: area | equal(people 명)
  function rentSplit(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var rent = num(input.rent, '월세', { positive: true });
    var util = num(input.utilities, '관리비·공과금', { optional: true });
    var mode = input.mode === 'equal' ? 'equal' : 'area';
    var rooms = [];
    if (mode === 'equal') {
      var cnt = Math.min(50, Math.floor(Number(input.people) || 0));
      for (var k = 0; k < cnt; k++) rooms.push({ name: (k + 1) + '번', v: 1 });
    } else rooms = rowsOf(input.rooms, 'area').filter(function (x) { return x.v > 0; });
    if (rooms.length < 2) r.errors.push(mode === 'area' ? '두 명 이상의 방 크기를 입력해 주세요.' : '인원을 2명 이상으로 입력해 주세요.');
    if (bad(r)) return r;
    var sum = rooms.reduce(function (a, x) { return a + x.v; }, 0);
    r.shares = rooms.map(function (x) {
      var rs = Math.round(rent * x.v / sum), us = Math.round(util / rooms.length);
      return { name: x.name, rent: rs, utilities: us, total: rs + us };
    });
    r.count = rooms.length;
    r.maxShare = Math.max.apply(null, r.shares.map(function (x) { return x.total; }));
    r.minShare = Math.min.apply(null, r.shares.map(function (x) { return x.total; }));
    r.total = Math.round(rent + util);
    r.status = 'OK';
    r.basis.push(GEN + '월세는 방 크기 비율(또는 똑같이)로, 관리비·공과금은 사람 수로 똑같이 나눴습니다. 원 단위 반올림 때문에 합계가 몇 원 다를 수 있습니다.');
    r.notes.push('거실·욕실 같은 공용 공간은 똑같이 쓰는 것으로 보았습니다. 창문이나 화장실이 딸린 방처럼 크기 말고 다른 차이는 서로 의논해 조정하세요.');
    return r;
  }

  // ── 복권 당첨금 세금 (소득세법 §21①2, §84 2호, §129①6 가·라목, 지방세법 §103의13) — prize 원 → {incomeTax, localTax, tax, net}
  function lotteryTax(prize) {
    if (prize <= 2000000) return { incomeTax: 0, localTax: 0, tax: 0, net: prize };
    var it = fl(Math.min(prize, 3 * EOK) * 0.2 + Math.max(prize - 3 * EOK, 0) * 0.3), lt = fl(it * 0.1);
    return { incomeTax: it, localTax: lt, tax: it + lt, net: prize - it - lt };
  }
  var LOTTO_BASIS = '「소득세법」 제21조제1항제2호(복권 당첨금은 기타소득), 제84조제2호(건별 200만원 이하 비과세), 제129조제1항제6호(20%, 3억원 초과분 30%), 제14조제3항제8호(분리과세), 「지방세법」 제103조의13(소득세의 10%).';

  // 로또 1등 실수령액 — prize 만원, winners 명(선택: 총 당첨금을 나눌 때)
  function lottoNet(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var prize = num(input.prize, '당첨금', { positive: true });
    if (bad(r)) return r;
    r.prize = Math.round(prize * MAN);
    var t = lotteryTax(r.prize);
    r.incomeTax = t.incomeTax; r.localTax = t.localTax; r.tax = t.tax; r.net = t.net;
    r.ratePct = r1(r.tax / r.prize * 100);
    r.taxFree = r.tax === 0;
    r.status = 'OK';
    r.basis.push(LOTTO_BASIS);
    r.notes.push('복권 구입비(1게임 1,000원)는 빼지 않고 계산했습니다. 구입비를 필요경비로 빼면 세금이 몇백 원 줄 수 있으나 이를 직접 정한 조문은 확인하지 못했습니다.');
    r.notes.push('복권 당첨금은 원천징수로 과세가 끝나 다른 소득과 합산하지 않습니다. 당첨금을 가족에게 나눠 주면 증여세가 따로 생길 수 있습니다.');
    return r;
  }

  // 로또 매주 사면 평생 얼마 — games 주당 게임 수(1게임 1,000원), years, rate 연 %
  function lottoLifetime(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var games = num(input.games, '일주일에 사는 게임 수', { positive: true, max: 1000 });
    var years = num(input.years, '기간', { positive: true, max: 80 });
    var rate = num(input.rate, '연 수익률', { optional: true, max: 30 });
    if (bad(r)) return r;
    r.totalGames = Math.round(games * 52 * years);
    r.spent = r.totalGames * 1000;
    r.winPct = Math.round((1 - Math.pow(1 - 1 / LOTTO_ODDS, r.totalGames)) * 1000000) / 10000; // 1등이 한 번이라도 될 확률 %
    r.oneIn = Math.round(LOTTO_ODDS / r.totalGames);
    r.expectedBack = Math.round(r.spent * 0.5);
    r.future = Math.round(fvMonthly(games * 1000 * 52 / 12, years * 12, rate));
    r.yearsForHalf = Math.round(Math.log(0.5) / Math.log(1 - 1 / LOTTO_ODDS) / (games * 52));
    r.status = 'OK';
    r.basis.push('로또 6/45는 45개 숫자 가운데 6개를 맞히므로 1등 확률은 8,145,060분의 1입니다(동행복권 안내, 조합 수 C(45,6)). 여러 번 살 때 한 번이라도 1등이 될 확률 = 1 − (1 − 1/8,145,060)^게임 수. 당첨금 총액은 판매액의 50%입니다(동행복권 안내, 「복권 및 복권기금법」 제8조제1항은 50% 이상).');
    r.notes.push('돌려받는 기대 금액은 판매액의 50%가 당첨금으로 나간다는 평균값이며 세금 전 금액입니다. 같은 돈을 모았을 때의 금액은 넣은 수익률 가정에 따른 값입니다.');
    return r;
  }

  // 연금복권 vs 로또 — lotto 만원(로또 당첨금), discount 연 %(선택)
  var PENSION = { monthly: 7000000, months: 240 }; // 연금복권 720+ 1등 월 700만원 × 20년 (동행복권 안내)
  function pensionVsLotto(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var lotto = num(input.lotto, '로또 당첨금', { positive: true });
    var disc = num(input.discount, '연 할인율', { optional: true, max: 30 });
    if (bad(r)) return r;
    r.pensionMonthlyNet = PENSION.monthly - fl(PENSION.monthly * 0.2) - fl(fl(PENSION.monthly * 0.2) * 0.1);
    r.pensionTotal = r.pensionMonthlyNet * PENSION.months;
    var i = disc / 100 / 12;
    r.pensionPV = Math.round(i === 0 ? r.pensionTotal : r.pensionMonthlyNet * (1 - Math.pow(1 + i, -PENSION.months)) / i);
    r.lottoNet = lotteryTax(Math.round(lotto * MAN)).net;
    r.bigger = r.lottoNet >= r.pensionPV ? 'lotto' : 'pension';
    r.diff = Math.abs(r.lottoNet - r.pensionPV);
    // 연금복권 1등과 세후 금액이 같아지는 로또 당첨금(3억 초과 구간): P − (6,600만 + (P − 3억) × 33%) = 연금 가치
    r.breakEvenLotto = r.pensionPV <= 234000000 ? null : Math.round((r.pensionPV - 33000000) / 0.67);
    r.status = 'OK';
    r.basis.push('연금복권 720+ 1등은 월 700만원을 20년 동안 받고, 세금 22%를 뗀 월 546만원이 지급됩니다(동행복권 당첨금 안내). 로또는 ' + LOTTO_BASIS);
    r.notes.push('할인율을 넣으면 앞으로 20년 동안 받을 돈을 지금 가치로 바꿔 비교합니다. 넣지 않으면 받는 돈을 단순히 더한 금액입니다. 연금복권 세율 22%는 동행복권 안내 기준이며, 나눠 받는 당첨금에 3억원 초과 30% 세율을 어떻게 적용하는지는 조문으로 확인하지 못했습니다.');
    return r;
  }

  // 경품·상금 세금 — amount 만원, kind: draw(추첨 경품, 필요경비 없음) | contest(대회·공모전 상금, 필요경비 80%)
  function prizeTax(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var amount = num(input.amount, '경품·상금 금액', { positive: true });
    var kind = input.kind === 'contest' ? 'contest' : 'draw';
    if (bad(r)) return r;
    r.amount = Math.round(amount * MAN);
    r.expense = kind === 'contest' ? Math.round(r.amount * 0.8) : 0;
    r.income = r.amount - r.expense;
    r.taxFree = r.income <= 50000;
    r.incomeTax = r.taxFree ? 0 : fl(r.income * 0.2);
    r.localTax = fl(r.incomeTax * 0.1);
    r.tax = r.incomeTax + r.localTax;
    r.net = r.amount - r.tax;
    r.ratePct = r1(r.tax / r.amount * 100);
    r.separable = r.income <= 3000000;
    r.status = 'OK';
    r.basis.push('「소득세법」 제21조제1항제1호·제2호(상금·경품은 기타소득), 제129조제1항제6호라목(20%), 제84조제3호(기타소득금액 건별 5만원 이하 비과세), 제14조제3항제8호가목(기타소득금액 300만원 이하 분리과세 선택), 「소득세법 시행령」 제87조제1호(공익법인 상금, 다수가 순위를 겨루는 대회 입상 상금은 필요경비 80%), 「지방세법」 제103조의13.');
    r.notes.push(r.separable ? '기타소득금액이 300만원 이하이면 원천징수로 끝낼지, 다른 소득과 합쳐 종합소득세로 신고할지 고를 수 있습니다. 소득이 적으면 합산 신고가 유리할 수 있습니다.' : '기타소득금액이 300만원을 넘으면 다음 해 5월 종합소득세 신고 때 다른 소득과 합산합니다. 원천징수된 세금은 그때 정산됩니다.');
    r.notes.push('물건으로 받은 경품은 시가로 평가합니다. 주최 측이 세금을 대신 내 주는 경우의 계산은 반영하지 않았습니다.');
    return r;
  }

  // 해외 직구 세금(베타) — price·shipping 달러, rate 원/달러, origin: us | other, category: clothes | fur | etc
  var SIMPLE_RATE = { clothes: 18, fur: 19, etc: 15 }; // 관세법 시행령 별표 2 간이세율(관세·부가세 등 포함)
  function directBuyTax(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var price = num(input.price, '물품 가격', { positive: true });
    var ship = num(input.shipping, '해외 배송비', { optional: true });
    var rate = num(input.rate, '환율', { positive: true });
    var origin = input.origin === 'us' ? 'us' : 'other';
    var cat = SIMPLE_RATE[input.category] ? input.category : 'etc';
    if (bad(r)) return r;
    r.limit = origin === 'us' ? 200 : 150;
    r.exempt = price <= r.limit;
    r.taxable = Math.round((price + ship) * rate);
    r.ratePct = SIMPLE_RATE[cat];
    r.tax = r.exempt ? 0 : fl(r.taxable * r.ratePct / 100);
    r.goodsKrw = Math.round(price * rate);
    r.totalCost = r.taxable + r.tax;
    r.status = 'OK';
    r.basis.push('「관세법」 제94조제4호, 「관세법 시행규칙」 제45조제2항제1호(자가사용 물품가격 미화 150달러 이하 면세, 물품가격은 운임·보험료 제외), 미국에서 오는 특송물품은 200달러 이하 목록통관(「특송물품 수입통관 사무처리에 관한 고시」 제9조), 한도를 넘으면 과세가격 전체에 과세, 「관세법」 제30조(과세가격 = 물품가격 + 운임·보험료), 「관세법」 제81조·「관세법 시행령」 별표 2(간이세율: 의류·신발 18%, 모피 19%, 그 밖 15%).');
    r.notes.push('간이세율로 계산한 예상 세액입니다. 신고 방식에 따라 품목별 관세율과 부가가치세 10%를 따로 계산하는 경우가 있어 실제 세액과 다를 수 있습니다.');
    r.notes.push('미국에서 오더라도 건강기능식품·의약품·식품 등 목록통관이 안 되는 물품은 150달러 기준이 적용됩니다. 같은 날 들어온 물품은 합산해 과세될 수 있고, 환율은 관세청 고시 과세환율이 적용됩니다.');
    return r;
  }

  // 퇴근까지 번 돈 — monthly 만원(월급), workDays 일, start·end·now 시(소수 가능)
  function moneyUntilLeave(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var monthly = num(input.monthly, '월급', { positive: true });
    var days = num(input.workDays, '한 달 근무일', { optional: true, def: 21, max: 31 }) || 21;
    var start = num(input.start, '출근 시각', { optional: true, def: 9, max: 24 });
    var end = num(input.end, '퇴근 시각', { optional: true, def: 18, max: 24 });
    var now = num(input.now, '지금 시각', { optional: true, def: end, max: 24 });
    if (!r.errors.length && end <= start) r.errors.push('퇴근 시각은 출근 시각보다 늦어야 합니다.');
    if (bad(r)) return r;
    var span = end - start, done = Math.min(Math.max(now - start, 0), span);
    r.daily = Math.round(monthly * MAN / days);
    r.perHour = Math.round(r.daily / span);
    r.perMinute = r1(r.daily / span / 60);
    r.perSecond = r2(r.daily / span / 3600);
    r.earned = Math.round(r.daily * done / span);
    r.remaining = r.daily - r.earned;
    r.minutesLeft = Math.round((span - done) * 60);
    r.progressPct = r1(done / span * 100);
    r.status = 'OK';
    r.basis.push(GEN + '하루 번 돈 = 월급 ÷ 한 달 근무일이고, 이를 출근부터 퇴근까지의 시간에 고르게 나눴습니다(점심시간 포함).');
    r.notes.push('세전·세후는 넣은 월급 기준 그대로입니다. 주휴수당이나 통상임금 기준 시급과는 다른, 재미로 보는 값입니다.');
    return r;
  }

  // 회의 한 번 비용 — people 명, salary 만원(평균 연봉), minutes 분, perWeek 회, overhead %
  function meetingCost(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var people = num(input.people, '참석 인원', { positive: true });
    var salary = num(input.salary, '참석자 평균 연봉', { positive: true });
    var minutes = num(input.minutes, '회의 시간', { positive: true });
    var perWeek = num(input.perWeek, '일주일 횟수', { optional: true, def: 1 }) || 1;
    var overhead = num(input.overhead, '간접비 비율', { optional: true, max: 200 });
    if (bad(r)) return r;
    var hourly = salary * MAN / 2080 * (1 + overhead / 100);
    r.hourly = Math.round(hourly);
    r.cost = Math.round(people * hourly * minutes / 60);
    r.perMinute = Math.round(people * hourly / 60);
    r.yearly = Math.round(people * hourly * minutes / 60 * perWeek * 52);
    r.personHours = r1(people * minutes / 60 * perWeek * 52);
    r.status = 'OK';
    r.basis.push(GEN + '1인 시간당 인건비 = 연봉 ÷ 2,080시간(주 40시간 × 52주) × (1 + 간접비 비율), 회의 비용 = 인원 × 시간당 인건비 × 회의 시간입니다.');
    r.notes.push('간접비 비율에는 회사가 부담하는 4대 보험·퇴직급여·복리후생을 어림해 넣을 수 있습니다. 회의 준비 시간과 회의로 미뤄진 일은 넣지 않았습니다.');
    return r;
  }

  // 평생 버는 돈 — age·retire 세, salary 만원, raise·inflation %
  function lifetimeEarnings(input) {
    input = input || {};
    var r = base(), num = reader(r.errors);
    var age = Math.floor(num(input.age, '지금 나이', { positive: true, max: 100 }));
    var retire = Math.floor(num(input.retire, '은퇴 나이', { optional: true, def: 60, max: 100 }) || 60);
    var salary = num(input.salary, '지금 연봉', { positive: true });
    var raise = num(input.raise, '연 임금 인상률', { optional: true, max: 30 });
    var inf = num(input.inflation, '연 물가상승률', { optional: true, max: 30 });
    if (!r.errors.length && retire <= age) r.errors.push('은퇴 나이는 지금 나이보다 커야 합니다.');
    if (bad(r)) return r;
    var total = 0, real = 0, last = salary;
    for (var k = 0; k < retire - age; k++) {
      last = salary * Math.pow(1 + raise / 100, k);
      total += last; real += last / Math.pow(1 + inf / 100, k);
    }
    r.years = retire - age;
    r.total = Math.round(total * MAN);
    r.realTotal = Math.round(real * MAN);
    r.lastSalary = Math.round(last * MAN);
    r.monthlyAvg = Math.round(r.total / r.years / 12);
    r.status = 'OK';
    r.basis.push(GEN + '지금 연봉이 해마다 넣은 인상률만큼 오른다고 보고 은퇴 전 해까지 더했습니다. 지금 돈 가치는 해마다 물가상승률로 나눈 값의 합입니다.');
    r.notes.push('세전 기준이며 퇴직금, 이직·휴직, 정년 뒤 소득은 넣지 않았습니다. 인상률과 물가상승률은 가정입니다.');
    return r;
  }

  var api = { coffeeSavings: coffeeSavings, rule72: rule72, saveTarget: saveTarget, fireTarget: fireTarget, quitSavings: quitSavings, subscriptions: subscriptions,
    hourlyWage: hourlyWage, carCost: carCost, taxiVsCar: taxiVsCar, discountCheck: discountCheck, fxLoss: fxLoss, dutchPay: dutchPay, tripSettle: tripSettle,
    rentSplit: rentSplit, lottoNet: lottoNet, lottoLifetime: lottoLifetime, pensionVsLotto: pensionVsLotto, prizeTax: prizeTax, directBuyTax: directBuyTax,
    moneyUntilLeave: moneyUntilLeave, meetingCost: meetingCost, lifetimeEarnings: lifetimeEarnings,
    lotteryTax: lotteryTax, LOTTO_ODDS: LOTTO_ODDS, VERSION: VERSION };
  if (node) module.exports = api;
  else root.FunRules = api;
})(this);
