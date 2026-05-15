/**
 * QuizMaster Pro — Access Control
 *
 * Foydalanish:
 *   Havola:  https://yoursite.com/?key=TOKEN
 *   yoki:    https://yoursite.com/#key=TOKEN
 *
 * Token bir marta ishlatilgandan keyin localStorage ga saqlanadi,
 * shuning uchun keyingi kirishlarda qayta token kiritish shart emas
 * (bir xil qurilmada).
 */

(function () {

  /* ── 1. RUXSATli TOKENLAR RO'YXATI ─────────────────────────
     Har bir token uchun:
       label : kim uchun (faqat sizga ko'rinadi, logda)
       token : URL da beriladigan kalit
       active: false qilsangiz — o'sha token bloklanadi
  ──────────────────────────────────────────────────────────── */
  const VALID_TOKENS = [
    { label: 'Admin (siz)',   token: 'admin-qmp-2025',   active: true },
    { label: 'Foydalanuvchi 1', token: 'user-abc-001',  active: true },
    { label: 'Foydalanuvchi 2', token: 'user-abc-002',  active: true },
    { label: 'Foydalanuvchi 3', token: 'user-abc-003',  active: true },
    { label: 'Guruh A',       token: 'group-a-2025',    active: true },
    { label: 'Guruh B',       token: 'group-b-2025',    active: true },
  ];

  const STORAGE_KEY = 'qmp_access_token';

  /* ── 2. TOKEN OLISH ──────────────────────────────────────── */
  function getTokenFromUrl() {
    // ?key=TOKEN  yoki  #key=TOKEN  yoki  ?access=TOKEN  yoki  #access=TOKEN
    const search = new URLSearchParams(window.location.search);
    const hash   = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    return (
      search.get('key') || search.get('access') || search.get('token') ||
      hash.get('key')   || hash.get('access')   || hash.get('token') ||
      null
    );
  }

  function getSavedToken() {
    try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
  }

  function saveToken(token) {
    try { localStorage.setItem(STORAGE_KEY, token); } catch {}
  }

  function clearToken() {
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
  }

  /* ── 3. TEKSHIRISH ───────────────────────────────────────── */
  function isValid(token) {
    if (!token) return false;
    return VALID_TOKENS.some(t => t.active && t.token === token.trim());
  }

  /* ── 4. URL DAN TOKEN NI TOZALASH (xavfsizlik) ───────────── */
  function cleanUrl() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('key');
      url.searchParams.delete('access');
      url.searchParams.delete('token');
      // hash ni ham tozalash
      if (/key=|access=|token=/.test(url.hash)) {
        url.hash = '';
      }
      window.history.replaceState({}, document.title, url.toString());
    } catch {}
  }

  /* ── 5. KIRISH TAQIQLASH EKRANI ──────────────────────────── */
  function showAccessDenied() {
    document.body.innerHTML = `
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Nunito', 'Segoe UI', sans-serif;
          background: #0f0f1a;
          color: #f1f5f9;
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
        }
        .deny-box {
          background: #1a1a2e;
          border: 1px solid #2d2d50;
          border-radius: 16px;
          padding: 48px 36px;
          max-width: 440px;
          width: 100%;
          text-align: center;
          box-shadow: 0 8px 40px rgba(0,0,0,0.6);
        }
        .deny-icon { font-size: 3.5rem; margin-bottom: 16px; }
        .deny-title {
          font-size: 1.5rem;
          font-weight: 900;
          color: #ef4444;
          margin-bottom: 10px;
        }
        .deny-sub {
          color: #64748b;
          font-size: .95rem;
          line-height: 1.6;
          margin-bottom: 28px;
        }
        .deny-input-wrap {
          display: flex;
          gap: 8px;
          margin-bottom: 12px;
        }
        .deny-input {
          flex: 1;
          background: #252545;
          border: 2px solid #2d2d50;
          border-radius: 10px;
          color: #f1f5f9;
          font-family: inherit;
          font-size: 1rem;
          padding: 12px 14px;
          outline: none;
          transition: border-color .2s;
        }
        .deny-input:focus { border-color: #7c3aed; }
        .deny-btn {
          background: #7c3aed;
          color: #fff;
          border: none;
          border-radius: 10px;
          padding: 12px 20px;
          font-family: inherit;
          font-size: 1rem;
          font-weight: 700;
          cursor: pointer;
          transition: background .2s;
          white-space: nowrap;
        }
        .deny-btn:hover { background: #9d5cf6; }
        .deny-error {
          color: #ef4444;
          font-size: .85rem;
          min-height: 20px;
          margin-top: 4px;
        }
        .deny-hint {
          color: #475569;
          font-size: .8rem;
          margin-top: 20px;
        }
      </style>
      <div class="deny-box">
        <div class="deny-icon">🔒</div>
        <div class="deny-title">Kirish taqiqlangan</div>
        <div class="deny-sub">
          Bu sahifaga kirish uchun maxsus kalit talab qilinadi.<br>
          Kalitni sayt egasidan oling.
        </div>
        <div class="deny-input-wrap">
          <input
            class="deny-input"
            id="tokenInput"
            type="text"
            placeholder="Kalitni kiriting..."
            autocomplete="off"
            spellcheck="false"
          />
          <button class="deny-btn" onclick="tryToken()">Kirish</button>
        </div>
        <div class="deny-error" id="tokenError"></div>
        <div class="deny-hint">🔑 Kalit URL da ?key=KALIT shaklida ham berilishi mumkin</div>
      </div>
      <script>
        function tryToken() {
          const val = document.getElementById('tokenInput').value.trim();
          if (!val) { document.getElementById('tokenError').textContent = 'Kalit bo\\'g\\'liq emas'; return; }
          window.location.href = window.location.pathname + '?key=' + encodeURIComponent(val);
        }
        document.getElementById('tokenInput').addEventListener('keydown', e => {
          if (e.key === 'Enter') tryToken();
        });
      </script>
    `;
  }

  /* ── 6. ASOSIY KIRISH TEKSHIRUVI ─────────────────────────── */
  const urlToken   = getTokenFromUrl();
  const savedToken = getSavedToken();

  if (urlToken && isValid(urlToken)) {
    // Yangi to'g'ri token — saqlash va URL ni tozalash
    saveToken(urlToken);
    cleanUrl();
    // Sahifa yuklanishda davom etadi
    return;
  }

  if (!urlToken && savedToken && isValid(savedToken)) {
    // Qurilmada saqlangan token hali ham to'g'ri
    return;
  }

  // Token yo'q yoki noto'g'ri — kirish taqiqlash
  if (urlToken && !isValid(urlToken)) {
    clearToken(); // Noto'g'ri token ni o'chirish
  }

  // DOM tayyor bo'lishini kutib, taqiqlash ekranini ko'rsatish
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', showAccessDenied);
  } else {
    showAccessDenied();
  }

})();
