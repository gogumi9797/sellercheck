/**
 * logic.js — 셀러체크 v1의 분석 엔진.
 * 외부 API·서버 없이 브라우저에서 도는 규칙 기반 분석.
 * DOM을 건드리지 않으므로 node나 테스트 러너에서 그대로 돌려 검증할 수 있다.
 */
(function (root) {
  'use strict';

  var TOPICS = [
    {
      id: 'shipping', name: '배송 지연',
      keys: ['배송', '택배', '출고', '도착', '늦', '지연', '언제', '며칠', '오래 걸'],
      why: '출고 마감 시간과 도착 예정일을 상세페이지에 적으면 "언제 오나요" 문의와 지연 불만이 함께 줄어듭니다.',
      fix: '상세페이지 상단에 "평일 오후 2시 이전 결제 → 당일 출고, 도착까지 평균 2~3일"을 넣으세요.'
    },
    {
      id: 'size', name: '사이즈·크기',
      keys: ['사이즈', '크기', '작', '큼', '맞지', '핏', '길이', '넓', '좁', '실측', '치수'],
      why: '사이즈 혼동은 반품 사유 1위입니다. 실측 표와 손에 든 사진 한 장이 리뷰를 바꿉니다.',
      fix: '단면 실측(어깨·가슴·총장)을 cm로 표로 넣고, 모델 키·착용 사이즈를 한 줄 적으세요.'
    },
    {
      id: 'quality', name: '품질·내구성',
      keys: ['품질', '내구', '파손', '불량', '하자', '마감', '냄새', '세탁', '변색', '찢', '깨'],
      why: '파손·하자 리뷰는 재구매를 가장 크게 깎습니다. 검수 기준과 교환 절차를 먼저 보여주세요.',
      fix: '출고 전 검수 항목 3가지를 상세페이지에 적고, 하자 시 왕복 배송비 부담 주체를 명시하세요.'
    },
    {
      id: 'color', name: '색상·실물 차이',
      keys: ['색', '색상', '실물', '사진과', '다르', '화면', '이미지'],
      why: '"사진과 다르다"는 리뷰는 상세페이지 사진 탓인 경우가 대부분입니다.',
      fix: '자연광 사진 1장과 "모니터에 따라 색이 다르게 보일 수 있습니다" 문구를 함께 넣으세요.'
    },
    {
      id: 'packaging', name: '포장',
      keys: ['포장', '박스', '눌', '찌그러', '테이프', '비닐'],
      why: '포장 불만은 제품이 아니라 배송 중 파손으로 이어집니다.',
      fix: '파손 위험이 있는 제품은 완충재 기준을 정하고, 포장 사진을 상세페이지에 1장 넣으세요.'
    },
    {
      id: 'service', name: '응대·교환',
      keys: ['문의', '답변', '연락', '응대', '환불', '교환', 'as', 'AS', '카톡', '채팅'],
      why: '응대 불만은 제품이 좋아도 별점을 깎습니다. 응답 시간을 약속하면 기대치가 낮아집니다.',
      fix: '"문의는 평일 24시간 내 답변"을 상세페이지와 자동응답에 같은 문구로 넣으세요.'
    },
    {
      id: 'price', name: '가격·배송비',
      keys: ['가격', '비싸', '배송비', '가성비', '할인'],
      why: '가격 불만은 대개 "무엇이 포함됐는지"가 보이지 않아서 생깁니다.',
      fix: '구성품과 사은품을 목록으로 보여주고, 묶음 구매 시 개당 가격을 함께 표시하세요.'
    },
    {
      id: 'expectation', name: '설명·기대 불일치',
      keys: ['설명', '기대', '실망', '광고', '과장', '생각과', '다르네'],
      why: '"생각했던 것과 다르다"는 리뷰는 상세페이지가 과하게 약속한 신호입니다.',
      fix: '상세페이지 첫 3줄에서 "이 제품이 아닌 것"을 한 줄로 먼저 밝히세요.'
    }
  ];

  var NEG = ['별로', '실망', '최악', '안 좋', '안좋', '불만', '환불', '반품', '다르', '파손', '늦',
    '안 와', '하자', '불량', '엉망', '짜증', '화나', '후회', '아쉽', '문제', '오류', '냄새',
    '찌그러', '눌려', '못 쓰', '돈 아깝', '답답', '안 됩', '연락이 안', '못 받', '기다리',
    '이틀째', '하루째', '안 되', '불편', '실수', '누락', '빠졌', '다시 사'];
  var POS = ['좋아', '좋네', '만족', '예뻐', '이뻐', '맘에', '마음에', '재구매', '추천', '친절',
    '빠르', '튼튼', '감사', '훌륭', '최고'];

  var HIGH_SEVERITY = ['환불', '반품', '파손', '불량', '하자', '최악', '안전', '부작용'];

  function containsAny(text, list) {
    var t = String(text || '').toLowerCase();
    for (var i = 0; i < list.length; i++) {
      if (t.indexOf(String(list[i]).toLowerCase()) !== -1) return true;
    }
    return false;
  }

  function detectTopics(text) {
    var out = [];
    for (var i = 0; i < TOPICS.length; i++) {
      if (containsAny(text, TOPICS[i].keys)) out.push(TOPICS[i]);
    }
    return out;
  }

  function detectRating(line) {
    var m = /(?:★|⭐|별점)\s*([1-5])/.exec(line) || /([1-5])\s*점/.exec(line);
    return m ? Number(m[1]) : null;
  }

  function splitReviews(text) {
    var raw = String(text || '').replace(/\r\n/g, '\n').trim();
    if (!raw) return [];
    var blocks = raw.split(/\n\s*\n/);
    if (blocks.length === 1) {
      var lines = raw.split('\n');
      var longs = lines.filter(function (l) { return l.trim().length >= 15; });
      blocks = longs.length >= 2 ? longs : [raw];
    }
    return blocks
      .map(function (b) { return b.replace(/^[-•*\d.\s)]+/, '').trim(); })
      .filter(function (b) { return b.length >= 8; })
      .slice(0, 200);
  }

  function sentiment(text) {
    var neg = containsAny(text, NEG);
    var pos = containsAny(text, POS);
    var rating = detectRating(text);
    if (rating !== null) {
      if (rating <= 3) return 'negative';
      if (rating >= 4 && !neg) return 'positive';
    }
    if (neg && !pos) return 'negative';
    if (neg && pos) return 'mixed';
    if (pos) return 'positive';
    return 'neutral';
  }

  /* ---------- 답글 초안 ---------- */
  var DRAFTS = {
    shipping: [
      '안녕하세요, [브랜드명]입니다. 배송이 늦어 답답하셨을 텐데 먼저 사과드립니다. 현재 출고가 [요일] 기준으로 밀려 있어 [날짜]까지는 순차 발송됩니다. 기다리시는 동안 불편을 덜어드리고자 배송비는 환불해 드렸습니다. 다음 주부터는 평일 오후 2시 이전 주문은 당일 출고로 바꿉니다.',
      '안녕하세요, [브랜드명]입니다. 도착이 예정보다 늦어진 점 확인했습니다. 택배사 사정으로 [지역] 배송이 1~2일 지연되고 있어, 같은 제품을 [날짜]까지 받으실 수 있도록 다시 발송해 두었습니다. 기다리시게 한 만큼 다음 구매에 쓸 수 있는 배송비 쿠폰을 함께 넣어 드리겠습니다.'
    ],
    size: [
      '안녕하세요, [브랜드명]입니다. 사이즈가 맞지 않으셨다니 죄송합니다. 실측 기준으로 [제품]은 [사이즈]가 [숫자]cm이며, [용도]에는 한 사이즈 크신 것을 권해 드립니다. 교환 배송비는 저희가 부담하겠습니다. 원하시는 사이즈만 알려 주시면 오늘 바로 접수하겠습니다.',
      '안녕하세요, [브랜드명]입니다. 실측과 안내가 달라 혼동을 드렸습니다. 상세페이지에 단면 실측표(어깨·가슴·총장)와 모델 착용 사이즈를 이번 주 안에 추가하겠습니다. 교환 또는 환불 중 편하신 쪽으로 진행해 드리고, 반품 택배비는 저희가 부담합니다.'
    ],
    quality: [
      '안녕하세요, [브랜드명]입니다. [제품]에 하자가 있었다니 정말 죄송합니다. 사진 한 장만 보내 주시면 확인 후 새 제품으로 바로 교환 발송해 드리겠습니다(왕복 배송비 저희 부담). 같은 문제가 반복되지 않도록 출고 전 검수 항목을 [항목]까지 늘렸습니다.',
      '안녕하세요, [브랜드명]입니다. 사용 중 파손되어 많이 속상하셨을 것 같습니다. 제품은 [사용 조건]에서 사용하실 때 가장 오래 유지되며, 이번 건은 무상으로 교환해 드리겠습니다. 불편을 겪으신 만큼 환불 원하시면 그쪽으로도 진행해 드립니다.'
    ],
    color: [
      '안녕하세요, [브랜드명]입니다. 실물 색이 사진과 달라 실망하셨다면 죄송합니다. 촬영 조명 때문에 [색상]이 조금 더 [밝게/어둡게] 보였습니다. 자연광 사진을 추가로 올리고, 모니터 환경에 따라 색이 달라질 수 있다는 안내도 함께 넣겠습니다. 교환 원하시면 새 색으로 보내 드립니다.',
      '안녕하세요, [브랜드명]입니다. 색상 혼동을 드려 죄송합니다. 지금 판매 중인 [색상]은 이전 배치보다 [한 톤] 차이가 있어, 안내 문구를 오늘 안에 수정하겠습니다. 다른 색으로 교환하시거나 환불하셔도 되며, 두 경우 모두 배송비는 저희가 부담합니다.'
    ],
    packaging: [
      '안녕하세요, [브랜드명]입니다. 포장이 눌린 상태로 도착했다니 죄송합니다. 같은 문제를 막기 위해 [제품]은 이번 주부터 완충재를 [두 겹]으로 바꿉니다. 받으신 제품에 파손이 있다면 사진 보내 주시는 대로 새 제품으로 교환해 드리겠습니다.'
    ],
    service: [
      '안녕하세요, [브랜드명]입니다. 문의 답변이 늦어 답답하셨을 텐데 사과드립니다. 현재 문의가 몰려 [시간] 이상 걸리고 있어, 이번 주부터 평일 [시간] 내 답변을 목표로 인원을 늘렸습니다. 남겨 주신 내용은 제가 직접 확인해 오늘 안에 처리하겠습니다.'
    ],
    price: [
      '안녕하세요, [브랜드명]입니다. 가격이 부담스러우셨다면 죄송합니다. [제품]은 [구성]이 포함된 가격이며, [묶음 상품]으로 구매하시면 개당 [숫자]원으로 낮아집니다. 혹시 받으신 구성에서 빠진 것이 있다면 알려 주세요, 바로 확인하겠습니다.'
    ],
    expectation: [
      '안녕하세요, [브랜드명]입니다. 기대하신 것과 달라 아쉬우셨겠습니다. 상세페이지에서 [기능]을 강조해 오해를 드린 것 같아, 첫 부분에 "이 제품이 아닌 것"을 분명히 적겠습니다. 환불 원하시면 왕복 배송비 없이 진행해 드립니다.',
      '안녕하세요, [브랜드명]입니다. 설명과 실제가 다르게 느껴지셨다면 저희 안내 부족입니다. 어떤 부분이 달랐는지 한 줄만 알려 주시면 그대로 반영하고, 원하시는 방향(교환/환불)으로 처리하겠습니다. 시간 내어 알려 주셔서 감사합니다.'
    ],
    generic: [
      '안녕하세요, [브랜드명]입니다. 남겨 주신 리뷰 잘 읽었습니다. [문제]로 불편을 드려 죄송합니다. [조치]로 처리해 드리고 싶은데, 편하실 때 주문번호만 알려 주시면 오늘 안에 연락드리겠습니다.',
      '안녕하세요, [브랜드명]입니다. 소중한 의견 감사합니다. 말씀하신 [문제]는 저희가 놓친 부분입니다. [조치]를 진행하고, 같은 일이 반복되지 않도록 [개선]을 반영하겠습니다. 불편 드린 점 다시 한 번 사과드립니다.'
    ]
  };

  var SEVERITY_LABEL = { high: '우선 대응', medium: '확인 필요', low: '참고' };

  function analyzeReviews(text) {
    var reviews = splitReviews(text);
    var counts = {};
    var negative = [];
    var ratings = [];
    var result = {
      total: reviews.length,
      negative: 0,
      positive: 0,
      neutral: 0,
      mixed: 0,
      lowStar: 0,
      avgRating: null,
      topics: [],
      reviews: [],
      recommendations: [],
      topComplaint: null
    };

    reviews.forEach(function (r, idx) {
      var senti = sentiment(r);
      var topics = detectTopics(r);
      var rating = detectRating(r);
      if (rating !== null) ratings.push(rating);
      if (rating !== null && rating <= 3) result.lowStar += 1;

      if (senti === 'negative' || senti === 'mixed') {
        result.negative += 1;
        var severity = containsAny(r, HIGH_SEVERITY) ? 'high' : (topics.length ? 'medium' : 'low');
        var primary = topics[0] ? topics[0].id : 'generic';
        var pool = DRAFTS[primary] || DRAFTS.generic;
        var draft = pool[idx % pool.length];
        topics.forEach(function (t) { counts[t.id] = (counts[t.id] || 0) + 1; });
        negative.push({
          index: idx + 1,
          text: r,
          sentiment: senti,
          rating: rating,
          topics: topics.map(function (t) { return t.name; }),
          severity: severity,
          draft: draft
        });
      } else if (senti === 'positive') {
        result.positive += 1;
      } else {
        result.neutral += 1;
      }
      result.reviews.push({ index: idx + 1, sentiment: senti, topics: topics.map(function (t) { return t.name; }) });
    });

    if (ratings.length) {
      result.avgRating = Math.round((ratings.reduce(function (a, b) { return a + b; }, 0) / ratings.length) * 10) / 10;
    }

    result.topics = Object.keys(counts)
      .map(function (id) {
        var t = TOPICS.filter(function (x) { return x.id === id; })[0];
        var denom = Math.max(1, result.total);
        return { id: id, name: t.name, count: counts[id], share: Math.round((counts[id] / denom) * 100), why: t.why, fix: t.fix };
      })
      .sort(function (a, b) { return b.count - a.count; });

    result.topComplaint = result.topics.length ? result.topics[0] : null;
    result.negativeList = negative;

    result.recommendations = result.topics.slice(0, 3).map(function (t) {
      return { name: t.name, count: t.count, share: t.share, fix: t.fix, why: t.why };
    });
    if (!result.topics.length && result.total) {
      result.recommendations.push({
        name: '뚜렷한 불만 주제 없음', count: 0, share: 0,
        fix: '리뷰들은 대체로 무난합니다. 지금은 상세페이지보다 재구매 유도(2차 구매 쿠폰, 후기 사진 요청)가 효율적입니다.',
        why: '불만 주제가 흩어져 있다는 것은 제품 문제가 크지 않다는 뜻입니다.'
      });
    }
    return result;
  }

  /* ---------- 상세페이지 점검 ---------- */
  var RISKY = [
    { word: '최저가', why: '검증 불가능한 최상급 표현', alt: '합리적인 가격' },
    { word: '최고', why: '검증 불가능한 최상급 표현', alt: '만족도가 높은' },
    { word: '1위', why: '근거 없는 순위 주장', alt: '많이 찾는' },
    { word: '유일', why: '검증 불가능한 표현', alt: '드문' },
    { word: '완벽', why: '과장 표현', alt: '탄탄한' },
    { word: '무조건', why: '조건 없는 보장은 분쟁 소지', alt: '대부분의 경우' },
    { word: '100%', why: '절대적 보장은 분쟁 소지', alt: '대부분' },
    { word: '부작용 없', why: '건강 관련 표현은 별도 규제 대상', alt: '(삭제) ' },
    { word: '치료', why: '의료적 효능 표현', alt: '(삭제) ' },
    { word: '다이어트 보장', why: '효과 보장 표현', alt: '(삭제) ' },
    { word: '최상급', why: '검증 불가능한 최상급 표현', alt: '상급' }
  ];

  function countOccurrences(text, word) {
    var t = String(text || '');
    var w = String(word || '');
    if (!w) return 0;
    var n = 0;
    var i = 0;
    while (true) {
      var at = t.indexOf(w, i);
      if (at === -1) break;
      n += 1;
      i = at + w.length;
    }
    return n;
  }

  function checkListing(input) {
    var title = String(input.title || '').trim();
    var body = String(input.body || '').trim();
    var price = String(input.price || '').trim();
    var images = Number(input.images || 0);
    var combined = title + '\n' + body;
    var issues = [];
    var passed = [];

    function add(id, severity, titleText, detail, fix) {
      issues.push({ id: id, severity: severity, title: titleText, detail: detail, fix: fix });
    }

    // 제목
    if (!title) {
      add('title-missing', 'high', '제목이 비어 있습니다', '상품명이 없으면 검색에도, 광고에도 쓰이지 못합니다.',
        '핵심 키워드를 앞에 두고 30~50자로 작성하세요. 예: "국산 무선 청소기 2종 노즐 포함 화이트"');
    } else {
      if (title.length < 15) {
        add('title-short', 'medium', '제목이 너무 짧습니다 (' + title.length + '자)',
          '15자 미만이면 검색어를 담을 공간이 없습니다.', '제품명 + 핵심 특징 + 용도를 붙여 30자 이상으로 늘리세요.');
      } else if (title.length > 60) {
        add('title-long', 'medium', '제목이 깁니다 (' + title.length + '자)',
          '모바일 검색 결과에서는 30자 안팎만 보입니다.', '앞 30자 안에 핵심 키워드가 모두 들어가게 줄이세요.');
      } else {
        passed.push('제목 길이가 적정합니다 (' + title.length + '자)');
      }
      var symbolCount = (title.match(/[!~★☆♥#@]/g) || []).length;
      if (symbolCount >= 3) {
        add('title-symbols', 'low', '제목에 특수문자가 많습니다 (' + symbolCount + '개)',
          '스마트스토어 검색에서 특수문자는 키워드로 잡히지 않습니다.', '특수문자는 빼고 단어로 채우세요.');
      }
      var words = title.split(/\s+/).filter(Boolean);
      var dup = words.filter(function (w, i) { return words.indexOf(w) !== i; });
      if (dup.length >= 2) {
        add('title-repeat', 'medium', '제목에 같은 단어가 반복됩니다 (' + dup.slice(0, 3).join(', ') + ')',
          '같은 단어 반복은 노출에 도움이 되지 않고 읽기만 나빠집니다.', '한 번만 쓰고, 남는 자리에 다른 검색어를 넣으세요.');
      }
    }

    // 위험 표현
    var riskyFound = [];
    RISKY.forEach(function (r) {
      if (combined.indexOf(r.word) !== -1) riskyFound.push(r);
    });
    if (riskyFound.length) {
      add('risky-claims', 'high', '위험한 표현 ' + riskyFound.length + '건',
        riskyFound.map(function (r) { return '"' + r.word + '"(' + r.why + ')'; }).join(', '),
        '다음처럼 바꾸세요: ' + riskyFound.map(function (r) { return r.word + ' → ' + r.alt.trim(); }).join(' / '));
    } else {
      passed.push('과장·보장 표현이 없습니다');
    }

    // 본문
    if (body.length < 200) {
      add('body-short', 'high', '상세페이지 본문이 짧습니다 (' + body.length + '자)',
        '구매 판단에 필요한 정보(치수·재질·배송·교환)가 들어갈 자리가 없습니다.',
        '최소 400자 이상, 아래 4개 항목을 반드시 넣으세요: 치수, 재질, 배송, 교환/반품.');
    } else {
      passed.push('본문 분량이 충분합니다 (' + body.length + '자)');
    }

    var hasSize = /(cm|Cm|CM|mm|사이즈|치수|실측)/.test(body);
    if (!hasSize) {
      add('no-size', 'medium', '치수·실측 정보가 없습니다',
        '구매자는 사진으로 크기를 가늠하다 실패하고, 그 실패가 리뷰로 남습니다.',
        '단면 실측(가로×세로×높이, 또는 어깨·가슴·총장)을 cm로 적고, 비교 대상(손, A4, 500ml 컵)을 한 줄 넣으세요.');
    } else {
      passed.push('치수·실측 정보가 있습니다');
    }

    var hasMaterial = /(재질|소재|면|폴리|스테인|알루미|원단|성분)/.test(body);
    if (!hasMaterial) {
      add('no-material', 'medium', '재질·소재 정보가 없습니다',
        '재질은 문의가 가장 많은 항목입니다. 없으면 문의로, 문의는 응대 부담으로 바뀝니다.',
        '"재질: 면 100%, 200g"처럼 한 줄로 적으세요. 관리 방법(세탁·세척)도 함께요.');
    } else {
      passed.push('재질·소재 정보가 있습니다');
    }

    var hasShipping = /(배송|출고|택배|도착|평일)/.test(body);
    if (!hasShipping) {
      add('no-shipping', 'high', '배송·출고 안내가 없습니다',
        '배송 문의와 지연 불만의 절반은 "언제 오는지 몰라서" 생깁니다.',
        '"평일 오후 2시 이전 결제 시 당일 출고, 평균 2~3일 도착"을 상단에 넣으세요.');
    } else {
      passed.push('배송 안내가 있습니다');
    }

    var hasReturn = /(교환|반품|환불)/.test(body);
    if (!hasReturn) {
      add('no-return', 'high', '교환·반품 안내가 없습니다',
        '환불 규정이 안 보이면 구매를 망설이고, 망설임은 이탈로 끝납니다.',
        '"수령 후 7일 내 교환/반품, 단순 변심 시 왕복 배송비 구매자 부담"처럼 한 문장으로 명시하세요.');
    } else {
      passed.push('교환·반품 안내가 있습니다');
    }

    var hasCaution = /(주의|유의|참고|권장)/.test(body);
    if (!hasCaution) {
      add('no-caution', 'low', '주의사항·사용 조건이 없습니다',
        '주의사항이 없으면 오용으로 생긴 문제도 리뷰에 남습니다.',
        '"이 제품은 ~에는 적합하지 않습니다" 한 줄을 넣으세요. 반품을 줄이는 가장 싼 방법입니다.');
    } else {
      passed.push('주의사항이 있습니다');
    }

    // 문단 길이
    var paragraphs = body.split(/\n+/).filter(function (p) { return p.trim().length > 0; });
    var longParas = paragraphs.filter(function (p) { return p.length > 220; });
    if (longParas.length) {
      add('long-paragraph', 'low', '모바일에서 읽기 힘든 문단 ' + longParas.length + '개',
        '220자를 넘는 문단은 모바일에서 스크롤만 만들고 읽히지 않습니다.',
        '3~4줄마다 줄바꿈하고, 문단 첫 줄에 결론을 쓰세요.');
    }

    // 이미지
    if (images > 0 && images < 5) {
      add('few-images', 'medium', '이미지가 ' + images + '장뿐입니다',
        '스마트스토어 상세는 이미지가 구매 결정의 절반을 만듭니다.',
        '최소 7장을 권장합니다: 대표, 실물 크기 비교, 사용 장면, 디테일, 구성품, 배송/교환 안내, 리뷰 인용.');
    } else if (images >= 5) {
      passed.push('이미지 수가 충분합니다 (' + images + '장)');
    }

    // 대표 키워드 반복
    var bodyWords = body.replace(/[^가-힣a-zA-Z0-9\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 2; });
    var freq = {};
    bodyWords.forEach(function (w) { freq[w] = (freq[w] || 0) + 1; });
    var stuffed = Object.keys(freq).filter(function (w) { return freq[w] >= 12; });
    if (stuffed.length) {
      add('keyword-stuffing', 'low', '같은 단어가 과하게 반복됩니다 (' + stuffed.slice(0, 3).join(', ') + ')',
        '키워드 반복은 읽기를 방해하고, 최근 검색 로직에서는 도움이 되지 않습니다.',
        '반복 단어를 지우고 그 자리에 구매자가 궁금해할 정보(치수, 사용법, 관리법)를 넣으세요.');
    }

    // 가격
    if (!price) {
      add('no-price', 'low', '가격이 입력되지 않았습니다', '가격 표기 방식은 전환에 영향을 줍니다.', '가격을 입력하면 표기 검사를 함께 해 드립니다.');
    }

    var score = 100;
    issues.forEach(function (i) {
      score -= i.severity === 'high' ? 14 : (i.severity === 'medium' ? 7 : 3);
    });
    score = Math.max(0, Math.min(100, score));

    var grade = score >= 85 ? '좋음' : (score >= 65 ? '보완 필요' : (score >= 40 ? '손실 발생' : '다시 쓰기'));
    return { score: score, grade: grade, issues: issues, passed: passed, counts: {
      high: issues.filter(function (i) { return i.severity === 'high'; }).length,
      medium: issues.filter(function (i) { return i.severity === 'medium'; }).length,
      low: issues.filter(function (i) { return i.severity === 'low'; }).length
    } };
  }

  var api = {
    TOPICS: TOPICS,
    analyzeReviews: analyzeReviews,
    checkListing: checkListing,
    splitReviews: splitReviews,
    sentiment: sentiment,
    detectTopics: detectTopics,
    detectRating: detectRating,
    SEVERITY_LABEL: SEVERITY_LABEL
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SSCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
