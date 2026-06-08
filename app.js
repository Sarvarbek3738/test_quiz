/**
 * QuizMaster Pro — Main Application Logic
 */

// ═══════════════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════════════
const State = {
  allQuestions: [],
  quizQuestions: [],
  settings: {
    questionCount: 10,
    timePerQuestion: 20,
    shuffleOptions: true,
    orderMode: 'sequential',   // 'sequential' | 'random'
    selectedGroup: 0,          // group index (0-based), used in sequential mode
    showInstant: true,
  },
  current: {
    index: 0,
    score: 0,
    answers: [],
    timerInterval: null,
    timeLeft: 20,
    questionStartTime: 0,
    answered: false,
  },
  fileName: '',
  errorOnlyMode: false,
  errorQuestions: [],
};

// ═══════════════════════════════════════════════════════
//  SCREEN NAVIGATION
// ═══════════════════════════════════════════════════════
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo(0, 0);
}

function goToUpload() {
  clearTimer();
  showScreen('screen-upload');
}

// ═══════════════════════════════════════════════════════
//  FILE UPLOAD
// ═══════════════════════════════════════════════════════
const fileInput = document.getElementById('fileInput');
const uploadZone = document.getElementById('uploadZone');
const parseStatus = document.getElementById('parseStatus');
const parseWarning = document.getElementById('parseWarning');

fileInput.addEventListener('change', e => handleFile(e.target.files[0]));

uploadZone.addEventListener('dragover', e => {
  e.preventDefault();
  uploadZone.classList.add('drag-over');
});
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
uploadZone.addEventListener('drop', e => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});
uploadZone.addEventListener('click', e => {
  if (e.target.tagName !== 'BUTTON') fileInput.click();
});

async function handleFile(file) {
  if (!file) return;

  const allowed = ['txt', 'docx', 'pdf', 'xlsx', 'xls'];
  const ext = file.name.split('.').pop().toLowerCase();
  if (!allowed.includes(ext)) {
    showStatus('error', `❌ "${ext}" formati qo'llab-quvvatlanmaydi. Faqat: ${allowed.join(', ')}`);
    return;
  }

  showStatus('', `⏳ "${file.name}" fayli o'qilmoqda...`);
  parseWarning.classList.add('hidden');

  try {
    const { questions, noAnswerCount } = await parseFile(file);

    if (questions.length === 0) {
      showStatus('error', '❌ Fayl ichida test topilmadi. Format to\'g\'ri ekanligini tekshiring.');
      return;
    }

    State.allQuestions = questions;
    State.fileName = file.name;

    // Save to localStorage
    localStorage.setItem('qmp_questions', JSON.stringify(questions));
    localStorage.setItem('qmp_filename', file.name);

    showStatus('success', `✅ ${questions.length} ta savol muvaffaqiyatli yuklandi — "${file.name}"`);

    if (noAnswerCount > 0) {
      parseWarning.textContent = `⚠️ ${noAnswerCount} ta savolda to'g'ri javob aniqlanmadi. Ular uchun birinchi variant to'g'ri deb belgilandi.`;
      parseWarning.classList.remove('hidden');
    }

    // Warn if significantly fewer questions than expected
    const stored = localStorage.getItem('qmp_last_count');
    if (stored && parseInt(stored) > questions.length + 5) {
      parseWarning.textContent = (parseWarning.textContent ? parseWarning.textContent + ' | ' : '') +
        `⚠️ Avval ${stored} ta savol bor edi, hozir ${questions.length} ta o'qildi. Fayl formatini tekshiring.`;
      parseWarning.classList.remove('hidden');
    }
    localStorage.setItem('qmp_last_count', questions.length);

    // Go to settings after short delay
    setTimeout(() => showSettings(), 800);

  } catch (err) {
    showStatus('error', `❌ Xatolik: ${err.message}`);
    console.error(err);
  }
}

function showStatus(type, msg) {
  parseStatus.textContent = msg;
  parseStatus.className = 'parse-status' + (type ? ` ${type}` : '');
  parseStatus.classList.remove('hidden');
}

// ═══════════════════════════════════════════════════════
//  SETTINGS SCREEN
// ═══════════════════════════════════════════════════════
function showSettings() {
  const q = State.allQuestions;
  document.getElementById('fileInfo').textContent =
    `📄 ${State.fileName} — ${q.length} ta savol mavjud`;

  // Order mode buttons
  setOrderMode(State.settings.orderMode, false);

  // Question count buttons
  const countGroup = document.getElementById('questionCountGroup');
  countGroup.querySelectorAll('.opt-btn').forEach(btn => {
    const val = btn.dataset.value;
    if (val === 'all') btn.textContent = `Barchasi (${q.length})`;
    const tooMany = val !== 'all' && parseInt(val) > q.length;
    btn.disabled = tooMany;
    btn.style.opacity = tooMany ? '0.4' : '1';
  });

  // Restore question count
  const savedCount = State.settings.questionCount;
  let activeCountVal;
  if (savedCount === 'all') {
    activeCountVal = 'all';
  } else {
    const n = parseInt(savedCount);
    const defaultCount = [10, 20, 30, 50].find(v => v <= q.length) || q.length;
    const chosen = (n && n <= q.length) ? n : defaultCount;
    State.settings.questionCount = chosen;
    activeCountVal = chosen >= q.length ? 'all' : String(chosen);
  }
  selectBtn(countGroup, activeCountVal);

  // Restore time
  const savedTime = State.settings.timePerQuestion;
  const timeGroup = document.getElementById('timeGroup');
  const knownTimes = [10, 20, 30, 45, 60];
  if (knownTimes.includes(savedTime)) {
    selectBtn(timeGroup, String(savedTime));
    document.getElementById('customTimeInput').classList.add('hidden');
  } else {
    selectBtn(timeGroup, 'custom');
    document.getElementById('customTimeInput').classList.remove('hidden');
    document.getElementById('customTime').value = savedTime;
  }

  // Restore toggles
  document.getElementById('shuffleOptions').checked = State.settings.shuffleOptions;
  document.getElementById('showInstant').checked    = State.settings.showInstant;

  // Build group selector
  buildGroupSelector();
  updatePreview();
  showScreen('screen-settings');
}

// ── Order mode ──
function setOrderMode(mode, rebuild = true) {
  State.settings.orderMode = mode;
  document.getElementById('orderSeq').classList.toggle('active', mode === 'sequential');
  document.getElementById('orderRnd').classList.toggle('active', mode === 'random');

  const wrap = document.getElementById('groupSelectorWrap');
  wrap.style.display = mode === 'sequential' ? 'flex' : 'none';

  if (rebuild) {
    buildGroupSelector();
    updatePreview();
  }
}

// ── Build group buttons ──
function buildGroupSelector() {
  const grid = document.getElementById('groupGrid');
  grid.innerHTML = '';

  const total = State.allQuestions.length;
  const s = State.settings;
  const count = s.questionCount === 'all' ? total : Math.min(parseInt(s.questionCount) || total, total);

  if (count >= total) {
    // Only one group = all questions, hide selector
    document.getElementById('groupSelectorWrap').style.display = 'none';
    State.settings.selectedGroup = 0;
    return;
  }

  if (s.orderMode !== 'sequential') return;
  document.getElementById('groupSelectorWrap').style.display = 'flex';

  const groupCount = Math.ceil(total / count);

  for (let g = 0; g < groupCount; g++) {
    const from = g * count + 1;
    const to   = Math.min((g + 1) * count, total);
    const btn  = document.createElement('button');
    btn.className = 'group-btn' + (g === State.settings.selectedGroup ? ' active' : '');
    btn.innerHTML = `${g + 1}-guruh<span class="g-range">${from}–${to}</span>`;
    btn.onclick = () => {
      State.settings.selectedGroup = g;
      grid.querySelectorAll('.group-btn').forEach((b, i) =>
        b.classList.toggle('active', i === g)
      );
      updatePreview();
    };
    grid.appendChild(btn);
  }
}

// Button group selection
document.getElementById('questionCountGroup').addEventListener('click', e => {
  const btn = e.target.closest('.opt-btn');
  if (!btn || btn.disabled) return;
  selectBtn(document.getElementById('questionCountGroup'), btn.dataset.value);
  State.settings.questionCount = btn.dataset.value === 'all' ? 'all' : parseInt(btn.dataset.value);
  State.settings.selectedGroup = 0;
  buildGroupSelector();
  updatePreview();
});

document.getElementById('timeGroup').addEventListener('click', e => {
  const btn = e.target.closest('.opt-btn');
  if (!btn) return;
  selectBtn(document.getElementById('timeGroup'), btn.dataset.value);
  if (btn.dataset.value === 'custom') {
    document.getElementById('customTimeInput').classList.remove('hidden');
  } else {
    document.getElementById('customTimeInput').classList.add('hidden');
    State.settings.timePerQuestion = parseInt(btn.dataset.value);
  }
  updatePreview();
});

document.getElementById('customTime').addEventListener('input', e => {
  const val = parseInt(e.target.value);
  if (val >= 5 && val <= 300) {
    State.settings.timePerQuestion = val;
    updatePreview();
  }
});

document.getElementById('shuffleOptions').addEventListener('change', e => {
  State.settings.shuffleOptions = e.target.checked;
});
document.getElementById('showInstant').addEventListener('change', e => {
  State.settings.showInstant = e.target.checked;
});

function selectBtn(group, value) {
  group.querySelectorAll('.opt-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.value === value)
  );
}

function updatePreview() {
  const total = State.allQuestions.length;
  const s = State.settings;
  const count = s.questionCount === 'all' ? total : Math.min(parseInt(s.questionCount) || total, total);
  const time = s.timePerQuestion;
  const totalTime = Math.round(count * time / 60);

  let groupInfo = '';
  if (s.orderMode === 'sequential' && count < total) {
    const g = s.selectedGroup;
    const from = g * count + 1;
    const to   = Math.min((g + 1) * count, total);
    groupInfo = ` · 📂 <strong>${g + 1}-guruh</strong> (${from}–${to})`;
  } else if (s.orderMode === 'random') {
    groupInfo = ` · 🔀 <strong>Tasodifiy</strong>`;
  }

  document.getElementById('questionPreview').innerHTML =
    `📊 <strong>${count}</strong> ta savol · ⏱ Har biri <strong>${time}s</strong> · ~<strong>${totalTime} daqiqa</strong>${groupInfo}`;
}

// ═══════════════════════════════════════════════════════
//  START QUIZ
// ═══════════════════════════════════════════════════════
function startQuiz() {
  const s = State.settings;
  const total = State.allQuestions.length;
  const count = s.questionCount === 'all' ? total : Math.min(parseInt(s.questionCount) || total, total);

  let questions;

  if (s.orderMode === 'random') {
    // Random: shuffle all, take first `count`
    questions = shuffle([...State.allQuestions]).slice(0, count);
  } else {
    // Sequential: take the selected group's slice
    const g = s.selectedGroup || 0;
    const from = g * count;
    const to   = Math.min(from + count, total);
    questions = State.allQuestions.slice(from, to);
  }

  // Apply option shuffling
  State.quizQuestions = questions.map(q => {
    const correctOpt = q.options.find(o => o.letter === q.answer);
    let opts = [...q.options];
    if (s.shuffleOptions) opts = shuffle(opts);
    const ALL_LETTERS = ['A','B','C','D','E','F','G','H'];
    opts = opts.map((o, i) => ({ ...o, letter: ALL_LETTERS[i] || o.letter }));
    const newCorrect = opts.find(o => o.text === correctOpt?.text)?.letter || opts[0].letter;
    return { ...q, options: opts, answer: newCorrect };
  });

  State.current = {
    index: 0,
    score: 0,
    answers: [],
    timerInterval: null,
    timeLeft: s.timePerQuestion,
    questionStartTime: Date.now(),
    answered: false,
  };

  localStorage.setItem('qmp_settings', JSON.stringify(s));
  showScreen('screen-quiz');
  renderQuestion();
}

// ═══════════════════════════════════════════════════════
//  QUIZ RENDERING
// ═══════════════════════════════════════════════════════
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

function renderQuestion() {
  const { index } = State.current;
  const q = State.quizQuestions[index];
  const total = State.quizQuestions.length;

  // Top bar
  document.getElementById('quizProgressText').textContent = `Savol ${index + 1} / ${total}`;
  document.getElementById('quizScore').textContent = `${State.current.score} ball`;

  // Show group info in sequential mode
  const s = State.settings;
  const qCount = s.questionCount === 'all' ? State.allQuestions.length : parseInt(s.questionCount);
  if (s.orderMode === 'sequential' && qCount < State.allQuestions.length) {
    const g = s.selectedGroup || 0;
    document.getElementById('quizProgressText').textContent =
      `${g+1}-guruh · ${index + 1}/${total}`;
  }

  // Progress bar
  document.getElementById('progressBarFill').style.width = `${(index / total) * 100}%`;

  // Question
  document.getElementById('questionNum').textContent = index + 1;
  document.getElementById('questionText').textContent = q.question;

  // Animate question area
  const qa = document.getElementById('questionArea');
  qa.style.animation = 'none';
  void qa.offsetWidth;
  qa.style.animation = 'slideIn .3s ease';

  // Options
  const grid = document.getElementById('optionsGrid');
  grid.innerHTML = '';
  q.options.forEach((opt, i) => {
    const letter = LETTERS[i] || String(i + 1);
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.dataset.letter = opt.letter;
    btn.innerHTML = `<span class="option-letter">${letter}</span><span>${opt.text}</span>`;
    btn.addEventListener('click', () => selectOption(btn, opt.letter, q.answer));
    grid.appendChild(btn);
  });

  // Timer
  State.current.answered = false;
  State.current.timeLeft = State.settings.timePerQuestion;
  State.current.questionStartTime = Date.now();
  startTimer();
}

function selectOption(btn, chosen, correct) {
  if (State.current.answered) return;
  State.current.answered = true;
  clearTimer();

  const timeSpent = Math.round((Date.now() - State.current.questionStartTime) / 1000);
  const isCorrect = chosen === correct;

  if (isCorrect) {
    State.current.score += 10;
  }

  State.current.answers.push({
    questionIdx: State.current.index,
    chosen,
    correct,
    timeSpent,
    skipped: false,
  });

  document.getElementById('quizScore').textContent = `${State.current.score} ball`;

  if (State.settings.showInstant) {
    // Show feedback
    const grid = document.getElementById('optionsGrid');
    grid.querySelectorAll('.option-btn').forEach(b => {
      b.disabled = true;
      const bLetter = b.dataset.letter;
      if (bLetter === correct) b.classList.add('correct');
      else if (bLetter === chosen && !isCorrect) b.classList.add('wrong');
    });

    // Show timer ring as done
    setTimerRing(0, State.settings.timePerQuestion);

    setTimeout(() => nextQuestion(), 800);
  } else {
    nextQuestion();
  }
}

function nextQuestion() {
  State.current.index++;
  if (State.current.index >= State.quizQuestions.length) {
    showResults();
  } else {
    renderQuestion();
  }
}

// ═══════════════════════════════════════════════════════
//  TIMER
// ═══════════════════════════════════════════════════════
function startTimer() {
  clearTimer();
  const total = State.settings.timePerQuestion;
  State.current.timeLeft = total;
  updateTimerDisplay(total, total);

  State.current.timerInterval = setInterval(() => {
    State.current.timeLeft--;
    updateTimerDisplay(State.current.timeLeft, total);

    if (State.current.timeLeft <= 0) {
      clearTimer();
      timeUp();
    }
  }, 1000);
}

function clearTimer() {
  if (State.current.timerInterval) {
    clearInterval(State.current.timerInterval);
    State.current.timerInterval = null;
  }
}

function updateTimerDisplay(left, total) {
  document.getElementById('timerNum').textContent = left;
  setTimerRing(left, total);

  const ring = document.getElementById('timerRing');
  ring.classList.remove('warning', 'danger');
  if (left <= 5) ring.classList.add('danger');
  else if (left <= Math.ceil(total * 0.3)) ring.classList.add('warning');
}

function setTimerRing(left, total) {
  const circumference = 113.1; // 2 * π * 18
  const offset = circumference - (left / total) * circumference;
  document.getElementById('timerRing').style.strokeDashoffset = offset;
}

function timeUp() {
  if (State.current.answered) return;
  State.current.answered = true;

  const q = State.quizQuestions[State.current.index];
  State.current.answers.push({
    questionIdx: State.current.index,
    chosen: null,
    correct: q.answer,
    timeSpent: State.settings.timePerQuestion,
    skipped: true,
  });

  if (State.settings.showInstant) {
    // Show correct answer
    const grid = document.getElementById('optionsGrid');
    grid.querySelectorAll('.option-btn').forEach(b => {
      b.disabled = true;
      if (b.dataset.letter === q.answer) b.classList.add('correct');
    });
    setTimeout(() => nextQuestion(), 800);
  } else {
    nextQuestion();
  }
}

// ═══════════════════════════════════════════════════════
//  RESULTS
// ═══════════════════════════════════════════════════════
function showResults() {
  clearTimer();
  const answers = State.current.answers;
  const total = State.quizQuestions.length;
  const correct = answers.filter(a => a.chosen === a.correct && !a.skipped).length;
  const wrong = answers.filter(a => a.chosen !== a.correct && !a.skipped).length;
  const skipped = answers.filter(a => a.skipped).length;
  const avgTime = answers.length
    ? Math.round(answers.reduce((s, a) => s + a.timeSpent, 0) / answers.length)
    : 0;

  const pct = Math.round((correct / total) * 100);

  // Grade
  let grade, msg;
  if (pct >= 90) { grade = 'A'; msg = '🏆 Ajoyib natija! Siz zo\'rsiz!'; }
  else if (pct >= 75) { grade = 'B'; msg = '👏 Yaxshi natija! Davom eting!'; }
  else if (pct >= 60) { grade = 'C'; msg = '👍 Qoniqarli. Biroz ko\'proq mashq qiling.'; }
  else if (pct >= 50) { grade = 'D'; msg = '📚 Qiyin bo\'ldi. Ko\'proq o\'qing!'; }
  else { grade = 'F'; msg = '💪 Xafa bo\'lmang, qayta urinib ko\'ring!'; }

  // Animate score
  animateCount(document.getElementById('scorePercent'), 0, pct, '%', 1200);
  animateCount(document.getElementById('statCorrect'), 0, correct, '', 800);
  animateCount(document.getElementById('statWrong'), 0, wrong, '', 800);
  animateCount(document.getElementById('statSkipped'), 0, skipped, '', 800);

  document.getElementById('scoreFraction').textContent = `${correct}/${total}`;
  document.getElementById('scoreGrade').textContent = grade;
  document.getElementById('gradeMessage').textContent = msg;
  document.getElementById('statAvgTime').textContent = `${avgTime}s`;

  // Conic gradient for score circle
  document.querySelector('.score-circle').style.setProperty('--pct', `${pct}%`);

  // Grade color
  const gradeEl = document.getElementById('scoreGrade');
  const colors = { A: '#22c55e', B: '#84cc16', C: '#f59e0b', D: '#f97316', F: '#ef4444' };
  gradeEl.style.color = colors[grade];

  // Errors list
  const errorAnswers = answers.filter(a => a.chosen !== a.correct || a.skipped);
  State.errorQuestions = errorAnswers.map(a => State.quizQuestions[a.questionIdx]);

  const errorsSection = document.getElementById('errorsSection');
  const errorsList = document.getElementById('errorsList');
  errorsList.innerHTML = '';

  if (errorAnswers.length === 0) {
    errorsSection.style.display = 'none';
  } else {
    errorsSection.style.display = 'block';
    errorAnswers.forEach(a => {
      const q = State.quizQuestions[a.questionIdx];
      const chosenOpt = q.options.find(o => o.letter === a.chosen);
      const correctOpt = q.options.find(o => o.letter === a.correct);

      const item = document.createElement('div');
      item.className = 'error-item';

      const qText = document.createElement('div');
      qText.className = 'error-question';
      qText.textContent = `❓ ${q.question}`;

      const answers_div = document.createElement('div');
      answers_div.className = 'error-answers';

      if (a.skipped) {
        const skip = document.createElement('span');
        skip.className = 'error-ans skipped-ans';
        skip.textContent = '⏭ O\'tkazib yuborildi';
        answers_div.appendChild(skip);
      } else if (chosenOpt) {
        const wrong = document.createElement('span');
        wrong.className = 'error-ans user-wrong';
        wrong.textContent = `❌ Siz: ${a.chosen}) ${chosenOpt.text}`;
        answers_div.appendChild(wrong);
      }

      if (correctOpt) {
        const corr = document.createElement('span');
        corr.className = 'error-ans correct-ans';
        corr.textContent = `✅ To'g'ri: ${a.correct}) ${correctOpt.text}`;
        answers_div.appendChild(corr);
      }

      item.appendChild(qText);
      item.appendChild(answers_div);
      errorsList.appendChild(item);
    });
  }

  // Show/hide retry errors button
  document.getElementById('btnRetryErrors').style.display =
    errorAnswers.length > 0 ? 'block' : 'none';

  showScreen('screen-results');

  // Confetti for good results
  if (pct >= 75 && typeof confetti !== 'undefined') {
    setTimeout(() => {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.5 } });
    }, 400);
  }
}

function animateCount(el, from, to, suffix, duration) {
  const start = performance.now();
  function step(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(from + (to - from) * eased) + suffix;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ═══════════════════════════════════════════════════════
//  RETRY ACTIONS
// ═══════════════════════════════════════════════════════
function retryQuiz() {
  State.errorOnlyMode = false;
  startQuiz();
}

function retryErrors() {
  if (State.errorQuestions.length === 0) return;
  State.errorOnlyMode = true;
  const s = State.settings;
  let questions = [...State.errorQuestions];
  // Always shuffle order when retrying errors
  questions = shuffle(questions);

  State.quizQuestions = questions.map(q => {
    const correctOpt = q.options.find(o => o.letter === q.answer);
    let opts = [...q.options];
    if (s.shuffleOptions) opts = shuffle(opts);
    const ALL_LETTERS = ['A','B','C','D','E','F','G','H'];
    opts = opts.map((o, i) => ({ ...o, letter: ALL_LETTERS[i] || o.letter }));
    const newCorrect = opts.find(o => o.text === correctOpt?.text)?.letter || opts[0].letter;
    return { ...q, options: opts, answer: newCorrect };
  });

  State.current = {
    index: 0, score: 0, answers: [],
    timerInterval: null, timeLeft: s.timePerQuestion,
    questionStartTime: Date.now(), answered: false,
  };
  showScreen('screen-quiz');
  renderQuestion();
}

// ═══════════════════════════════════════════════════════
//  UTILITIES
// ═══════════════════════════════════════════════════════
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ═══════════════════════════════════════════════════════
//  RESTORE FROM LOCALSTORAGE
// ═══════════════════════════════════════════════════════
(function restoreState() {
  try {
    const saved = localStorage.getItem('qmp_questions');
    const savedName = localStorage.getItem('qmp_filename');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        State.allQuestions = parsed;
        State.fileName = savedName || 'Saqlangan fayl';
        showStatus('', `💾 Oldingi fayl qayta yuklandi: "${State.fileName}" (${State.allQuestions.length} ta savol)`);
      }
    }
    const savedSettings = localStorage.getItem('qmp_settings');
    if (savedSettings) {
      const parsed = JSON.parse(savedSettings);
      // migrate old shuffleQuestions → orderMode
      if (parsed.shuffleQuestions !== undefined && parsed.orderMode === undefined) {
        parsed.orderMode = parsed.shuffleQuestions ? 'random' : 'sequential';
        delete parsed.shuffleQuestions;
      }
      Object.assign(State.settings, parsed);
    }
  } catch (e) { /* ignore */ }
})();
