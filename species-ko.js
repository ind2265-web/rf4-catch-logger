/* ==========================================================================
   RF4 조과 기록기 — 한국어 어종 사전 (species-ko.js)

   · 목록 출처: kr.rf4-stat.com 의 ‘Directories trophy weight’(한국어판) 어종 목록
     (2026-12-20 조회, 252종). 게임의 한국어 어종 표기와 맞추고, OCR 오탈자를
     정확한 어종 이름으로 '보정(snap)'하거나 입력 폼에서 '추천(suggest)'하기 위한 이름 목록입니다.
     (kr.rf4-stat.com 과 제휴 관계는 없으며, 이름 데이터만 참고했습니다.)
   · 게임 업데이트로 새 어종이 생기면 LIST 배열 끝에 이름을 추가하면 됩니다.
   · 브라우저(globalThis)에 RF4Species 로 노출됩니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var LIST = [
    "C2 슈퍼프릭", "가시 스케이트", "갈색 송어", "강 홍합", "개구리", "거울 잉어",
    "거울 잉어 - 레드 스타바스", "거울 잉어 - 알비노", "거울 잉어 - 유령", "검은 갈치", "검은 잉어", "곤들매기",
    "골든 텐치", "곱사 연어", "곱상어", "굴", "그린랜드 상어", "금눈돔",
    "기자드 샤드", "긴귀 미두갈치", "긴코 서커", "나비 공작 배스", "나즈", "남방 대구",
    "넓적머리 메기", "넙치", "네이바", "넬마", "녹리 (Midorigoi)", "다묵장어",
    "대두어", "대서양 고등어", "대서양 꽁치", "대서양 넙치", "대서양 대구", "대서양 볼락",
    "대서양 연어", "대서양 울프피쉬", "대서양 청어", "대서양 초롱아귀", "도네츠 러프", "돌리 바던 송어",
    "돌묵상어", "동부 시베리아 사루기", "동부 시베리아 철갑상어", "드라이아긴 곤들매기", "딩스 거울 잉어", "딩스 선형 잉어",
    "딩스 향어", "띠볼락", "라도가 연어", "라도가 철갑상어", "라도가 화이트피쉬", "러드",
    "러시안 철갑상어", "러프", "러프헤드 비늘치", "럼프피쉬", "레드 킹 크랩", "레바니도프 곤들매기",
    "로치", "루도가 화이트피쉬", "리푸스", "메기", "모샘치", "모캐",
    "몽골리안 레드핀", "무지개 송어", "묵순", "뭉툭코 열목어", "미거르", "미꾸리",
    "미두갈치", "민대구", "민물 가재", "민물돔", "바벨", "바스타드 철갑상어",
    "바이칼 오물", "발람 화이트피쉬", "발렉", "발트 철갑상어", "백련어", "버팔로",
    "벨로리빗사", "별 철갑상어", "볼가 잰더", "볼호프 화이트피쉬", "부오크사 화이트피쉬", "북극 곤들매기",
    "북극 사루기", "북극 스케이트", "북극 오물", "북대서양 대구", "북방 울프피쉬", "붉은 곤들매기",
    "붉은개복치", "붉은귀 선피쉬", "붕어", "붕장어", "브라운 크랩", "브라즈니코프 청어",
    "브림", "블랙 루프", "블랙 버팔로", "블랙 스파인드 청어", "블랙 크래피", "블랙 화이트피쉬",
    "블루 링", "블루 브림", "블루길", "비늘 잉어", "비늘 잉어 - 레드 스타바스", "비늘 잉어 - 알비노",
    "비늘 잉어 - 유령", "비악상어", "빔바", "빙어", "뾰족코 열목어", "사루기",
    "사백 (Yotsushiro)", "산천어", "선형 잉어", "선형 잉어 - 알비노", "선형 잉어 - 유령", "세반 송어",
    "셰마야", "스몰 서던 큰가시고기", "스비르 화이트피쉬", "스텔렛 철갑상어", "스톤 배스", "시마연어",
    "시베리아 돌 미꾸리", "시베리아 둑중개", "시베리아 로치", "시베리아 모샘치", "시베리아 스텔렛 철갑상어", "시베리아 칠성장어",
    "시베리아 황어", "시베리아 흰송어", "시셀", "아귀", "아메리칸 가자미", "아무르 메기",
    "아스프", "아시안 빙어", "아이슬란드 가리비", "알비노 메기", "알비노 바벨", "알비노 초어",
    "앨리게이터 가아", "야생 잉어", "얼룩 메기", "얼룩홍합", "에스마르크 미두갈치", "오색 (Goshiki)",
    "오스트로그 화이트피쉬", "왕연어", "왜몰개", "우구이", "우크라이나 칠성장어", "워모스",
    "월아이", "유러피안 가자미", "유러피안 대구", "유러피안 오징어", "유러피안 키메라", "유러피안 헤이크",
    "은연어", "이데", "이스턴 브림", "작은입 배스", "장어", "잰더",
    "적사 (Hi Utsuri)", "점박이 가아", "점박이 배스", "점박이 울프피쉬", "정어리", "주둥가자미",
    "주름상어", "줄무늬 배스", "지벨 잉어", "짧은 머리 바벨", "짧은뿔 둑중개", "차이니즈 슬리퍼",
    "참다랑어", "처브", "천황 (Asagi)", "청가시고기", "초어", "치르",
    "카라세 잉어", "카스피해 갈색 송어", "카스피해 로치", "카스피해 벨루가", "카스피해 칠성장어", "카스피해 쿠툼",
    "칼루가", "캄차카 무지개 송어", "커스크", "케슬러의 청어", "쿠오리 곤들매기", "쿠오리 화이트피쉬",
    "크볼스도르프스키 텐치", "큰가시고기", "큰붉은 볼락", "큰입 배스", "클루포넬라", "타란",
    "타이멘", "태평양 칠성장어", "터봇", "텐치", "투군", "파이크",
    "퍼치", "펌프킨시드 선피쉬", "페르시안 철갑상어", "펠레드", "폰틱 샤드", "프레임 사이드 잉어",
    "프레임 사이드 잉어 - 알비노", "프레임 사이드 잉어 - 유령", "피라미", "하이브리드 줄무늬 배스", "해덕", "향어",
    "향어 - 알비노", "향어 - 유령", "험프백 화이트피쉬", "호수 송어", "호수 피라미", "홍백 (Kohaku)",
    "홍송어", "홍연어", "홍합", "화이트 링", "화이트 배스", "화이트 브림",
    "화이트 아이 브림", "화이트 크래피", "황금 (Ogon)", "황새치", "황어", "회색 곤들매기",
    "흑해 벨루가", "흑해 셰마야", "흑해 송어", "흑해 쿠툼", "흰송어", "흰연어"
  ];

  /* ---------- 문자열 정규화 ---------- */
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^0-9a-z가-힣]+/g, '');
  }
  function baseName(n) {
    return String(n).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function splitSyllable(ch) {
    var code = ch.codePointAt(0);
    if (code < 0xAC00 || code > 0xD7A3) return null;
    var c = code - 0xAC00;
    return [Math.floor(c / 588), Math.floor((c % 588) / 28), c % 28]; // 초성·중성·종성 인덱스
  }
  var JUNG_H = 'ㅗㅛㅜㅠ';
  var JUNG_V = 'ㅏㅑㅓㅕㅐㅔㅒㅖㅣ';
  var JONG_GROUPS = ['ㄱㄲㅋ', 'ㄷㄸㅌ', 'ㅂㅃㅍ', 'ㅅㅆㅈㅉㅊ', 'ㅇㅎ'];
  function jamoCost(a, b, kind) {
    // kind: 'cho' | 'jung' | 'jong' — 인덱스를 글자로 바꿔 비교
    if (a === b) return 0;
    if (kind === 'jung') {
      var ca = String.fromCharCode(0x314F + a - 0), cb = String.fromCharCode(0x314F + b - 0);
      // 호환 자모(ㅏ..ㅣ)로 변환: 0x314F + 중성 인덱스
      if (JUNG_H.indexOf(ca) >= 0 && JUNG_H.indexOf(cb) >= 0) return 0.3;
      if (JUNG_V.indexOf(ca) >= 0 && JUNG_V.indexOf(cb) >= 0) return 0.38;
      return 0.9;
    }
    var cho = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
    var jong = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
    var sa = kind === 'cho' ? cho.charAt(a) : jong[a];
    var sb = kind === 'cho' ? cho.charAt(b) : jong[b];
    if (sa === sb) return 0;
    if (!sa || !sb) return 0.75; // 받침이 붙거나 빠진 경우
    for (var i = 0; i < JONG_GROUPS.length; i++) {
      if (JONG_GROUPS[i].indexOf(sa) >= 0 && JONG_GROUPS[i].indexOf(sb) >= 0) return 0.4;
    }
    return 1; // 다른 글자 계열
  }
  /* 한 음절 → 한 음절 치환 비용 (0~1) */
  function syllCost(a, b) {
    if (a === b) return 0;
    var A = splitSyllable(a), B = splitSyllable(b);
    if (!A || !B) return 1;
    return (jamoCost(A[0], B[0], 'cho') + jamoCost(A[1], B[1], 'jung') + jamoCost(A[2], B[2], 'jong')) / 3;
  }
  /* 가중 레벤슈타인 유사도 (0~1) */
  function syllSim(a, b) {
    var A = Array.from(a), B = Array.from(b);
    var m = A.length, n = B.length;
    if (!m || !n) return 0;
    var prev = new Array(n + 1), cur = new Array(n + 1), i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) {
        var del = prev[j] + 1, ins = cur[j - 1] + 1, sub = prev[j - 1] + syllCost(A[i - 1], B[j - 1]);
        cur[j] = Math.min(del, ins, sub);
      }
      var t = prev; prev = cur; cur = t;
    }
    return Math.max(0, 1 - prev[n] / Math.max(m, n));
  }

  /* ---------- 색인 ---------- */
  var INDEX = LIST.map(function (name) {
    var keys = [norm(name)];
    var base = norm(baseName(name));
    if (base && keys.indexOf(base) < 0) keys.push(base);
    return { name: name, keys: keys, len: keys[0].length };
  });
  var EXACT = Object.create(null);
  for (var i = 0; i < INDEX.length; i++) {
    for (var j = 0; j < INDEX[i].keys.length; j++) {
      if (!EXACT[INDEX[i].keys[j]]) EXACT[INDEX[i].keys[j]] = INDEX[i].name;
    }
  }

  /* ---------- 점수 계산 ---------- */
  function scoreAll(raw) {
    var q = norm(raw);
    if (!q) return [];
    var out = [];
    for (var i = 0; i < INDEX.length; i++) {
      var e = INDEX[i];
      var best = null;
      for (var k = 0; k < e.keys.length; k++) {
        var key = e.keys[k];
        if (Math.abs(key.length - q.length) > 1) continue; // 글자 수가 1개 넘게 다르면 다른 어종으로 봄
        var s = syllSim(q, key);
        if (!best || s > best.score) best = { name: e.name, key: key, score: s };
      }
      if (best) out.push(best);
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }

  /**
   * OCR/입력 이름을 사전 어종에 맞춘다.
   * 반환: { name(보정된 이름 또는 원문), raw, matched, exact, score, changed }
   */
  function match(raw) {
    var orig = String(raw == null ? '' : raw).trim();
    var q = norm(orig);
    if (!q) return { name: orig, raw: orig, matched: false, exact: false, score: 0, changed: false };
    if (EXACT[q]) {
      return { name: EXACT[q], raw: orig, matched: true, exact: true, score: 1, changed: EXACT[q] !== orig };
    }
    // 한글이 없는 이름(영문 OCR 등)은 건드리지 않는다
    if (!/[가-힣]/.test(q)) return { name: orig, raw: orig, matched: false, exact: false, score: 0, changed: false };
    var scored = scoreAll(orig);
    if (!scored.length) return { name: orig, raw: orig, matched: false, exact: false, score: 0, changed: false };
    var top = scored[0];
    var second = null;
    for (var i = 1; i < scored.length; i++) {
      if (scored[i].name !== top.name) { second = scored[i]; break; }
    }
    // 2음절 이름은 오인식 위험이 커서 더 엄격하게, 3음절 이상은 조금 너그럽게
    var qLen = Array.from(q).length;
    var threshold = qLen <= 2 ? 0.88 : 0.84;
    var ambiguous = !!(second && (top.score - second.score) < 0.035);
    if (top.score >= threshold && !ambiguous) {
      return { name: top.name, raw: orig, matched: true, exact: false, score: top.score, changed: top.name !== orig };
    }
    return { name: orig, raw: orig, matched: false, exact: false, score: top.score, changed: false };
  }

  /**
   * 입력 폼에서 추천할 비슷한 어종 목록 (정확 일치하면 빈 배열)
   */
  function suggest(raw, limit) {
    limit = limit || 5;
    var orig = String(raw == null ? '' : raw).trim();
    var q = norm(orig);
    if (!q) return [];
    if (EXACT[q]) return [];
    var scored = scoreAll(orig);
    var out = [];
    var seen = Object.create(null);
    // 1) 이름/키 안에 검색어가 들어가는 어종 먼저 (예: "송어" → 갈색 송어, 무지개 송어 …)
    for (var i = 0; i < INDEX.length && out.length < limit; i++) {
      var e = INDEX[i];
      for (var k = 0; k < e.keys.length; k++) {
        if (e.keys[k].indexOf(q) >= 0 && !seen[e.name]) { seen[e.name] = 1; out.push({ name: e.name, score: 0.99, reason: 'contains' }); break; }
      }
    }
    // 2) 유사도가 높은 어종 (오탈자 보정 추천)
    for (var s = 0; s < scored.length && out.length < limit; s++) {
      var c = scored[s];
      if (c.score < 0.55 || seen[c.name]) continue;
      seen[c.name] = 1; out.push({ name: c.name, score: c.score, reason: 'fuzzy' });
    }
    return out.slice(0, limit);
  }

  global.RF4Species = {
    list: LIST,
    count: LIST.length,
    norm: norm,
    baseName: baseName,
    similarity: syllSim,
    match: match,
    suggest: suggest,
  };
})(typeof window !== 'undefined' ? window : globalThis);
