/* 질문 게시판 (blog.html, 2026-12-07)
 * Worker https://cpatool-counter.ybackh.workers.dev/qna
 *   GET  → {items:[{id,d,nick,q}]}  공개된 질문(답변 전·후 모두)
 *   POST → {nick,q,hp,ms}  닉네임(선택)·질문만 보낸다. 계산기 입력값·연락처는 보내지 않는다(개인정보처리방침 2·3·5-2항).
 * Worker가 아직 /qna를 모르면(옛 코드) 응답에 items가 없으므로 입력 칸을 열지 않는다(방문 수가 잘못 올라가지 않게 POST도 하지 않음).
 * 답변이 달린 질문은 생성기(make_blog_page.py)가 페이지에 직접 넣고, 여기서는 data-skip 번호를 빼고 보여 준다.
 */
(function () {
  'use strict';
  var API = 'https://cpatool-counter.ybackh.workers.dev/qna';
  var list = document.getElementById('qna-list');
  var form = document.getElementById('qna-form');
  var off = document.getElementById('qna-off');
  if (!list || !form) return;
  var t0 = Date.now();
  var ids = function (s) { return (s || '').split(',').filter(Boolean); };
  var skip = ids(list.getAttribute('data-skip')).concat(ids(list.getAttribute('data-hidden')));

  function render(items) {
    list.textContent = '';
    var shown = items.filter(function (x) { return skip.indexOf(String(x.id)) < 0; });
    if (!shown.length) {
      var p = document.createElement('p'); p.className = 'hint';
      p.textContent = '답변을 기다리는 질문이 없습니다.'; list.appendChild(p); return;
    }
    shown.forEach(function (x) {
      var d = document.createElement('div'); d.className = 'qa';
      var w = document.createElement('p'); w.className = 'qa-who';
      w.textContent = (x.nick || '방문자') + ' · ' + x.d + ' · 답변 준비 중';
      var q = document.createElement('p'); q.style.margin = '4px 0'; q.style.whiteSpace = 'pre-wrap'; q.style.overflowWrap = 'anywhere';
      q.textContent = x.q;
      d.appendChild(w); d.appendChild(q); list.appendChild(d);
    });
  }

  function load() {
    return fetch(API, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !Array.isArray(j.items)) throw new Error('off');
      render(j.items);
      form.hidden = false;
      if (off) off.hidden = true;
    });
  }

  load().catch(function () {
    list.textContent = '';
    if (off) off.textContent = '질문 게시판을 준비하고 있습니다. 그동안 질문은 상담 신청이나 카카오톡 채널로 보내 주세요.';
  });

  var MSG = {
    short: '질문을 10자 이상 적어 주세요.',
    long: '질문은 1,000자까지 쓸 수 있습니다.',
    link: '링크(주소)가 들어간 글은 올릴 수 없습니다.',
    contact: '전화번호·이메일 같은 연락처는 적지 말아 주세요. 개인 상담은 상담 신청을 이용해 주세요.',
    dup: '같은 질문이 이미 올라와 있습니다.',
    full: '오늘 받을 수 있는 질문 수를 넘었습니다. 내일 다시 올려 주세요.',
    fast: '잠시 뒤에 다시 눌러 주세요.'
  };
  var msg = document.getElementById('qna-msg');
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var q = document.getElementById('qna-q').value.trim();
    var nick = document.getElementById('qna-nick').value.trim();
    if (q.length < 10) { msg.textContent = MSG.short; return; }
    var btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    msg.textContent = '올리는 중…';
    fetch(API, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nick: nick, q: q, hp: document.getElementById('qna-hp').value, ms: Date.now() - t0 })
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok) {
        msg.textContent = j.held ? '접수되었습니다. 운영자 확인 뒤 공개됩니다.' : '올라갔습니다. 답변이 달리면 이 페이지에 함께 보입니다.';
        document.getElementById('qna-q').value = '';
        return load();
      }
      msg.textContent = MSG[j && j.err] || '올리지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
    }).catch(function () {
      msg.textContent = '올리지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
    }).then(function () { btn.disabled = false; });
  });
})();
