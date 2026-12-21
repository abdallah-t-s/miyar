/* مِعيار | MIYAR — core.js
   منطق الأدوات: دوال نقية تُستخدم في الصفحات، وقابلة للاختبار في Node. */
(function (root) {
  'use strict';

  var AR_DIACRITICS = /[\u064B-\u0652\u0670\u0640]/g;
  var LETTER = /\p{L}/u;
  var DIGIT = /\p{Nd}/u;
  var PUNCT = /\p{P}/u;
  var SYMBOL = /\p{S}/u;

  var STOPWORDS = ['في', 'من', 'على', 'إلى', 'الى', 'عن', 'أن', 'ان', 'إن', 'او', 'أو', 'و', 'ثم', 'لكن',
    'هذا', 'هذه', 'ذلك', 'التي', 'الذي', 'الذين', 'ما', 'لا', 'لم', 'لن', 'قد', 'كان', 'كانت', 'هو', 'هي',
    'مع', 'بين', 'كل', 'بعض', 'حتى', 'اذا', 'إذا', 'كما', 'بل', 'the', 'a', 'an', 'and', 'or', 'of', 'to',
    'in', 'is', 'are', 'was', 'were', 'it', 'that', 'this', 'for', 'on', 'with', 'as', 'by', 'at', 'be'];

  function chars(str) { return Array.from(String(str)); }

  function normalizeWord(w) {
    return w.replace(/^[\p{P}\p{S}]+/u, '').replace(/[\p{P}\p{S}]+$/u, '');
  }

  /* ---------- عدّ النص ---------- */
  function countText(text) {
    text = String(text == null ? '' : text);
    var trimmed = text.trim();
    var list = chars(text);
    var words = trimmed ? trimmed.split(/\s+/).filter(function (w) { return normalizeWord(w) !== ''; }) : [];
    var sentences = trimmed ? trimmed.split(/[.!?؟…]+/).filter(function (s) { return s.trim() !== ''; }).length : 0;
    if (trimmed && sentences === 0) sentences = 1;
    var paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter(function (p) { return p.trim() !== ''; }).length : 0;
    var lines = text.split('\n').filter(function (l) { return l.trim() !== ''; }).length;

    var freq = Object.create(null);
    words.forEach(function (w) {
      var clean = normalizeWord(w).replace(AR_DIACRITICS, '').toLowerCase();
      if (!clean || clean.length < 2) return;
      if (STOPWORDS.indexOf(clean) !== -1) return;
      freq[clean] = (freq[clean] || 0) + 1;
    });
    var top = Object.keys(freq).map(function (k) { return { word: k, count: freq[k] }; })
      .sort(function (a, b) { return b.count - a.count || a.word.localeCompare(b.word, 'ar'); })
      .slice(0, 8);

    var unique = Object.keys(freq).length;
    var minutes = words.length ? Math.max(1, Math.round(words.length / 200)) : 0;

    return {
      words: words.length,
      chars: list.length,
      charsNoSpaces: list.filter(function (c) { return !/\s/.test(c); }).length,
      sentences: sentences,
      paragraphs: paragraphs,
      lines: lines,
      uniqueWords: unique,
      readingMinutes: minutes,
      topWords: top
    };
  }

  /* ---------- تفصيل الحروف ---------- */
  function analyzeChars(text) {
    text = String(text == null ? '' : text);
    var list = chars(text);
    var out = { total: list.length, noSpaces: 0, letters: 0, arabic: 0, latin: 0, digits: 0, spaces: 0, punct: 0, symbols: 0, newlines: 0, graphemes: 0 };
    list.forEach(function (c) {
      if (/\s/.test(c)) { out.spaces++; if (c === '\n') out.newlines++; return; }
      out.noSpaces++;
      if (DIGIT.test(c)) { out.digits++; return; }
      if (LETTER.test(c)) {
        out.letters++;
        if (/[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF]/.test(c)) out.arabic++;
        else if (/[A-Za-z\u00C0-\u024F]/.test(c)) out.latin++;
        return;
      }
      if (PUNCT.test(c)) { out.punct++; return; }
      if (SYMBOL.test(c)) out.symbols++;
    });
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      var seg = new Intl.Segmenter('ar', { granularity: 'grapheme' });
      var n = 0;
      for (var _ of seg.segment(text)) n++;
      out.graphemes = n;
    } else {
      out.graphemes = list.length;
    }
    return out;
  }

  /* ---------- تحويل الوحدات ---------- */
  var UNITS = {
    length: {
      label: 'الطول', base: 'متر',
      units: { mm: ['ملليمتر', 0.001], cm: ['سنتيمتر', 0.01], m: ['متر', 1], km: ['كيلومتر', 1000],
        inch: ['بوصة', 0.0254], ft: ['قدم', 0.3048], yd: ['يارد', 0.9144], mi: ['ميل', 1609.344] }
    },
    mass: {
      label: 'الوزن', base: 'كيلوجرام',
      units: { mg: ['ملليجرام', 1e-6], g: ['جرام', 0.001], kg: ['كيلوجرام', 1], ton: ['طن', 1000],
        lb: ['رطل', 0.45359237], oz: ['أونصة', 0.028349523125] }
    },
    area: {
      label: 'المساحة', base: 'متر مربع',
      units: { cm2: ['سنتيمتر مربع', 0.0001], m2: ['متر مربع', 1], km2: ['كيلومتر مربع', 1e6],
        feddan: ['فدان', 4200.83], acre: ['أكر', 4046.8564224], ft2: ['قدم مربع', 0.09290304] }
    },
    volume: {
      label: 'الحجم', base: 'لتر',
      units: { ml: ['ملليلتر', 0.001], l: ['لتر', 1], m3: ['متر مكعب', 1000],
        cup: ['كوب', 0.2365882365], gal: ['جالون أمريكي', 3.785411784] }
    },
    time: {
      label: 'الوقت', base: 'ثانية',
      units: { s: ['ثانية', 1], min: ['دقيقة', 60], h: ['ساعة', 3600], day: ['يوم', 86400], week: ['أسبوع', 604800] }
    },
    speed: {
      label: 'السرعة', base: 'متر/ثانية',
      units: { mps: ['متر/ثانية', 1], kph: ['كم/ساعة', 1 / 3.6], mph: ['ميل/ساعة', 0.44704], knot: ['عقدة', 0.514444] }
    },
    data: {
      label: 'البيانات', base: 'بايت',
      units: { B: ['بايت', 1], KB: ['كيلوبايت', 1024], MB: ['ميجابايت', 1048576],
        GB: ['جيجابايت', 1073741824], TB: ['تيرابايت', 1099511627776] }
    },
    temp: { label: 'الحرارة', base: 'سيلزيوس', units: { C: ['سيلزيوس', 1], F: ['فهرنهايت', 1], K: ['كلفن', 1] } }
  };

  function convertUnit(category, value, from, to) {
    var cat = UNITS[category];
    if (!cat) throw new Error('فئة غير معروفة: ' + category);
    if (!cat.units[from] || !cat.units[to]) throw new Error('وحدة غير معروفة');
    var v = Number(value);
    if (!isFinite(v)) throw new Error('قيمة غير رقمية');
    if (category === 'temp') {
      var c = from === 'C' ? v : from === 'F' ? (v - 32) * 5 / 9 : v - 273.15;
      var out = to === 'C' ? c : to === 'F' ? c * 9 / 5 + 32 : c + 273.15;
      return round(out, 6);
    }
    var baseValue = v * cat.units[from][1];
    return round(baseValue / cat.units[to][1], 10);
  }

  function round(n, digits) {
    var f = Math.pow(10, digits);
    var r = Math.round((n + Number.EPSILON) * f) / f;
    return r === 0 ? 0 : r;
  }

  function formatNumber(n) {
    if (typeof n !== 'number') return String(n);
    var abs = Math.abs(n);
    if (abs !== 0 && (abs < 1e-4 || abs >= 1e9)) {
      return n.toExponential(6).replace(/(\.\d*?)0+e/, '$1e').replace(/\.e/, 'e').replace(/e([+-])0*(\d)/, 'e$1$2');
    }
    return String(parseFloat(n.toFixed(8)));
  }

  /* ---------- تنسيق المراجع ---------- */
  function splitAuthors(raw) {
    return String(raw || '').split(';').map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function isLatin(s) { return /[A-Za-z]/.test(s) && !/[\u0600-\u06FF]/.test(s); }

  function initials(firstNames) {
    return firstNames.split(/\s+/).filter(Boolean).map(function (p) {
      return p.replace(/\./g, '').charAt(0).toUpperCase() + '.';
    }).join(' ');
  }

  // يقبل "اللقب، الاسم" أو "الاسم الكامل"؛ يعيد {last, first, full}
  function parseName(raw) {
    var s = raw.trim().replace(/\s+/g, ' ');
    var comma = s.indexOf('،') !== -1 ? s.indexOf('،') : s.indexOf(',');
    if (comma !== -1) {
      var last = s.slice(0, comma).trim();
      var first = s.slice(comma + 1).trim();
      return { last: last, first: first, full: s, inverted: true };
    }
    return { last: '', first: '', full: s, inverted: false };
  }

  function apaAuthor(name) {
    var p = parseName(name);
    if (!p.inverted) return p.full;
    if (!isLatin(p.full)) return p.last + '، ' + p.first;
    return p.last + ', ' + initials(p.first);
  }

  function mlaFirst(name) {
    var p = parseName(name);
    if (!p.inverted) return p.full;
    if (!isLatin(p.full)) return p.last + '، ' + p.first;
    return p.last + ', ' + p.first;
  }

  function mlaOther(name) {
    var p = parseName(name);
    if (!p.inverted) return p.full;
    return p.first + ' ' + p.last;
  }

  function listAPA(authors) {
    if (!authors.length) return '';
    if (authors.length === 1) return apaAuthor(authors[0]);
    if (authors.length === 2) return apaAuthor(authors[0]) + ', & ' + apaAuthor(authors[1]);
    return authors.slice(0, -1).map(apaAuthor).join(', ') + ', & ' + apaAuthor(authors[authors.length - 1]);
  }

  function listMLA(authors) {
    if (!authors.length) return '';
    if (authors.length === 1) return mlaFirst(authors[0]);
    if (authors.length === 2) return mlaFirst(authors[0]) + ', and ' + mlaOther(authors[1]);
    return mlaFirst(authors[0]) + ', et al.';
  }

  function listChicago(authors) {
    if (!authors.length) return '';
    if (authors.length === 1) return mlaFirst(authors[0]);
    if (authors.length === 2) return mlaFirst(authors[0]) + ', and ' + mlaOther(authors[1]);
    return mlaFirst(authors[0]) + ' et al.';
  }

  function listIEEE(authors) {
    return authors.map(function (a) {
      var p = parseName(a);
      if (!p.inverted) return p.full;
      return initials(p.first) + ' ' + p.last;
    }).join(', ');
  }

  function year(d) { return d.year ? String(d.year).trim() : 'د.ت.'; }

  function pageRange(pages) { return String(pages || '').trim().replace(/\s*[-–—]\s*/, '–'); }

  function formatCitation(data, style) {
    var authors = splitAuthors(data.authors);
    var t = String(data.title || '').trim();
    var y = year(data);
    var type = data.type || 'book';
    var publisher = String(data.publisher || '').trim();
    var journal = String(data.journal || '').trim();
    var vol = String(data.volume || '').trim();
    var issue = String(data.issue || '').trim();
    var pages = pageRange(data.pages);
    var url = String(data.url || '').trim();
    var site = String(data.site || '').trim();
    var accessed = String(data.accessed || '').trim();

    if (style === 'apa') {
      if (type === 'journal') {
        var src = journal ? '*' + journal + '*' : '';
        if (vol) src += ', *' + vol + '*';
        if (issue) src += '(' + issue + ')';
        if (pages) src += ', ' + pages;
        return (authors.length ? listAPA(authors) + ' ' : '') + '(' + y + '). ' + t + '. ' +
          (src ? src + '.' : '') + (url ? ' ' + url : '');
      }
      if (type === 'web') {
        var head = authors.length ? listAPA(authors) + ' (' + y + '). ' : '(' + y + '). ';
        var tail = (site ? site + '. ' : '') + (url || '') + (accessed ? ' (تاريخ الاطلاع: ' + accessed + ')' : '');
        return authors.length ? head + '*' + t + '*. ' + tail : '*' + t + '*. ' + head + tail;
      }
      return (authors.length ? listAPA(authors) + ' ' : '') + '(' + y + '). *' + t + '*. ' +
        (publisher ? publisher + '.' : '') + (url ? ' ' + url : '');
    }

    if (style === 'mla') {
      if (type === 'journal') {
        return (authors.length ? listMLA(authors) + '. ' : '') + '"' + t + '." ' +
          (journal ? '*' + journal + '*' : '') + (vol ? ', vol. ' + vol : '') +
          (issue ? ', no. ' + issue : '') + ', ' + y + (pages ? ', pp. ' + pages : '') + '.' +
          (url ? ' ' + url + '.' : '');
      }
      if (type === 'web') {
        return (authors.length ? listMLA(authors) + '. ' : '') + '"' + t + '." ' +
          (site ? '*' + site + '*, ' : '') + y + '.' + (url ? ' ' + url + '.' : '') +
          (accessed ? ' Accessed ' + accessed + '.' : '');
      }
      return (authors.length ? listMLA(authors) + '. ' : '') + '*' + t + '*. ' +
        (publisher ? publisher + ', ' : '') + y + '.';
    }

    if (style === 'chicago') {
      if (type === 'journal') {
        return (authors.length ? listChicago(authors) + '. ' : '') + '"' + t + '." ' +
          (journal ? '*' + journal + '*' : '') + (vol ? ' ' + vol : '') +
          (issue ? ', no. ' + issue : '') + ' (' + y + ')' + (pages ? ': ' + pages : '') + '.' + (url ? ' ' + url + '.' : '');
      }
      if (type === 'web') {
        return (authors.length ? listChicago(authors) + '. ' : '') + '"' + t + '." ' +
          (site ? site + '. ' : '') + (y !== 'د.ت.' ? y + '. ' : '') + (url ? url + '.' : '') +
          (accessed ? ' اطلُع عليه ' + accessed + '.' : '');
      }
      return (authors.length ? listChicago(authors) + '. ' : '') + '*' + t + '*. ' +
        (publisher ? publisher + ', ' : '') + y + '.' + (url ? ' ' + url + '.' : '');
    }

    if (style === 'ieee') {
      if (type === 'journal') {
        return (authors.length ? listIEEE(authors) + ', ' : '') + '"' + t + '," ' +
          (journal ? '*' + journal + '*' : '') + (vol ? ', vol. ' + vol : '') +
          (issue ? ', no. ' + issue : '') + (pages ? ', pp. ' + pages : '') + ', ' + y + '.' + (url ? ' ' + url : '');
      }
      if (type === 'web') {
        return (authors.length ? listIEEE(authors) + ', ' : '') + '"' + t + '," ' +
          (site ? site + ', ' : '') + y + '. [Online]. Available: ' + (url || '');
      }
      return (authors.length ? listIEEE(authors) + ', ' : '') + '*' + t + '*. ' +
        (publisher ? publisher + ', ' : '') + y + '.';
    }
    throw new Error('نمط غير معروف: ' + style);
  }

  /* ---------- منظم المذاكرة ---------- */
  var DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  function isoDate(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function planSchedule(opts) {
    var subjects = (opts.subjects || []).filter(function (s) { return s && s.name; });
    if (!subjects.length) throw new Error('أضف مادة واحدة على الأقل');
    var start = new Date((opts.start || isoDate(new Date())) + 'T00:00:00');
    if (isNaN(start.getTime())) throw new Error('تاريخ بداية غير صالح');
    var days = Math.max(1, Math.min(60, parseInt(opts.days, 10) || 7));
    var sessionsPerDay = Math.max(1, Math.min(6, parseInt(opts.sessionsPerDay, 10) || 2));
    var minutesPerSession = Math.max(15, Math.min(240, parseInt(opts.minutesPerSession, 10) || 50));

    var totalSessions = days * sessionsPerDay;
    var weighted = subjects.map(function (s) {
      var diff = Math.max(1, Math.min(5, parseInt(s.difficulty, 10) || 3));
      var urgency = 1;
      if (s.exam) {
        var exam = new Date(s.exam + 'T00:00:00');
        if (!isNaN(exam.getTime())) {
          var until = Math.round((exam - start) / 86400000);
          if (until >= 0 && until < days) urgency = 1 + (days - until) / days;
          else if (until < 0) urgency = 1;
          else urgency = 1 + 0.5 * (days / until);
        }
      }
      return { name: s.name, exam: s.exam || '', weight: diff * urgency, diff: diff };
    });

    var sumW = weighted.reduce(function (a, b) { return a + b.weight; }, 0);
    var quota = weighted.map(function (w) {
      return { name: w.name, exam: w.exam, need: Math.max(1, Math.round(w.weight / sumW * totalSessions)), diff: w.diff };
    });
    var allocated = quota.reduce(function (a, b) { return a + b.need; }, 0);
    var i = 0;
    while (allocated > totalSessions) {
      var idx = allocated % quota.length;
      if (quota[idx].need > 1) { quota[idx].need--; allocated--; }
      else if (++i > 100) break;
    }
    while (allocated < totalSessions) {
      var best = quota.slice().sort(function (a, b) { return b.need - a.need; })[0];
      best.need++; allocated++;
    }

    var plan = [];
    var remaining = quota.map(function (q) { return q.need; });
    for (var d = 0; d < days; d++) {
      var date = new Date(start.getTime() + d * 86400000);
      var slots = [];
      for (var s = 0; s < sessionsPerDay; s++) {
        var pick = -1;
        var bestScore = -1;
        var prev = slots.length ? slots[slots.length - 1].subject : '';
        for (var pass = 0; pass < 2 && pick === -1; pass++) {
          for (var k = 0; k < quota.length; k++) {
            if (remaining[k] <= 0) continue;
            if (pass === 0 && quota.length > 1 && quota[k].name === prev) continue;
            var examBoost = quota[k].exam ? Math.max(0, 3 - Math.round((new Date(quota[k].exam + 'T00:00:00') - date) / 86400000)) : 0;
            var score = remaining[k] * 2 + examBoost;
            if (quota[k].exam && new Date(quota[k].exam + 'T00:00:00') < date) score -= 1;
            if (score > bestScore) { bestScore = score; pick = k; }
          }
        }
        if (pick === -1) break;
        remaining[pick]--;
        var examToday = quota[pick].exam === isoDate(date);
        slots.push({
          subject: quota[pick].name,
          minutes: minutesPerSession,
          kind: examToday ? 'مراجعة أخيرة قبل الامتحان' : (quota[pick].diff >= 4 ? 'تركيز عالي — مسائل وتطبيق' : 'قراءة وتلخيص')
        });
      }
      plan.push({ date: isoDate(date), dayName: DAY_NAMES[date.getDay()], slots: slots });
    }
    return { plan: plan, sessionsPerDay: sessionsPerDay, minutesPerSession: minutesPerSession, totalSessions: totalSessions };
  }

  /* ---------- البطاقات: حساب بسيط للتقدم ---------- */
  function cardStats(cards) {
    var total = cards.length;
    var known = cards.filter(function (c) { return c.known; }).length;
    return { total: total, known: known, unknown: total - known, percent: total ? Math.round(known / total * 100) : 0 };
  }

  function shuffle(arr, rand) {
    var a = arr.slice();
    var r = rand || Math.random;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }


  /* ---------- منظّف النصوص ---------- */
  var BIDI = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

  function cleanText(text, opts) {
    opts = opts || {};
    var original = String(text == null ? '' : text);
    var out = original;
    if (opts.stripHtml) out = out.replace(/<[^>]*>/g, ' ');
    if (opts.removeBidi) out = out.replace(BIDI, '');
    if (opts.removeTatweel) out = out.replace(/\u0640+/g, '');
    if (opts.removeDiacritics) out = out.replace(/[\u064B-\u0652\u0670]/g, '');
    if (opts.unifyPunct) {
      out = out.replace(/\s*,\s*/g, '، ').replace(/\s*;\s*/g, '؛ ')
        .replace(/\s*\?\s*/g, '؟ ').replace(/[ \t]+/g, ' ');
    }
    if (opts.normalizeDigits) {
      out = out.replace(/[\u0660-\u0669]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0x0660 + 48); });
    }
    if (opts.trimLines) out = out.split('\n').map(function (l) { return l.replace(/[ \t]+$/g, '').replace(/^[ \t]+/g, ''); }).join('\n');
    if (opts.removeEmptyLines) out = out.split('\n').filter(function (l) { return l.trim() !== ''; }).join('\n');
    if (opts.collapseSpaces) out = out.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n');
    out = out.trim();
    return {
      text: out,
      before: Array.from(original).length,
      after: Array.from(out).length,
      removed: Array.from(original).length - Array.from(out).length,
      linesBefore: original.split('\n').length,
      linesAfter: out === '' ? 0 : out.split('\n').length
    };
  }

  /* ---------- مقارنة نصين ---------- */
  function tokenize(t) { return String(t || '').trim().split(/\s+/).filter(Boolean); }

  function diffTexts(a, b) {
    var A = tokenize(a), B = tokenize(b);
    var LIMIT = 1500;
    var aCut = A.slice(0, LIMIT), bCut = B.slice(0, LIMIT);
    var n = aCut.length, m = bCut.length;
    var dp = [];
    for (var i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)); }
    for (i = n - 1; i >= 0; i--) {
      for (var j = m - 1; j >= 0; j--) {
        dp[i][j] = aCut[i] === bCut[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    var ops = [], same = 0, added = 0, removed = 0, x = 0, y = 0;
    while (x < n && y < m) {
      if (aCut[x] === bCut[y]) { ops.push({ type: 'same', text: aCut[x] }); same++; x++; y++; }
      else if (dp[x + 1][y] >= dp[x][y + 1]) { ops.push({ type: 'del', text: aCut[x] }); removed++; x++; }
      else { ops.push({ type: 'add', text: bCut[y] }); added++; y++; }
    }
    while (x < n) { ops.push({ type: 'del', text: aCut[x] }); removed++; x++; }
    while (y < m) { ops.push({ type: 'add', text: bCut[y] }); added++; y++; }
    var total = same + added + removed;
    return {
      ops: ops, same: same, added: added, removed: removed,
      wordsA: A.length, wordsB: B.length,
      similarity: total ? Math.round((same * 2) / (A.length + B.length) * 100) : (A.length === 0 && B.length === 0 ? 100 : 0),
      truncated: A.length > LIMIT || B.length > LIMIT
    };
  }

  /* ---------- حالة الأحرف ---------- */
  function convertCase(text, mode) {
    var t = String(text == null ? '' : text);
    if (mode === 'upper') return t.toUpperCase();
    if (mode === 'lower') return t.toLowerCase();
    if (mode === 'title') return t.replace(/[A-Za-z\u00C0-\u024F]+/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); });
    if (mode === 'sentence') return t.toLowerCase().replace(/(^\s*[a-z\u00E0-\u00FF]|[.!?]\s+[a-z\u00E0-\u00FF])/g, function (c) { return c.toUpperCase(); });
    if (mode === 'invert') return t.replace(/[A-Za-z\u00C0-\u024F]/g, function (c) {
      var l = c.toLowerCase();
      return c === l ? c.toUpperCase() : l;
    });
    throw new Error('نمط غير معروف');
  }

  /* ---------- حاسبة النسب والتواريخ ---------- */
  function percentOf(percent, value) { return round(Number(percent) * Number(value) / 100, 8); }
  function percentShare(part, whole) {
    var w = Number(whole);
    if (!w) throw new Error('القيمة الكلية لا يمكن أن تكون صفرًا');
    return round(Number(part) / w * 100, 6);
  }
  function percentChange(from, to) {
    var f = Number(from);
    if (!f) throw new Error('القيمة الأصلية لا يمكن أن تكون صفرًا');
    return round((Number(to) - f) / Math.abs(f) * 100, 6);
  }
  function percentAdjust(value, percent) { return round(Number(value) * (1 + Number(percent) / 100), 8); }

  function parseDate(str) {
    var d = new Date(String(str) + 'T00:00:00');
    if (isNaN(d.getTime())) throw new Error('تاريخ غير صالح');
    return d;
  }

  function dateDiff(a, b) {
    var d1 = parseDate(a), d2 = parseDate(b);
    var sign = d2 >= d1 ? 1 : -1;
    var start = sign === 1 ? d1 : d2, end = sign === 1 ? d2 : d1;
    var days = Math.round((end - start) / 86400000);
    var y = end.getFullYear() - start.getFullYear();
    var mo = end.getMonth() - start.getMonth();
    var d = end.getDate() - start.getDate();
    if (d < 0) { mo--; var prev = new Date(end.getFullYear(), end.getMonth(), 0); d += prev.getDate(); }
    if (mo < 0) { y--; mo += 12; }
    var business = 0;
    var cur = new Date(start.getTime());
    for (var i = 0; i < days; i++) {
      cur = new Date(cur.getTime() + 86400000);
      var wd = cur.getDay();
      if (wd !== 5 && wd !== 6) business++;
    }
    return { days: days * sign, absDays: days, years: y, months: mo, daysPart: d, weeks: Math.floor(days / 7), restDays: days % 7, businessDays: business * sign, order: sign };
  }

  function addDaysTo(dateStr, n) {
    var d = parseDate(dateStr);
    var r = new Date(d.getTime() + Number(n) * 86400000);
    return isoDate(r);
  }

  /* ---------- عادات ---------- */
  function habitStreak(dates, today) {
    if (!dates || !dates.length) return 0;
    var set = {};
    dates.forEach(function (d) { set[d] = true; });
    var t = parseDate(today || isoDate(new Date()));
    var streak = 0;
    var cur = new Date(t.getTime());
    if (!set[isoDate(cur)]) cur = new Date(cur.getTime() - 86400000);
    while (set[isoDate(cur)]) { streak++; cur = new Date(cur.getTime() - 86400000); }
    return streak;
  }


  /* ---------- مولد الاختبارات ---------- */
  function generateQuiz(text, opts) {
    opts = opts || {};
    var count = Math.max(1, Math.min(30, parseInt(opts.count, 10) || 10));
    var sentences = String(text || '').replace(/\s+/g, ' ').split(/[.!?؟…]+/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return s.split(' ').length >= 6; });
    var qs = [];
    var seen = {};
    for (var i = 0; i < sentences.length && qs.length < count; i++) {
      var words = sentences[i].split(' ');
      var best = -1, bestLen = 0;
      for (var j = 0; j < words.length; j++) {
        var w = normalizeWord(words[j]);
        if (w.length > bestLen && w.length >= 4 && !STOPWORDS.includes(w.toLowerCase())) { bestLen = w.length; best = j; }
      }
      if (best === -1) continue;
      var answer = normalizeWord(words[best]);
      if (seen[answer]) continue;
      seen[answer] = true;
      var blanked = words.slice();
      blanked[best] = '______';
      qs.push({ question: blanked.join(' '), answer: answer });
    }
    return { questions: qs, usedSentences: sentences.length };
  }

  /* ---------- تكرار الكلمات ---------- */
  function wordFrequency(text, opts) {
    opts = opts || {};
    var minLen = Math.max(1, parseInt(opts.minLength, 10) || 2);
    var skipStop = opts.skipStopwords !== false;
    var words = tokenize(text);
    var map = Object.create(null);
    var total = 0;
    words.forEach(function (w) {
      var clean = normalizeWord(w).replace(AR_DIACRITICS, '');
      if (!clean || clean.length < minLen) return;
      if (skipStop && STOPWORDS.indexOf(clean.toLowerCase()) !== -1) return;
      map[clean] = (map[clean] || 0) + 1;
      total++;
    });
    var list = Object.keys(map).map(function (k) { return { word: k, count: map[k] }; })
      .sort(function (a, b) { return b.count - a.count || a.word.localeCompare(b.word, 'ar'); });
    return { list: list, totalWords: total, unique: list.length, allWords: words.length };
  }

  /* ---------- تقسيم النصوص ---------- */
  function splitText(text, mode, size) {
    var t = String(text || '').trim();
    size = Math.max(1, parseInt(size, 10) || 500);
    if (!t) return [];
    var chunks = [];
    if (mode === 'words') {
      var w = tokenize(t);
      for (var i = 0; i < w.length; i += size) chunks.push(w.slice(i, i + size).join(' '));
    } else if (mode === 'paragraphs') {
      var ps = t.split(/\n\s*\n/).filter(function (p) { return p.trim(); });
      for (var j = 0; j < ps.length; j += size) chunks.push(ps.slice(j, j + size).join('\n\n'));
    } else {
      var charsArr = Array.from(t);
      for (var k = 0; k < charsArr.length; k += size) chunks.push(charsArr.slice(k, k + size).join(''));
    }
    return chunks;
  }

  /* ---------- التقدم الدراسي ---------- */
  function studyProgress(items) {
    var total = 0, done = 0;
    items.forEach(function (it) {
      total += Math.max(0, Number(it.total) || 0);
      done += Math.min(Number(it.done) || 0, Math.max(0, Number(it.total) || 0));
    });
    return { total: total, done: done, remaining: Math.max(0, total - done), percent: total ? Math.round(done / total * 100) : 0 };
  }

  /* ---------- المراجعة المتباعدة ---------- */
  function spacedSchedule(opts) {
    var topic = String(opts.topic || '').trim();
    if (!topic) throw new Error('اكتب اسم الموضوع');
    var start = parseDate(opts.start || isoDate(new Date()));
    var offsets = (opts.offsets && opts.offsets.length ? opts.offsets : [1, 3, 7, 14, 30]);
    var exam = opts.exam ? parseDate(opts.exam) : null;
    var out = offsets.map(function (d) {
      var dt = new Date(start.getTime() + d * 86400000);
      return { day: d, date: isoDate(dt), weekday: DAY_NAMES[dt.getDay()], kind: 'مراجعة' };
    });
    if (exam && exam > start) {
      var before = new Date(exam.getTime() - 86400000);
      if (before > start) out.push({ day: Math.round((before - start) / 86400000), date: isoDate(before), weekday: DAY_NAMES[before.getDay()], kind: 'مراجعة قبل الامتحان' });
      out.push({ day: Math.round((exam - start) / 86400000), date: isoDate(exam), weekday: DAY_NAMES[exam.getDay()], kind: 'يوم الامتحان' });
    }
    out.sort(function (a, b) { return a.date.localeCompare(b.date); });
    return { topic: topic, items: out };
  }

  /* ---------- حاسبة تعبيرات آمنة ---------- */
  function evalExpression(expr) {
    var s = String(expr || '').replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/[،,]/g, '').replace(/\s+/g, '');
    if (!s) throw new Error('اكتب عملية حسابية');
    if (!/^[0-9+\-*/^().%]+$/.test(s)) throw new Error('رموز غير مسموحة — استخدم أرقامًا و + - * / ^ ( ) فقط');
    var tokens = s.match(/(\d+\.?\d*|\.\d+|[+\-*/^()%])/g) || [];
    var out = [], ops = [];
    var prec = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 3 };
    var rightAssoc = { '^': true };
    function apply() {
      var op = ops.pop();
      var b = out.pop(), a = out.pop();
      if (a === undefined || b === undefined) throw new Error('عملية غير مكتملة');
      switch (op) {
        case '+': out.push(a + b); break;
        case '-': out.push(a - b); break;
        case '*': out.push(a * b); break;
        case '/': if (b === 0) throw new Error('القسمة على صفر'); out.push(a / b); break;
        case '%': if (b === 0) throw new Error('القسمة على صفر'); out.push(a % b); break;
        case '^': out.push(Math.pow(a, b)); break;
      }
    }
    var prevType = 'start';
    tokens.forEach(function (t) {
      if (/^[\d.]/.test(t)) { out.push(parseFloat(t)); prevType = 'num'; return; }
      if (t === '(') { ops.push(t); prevType = 'open'; return; }
      if (t === ')') {
        while (ops.length && ops[ops.length - 1] !== '(') apply();
        if (ops.pop() !== '(') throw new Error('أقواس غير متوازنة');
        prevType = 'close'; return;
      }
      // unary minus
      if (t === '-' && (prevType === 'start' || prevType === 'op' || prevType === 'open')) { out.push(0); }
      while (ops.length && ops[ops.length - 1] !== '(' &&
        (prec[ops[ops.length - 1]] > prec[t] || (prec[ops[ops.length - 1]] === prec[t] && !rightAssoc[t]))) apply();
      ops.push(t); prevType = 'op';
    });
    while (ops.length) { if (ops[ops.length - 1] === '(') throw new Error('أقواس غير متوازنة'); apply(); }
    if (out.length !== 1) throw new Error('تعبير غير صالح');
    var v = out[0];
    if (!isFinite(v)) throw new Error('الناتج غير معرّف');
    return round(v, 10);
  }

  /* ---------- حاسبة الوقت ---------- */
  function parseDuration(str) {
    var m = String(str || '').trim().match(/^(-)?(\d+):([0-5]?\d)(?::([0-5]?\d))?$/);
    if (!m) throw new Error('صيغة غير صحيحة — استخدم س:د أو س:د:ث');
    var sign = m[1] ? -1 : 1;
    var h = parseInt(m[2], 10), mi = parseInt(m[3], 10), se = m[4] ? parseInt(m[4], 10) : 0;
    return sign * (h * 3600 + mi * 60 + se);
  }
  function formatDuration(totalSeconds) {
    var sign = totalSeconds < 0 ? '-' : '';
    var s = Math.abs(Math.round(totalSeconds));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return sign + h + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }
  function sumDurations(list) {
    return list.reduce(function (acc, v) { return acc + parseDuration(v); }, 0);
  }

  var api = {
    countText: countText, analyzeChars: analyzeChars, convertUnit: convertUnit, UNITS: UNITS,
    formatCitation: formatCitation, planSchedule: planSchedule, cardStats: cardStats, shuffle: shuffle,
    cleanText: cleanText, diffTexts: diffTexts, convertCase: convertCase,
    generateQuiz: generateQuiz, wordFrequency: wordFrequency, splitText: splitText,
    studyProgress: studyProgress, spacedSchedule: spacedSchedule, evalExpression: evalExpression,
    parseDuration: parseDuration, formatDuration: formatDuration, sumDurations: sumDurations,
    percentOf: percentOf, percentShare: percentShare, percentChange: percentChange, percentAdjust: percentAdjust,
    dateDiff: dateDiff, addDaysTo: addDaysTo, habitStreak: habitStreak,
    formatNumber: formatNumber, round: round, isoDate: isoDate, DAY_NAMES: DAY_NAMES
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MIYAR = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* روابط الصفحات الأساسية في تذييل كل صفحة */
(function(){
  var f = document.querySelector('footer.site .wrap');
  if (!f) return;
  var d = document.createElement('div');
  d.style.cssText = 'flex-basis:100%;margin-top:16px;padding-top:12px;border-top:1px solid rgba(255,255,255,.12);font-size:.88rem';
  d.innerHTML = '<a href="topics.html">التصنيفات</a> · <a href="about.html">عن الموقع</a> · <a href="contact.html">التواصل</a> · <a href="privacy.html">سياسة الخصوصية</a> · <a href="terms.html">شروط الاستخدام</a> · <a href="refund.html">سياسة الاسترداد</a> · <a href="https://github.com/abdallah-t-s/miyar" rel="noopener">المستودع</a>';
  f.appendChild(d);
})();
