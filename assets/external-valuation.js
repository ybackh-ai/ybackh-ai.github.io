/* 자본시장법 외부평가 대상 판정 화면 로직 */
(function () {
  'use strict';
  var X = window.ExternalValuationRules;
  var form = document.getElementById('ev-form');
  var errorBox = document.getElementById('errors');
  var resultBox = document.getElementById('result');

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  var bd = document.getElementById('boardDate');
  if (bd && !bd.value) bd.value = today() < X.NEW_FROM ? X.NEW_FROM : today();
  function isOld() { var s = bd ? bd.value : ''; return !!s && s < X.NEW_FROM; }

  // 요소에 붙은 조건 클래스(only-*)를 모두 만족할 때만 보인다.
  function sync() {
    var t = form.dealType.value, old = isOld();
    var cond = {
      'only-merger': t === 'merger',
      'only-counterparty': t === 'merger' || t === 'business_transfer' || t === 'split_merger' || t === 'share_exchange' || t === 'share_transfer',
      'only-bt': t === 'business_transfer',
      'only-exchange': t === 'share_exchange' || t === 'share_transfer',
      'only-se': t === 'share_exchange',
      'only-st': t === 'share_transfer',
      'only-old': old,
      'only-new': !old,
    };
    Object.keys(cond).forEach(function (c) {
      document.querySelectorAll('.' + c).forEach(function (el) {
        var on = Object.keys(cond).every(function (k) { return !el.classList.contains(k) || cond[k]; });
        el.classList.toggle('hidden', !on);
      });
    });
  }
  form.addEventListener('change', sync);
  if (bd) bd.addEventListener('input', sync);
  sync();

  function v(id) { return document.getElementById(id).value.trim(); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var r = X.evaluate({
      dealType: form.dealType.value, boardDate: bd ? bd.value : '', byLaw: form.byLaw.checked,
      weListed: form.weListed.checked, weKonex: form.weKonex.checked, weSpac: form.weSpac.checked,
      counterpartyType: form.counterpartyType.value, affiliate: form.affiliate.checked,
      weUsesAssetEarnings: form.weUsesAssetEarnings.checked, counterpartyUsesAssetEarnings: form.counterpartyUsesAssetEarnings.checked,
      becomesUnlisted: form.becomesUnlisted.checked, backdoor: form.backdoor.checked, whollyOwnedNoNewShares: form.whollyOwnedNoNewShares.checked,
      ratios: { assets: v('rAssets'), sales: v('rSales'), liabilities: v('rLiab') }, important: form.important.checked, assetViaMarket: form.assetViaMarket.checked,
      exchangeAffiliateException: form.exchangeAffiliateException.checked, transferAffiliateException: form.transferAffiliateException.checked,
    });
    if (r.status === 'INVALID') {
      errorBox.innerHTML = '<ul class="error-list">' + r.errors.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>';
      resultBox.classList.add('hidden');
      return;
    }
    errorBox.innerHTML = '';
    render(r);
  });

  var V = {
    REQUIRED: { cls: 'target', title: '외부평가기관의 평가를 받아야 하는 것으로 판단됩니다' },
    NOT_REQUIRED: { cls: 'not-target', title: '시행령상 외부평가 의무가 없는 것으로 판단됩니다' },
    NOT_APPLICABLE: { cls: 'exempt', title: '자본시장법 합병 등 특례 적용 대상이 아닌 것으로 판단됩니다' },
  };

  function render(r) {
    var x = V[r.status];
    var html = '<div class="result-head"><p class="verdict">' + x.title + '</p><p>' + esc(r.reason) + '</p><p class="hint" style="margin:6px 0 0">적용 규정: ' + esc(r.ruleLabel || '') + '</p></div><div class="result-body">';
    html += '<h3>판정 근거</h3><ul class="basis">' + r.basis.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>';
    html += '<h3>참고</h3><ul class="basis">' + r.notes.map(function (n, i) { return '<li>' + (i === 0 ? '<b>' + esc(n) + '</b>' : esc(n)) + '</li>'; }).join('') + '</ul>';
    html += '<div class="notice">이 결과는 입력하신 거래 조건에 이사회 결의일 기준 자본시장법·시행령을 기계적으로 적용한 참고 자료입니다. 고시·세칙 면제는 반영하지 않았습니다. 계열회사 해당 여부, 금융위원회 고시·금융감독원 시행세칙, 거래 시점의 개정 법령에 따라 결과가 달라질 수 있으므로 이사회 결의 전에 반드시 전문가와 확인하시기 바랍니다. (판정 기준일: ' + r.version + ')</div>';
    html += '<div class="btn-row" style="margin-top:16px"><a class="btn" href="contact.html?topic=fdd">외부평가 상담 신청하기</a>' +
      '<button type="button" class="btn secondary" data-print onclick="window.print()">결과 인쇄</button></div></div>';
    resultBox.className = 'result ' + x.cls;
    resultBox.innerHTML = html;
    resultBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
    var summary = '[외부평가 대상 판정 결과] ' + (r.dealLabel || '') + ' — ' + x.title + ' (' + (r.ruleLabel || '') + ')\n- ' + r.reason;
    try { sessionStorage.setItem('auditCheckSummary', summary); } catch (err) { /* 저장 불가 환경 무시 */ }
  }
})();
