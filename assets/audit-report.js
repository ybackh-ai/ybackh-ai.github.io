/*
 * 외부감사 대상 판정 결과에 붙는 "지금 할 일"과 기한 (순수 함수, 브라우저·Node 공용)
 * 날짜와 근거 조문은 audit-schedule.js가 계산한 값을 그대로 쓴다(같은 규칙을 두 곳에 두지 않음).
 */
(function (root) {
  'use strict';
  var S = typeof module !== 'undefined' && module.exports ? require('./audit-schedule.js') : root.AuditSchedule;

  function kdate(s) { var p = s.split('-'); return p[0] + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일'; }
  function dayBefore(s) { return new Date(Date.parse(s + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10); }

  // 감사받을 사업연도의 기본값: 지금 사업연도의 마지막 두 달이면 다음 사업연도, 아니면 지금 사업연도
  function defaultYear(today, month) {
    var y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
    var end = m <= month ? y : y + 1;
    var left = (end - y) * 12 + month - m; // 끝나는 달까지 남은 달 수
    return left <= 1 ? end + 1 : end;
  }

  /** input: { companyType, fyEndMonth, fyEndYear, firstAudit, today: 'YYYY-MM-DD' } */
  function plan(input) {
    var c = S.calculate({ companyType: input.companyType, fyEndMonth: input.fyEndMonth, fyEndYear: input.fyEndYear, firstAudit: input.firstAudit });
    if (c.status !== 'OK') return null;
    function get(k) { return c.items.filter(function (x) { return x.key === k; })[0]; }
    var a = get('appoint'), prevEnd = dayBefore(c.fyStart), today = input.today;
    var stage = input.firstAudit && today <= prevEnd ? 'before' : today <= (a.weekendNext || a.date) ? 'appoint' : 'late';
    var until = '감사인 선임 기한은 ' + kdate(a.date) + '(' + a.weekday + ')까지입니다.' + (a.weekendNext ? ' 주말이니 그 전에 마치는 편이 안전합니다.' : '');
    var todo;
    if (stage === 'before') {
      todo = { title: kdate(prevEnd) + '에 재고를 세고 기록을 남겨 두세요.', text: '첫 감사에서는 이날의 잔액부터 확인합니다. 재고 실사 기록이 없으면 다른 방법으로 입증해야 해서 시간이 더 걸립니다. ' + until };
    } else if (stage === 'appoint') {
      todo = { title: '감사인을 먼저 선임하세요.', text: until + (input.firstAudit ? ' 첫 감사라면 ' + kdate(prevEnd) + ' 기준 재고 실사 기록과 예금·차입금 잔액증명서도 찾아 두세요.' : '') };
    } else {
      todo = { title: '감사인을 선임했는지 확인하세요.', text: '선임 기한(' + kdate(a.date) + ')이 지났습니다. 아직 선임하지 않았다면 서둘러 상담받으시길 권합니다.' };
    }
    var rows = [];
    if (input.firstAudit) rows.push({ date: prevEnd, when: kdate(prevEnd), title: '재고 실사, 예금·차입금 잔액 확인', basis: '첫 감사의 기초잔액 자료(법정 기한이 아니라 준비 사항)' });
    rows.push({ date: a.date, when: kdate(a.date) + '(' + a.weekday + ')까지', title: '감사인 선임', basis: a.rule + ', ' + a.basis });
    [['appointReport', '감사인 선임 보고'], ['fsSubmit', '감사 전 재무제표를 감사인에게 제출'], ['auditReport', '감사인에게서 감사보고서 수령']].forEach(function (k) {
      var x = get(k[0]);
      rows.push({ date: null, when: x.rule, title: k[1], basis: x.basis });
    });
    return { stage: stage, fyStart: c.fyStart, fyEnd: c.fyEnd, prevEnd: prevEnd, appoint: a, todo: todo, rows: rows };
  }

  var api = { plan: plan, defaultYear: defaultYear, kdate: kdate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AuditReport = api;
})(this);
