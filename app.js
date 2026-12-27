/* app.js — UI 글루. 분석 자체는 logic.js(SSCore)에서 한다. */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var FREE_PER_DAY = 3;
  var KEY = 'sscheck.usage.v1';

  function today() { return new Date().toISOString().slice(0, 10); }

  function usage() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { day: today(), count: 0 };
      var u = JSON.parse(raw);
      if (u.day !== today()) return { day: today(), count: 0 };
      return { day: u.day, count: Number(u.count) || 0 };
    } catch (e) { return { day: today(), count: 0 }; }
  }

  function bump() {
    var u = usage();
    u.count += 1;
    try { localStorage.setItem(KEY, JSON.stringify(u)); } catch (e) {}
    renderQuota();
  }

  function left() { return Math.max(0, FREE_PER_DAY - usage().count); }

  function trackRun(path, title) {
    if (window.goatcounter && window.goatcounter.count) {
      window.goatcounter.count({ path: path, title: title, event: true, no_session: true });
    }
  }

  function renderQuota() {
    var el = $('#quota');
    if (!el) return;
    el.textContent = left() > 0 ? ('무료 ' + left() + '회 남음') : '무료 횟수 소진';
  }

  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function paywall() {
    var bg = $('#paywall');
    if (bg) bg.classList.add('show');
  }

  function closePaywall() {
    var bg = $('#paywall');
    if (bg) bg.classList.remove('show');
  }

  function guard() {
    if (left() <= 0) { paywall(); return false; }
    return true;
  }

  /* ---------------- tabs ---------------- */
  $$('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      $$('.tab').forEach(function (t) { t.setAttribute('aria-selected', 'false'); });
      tab.setAttribute('aria-selected', 'true');
      $$('.panel').forEach(function (p) { p.classList.remove('active'); });
      var panel = document.getElementById(tab.getAttribute('aria-controls'));
      if (panel) panel.classList.add('active');
    });
  });

  /* ---------------- review panel ---------------- */
  var SAMPLE_REVIEWS = [
    '★1 배송이 너무 늦어서 결국 다른 데서 다시 샀어요. 환불하고 싶습니다.',
    '사이즈가 생각보다 작아서 반품하려고요. 실측 표를 봤는데도 헷갈립니다.',
    '색상이 사진과 너무 달라요. 화면이랑 실물이 완전 다르네요.',
    '포장이 찌그러져서 왔어요. 박스가 눌려 있었습니다.',
    '문의했는데 답변이 이틀째 없어요. 연락이 안 됩니다.',
    '가격 대비 괜찮아요. 배송도 빨랐고 만족합니다.',
    '재구매 의사 있어요. 품질 좋고 친절했습니다.',
    '★5 사진보다 실물이 예뻐요. 선물했는데 좋아하네요.'
  ].join('\n');

  var ta = $('#reviews');
  if (ta) {
    ta.addEventListener('input', function () {
      $('#review-count').textContent = ta.value.length + '자';
    });
  }

  $('#sample-review') && $('#sample-review').addEventListener('click', function () {
    ta.value = SAMPLE_REVIEWS;
    $('#review-count').textContent = ta.value.length + '자';
    toast('예시 리뷰 8건을 넣었습니다');
  });

  $('#clear-review') && $('#clear-review').addEventListener('click', function () {
    ta.value = '';
    $('#review-count').textContent = '0자';
    $('#review-result').innerHTML = '';
  });

  function severityPill(sev) {
    var map = { high: ['r', '우선 대응'], medium: ['a', '확인 필요'], low: ['g', '참고'] };
    var m = map[sev] || map.low;
    return '<span class="pill ' + m[0] + '">' + m[1] + '</span>';
  }

  function renderReview(r) {
    if (!r.total) {
      return '<div class="note">분석할 리뷰를 찾지 못했습니다. 리뷰를 한 줄에 하나씩(또는 빈 줄로 구분해) 붙여넣어 주세요.</div>';
    }
    var html = '';
    html += '<h2 style="margin-top:26px">결과</h2>';
    html += '<div class="stat-row">'
      + '<div class="stat"><b>' + r.total + '</b><span>읽은 리뷰</span></div>'
      + '<div class="stat"><b>' + r.negative + '</b><span>불만 리뷰</span></div>'
      + '<div class="stat"><b>' + (r.topComplaint ? esc(r.topComplaint.name) : '없음') + '</b><span>최다 불만 주제</span></div>'
      + '<div class="stat"><b>' + r.lowStar + '</b><span>별점 3점 이하</span></div>'
      + '</div>';

    if (r.topics.length) {
      html += '<h3 style="margin:18px 0 10px">불만 주제 순위</h3>';
      r.topics.forEach(function (t) {
        html += '<div class="issue">'
          + '<h4>' + esc(t.name) + ' <span class="pill c">' + t.count + '건 · ' + t.share + '%</span></h4>'
          + '<p>' + esc(t.why) + '</p>'
          + '<div class="fix">고칠 곳: ' + esc(t.fix) + '</div>'
          + '</div>';
      });
    }

    if (r.negativeList.length) {
      html += '<h3 style="margin:22px 0 10px">리뷰별 답글 초안 <span style="font-weight:400;font-size:13px;color:var(--muted)">— 대괄호를 실제 정보로 바꿔 보내세요</span></h3>';
      r.negativeList.forEach(function (item, i) {
        html += '<div class="review-out">'
          + '<div class="meta">' + severityPill(item.severity)
          + (item.rating !== null ? '<span class="pill g">★' + item.rating + '</span>' : '')
          + item.topics.map(function (t) { return '<span class="pill c">' + esc(t) + '</span>'; }).join('')
          + '</div>'
          + '<blockquote>' + esc(item.text) + '</blockquote>'
          + '<div class="draft" id="draft-' + i + '">' + esc(item.draft) + '</div>'
          + '<button class="btn ghost small copy" data-copy="draft-' + i + '">초안 복사</button>'
          + '</div>';
      });
    }

    if (r.recommendations.length) {
      html += '<h3 style="margin:22px 0 10px">이번 주에 할 일</h3><ul class="checks">';
      r.recommendations.forEach(function (rec, i) {
        html += '<li><b>' + (i + 1) + '. ' + esc(rec.name) + '</b> — ' + esc(rec.fix) + '</li>';
      });
      html += '</ul>';
    }

    html += '<p class="note" style="margin-top:16px">이 분석은 브라우저에서만 계산되었습니다. 저장되지 않았습니다.</p>';
    return html;
  }

  $('#run-review') && $('#run-review').addEventListener('click', function () {
    if (!guard()) return;
    var text = ta.value.trim();
    if (!text) { toast('리뷰를 먼저 붙여넣어 주세요'); return; }
    var r = window.SSCore.analyzeReviews(text);
    $('#review-result').innerHTML = renderReview(r);
    bump();
    trackRun('run-review', '리뷰 진단 실행');
    bindCopy();
    $('#review-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------------- listing panel ---------------- */
  var SAMPLE_LISTING = {
    title: '최저가 1위 무조건 완벽한 국산 무선 청소기',
    body: '가볍고 조용한 무선 청소기입니다. 좋아요. 문의 주세요.',
    price: '39900',
    images: 2
  };

  $('#sample-listing') && $('#sample-listing').addEventListener('click', function () {
    $('#l-title').value = SAMPLE_LISTING.title;
    $('#l-body').value = SAMPLE_LISTING.body;
    $('#l-price').value = SAMPLE_LISTING.price;
    $('#l-images').value = SAMPLE_LISTING.images;
    toast('점검이 필요한 예시를 넣었습니다');
  });

  $('#clear-listing') && $('#clear-listing').addEventListener('click', function () {
    $('#l-title').value = '';
    $('#l-body').value = '';
    $('#l-price').value = '';
    $('#l-images').value = '';
    $('#listing-result').innerHTML = '';
  });

  function renderListing(res) {
    var band = res.score >= 85 ? '' : (res.score >= 65 ? 'warn' : 'bad');
    var html = '<h2 style="margin-top:26px">점검 결과</h2>';
    html += '<div class="score-band ' + band + '">'
      + '<div class="big">' + res.score + '</div>'
      + '<div><div class="lbl"><b>' + res.grade + '</b> · 100점 만점</div>'
      + '<div class="lbl">우선 수정 ' + res.counts.high + '건 · 보완 ' + res.counts.medium + '건 · 참고 ' + res.counts.low + '건</div></div>'
      + '</div>';
    html += '<div class="bar" style="margin:12px 0 20px"><i style="width:' + res.score + '%"></i></div>';

    if (res.issues.length) {
      html += '<h3 style="margin:0 0 10px">고칠 곳</h3>';
      res.issues.forEach(function (it) {
        var pill = it.severity === 'high' ? 'r' : (it.severity === 'medium' ? 'a' : 'g');
        html += '<div class="issue">'
          + '<h4>' + esc(it.title) + ' <span class="pill ' + pill + '">' + (it.severity === 'high' ? '우선' : it.severity === 'medium' ? '보완' : '참고') + '</span></h4>'
          + '<p>' + esc(it.detail) + '</p>'
          + '<div class="fix">' + esc(it.fix) + '</div>'
          + '</div>';
      });
    } else {
      html += '<div class="note">점검 항목에서 문제를 찾지 못했습니다. 이 정도면 상세페이지는 제 역할을 하고 있습니다.</div>';
    }

    if (res.passed.length) {
      html += '<h3 style="margin:22px 0 10px">잘 된 점</h3><ul class="checks">';
      res.passed.forEach(function (p) { html += '<li>' + esc(p) + '</li>'; });
      html += '</ul>';
    }
    html += '<p class="note" style="margin-top:16px">분석 결과는 참고용입니다. 표현 하나를 바꾸는 것보다, 구매자가 실제로 궁금해하는 정보(치수·재질·배송)를 채우는 것이 먼저입니다.</p>';
    return html;
  }

  $('#run-listing') && $('#run-listing').addEventListener('click', function () {
    if (!guard()) return;
    var title = $('#l-title').value.trim();
    var body = $('#l-body').value.trim();
    if (!title && !body) { toast('상품명이나 본문을 먼저 입력해 주세요'); return; }
    var res = window.SSCore.checkListing({
      title: title,
      body: body,
      price: $('#l-price').value,
      images: $('#l-images').value
    });
    $('#listing-result').innerHTML = renderListing(res);
    bump();
    trackRun('run-listing', '상세페이지 점검 실행');
    $('#listing-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------------- copy ---------------- */
  function bindCopy() {
    $$('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var el = document.getElementById(btn.getAttribute('data-copy'));
        if (!el) return;
        var text = el.textContent;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { toast('복사했습니다'); },
            function () { fallbackCopy(text); });
        } else {
          fallbackCopy(text);
        }
      });
    });
  }

  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); toast('복사했습니다'); }
    catch (e) { toast('복사가 되지 않았습니다. 직접 선택해 주세요.'); }
    document.body.removeChild(area);
  }

  /* ---------------- modal ---------------- */
  $('#paywall-close') && $('#paywall-close').addEventListener('click', closePaywall);
  $('#paywall') && $('#paywall').addEventListener('click', function (e) {
    if (e.target === $('#paywall')) closePaywall();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closePaywall();
  });

  renderQuota();
})();
