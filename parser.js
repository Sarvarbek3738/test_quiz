/**
 * QuizMaster Pro — Universal Quiz Parser v3.0
 *
 * Supported FILE types:  .txt  .docx  .pdf  .xlsx  .xls
 *
 * Supported TEXT formats (auto-detected, priority order):
 *  F1  ++++ / ==== separator  (#correct marker)
 *  F2  Numbered:  1. Savol?  A) opt  B) opt*  ...
 *  F3  Savol: prefix
 *  F4  Q: / Question: prefix
 *  F5  Blank-line separated blocks (no number prefix)
 *  F6  Dash-separated:  - Savol\n  - opt\n  -- correct opt
 *  F7  Pipe-separated inline:  Savol | A | B* | C | D
 *  F8  JSON array  [{q,options,answer}]
 *  F9  Markdown quiz  ## Q\n- [ ] opt\n- [x] correct
 *  F10 Gift format  (Moodle GIFT)
 *  F11 Aiken format  (Moodle Aiken)
 *  F12 Two-column PDF/text (left col questions, right col answers)
 *
 * Correct-answer markers (all formats, case-insensitive):
 *   Prefix:  * / # + ! > -> => @ $ % -- [x] [*] [+] [v] [1] ✓ ✔ ☑
 *   Suffix:  same symbols + (to'g'ri)(correct)(right)(true)(javob)(answer)
 *   Keyword line:  Javob: C  /  Answer: 2  /  Key=B  etc.
 *   Bold/green in .docx
 *   Excel "To'g'ri javob" column
 */

/* ═══════════════════════════════════════════════════════
   HELPERS
═══════════════════════════════════════════════════════ */

const ABCD = ['A','B','C','D'];

/**
 * Variant harflarini normallashtirish.
 * Qo'llab-quvvatlanadigan harflar:
 *   Raqamlar: 1→A, 2→B, 3→C, 4→D
 *   Kichik: a→A, b→B, c→C, d→D
 *   Lotin V→B (ba'zi O'zbek testlarida B o'rniga V ishlatiladi)
 *   G→C, H→D (lotin alternativlari)
 *   To'g'ridan-to'g'ri: A, B, C, D → o'zgarishsiz
 */
function normLetter(l) {
  if (!l) return null;
  const m = {
    '1':'A','2':'B','3':'C','4':'D',
    'a':'A','b':'B','c':'C','d':'D',
    'A':'A','B':'B','C':'C','D':'D',
    // O'zbek testlarida lotin harflari: V=B, G=C, H=D
    'v':'B','V':'B',
    'g':'C',
    // E, F variantlari ham A-D ga qaytariladi (pozitsiya asosida)
  };
  return m[l] || l.toUpperCase();
}

/**
 * Variant indeksidan standart ABCD harfiga aylantirish.
 * 5+ variantlar uchun E→E, F→F (quizda ko'rsatiladi)
 */
function positionToLetter(idx) {
  const letters = ['A','B','C','D','E','F','G','H'];
  return letters[idx] || String.fromCharCode(65 + idx);
}

/** Build a question object safely */
function makeQ(question, options, answerLetter, noAnswerFound) {
  if (!question || options.length < 2) return null;
  // 5+ variantlarda ham ishlash uchun options 4 ta bilan cheklanmaydi
  return {
    question: question.trim(),
    options,
    answer: answerLetter || options[0].letter,
    noAnswerFound: !answerLetter || noAnswerFound,
  };
}

/** Re-assign A/B/C/D/E... letters by position (used after building option arrays) */
function reletter(options) {
  const letters = ['A','B','C','D','E','F','G','H'];
  return options.map((o, i) => ({ ...o, letter: letters[i] || o.letter }));
}

/* ═══════════════════════════════════════════════════════
   CORRECT-ANSWER MARKER DETECTION
═══════════════════════════════════════════════════════ */

/**
 * Detect and strip correct-answer markers from a variant text.
 * Returns { isCorrect, cleanText }
 *
 * Supported patterns (rasmdan olingan misollar):
 *   A. *F. Naytingeyl;        → * prefix
 *   C. * 1912 yil             → * prefix + bo'sh joy
 *   D. *"ham"birga "shira"sut → * prefix + qo'shtirnoq
 *   B. *1925 yil              → * prefix
 *   A. shafqatli inson;       → oddiy (to'g'ri emas)
 */
function detectCorrectMarker(raw) {
  if (!raw) return { isCorrect: false, cleanText: '' };
  let t = raw.trim();
  let ok = false;

  // ── Unicode checkmarks ──
  if (/[✓✔☑✅]/.test(t)) {
    ok = true;
    t = t.replace(/[✓✔☑✅]/g, '').trim();
  }

  // ── Bracket markers: [x][X][*][+][v][V][1][to'g'ri][correct] ──
  if (/^\[([xX*+vV1]|to['']?g['']?ri|togri|correct|javob|right|true)\]\s*/i.test(t)) {
    ok = true;
    t = t.replace(/^\[[^\]]+\]\s*/, '').trim();
  }

  // ── Prefix symbols: * / # + ! > -> => @ $ % --
  //    Muhim: * dan keyin bo'sh joy ham bo'lishi mumkin: "* 12 may" yoki "*12 may"
  //    Shuningdek * dan keyin darhol harf/raqam/qo'shtirnoq kelishi mumkin: *F. / *"ham"
  if (/^(\*+|\/+|#+|\++|!+|->|=>|>+|@+|\$+|%+|--+)\s*/.test(t)) {
    ok = true;
    t = t.replace(/^(\*+|\/+|#+|\++|!+|->|=>|>+|@+|\$+|%+|--+)\s*/, '').trim();
  }

  // ── Suffix symbols ──
  if (/\s*(\*+|\/+|#+|\++|!+|->|=>|>+|@+|\$+|%+)\s*$/.test(t)) {
    ok = true;
    t = t.replace(/\s*(\*+|\/+|#+|\++|!+|->|=>|>+|@+|\$+|%+)\s*$/, '').trim();
  }

  // ── Suffix words: (to'g'ri)(correct)(right)(true)(javob)(answer)(ans) ──
  if (/\(\s*(to['']?g['']?ri|togri|correct|right|true|javob|ans|answer)\s*\)\s*$/i.test(t)) {
    ok = true;
    t = t.replace(/\(\s*[^)]+\)\s*$/, '').trim();
  }

  // ── Suffix dash-word: - to'g'ri / - correct ──
  if (/\s+-\s*(to['']?g['']?ri|togri|correct|javob|right|true)\s*$/i.test(t)) {
    ok = true;
    t = t.replace(/\s+-\s*\S+\s*$/, '').trim();
  }

  // ── Suffix colon-word: :to'g'ri / :correct ──
  if (/:\s*(to['']?g['']?ri|togri|correct|javob|right|true)\s*$/i.test(t)) {
    ok = true;
    t = t.replace(/:\s*\S+\s*$/, '').trim();
  }

  // ── Trailing punctuation clean-up ──
  // Nuqta-vergul, nuqta, vergul, yo'g'on nuqta, o'zbek qo'shtirnoq oxirlari (»; ».)
  // Faqat tozalash — marker belgisi emas
  t = t.replace(/[»›"')\]]*[;:,\.\s]+$/, '').trim();
  // Agar faqat » bilan tugasa uni ham olib tashlaymiz
  t = t.replace(/[»›]+$/, '').trim();

  return { isCorrect: ok, cleanText: t };
}

/**
 * Detect standalone "Javob: C" answer lines.
 * Returns letter A-D or null.
 */
function detectAnswerLine(line) {
  const m = line.trim().match(
    /^(?:javob|to['']?g['']?ri\s*javob|answer|ans|correct\s*answer|key|right)\s*[=:\-–]\s*([A-Da-d1-4])\)?\.?\s*$/i
  );
  if (m) return normLetter(m[1]);
  return null;
}

/* ═══════════════════════════════════════════════════════
   FORMAT DETECTORS  (return true/false on sample text)
═══════════════════════════════════════════════════════ */

const isF1  = t => /^\+{3,}\s*$/m.test(t) && /^={3,}\s*$/m.test(t);
const isF7  = t => /^.+\|.+\|.+/.test(t);
const isF8  = t => /^\s*[\[\{]/.test(t.trim());
const isF9  = t => /^#{1,3}\s+.+/m.test(t) && /^\s*-\s*\[[ xX]\]/.test(t);
const isF10 = t => /^::.*::/m.test(t);   // GIFT
const isF11 = t => /^ANSWER\s*:/im.test(t); // Aiken
const isF6  = t => /^--\s*.+/m.test(t) || (/^-\s*.{5,}/m.test(t) && !/^[A-Da-d1-4][\.\)]/.test(t));

/* ═══════════════════════════════════════════════════════
   F1 — PLUS/EQUALS SEPARATOR
   ++++
   Savol matni
   ====
   #To'g'ri javob
   ====
   Noto'g'ri variant
   ++++
═══════════════════════════════════════════════════════ */
function parseF1(text) {
  const questions = [];
  const lines = text.split(/\r?\n/);
  const isPlusSep  = l => /^\+{3,}\s*$/.test(l.trim());
  const isEqualSep = l => /^={3,}\s*$/.test(l.trim());

  const blocks = [];
  let cur = null;
  for (const line of lines) {
    if (isPlusSep(line)) { if (cur !== null) blocks.push(cur); cur = []; }
    else if (cur !== null) cur.push(line);
  }
  if (cur && cur.length) blocks.push(cur);

  for (const block of blocks) {
    const segs = [];
    let seg = [];
    for (const line of block) {
      if (isEqualSep(line)) { segs.push(seg.join('\n').trim()); seg = []; }
      else seg.push(line);
    }
    if (seg.length) segs.push(seg.join('\n').trim());

    const nonEmpty = segs.filter(s => s.length > 0);
    if (nonEmpty.length < 3) continue;

    const questionText = nonEmpty[0];
    const varSegs = nonEmpty.slice(1).slice(0, 4);
    if (varSegs.length < 2) continue;

    let answerLetter = null;
    const options = varSegs.map((s, i) => {
      const letter = ABCD[i];
      const isCorrect = /^#/.test(s.trim());
      const cleanText = s.replace(/^#+\s*/, '').trim();
      if (isCorrect && !answerLetter) answerLetter = letter;
      return { letter, text: cleanText };
    });

    const q = makeQ(questionText, options, answerLetter, false);
    if (q) questions.push(q);
  }
  return questions;
}

/* ═══════════════════════════════════════════════════════
   F2/F3/F4 — NUMBERED / SAVOL: / Q: FORMATS
   1. Savol?          Savol: Savol?       Q: Savol?
   A) opt             1. opt *            A. opt
   B) opt *           2. opt              B. opt (correct)
═══════════════════════════════════════════════════════ */
function parseF2(text) {
  const questions = [];
  const lines = text.split(/\r?\n/);
  let i = 0;

  /**
   * Variant qatori ekanligini aniqlash.
   * Qo'llab-quvvatlanadiganlar:
   *   A. / A) / A- / a. / a) / 1. / 1) — bo'sh joy bilan yoki bo'shloqsiz
   *   E. / F. / V) / G) / H) — 5+ variantlar, lotin alternativlari
   *   "A text" / "B text" — nuqtasiz, bo'sh joy bilan
   */
  function isOptionLine(l) {
    // A-H, a-h, 1-8, V, G harflari + nuqta/qavs/tire (bo'sh joy ixtiyoriy)
    if (/^[A-Ha-h1-8VvGgHh]\s*[\.\)\-]/.test(l)) return true;
    // "A text" (nuqtasiz, 1-3 bo'sh joy bilan, lekin raqam+nuqta savol boshi bo'lmasin)
    if (/^[A-Ha-h][  ]{1,3}\S/.test(l) && !/^\d/.test(l)) return true;
    return false;
  }

  /**
   * Variant qatorini parse qilish → { rawLetter, rawText }
   */
  function parseOptionLine(l) {
    // A. / A) / A- (bo'sh joy bor yoki yo'q)
    let m = l.match(/^([A-Ha-h1-8VvGg])\s*[\.\)\-]\s*([\s\S]*)/);
    if (m) return { rawLetter: m[1], rawText: m[2].trimStart() };
    // "A text" (nuqtasiz, faqat bo'sh joy)
    m = l.match(/^([A-Ha-h])[  ]{1,3}(\S[\s\S]*)/);
    if (m) return { rawLetter: m[1], rawText: m[2] };
    return null;
  }

  /**
   * Keyingi qator variant davomi ekanligini tekshirish.
   * Variant matni ko'p qatorga o'ralgan bo'lishi mumkin.
   * Lekin yangi savol yoki yangi variant boshlansa davom emas.
   */
  function isContinuationLine(l) {
    if (!l) return false;
    if (isOptionLine(l)) return false;                     // yangi variant
    if (/^\d+\s*[\.\)\-]/.test(l)) return false;          // yangi savol raqami
    if (/^(?:savol|question|q|javob|answer)\s*\d*\s*[:\.]/i.test(l)) return false;
    // Mavzu sarlavhasi (katta harf bloki) — yangi bo'lim
    if (/^Mavzu\s*[:\"\«]/i.test(l)) return false;
    return true;
  }

  while (i < lines.length) {
    const line = lines[i].trim();

    // Savol boshlash:
    // "1. Savol?" — raqam + nuqta + bo'sh joy (standart)
    // "107.  Savol?" — raqam + nuqta + ko'p bo'sh joy (Word dan nusxa)
    // "1) Savol?" / "1- Savol?" / "1: Savol?"
    const qMatch =
      line.match(/^(\d+)\s*[\.\)\-\:]\s+(.+)/) ||           // 1. / 1) / 1- / 1: (bo'sh joy bilan)
      line.match(/^(\d+)\s*[\.\)\-\:]\s*([^\s].+)/) ||      // 1.Savol (bo'sh joysiz, lekin matn bor)
      line.match(/^(?:savol|question|q)\s*\d*\s*[:\.]\s*(.+)/i) || // Savol: / Q:
      line.match(/^(?:savol|question|q)\s*\d+\s*(.+)/i);    // Savol 1 text

    if (!qMatch) { i++; continue; }

    let questionText = (qMatch[2] || qMatch[1] || '').trim();

    // Ko'p qatorli savol matni (masalan 1, 3, 4-savollar rasmda 2 qatorga o'ralgan)
    i++;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (!next) break;
      if (isOptionLine(next)) break;
      if (/^\d+\s*[\.\)\-]\s/.test(next)) break;
      if (/^(?:savol|question|q|javob|answer)\s*\d*\s*[:\.]/i.test(next)) break;
      questionText += ' ' + next;
      i++;
    }

    const options = [];
    let answerLetter = null;

    while (i < lines.length) {
      const ol = lines[i].trim();
      if (!ol) { i++; break; }

      // Standalone "Javob: C" qatori
      const ansLine = detectAnswerLine(ol);
      if (ansLine) { answerLetter = ansLine; i++; continue; }

      const parsed = parseOptionLine(ol);
      if (parsed) {
        const letter = normLetter(parsed.rawLetter);
        let rawText = parsed.rawText;

        // Ko'p qatorli variant: keyingi qatorlar shu variantning davomi bo'lishi mumkin
        // Masalan: "D.Parvarish jarayonida tozalik, atrof-muhit, ovqatlanishga ahamiyat"
        //          "berilmaganligidan."   ← davom
        i++;
        while (i < lines.length) {
          const cont = lines[i].trim();
          if (!isContinuationLine(cont)) break;
          rawText += ' ' + cont;
          i++;
        }

        const { isCorrect, cleanText } = detectCorrectMarker(rawText);
        if (isCorrect && !answerLetter) answerLetter = letter;
        options.push({ letter, text: cleanText });
      } else {
        // Hech qaysi patternda mos kelmasa keyingiga o'tamiz
        break;
      }
    }

    if (options.length >= 2) {
      // Fallback: agar bitta variant katta harf bilan yozilgan bo'lsa
      if (!answerLetter) {
        const caps = options.filter(o => o.text.length > 3 && o.text === o.text.toUpperCase());
        if (caps.length === 1) answerLetter = caps[0].letter;
      }
      const q = makeQ(questionText, reletter(options), answerLetter, false);
      if (q) questions.push(q);
    }
  }
  return questions;
}

/* ═══════════════════════════════════════════════════════
   F5 — BLANK-LINE SEPARATED BLOCKS
   (no number prefix, variants detected by A)/1) prefix)
═══════════════════════════════════════════════════════ */
function parseF5(text) {
  const blocks = text.split(/\n{2,}/);
  const questions = [];

  function isOptLine(l) {
    if (/^[A-Ha-h1-8VvGg]\s*[\.\)\-]/.test(l)) return true;
    if (/^[A-Ha-h][  ]{1,3}\S/.test(l) && !/^\d/.test(l)) return true;
    return false;
  }
  function parseOptLine(l) {
    let m = l.match(/^([A-Ha-h1-8VvGg])\s*[\.\)\-]\s*([\s\S]*)/);
    if (m) return { rawLetter: m[1], rawText: m[2].trimStart() };
    m = l.match(/^([A-Ha-h])[  ]{1,3}(\S[\s\S]*)/);
    if (m) return { rawLetter: m[1], rawText: m[2] };
    return null;
  }

  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 3) continue;

    // Birinchi variant qatori qayerda?
    const optStart = lines.findIndex(l => isOptLine(l));
    if (optStart < 1) continue;

    const questionText = lines.slice(0, optStart).join(' ');
    const optLines = lines.slice(optStart);

    const options = [];
    let answerLetter = null;
    let j = 0;

    while (j < optLines.length) {
      const ol = optLines[j];
      const ansLine = detectAnswerLine(ol);
      if (ansLine) { answerLetter = ansLine; j++; continue; }

      const parsed = parseOptLine(ol);
      if (parsed) {
        let rawText = parsed.rawText;
        const letter = normLetter(parsed.rawLetter);
        j++;
        // Ko'p qatorli variant davomini birlashtirish
        while (j < optLines.length) {
          const cont = optLines[j];
          if (isOptLine(cont) || /^\d+\s*[\.\)\-]/.test(cont)) break;
          rawText += ' ' + cont;
          j++;
        }
        const { isCorrect, cleanText } = detectCorrectMarker(rawText);
        if (isCorrect && !answerLetter) answerLetter = letter;
        options.push({ letter, text: cleanText });
      } else {
        j++;
      }
    }

    if (options.length >= 2) {
      const q = makeQ(questionText, reletter(options), answerLetter, false);
      if (q) questions.push(q);
    }
  }
  return questions;
}

/* ═══════════════════════════════════════════════════════
   F6 — DASH-SEPARATED
   - Savol matni
   - Variant 1
   -- To'g'ri variant   (double dash = correct)
   - Variant 3
═══════════════════════════════════════════════════════ */
function parseF6(text) {
  const questions = [];
  const lines = text.split(/\r?\n/);
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    // Question: single dash line that is NOT an option marker
    if (!/^-+\s/.test(line)) { i++; continue; }

    const isDblDash = /^--+\s/.test(line);
    if (isDblDash) { i++; continue; } // skip stray double-dash

    const questionText = line.replace(/^-+\s*/, '').trim();
    if (!questionText) { i++; continue; }
    i++;

    const options = [];
    let answerLetter = null;

    while (i < lines.length) {
      const ol = lines[i].trim();
      if (!ol) { i++; break; }
      if (!/^-+\s/.test(ol)) break;

      const isCorrect = /^--+\s/.test(ol);
      const cleanText = ol.replace(/^-+\s*/, '').trim();
      const letter = ABCD[options.length] || 'A';
      if (isCorrect && !answerLetter) answerLetter = letter;
      options.push({ letter, text: cleanText });
      i++;
    }

    if (options.length >= 2) {
      const q = makeQ(questionText, options, answerLetter, false);
      if (q) questions.push(q);
    }
  }
  return questions;
}

/* ═══════════════════════════════════════════════════════
   F7 — PIPE-SEPARATED INLINE
   Savol matni | Variant A | *Variant B | Variant C | Variant D
   OR with header:
   Savol | A | B | C | D | Javob
   text  | x | y | z | w | B
═══════════════════════════════════════════════════════ */
function parseF7(text) {
  const questions = [];
  const lines = text.split(/\r?\n/).filter(l => l.includes('|'));

  // Check if first line is a header
  const firstCells = lines[0] ? lines[0].split('|').map(c => c.trim().toLowerCase()) : [];
  const hasHeader = firstCells.some(c => /savol|question/.test(c));
  const startRow = hasHeader ? 1 : 0;

  for (let r = startRow; r < lines.length; r++) {
    const cells = lines[r].split('|').map(c => c.trim()).filter(c => c);
    if (cells.length < 3) continue;

    const questionText = cells[0];
    if (!questionText || /^[-=]+$/.test(questionText)) continue; // skip separator rows

    let answerLetter = null;
    const options = [];

    // Last cell might be answer key
    const lastCell = cells[cells.length - 1];
    const ansMap = {'1':'A','2':'B','3':'C','4':'D','a':'A','b':'B','c':'C','d':'D'};
    const isAnswerKey = /^[A-Da-d1-4]$/.test(lastCell.trim());
    const optCells = isAnswerKey ? cells.slice(1, -1) : cells.slice(1);
    if (isAnswerKey) answerLetter = normLetter(lastCell.trim());

    optCells.slice(0, 4).forEach((cell, i) => {
      const letter = ABCD[i];
      const { isCorrect, cleanText } = detectCorrectMarker(cell);
      if (isCorrect && !answerLetter) answerLetter = letter;
      options.push({ letter, text: cleanText });
    });

    if (options.length >= 2) {
      const q = makeQ(questionText, options, answerLetter, false);
      if (q) questions.push(q);
    }
  }
  return questions;
}

/* ═══════════════════════════════════════════════════════
   F8 — JSON FORMAT
   [{"question":"...","options":["a","b","c","d"],"answer":1}]
   OR
   [{"q":"...","a":["opt1","opt2"],"correct":"opt2"}]
═══════════════════════════════════════════════════════ */
function parseF8(text) {
  try {
    const data = JSON.parse(text.trim());
    if (!Array.isArray(data)) return [];
    const questions = [];

    for (const item of data) {
      const questionText = item.question || item.q || item.text || item.savol || '';
      if (!questionText) continue;

      let rawOptions = item.options || item.variants || item.choices || item.a || [];
      if (!Array.isArray(rawOptions)) continue;

      const options = rawOptions.slice(0, 4).map((o, i) => ({
        letter: ABCD[i],
        text: typeof o === 'object' ? (o.text || o.value || String(o)) : String(o),
      }));

      // Answer detection
      let answerLetter = null;
      const ans = item.answer ?? item.correct ?? item.javob ?? item.key;
      if (ans !== undefined && ans !== null) {
        if (typeof ans === 'number') answerLetter = ABCD[ans] || ABCD[ans - 1];
        else if (typeof ans === 'string') {
          const idx = rawOptions.findIndex(o => {
            const ot = typeof o === 'object' ? (o.text || '') : String(o);
            return ot === ans;
          });
          answerLetter = idx >= 0 ? ABCD[idx] : normLetter(ans.trim());
        }
      }

      const q = makeQ(questionText, options, answerLetter, false);
      if (q) questions.push(q);
    }
    return questions;
  } catch {
    return [];
  }
}

/* ═══════════════════════════════════════════════════════
   F9 — MARKDOWN QUIZ
   ## Savol matni?
   - [ ] Noto'g'ri
   - [x] To'g'ri javob
   - [ ] Noto'g'ri
═══════════════════════════════════════════════════════ */
function parseF9(text) {
  const questions = [];
  const blocks = text.split(/\n(?=#{1,3}\s)/);

  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    const questionText = lines[0].replace(/^#{1,3}\s*/, '').trim();
    if (!questionText) continue;

    const options = [];
    let answerLetter = null;

    for (const line of lines.slice(1)) {
      const m = line.match(/^-\s*\[([xX ])\]\s*(.*)/);
      if (!m) continue;
      const isCorrect = m[1].toLowerCase() === 'x';
      const letter = ABCD[options.length] || 'A';
      if (isCorrect && !answerLetter) answerLetter = letter;
      options.push({ letter, text: m[2].trim() });
    }

    if (options.length >= 2) {
      const q = makeQ(questionText, options, answerLetter, false);
      if (q) questions.push(q);
    }
  }
  return questions;
}

/* ═══════════════════════════════════════════════════════
   F10 — MOODLE GIFT FORMAT
   ::Question title:: Question text {
     =Correct answer
     ~Wrong answer
     ~Wrong answer
   }
═══════════════════════════════════════════════════════ */
function parseF10(text) {
  const questions = [];
  const blocks = text.split(/\n\s*\n/).filter(b => b.includes('{'));

  for (const block of blocks) {
    // Extract question text (before {)
    const qMatch = block.match(/(?:::.*?::)?\s*(.*?)\s*\{/s);
    if (!qMatch) continue;
    let questionText = qMatch[1].replace(/^::.*?::\s*/, '').trim();
    if (!questionText) continue;

    // Extract options (inside {})
    const inner = block.match(/\{([^}]*)\}/s);
    if (!inner) continue;

    const optLines = inner[1].split(/\n/).map(l => l.trim()).filter(Boolean);
    const options = [];
    let answerLetter = null;

    for (const ol of optLines) {
      if (ol.startsWith('=')) {
        const letter = ABCD[options.length] || 'A';
        if (!answerLetter) answerLetter = letter;
        options.push({ letter, text: ol.slice(1).replace(/#.*$/, '').trim() });
      } else if (ol.startsWith('~')) {
        const letter = ABCD[options.length] || 'A';
        options.push({ letter, text: ol.slice(1).replace(/#.*$/, '').trim() });
      }
    }

    if (options.length >= 2) {
      const q = makeQ(questionText, options, answerLetter, false);
      if (q) questions.push(q);
    }
  }
  return questions;
}

/* ═══════════════════════════════════════════════════════
   F11 — MOODLE AIKEN FORMAT
   Question text here
   A. Option A
   B. Option B
   C. Option C
   D. Option D
   ANSWER: C
═══════════════════════════════════════════════════════ */
function parseF11(text) {
  const questions = [];
  const blocks = text.split(/\n(?=ANSWER\s*:)/i);

  // Re-split by question boundaries
  const lines = text.split(/\r?\n/);
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line || /^[A-D]\s*[.\)]/i.test(line) || /^ANSWER\s*:/i.test(line)) { i++; continue; }

    const questionText = line;
    i++;
    const options = [];
    let answerLetter = null;

    while (i < lines.length) {
      const ol = lines[i].trim();
      if (!ol) { i++; break; }

      if (/^ANSWER\s*:\s*([A-D])/i.test(ol)) {
        answerLetter = ol.match(/^ANSWER\s*:\s*([A-D])/i)[1].toUpperCase();
        i++; break;
      }

      const m = ol.match(/^([A-D])\s*[.\)]\s*(.*)/i);
      if (m) {
        options.push({ letter: m[1].toUpperCase(), text: m[2].trim() });
        i++;
      } else { break; }
    }

    if (options.length >= 2) {
      const q = makeQ(questionText, reletter(options), answerLetter, false);
      if (q) questions.push(q);
    }
  }
  return questions;
}

/* ═══════════════════════════════════════════════════════
   MASTER TEXT DISPATCHER
   Tries all formats in priority order, returns best result
═══════════════════════════════════════════════════════ */
function parseTextContent(text) {
  if (!text || !text.trim()) return [];

  const t = text.trim();
  const results = [];

  // Priority 1: unambiguous format signatures
  if (isF1(t))  { const r = parseF1(t);  if (r.length) return r; }
  if (isF8(t))  { const r = parseF8(t);  if (r.length) return r; }
  if (isF10(t)) { const r = parseF10(t); if (r.length) return r; }
  if (isF9(t))  { const r = parseF9(t);  if (r.length) return r; }
  if (isF11(t)) { const r = parseF11(t); if (r.length) return r; }

  // Priority 2: numbered format — agar matn "1." yoki "1)" bilan boshlansa
  // "107.  Savol" yoki "1.Savol" kabi formatlar ham qo'llab-quvvatlanadi
  if (/^\s*\d+\s*[\.\)\-]/.test(t)) {
    const r = parseF2(t);
    if (r.length >= 2) return r;
  }

  // Priority 3: try all remaining formats, pick the one with most questions
  const candidates = [
    parseF2(t),   // numbered / Savol: / Q:
    parseF7(t),   // pipe-separated
    parseF6(t),   // dash-separated
    parseF5(t),   // blank-line blocks
  ];

  for (const c of candidates) {
    if (c.length > 0) results.push(c);
  }

  if (!results.length) return [];
  // Return the parse with the most questions
  return results.reduce((best, cur) => cur.length > best.length ? cur : best, []);
}

function parseTextContentWithBold(text) {
  // __BOLD__...__ ENDBOLD__ → *...* ga aylantirish
  // Bold matn to'g'ri javob marker sifatida ishlatiladi
  const processed = text.replace(/__BOLD__([\s\S]*?)__ENDBOLD__/g, (_, c) => {
    // Bold matn ichida allaqachon * bo'lsa ikki marta qo'ymaymiz
    const inner = c.trim();
    if (/^[\*#\+]/.test(inner)) return inner;
    return `*${inner}`;
  });
  return parseTextContent(processed);
}

/* ═══════════════════════════════════════════════════════
   EXCEL DATA PARSER
   Layout A: № | Savol | To'g'ri javob | Alt | Alt | Alt
   Layout B: Savol | A | B | C | D | Javob
   Layout C: positional (no header)
═══════════════════════════════════════════════════════ */

function isTogrJavobLayout(header) {
  return header.some(h =>
    /to['']?g['']?ri[\s_-]*javob|togri[\s_-]*javob|correct[\s_-]*answer|right[\s_-]*answer/i.test(h)
  );
}

function parseExcelData(workbook) {
  const questions = [];

  // Process all sheets, merge results
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (rows.length < 2) continue;

    // Find first non-empty row as header
    let headerRowIdx = 0;
    for (let r = 0; r < Math.min(5, rows.length); r++) {
      if (rows[r].some(c => String(c).trim() !== '')) { headerRowIdx = r; break; }
    }
    const header = rows[headerRowIdx].map(h => String(h).toLowerCase().trim());

    // ── Layout A: To'g'ri javob column ──
    if (isTogrJavobLayout(header)) {
      const numIdx   = header.findIndex(h => /^[№#]$|^no\.?$|^raqam$|^num/.test(h));
      const savolIdx = header.findIndex(h => /savol|question|so.?al/.test(h));
      const togrIdx  = header.findIndex(h =>
        /to['']?g['']?ri[\s_-]*javob|togri[\s_-]*javob|correct[\s_-]*answer|right[\s_-]*answer/i.test(h)
      );
      const altIndices = [];
      for (let c = togrIdx + 1; c < header.length; c++) {
        if (header[c] && !/^[№#]$|^no\.?$|^raqam$|^num|savol|question/.test(header[c]))
          altIndices.push(c);
      }
      const qCol = savolIdx >= 0 ? savolIdx : (numIdx >= 0 ? numIdx + 1 : 1);

      for (let r = headerRowIdx + 1; r < rows.length; r++) {
        const row = rows[r];
        if (!row || !row.some(c => String(c).trim() !== '')) continue;
        const questionText = String(row[qCol] || '').trim();
        if (!questionText || /^\d+$/.test(questionText)) continue;
        const correctText = String(row[togrIdx] || '').trim();
        if (!correctText) continue;
        const alts = altIndices.map(ci => String(row[ci] || '').trim()).filter(v => v);
        const allOpts = [correctText, ...alts].slice(0, 4);
        const options = allOpts.map((text, i) => ({ letter: ABCD[i], text }));
        if (options.length >= 2)
          questions.push({ question: questionText, options, answer: 'A', noAnswerFound: false });
      }
      continue;
    }

    // ── Layout B: named columns ──
    const qIdx   = header.findIndex(h => /savol|question|q\b/.test(h));
    const aIdx   = header.findIndex(h => /^a$|variant.?a|option.?a/.test(h));
    const bIdx   = header.findIndex(h => /^b$|variant.?b|option.?b/.test(h));
    const cIdx   = header.findIndex(h => /^c$|variant.?c|option.?c/.test(h));
    const dIdx   = header.findIndex(h => /^d$|variant.?d|option.?d/.test(h));
    const ansIdx = header.findIndex(h => /javob|answer|ans|key|to.?g.?ri/.test(h));
    const usePos = qIdx === -1 && aIdx === -1;

    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || !row.some(c => String(c).trim() !== '')) continue;

      let questionText, optA, optB, optC, optD, answerRaw;

      if (usePos) {
        const off = /^\d+$/.test(String(row[0]).trim()) ? 1 : 0;
        questionText = String(row[off]   || '').trim();
        optA = String(row[off+1] || '').trim();
        optB = String(row[off+2] || '').trim();
        optC = String(row[off+3] || '').trim();
        optD = String(row[off+4] || '').trim();
        answerRaw = String(row[off+5] || '').trim();
      } else {
        questionText = String(row[qIdx]   || '').trim();
        optA  = aIdx   >= 0 ? String(row[aIdx]   || '').trim() : '';
        optB  = bIdx   >= 0 ? String(row[bIdx]   || '').trim() : '';
        optC  = cIdx   >= 0 ? String(row[cIdx]   || '').trim() : '';
        optD  = dIdx   >= 0 ? String(row[dIdx]   || '').trim() : '';
        answerRaw = ansIdx >= 0 ? String(row[ansIdx] || '').trim() : '';
      }

      if (!questionText) continue;

      let answerLetter = null;
      if (answerRaw) {
        const key = answerRaw.toLowerCase().replace(/[^a-d1-4]/g, '');
        answerLetter = normLetter(key) || answerRaw.toUpperCase().charAt(0);
      }

      const opts = [
        { letter: 'A', raw: optA }, { letter: 'B', raw: optB },
        { letter: 'C', raw: optC }, { letter: 'D', raw: optD },
      ].filter(o => o.raw);

      const cleanOpts = opts.map(o => {
        const { isCorrect, cleanText } = detectCorrectMarker(o.raw);
        if (isCorrect && !answerLetter) answerLetter = o.letter;
        return { letter: o.letter, text: cleanText };
      });

      if (cleanOpts.length >= 2)
        questions.push({ question: questionText, options: cleanOpts,
          answer: answerLetter || 'A', noAnswerFound: !answerLetter });
    }
  }

  return questions;
}

/* ═══════════════════════════════════════════════════════
   HTML TABLE PARSER  (for .docx tables via mammoth)
═══════════════════════════════════════════════════════ */
function parseHtmlTables(html) {
  const container = document.createElement('div');
  container.innerHTML = html;
  const tables = container.querySelectorAll('table');
  if (!tables.length) return [];

  const allQuestions = [];

  tables.forEach(table => {
    const rows = Array.from(table.querySelectorAll('tr'));
    if (rows.length < 2) return;

    function cellData(td) {
      const hasBold = !!td.querySelector('b, strong');
      const text = (td.innerText || td.textContent || '').trim();
      return { text, isBold: hasBold };
    }

    const grid = rows.map(tr => Array.from(tr.querySelectorAll('td, th')).map(cellData));
    if (!grid.length || !grid[0].length) return;

    // ── Find header row ──────────────────────────────────────
    // Scan ALL rows (not just first 3) for "to'g'ri javob" header.
    // Some tables have a multi-line title before the actual header.
    let headerRowIdx = -1;
    let togrIdx = -1;

    for (let ri = 0; ri < grid.length; ri++) {
      const candidate = grid[ri].map(c => c.text.toLowerCase().trim());
      const ti = candidate.findIndex(h =>
        /to['']?g['']?ri[\s_-]*javob|togri[\s_-]*javob|correct[\s_-]*answer|right[\s_-]*answer/i.test(h)
      );
      if (ti >= 0) { headerRowIdx = ri; togrIdx = ti; break; }
    }

    // Fallback: no header found — use positional detection.
    // Pattern: col0=№(number), col1=Savol(text), col2=Answer(short), col3-5=Alts
    if (togrIdx < 0) {
      for (let ri = 0; ri < Math.min(5, grid.length); ri++) {
        const row = grid[ri];
        if (!row || row.length < 4) continue;
        const col0 = row[0] ? row[0].text.trim() : '';
        const col1 = row[1] ? row[1].text.trim() : '';
        const col2 = row[2] ? row[2].text.trim() : '';
        const col3 = row[3] ? row[3].text.trim() : '';
        // First data row: col0 is a number, col1 is question text (long), col2 is answer (short)
        if (/^\d+$/.test(col0) && col1.length > 5 && col2.length > 0 && col3.length > 0) {
          headerRowIdx = ri - 1; // header is the row before first data row (may be -1 = no header)
          togrIdx = 2;
          break;
        }
      }
    }

    // If headerRowIdx is still -1, start data from row 0
    if (headerRowIdx < 0) headerRowIdx = 0;

    const headerRow = (grid[headerRowIdx] || []).map(c => c.text.toLowerCase().trim());
    const dataStartRow = togrIdx >= 0 ? headerRowIdx + 1 : headerRowIdx;

    if (togrIdx >= 0) {
      const savolIdx = headerRow.findIndex(h => /savol|question|so.?al/.test(h));
      const numIdx   = headerRow.findIndex(h => /^[№#]$|^no\.?$|^raqam$|^num/.test(h));
      // qCol: use header if found, else positional (col 1 = savol)
      const qCol = savolIdx >= 0 ? savolIdx : (numIdx >= 0 ? numIdx + 1 : 1);

      // Alt columns: everything after togrIdx
      const altIndices = [];
      for (let c = togrIdx + 1; c < Math.max(headerRow.length, 6); c++) {
        altIndices.push(c);
      }

      const merged = [];

      for (let r = dataStartRow; r < grid.length; r++) {
        const row = grid[r];
        if (!row || !row.length) continue;

        const cell = (idx) => (idx >= 0 && idx < row.length && row[idx]) ? row[idx].text.trim() : '';

        const corrCell = cell(togrIdx);
        const qCell    = cell(qCol);

        if (corrCell) {
          const alts = altIndices.map(ci => cell(ci)).filter(v => v);
          merged.push({ qText: qCell, correctText: corrCell, alts });
          continue;
        }

        // Continuation: append question text to previous
        if (qCell && merged.length > 0) {
          merged[merged.length - 1].qText += ' ' + qCell;
        }
      }

      for (const m of merged) {
        const questionText = m.qText.trim();
        if (!questionText) continue;
        const allOpts = [m.correctText, ...m.alts].slice(0, 4);
        const options = allOpts
          .map((text, i) => ({ letter: ABCD[i], text: text.trim() }))
          .filter(o => o.text);
        if (options.length >= 2)
          allQuestions.push({ question: questionText, options, answer: 'A', noAnswerFound: false });
      }
      console.log(`  → Layout A: ${merged.length} rows → ${allQuestions.length} savol (jami)`);
      return;
    }

    // Layout B: named columns
    const qIdx   = headerRow.findIndex(h => /savol|question|q\b/.test(h));
    const aIdx   = headerRow.findIndex(h => /^a$|variant.?a|option.?a/.test(h));
    const bIdx   = headerRow.findIndex(h => /^b$|variant.?b|option.?b/.test(h));
    const cIdx   = headerRow.findIndex(h => /^c$|variant.?c|option.?c/.test(h));
    const dIdx   = headerRow.findIndex(h => /^d$|variant.?d|option.?d/.test(h));
    const ansIdx = headerRow.findIndex(h => /javob|answer|ans|key/.test(h));
    const usePos = qIdx === -1 && aIdx === -1;

    for (let r = 1; r < grid.length; r++) {
      const row = grid[r];
      if (!row || !row.length) continue;

      let questionText, opts = [], answerLetter = null;

      if (usePos) {
        const off = /^\d+$/.test(row[0] ? row[0].text : '') ? 1 : 0;
        questionText = row[off] ? row[off].text : '';
        const rawOpts = [1,2,3,4].map(j => ({
          raw: row[off+j] ? row[off+j].text : '',
          bold: row[off+j] ? row[off+j].isBold : false,
        })).filter(o => o.raw);
        const ansRaw = row[off+5] ? row[off+5].text : '';
        if (ansRaw) answerLetter = normLetter(ansRaw.toLowerCase().replace(/[^a-d1-4]/g,''));
        opts = rawOpts.map((o, i) => {
          const { isCorrect, cleanText } = detectCorrectMarker(o.raw);
          const letter = ABCD[i];
          if ((isCorrect || o.bold) && !answerLetter) answerLetter = letter;
          return { letter, text: cleanText };
        });
      } else {
        questionText = row[qIdx] ? row[qIdx].text : '';
        const rawOpts = [
          { letter:'A', idx:aIdx }, { letter:'B', idx:bIdx },
          { letter:'C', idx:cIdx }, { letter:'D', idx:dIdx },
        ].filter(o => o.idx >= 0).map(o => ({
          letter: o.letter,
          raw: row[o.idx] ? row[o.idx].text : '',
          bold: row[o.idx] ? row[o.idx].isBold : false,
        })).filter(o => o.raw);
        const ansRaw = ansIdx >= 0 && row[ansIdx] ? row[ansIdx].text : '';
        if (ansRaw) answerLetter = normLetter(ansRaw.toLowerCase().replace(/[^a-d1-4]/g,''));
        opts = rawOpts.map(o => {
          const { isCorrect, cleanText } = detectCorrectMarker(o.raw);
          if ((isCorrect || o.bold) && !answerLetter) answerLetter = o.letter;
          return { letter: o.letter, text: cleanText };
        });
      }

      if (!questionText || opts.length < 2) continue;
      allQuestions.push({ question: questionText, options: opts,
        answer: answerLetter || 'A', noAnswerFound: !answerLetter });
    }
  });

  return allQuestions;
}

/* ═══════════════════════════════════════════════════════
   HTML CONTENT PARSER  (mammoth output)
═══════════════════════════════════════════════════════ */
function htmlToPlainText(html) {
  // Preserve paragraph/line breaks
  const withBreaks = html
    .replace(/<\/p\s*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/li\s*>/gi, '\n')
    .replace(/<\/tr\s*>/gi, '\n')
    .replace(/<\/div\s*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  const ta = document.createElement('textarea');
  ta.innerHTML = withBreaks;
  return ta.value;
}

function parseHtmlContent(html) {
  // 1. Tables first
  const tableQ = parseHtmlTables(html);
  if (tableQ.length > 0) return tableQ;

  // 2. Extract plain text
  const plainText = htmlToPlainText(html);

  // 3. Try ++++ / ==== format
  if (isF1(plainText)) {
    const r = parseF1(plainText);
    if (r.length) return r;
  }

  // 4. Try bold-marked text
  const markedHtml = html.replace(
    /<(b|strong)[^>]*>([\s\S]*?)<\/\1>/gi,
    (_, _tag, content) => `__BOLD__${content}__ENDBOLD__`
  );
  const markedText = htmlToPlainText(markedHtml);
  const boldQ = parseTextContentWithBold(markedText);
  if (boldQ.length > 0) return boldQ;

  // 5. All other text formats
  return parseTextContent(plainText);
}

/* ═══════════════════════════════════════════════════════
   FILE PARSERS
═══════════════════════════════════════════════════════ */

async function parseDocx(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const arrayBuffer = e.target.result;
        const result = await mammoth.convertToHtml({ arrayBuffer }, {
          styleMap: ['b => b', 'strong => strong'],
        });

        // Debug: log table count and row counts
        const debugDiv = document.createElement('div');
        debugDiv.innerHTML = result.value;
        const tables = debugDiv.querySelectorAll('table');
        console.log(`[Parser] Jadvallar soni: ${tables.length}`);
        tables.forEach((t, i) => {
          const rows = t.querySelectorAll('tr');
          console.log(`  Jadval ${i+1}: ${rows.length} qator`);
          // Log first 3 rows headers
          Array.from(rows).slice(0, 4).forEach((row, ri) => {
            const cells = Array.from(row.querySelectorAll('td,th')).map(c => `"${c.textContent.trim().substring(0,20)}"`);
            console.log(`    qator${ri}: [${cells.join(', ')}]`);
          });
        });

        const questions = parseHtmlContent(result.value);
        console.log(`[Parser] Jami o'qilgan savollar: ${questions.length}`);

        if (questions.length > 0) { resolve(questions); return; }
        // Fallback: raw text
        const textResult = await mammoth.extractRawText({ arrayBuffer });
        resolve(parseTextContent(textResult.value));
      } catch (err) { reject(err); }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

async function parsePdf(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        pdfjsLib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const pdf = await pdfjsLib.getDocument({ data: e.target.result }).promise;
        let fullText = '';
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          // Preserve line structure using y-position grouping
          const items = content.items;
          const lineMap = {};
          for (const item of items) {
            const y = Math.round(item.transform[5]);
            if (!lineMap[y]) lineMap[y] = [];
            lineMap[y].push(item.str);
          }
          const sortedY = Object.keys(lineMap).map(Number).sort((a, b) => b - a);
          for (const y of sortedY) {
            fullText += lineMap[y].join(' ') + '\n';
          }
          fullText += '\n';
        }
        resolve(parseTextContent(fullText));
      } catch (err) { reject(err); }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

async function parseXlsx(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const workbook = XLSX.read(e.target.result, { type: 'array' });
        resolve(parseExcelData(workbook));
      } catch (err) { reject(err); }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

/* ═══════════════════════════════════════════════════════
   MAIN ENTRY
═══════════════════════════════════════════════════════ */
async function parseFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  let questions = [];

  if (ext === 'txt') {
    questions = parseTextContent(await file.text());
  } else if (ext === 'docx') {
    questions = await parseDocx(file);
  } else if (ext === 'pdf') {
    questions = await parsePdf(file);
  } else if (ext === 'xlsx' || ext === 'xls') {
    questions = await parseXlsx(file);
  } else {
    throw new Error("Qo'llab-quvvatlanmaydigan fayl formati");
  }

  const noAnswerCount = questions.filter(q => q.noAnswerFound).length;
  return { questions, noAnswerCount };
}
