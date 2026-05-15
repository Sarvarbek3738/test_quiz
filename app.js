/**
 * QuizMaster Pro — Main Application Logic
 */

// ═══════════════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════════════
const State = {
  allQuestions: [],       // parsed from file
  quizQuestions: [],      // selected & shuffled subset
  settings: {
    questionCount: 10,
    timePerQuestion: 20,
    shuffleOptions: true,
    shuffleQuestions: false,
    showInstant: true,
  },
  current: {
    index: 0,
    score: 0,
    answers: [],          // { questionIdx, chosen, correct, time }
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

  // Update question count buttons
  const countGroup = document.getElementById('questionCountGroup');
  countGroup.querySelectorAll('.opt-btn').forEach(btn => {
    const val = btn.dataset.value;
    if (val === 'all') {
      btn.textContent = `Barchasi (${q.length})`;
    }
    if (val !== 'all' && parseInt(val) > q.length) {
      btn.disabled = true;
      btn.style.opacity = '0.4';
    } else {
      btn.disabled = false;
      btn.style.opacity = '1';
    }
  });

  // Restore or set default question count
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

  // Restore time selection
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
  document.getElementById('shuffleQuestions').checked = State.settings.shuffleQuestions;
  document.getElementById('showInstant').checked = State.settings.showInstant;

  updatePreview();
  showScreen('screen-settings');
}

// Button group selection
document.getElementById('questionCountGroup').addEventListener('click', e => {
  const btn = e.target.closest('.opt-btn');
  if (!btn || btn.disabled) return;
  selectBtn(document.getElementById('questionCountGroup'), btn.dataset.value);
  State.settings.questionCount = btn.dataset.value === 'all' ? 'all' : parseInt(btn.dataset.value);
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
document.getElementById('shuffleQuestions').addEventListener('change', e => {
  State.settings.shuffleQuestions = e.target.checked;
});
document.getElementById('showInstant').addEventListener('change', e => {
  State.settings.showInstant = e.target.checked;
});

function selectBtn(group, value) {
  group.querySelectorAll('.opt-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.value === value);
  });
}

function updatePreview() {
  const total = State.allQuestions.length;
  const count = State.settings.questionCount === 'all' ? total : Math.min(State.settings.questionCount, total);
  const time = State.settings.timePerQuestion;
  const totalTime = Math.round(count * time / 60);
  document.getElementById('questionPreview').innerHTML =
    `📊 <strong>${count}</strong> ta savol · ⏱ Har biri <strong>${time}s</strong> · Jami taxminan <strong>~${totalTime} daqiqa</strong>`;
}

// ═══════════════════════════════════════════════════════
//  START QUIZ
// ═══════════════════════════════════════════════════════
function startQuiz() {
  const s = State.settings;
  let questions = [...State.allQuestions];

  if (s.shuffleQuestions) questions = shuffle(questions);

  const count = s.questionCount === 'all' ? questions.length : Math.min(s.questionCount, questions.length);
  State.quizQuestions = questions.slice(0, count).map(q => {
    // Find the correct option text before shuffling
    const correctOpt = q.options.find(o => o.letter === q.answer);

    let opts = [...q.options];
    if (s.shuffleOptions) opts = shuffle(opts);

    // Re-assign letters A/B/C/D based on new positions
    const ABCD = ['A', 'B', 'C', 'D'];
    opts = opts.map((o, i) => ({ ...o, letter: ABCD[i] || o.letter }));

    // Find new letter of the correct answer after shuffle
    const newCorrectLetter = opts.find(o => o.text === correctOpt.text)?.letter || opts[0].letter;

    return { ...q, options: opts, answer: newCorrectLetter };
  });

  // Reset state
  State.current = {
    index: 0,
    score: 0,
    answers: [],
    timerInterval: null,
    timeLeft: s.timePerQuestion,
    questionStartTime: Date.now(),
    answered: false,
  };

  // Save settings
  localStorage.setItem('qmp_settings', JSON.stringify(s));

  showScreen('screen-quiz');
  renderQuestion();
}

// ═══════════════════════════════════════════════════════
//  QUIZ RENDERING
// ═══════════════════════════════════════════════════════
const LETTERS = ['A', 'B', 'C', 'D'];

function renderQuestion() {
  const { index } = State.current;
  const q = State.quizQuestions[index];
  const total = State.quizQuestions.length;

  // Top bar
  document.getElementById('quizProgressText').textContent = `Savol ${index + 1} / ${total}`;
  document.getElementById('quizScore').textContent = `${State.current.score} ball`;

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

  // Use error questions as the quiz
  const s = State.settings;
  let questions = [...State.errorQuestions];
  if (s.shuffleQuestions) questions = shuffle(questions);

  State.quizQuestions = questions.map(q => {
    const correctOpt = q.options.find(o => o.letter === q.answer);

    let opts = [...q.options];
    if (s.shuffleOptions) opts = shuffle(opts);

    const ABCD = ['A', 'B', 'C', 'D'];
    opts = opts.map((o, i) => ({ ...o, letter: ABCD[i] || o.letter }));

    const newCorrectLetter = opts.find(o => o.text === correctOpt.text)?.letter || opts[0].letter;

    return { ...q, options: opts, answer: newCorrectLetter };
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
      Object.assign(State.settings, JSON.parse(savedSettings));
    }
  } catch (e) {
    // ignore
  }
})();
