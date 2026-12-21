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

  var api = {
    countText: countText, analyzeChars: analyzeChars, convertUnit: convertUnit, UNITS: UNITS,
    formatCitation: formatCitation, planSchedule: planSchedule, cardStats: cardStats, shuffle: shuffle,
    formatNumber: formatNumber, round: round, isoDate: isoDate, DAY_NAMES: DAY_NAMES
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MIYAR = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
