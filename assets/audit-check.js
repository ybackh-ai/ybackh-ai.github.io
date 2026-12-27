/* 외부감사 대상 판정기 화면 로직 */
(function () {
  'use strict';
  var R = window.AuditRules;
  var P = window.AuditReport;
  var KAKAO_CHAT = 'https://pf.kakao.com/_xgxfENX/chat';
  var form = document.getElementById('audit-form');
  var errorBox = document.getElementById('errors');
  var resultBox = document.getElementById('result');

  // 면제 사유 체크박스 생성
  var exWrap = document.getElementById('exemption-list');
  Object.keys(R.EXEMPTIONS).forEach(function (key) {
    var ex = R.EXEMPTIONS[key];
    var label = document.createElement('label');
    label.className = 'choice';
    label.innerHTML = '<input type="checkbox" name="exemptions" value="' + key + '"><span>' + ex.label +
      ' <span class="hint" style="display:inline">(' + ex.basis + ')</span></span>';
    exWrap.appendChild(label);
  });

  // 유한회사 전용 항목 표시
  function syncType() {
    var t = form.companyType.value;
    document.querySelectorAll('.llc-only').forEach(function (el) { el.classList.toggle('hidden', t !== 'llc'); });
    var converted = form.llcRecentlyConverted.checked;
    document.getElementById('members-field').classList.toggle('hidden', t !== 'llc' || converted);
  }
  form.addEventListener('change', syncType);
  syncType();

  // 감사받을 사업연도(2026-12-27): 결산월을 바꾸면 해당 연도를 다시 고른다(직접 고른 뒤에는 그대로 둠)
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var thisYear = Number(today().slice(0, 4)), yearPicked = false;
  for (var y = thisYear - 1; y <= thisYear + 2; y++) form.fyEndYear.add(new Option(y + '년', y));
  function syncYear() {
    if (!yearPicked) {
      var dy = P.defaultYear(today(), Number(form.fyEndMonth.value));
      Array.prototype.forEach.call(form.fyEndYear.options, function (o) { o.defaultSelected = o.selected = Number(o.value) === dy; });
    }
    var p = P.plan({ companyType: 'stock', fyEndMonth: form.fyEndMonth.value, fyEndYear: form.fyEndYear.value, firstAudit: true, today: today() });
    document.getElementById('fy-note').textContent = P.kdate(p.fyStart) + '부터 ' + P.kdate(p.fyEnd) + '까지 감사받아야 하는지를, ' + P.kdate(p.prevEnd) + '에 끝나는 직전 사업연도 숫자로 판정합니다.';
  }
  form.fyEndYear.addEventListener('change', function () { yearPicked = true; syncYear(); });
  form.fyEndMonth.addEventListener('change', syncYear);
  syncYear();

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var input = {
      companyType: form.companyType.value,
      listed: form.listed.checked,
      planningListing: form.planningListing.checked,
      exemptions: Array.prototype.map.call(form.querySelectorAll('input[name=exemptions]:checked'), function (x) { return x.value; }),
      assets: form.assets.value,
      liabilities: form.liabilities.value,
      sales: form.sales.value,
      fiscalMonths: form.fiscalMonths.value,
      employees: form.employees.value,
      members: form.members.value,
      llcRecentlyConverted: form.llcRecentlyConverted.checked,
    };
    var r = R.evaluate(input);

    if (r.status === 'INVALID') {
      errorBox.innerHTML = '<ul class="error-list">' + r.errors.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>';
      errorBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      resultBox.classList.add('hidden');
      return;
    }
    errorBox.innerHTML = '';
    render(r, input);
  });

  var VERDICT = {
    TARGET: { cls: 'target', title: '외부감사 대상으로 판단됩니다' },
    NOT_TARGET: { cls: 'not-target', title: '외부감사 대상이 아닌 것으로 판단됩니다' },
    EXEMPT: { cls: 'exempt', title: '외부감사 면제 대상일 수 있습니다' },
  };

  function render(r, input) {
    var v = VERDICT[r.status];
    var html = '';
    var plan = P.plan({ companyType: input.companyType, fyEndMonth: form.fyEndMonth.value, fyEndYear: form.fyEndYear.value, firstAudit: form.firstAudit.checked, today: today() });
    var fy = P.kdate(plan.fyStart) + ' ~ ' + P.kdate(plan.fyEnd);
    html += '<div class="result-head"><p class="verdict">' + v.title + '</p><p>' + esc(r.reason) + '</p><p>사업연도: ' + fy + '</p></div>';
    html += '<div class="result-body">';
    if (r.status === 'TARGET') html += '<div class="todo"><b>' + esc(plan.todo.title) + '</b> ' + esc(plan.todo.text) + '</div>';

    if (r.criteria.length) {
      html += '<h3>기준별 해당 여부 <span class="hint" style="display:inline">(' + (r.appliedRule === 'llc' ? '유한회사 기준: 5개 중 3개 이상' : '주식회사 기준: 4개 중 2개 이상') + ', 해당 ' + r.metCount + '개)</span></h3>';
      html += '<table><thead><tr><th>기준</th><th class="num">입력값</th><th>해당</th></tr></thead><tbody>';
      r.criteria.forEach(function (c) {
        html += '<tr><td>' + esc(c.label) + '</td><td class="num">' + R.fmt(c.value) + c.unit + '</td><td>' +
          (c.met ? '<span class="mark-yes">해당</span>' : '<span class="mark-no">미해당</span>' + (c.near ? ' <span class="mark-near">근접</span>' : '')) +
          '</td></tr>';
      });
      html += '</tbody></table>';
    }

    if (r.status === 'TARGET') {
      html += '<h3>챙겨야 할 기한</h3><table class="steps"><tbody>' + plan.rows.map(function (x) {
        return '<tr><td><b>' + esc(x.when) + '</b></td><td>' + esc(x.title) + '<span class="hint">' + esc(x.basis) + '</span></td></tr>';
      }).join('') + '</tbody></table><p class="hint">12개월 사업연도 기준이며 공휴일은 반영하지 않았습니다. 정기총회일을 넣어 날짜로 보시려면 <a href="audit-schedule.html">외부감사 일정 계산기</a>를 이용하세요.</p>';
    }

    html += '<h3>판정 근거</h3><ul class="basis">' + r.basis.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>';

    if (r.notes.length) {
      html += '<h3>참고</h3><ul class="basis">' + r.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>';
    }

    html += '<h3>다음 단계</h3>' + nextSteps(r.status);

    html += '<div class="notice">이 결과는 입력하신 수치만으로 외감법 제4조와 시행령 제5조를 기계적으로 적용한 참고 자료입니다. ' +
      '종업원 수 산정 범위, 사업연도 기간, 면제 사유 해당 여부 등은 개별 사실관계에 따라 달라질 수 있으므로, 최종 판단은 공인회계사와 상담하시기 바랍니다. ' +
      '(판정 기준일: ' + r.version + ')</div>';

    // 카카오톡으로 검토 요청: 보낼 글을 먼저 보여 주고, 방문자가 직접 붙여 넣어 보낸다(자동 전송 없음)
    var msg = '외부감사 판정 결과 검토를 부탁드립니다.\n' + (input.companyType === 'llc' ? '유한회사' : '주식회사') + ', 사업연도 ' + fy +
      '\n' + (r.criteria.length ? r.criteria.map(function (c) { return c.label.split(' ')[0] + ' ' + R.fmt(c.value) + c.unit; }).join(', ') : r.reason) +
      '\n판정: ' + v.title + (form.firstAudit.checked ? '\n직전 사업연도에 외부감사를 받지 않음' : '\n직전 사업연도에 외부감사를 받음');
    html += '<div class="review no-print"><h3>이 결과, 공인회계사에게 검토받기</h3>' +
      '<p>버튼을 누르면 아래 내용이 복사되고 카카오톡 상담창이 열립니다. 붙여 넣어 보내시기 전까지는 아무것도 전달되지 않습니다.</p>' +
      '<pre id="review-msg">' + esc(msg) + '</pre>' +
      '<a class="btn kakao" id="review-kakao" href="' + KAKAO_CHAT + '" target="_blank" rel="noopener">내용 복사하고 카카오톡 열기</a>' +
      '<p class="hint" id="review-state" role="status"></p></div>';
    html += '</div>';

    resultBox.className = 'result ' + v.cls;
    resultBox.innerHTML = html;
    resultBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('review-kakao').addEventListener('click', function () { copyText(msg, document.getElementById('review-state')); });

    // 상담 폼으로 결과 요약 전달 (같은 탭 세션 한정)
    var summary = '[외부감사 대상 판정기 결과] ' + v.title + '\n- ' + r.reason +
      (r.criteria.length ? '\n- 입력값: ' + r.criteria.map(function (c) { return c.label.split(' ')[0] + ' ' + R.fmt(c.value) + c.unit; }).join(', ') : '') +
      '\n- 근거: ' + r.basis.join(' / ');
    try { sessionStorage.setItem('auditCheckSummary', summary); } catch (err) { /* 저장 불가 환경 무시 */ }
  }

  function copyText(text, state) {
    // 새 창이 열리면 비동기 복사가 끊길 수 있어, 바로 끝나는 방식부터 쓴다
    var ta = document.createElement('textarea'), ok = false;
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px';
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (err) { /* 지원 안 함 */ }
    document.body.removeChild(ta);
    if (!ok && navigator.clipboard) navigator.clipboard.writeText(text).then(function () { state.textContent = '내용을 복사했습니다. 카카오톡 상담창에 붙여 넣어 보내 주세요.'; }, function () { /* 아래 안내 유지 */ });
    state.textContent = ok ? '내용을 복사했습니다. 카카오톡 상담창에 붙여 넣어 보내 주세요.' : '자동 복사가 되지 않았습니다. 위 내용을 길게 눌러 복사해 주세요.';
  }

  function nextSteps(status) {
    if (status === 'TARGET') {
      return '<ul class="basis">' +
        '<li>감사위원회 설치 의무가 있는 회사는 위 기한과 달리 <b>사업연도 개시일 이전</b>에 감사인을 선임해야 합니다(외감법 제10조제1항).</li>' +
        '<li>처음 감사를 받는 경우 기초잔액 검증, 회계정책 정비 등 준비할 사항이 많으므로 미리 상담받으시길 권합니다.</li>' +
        '<li><a href="audit-prep.html">첫 외부감사 준비 체크리스트</a>로 미리 챙길 자료를 확인해 보세요.</li></ul>';
    }
    if (status === 'NOT_TARGET') {
      return '<ul class="basis">' +
        '<li>현재 기준으로는 법정 외부감사 의무가 없습니다. 다만 투자 유치, 금융기관 대출, 입찰 등을 위해 임의감사를 요구받는 경우가 있습니다.</li>' +
        '<li>판정은 매년 직전 사업연도 수치로 다시 합니다. 회사가 성장 중이라면 결산 직후 다시 확인해 보세요.</li></ul>';
    }
    return '<ul class="basis">' +
      '<li>면제 사유 해당 여부는 등기, 처분, 법적 지위 등 사실관계로 확인해야 합니다. 관련 서류를 갖고 상담받으시길 권합니다.</li></ul>';
  }
})();
