/**
 * QuizMaster Pro — Access Control
 * Lokal (file://) va veb (https://) da ishlaydi.
 */

(function () {

  /* ── TOKENLAR RO'YXATI ── */
  const VALID_TOKENS = [
    { label: 'Admin (siz)',     token: 'admin-qmp-2025', active: true },
    { label: 'Foydalanuvchi 1', token: 'user-abc-001',   active: true },
    { label: 'Foydalanuvchi 2', token: 'user-abc-002',   active: true },
    { label: 'Foydalanuvchi 3', token: 'user-abc-003',   active: true },
    { label: 'Guruh A',         token: 'group-a-2025',   active: true },
    { label: 'Guruh B',         token: 'group-b-2025',   active: true },
  ];

  const STORAGE_KEY = 'qmp_access_token';
  const isLocal = location.protocol === 'file:';

  /* ── TOKEN OLISH ── */
  function getTokenFromUrl() {
    try {
      // ?key=  yoki  #key=  yoki  #access=
      const search = new URLSearchParams(window.location.search);
      const hash   = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      return (
        search.get('key') || search.get('access') || search.get('token') ||
        hash.get('key')   || hash.get('access')   || hash.get('token') ||
        null
      );
    } catch { return null; }
  }

  function getSaved()       { try { return localStorage.getItem(STORAGE_KEY); }  catch { return null; } }
  function save(t)          { try { localStorage.setItem(STORAGE_KEY, t); }       catch {} }
  function clear()          { try { localStorage.removeItem(STORAGE_KEY); }       catch {} }
  function isValid(t)       { return !!t && VALID_TOKENS.some(v => v.active && v.token === t.trim()); }

  /* ── URL TOZALASH ── */
  function cleanUrl() {
    try {
      if (isLocal) return; // file:// da history.replaceState cheklangan
      const url = new URL(window.location.href);
      ['key','access','token'].forEach(k => url.searchParams.delete(k));
      if (/key=|access=|token=/.test(url.hash)) url.hash = '';
      window.history.replaceState({}, document.title, url.toString());
    } catch {}
  }

  /* ── KIRISH EKRANI ── */
  function showAccessDenied() {
    document.body.innerHTML = `
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{
          font-family:'Nunito','Segoe UI',sans-serif;
          background:#0f0f1a;color:#f1f5f9;
          min-height:100vh;display:flex;
          align-items:center;justify-content:center;padding:24px;
        }
        .box{
          background:#1a1a2e;border:1px solid #2d2d50;
          border-radius:16px;padding:44px 32px;
          max-width:420px;width:100%;text-align:center;
          box-shadow:0 8px 40px rgba(0,0,0,.6);
        }
        .ico{font-size:3.2rem;margin-bottom:14px}
        .ttl{font-size:1.45rem;font-weight:900;color:#ef4444;margin-bottom:8px}
        .sub{color:#64748b;font-size:.92rem;line-height:1.6;margin-bottom:24px}
        .row{display:flex;gap:8px;margin-bottom:10px}
        input{
          flex:1;background:#252545;border:2px solid #2d2d50;
          border-radius:10px;color:#f1f5f9;font-family:inherit;
          font-size:1rem;padding:12px 14px;outline:none;
          transition:border-color .2s;
        }
        input:focus{border-color:#7c3aed}
        button{
          background:#7c3aed;color:#fff;border:none;
          border-radius:10px;padding:12px 20px;
          font-family:inherit;font-size:1rem;font-weight:700;
          cursor:pointer;transition:background .2s;white-space:nowrap;
        }
        button:hover{background:#9d5cf6}
        .err{color:#ef4444;font-size:.83rem;min-height:18px;margin-top:2px}
        .hint{color:#475569;font-size:.78rem;margin-top:18px}
      </style>
      <div class="box">
        <div class="ico">🔒</div>
        <div class="ttl">Kirish taqiqlangan</div>
        <div class="sub">
          Bu sahifaga kirish uchun maxsus kalit kerak.<br>
          Kalitni sayt egasidan oling.
        </div>
        <div class="row">
          <input id="ti" type="text" placeholder="Kalitni kiriting..."
            autocomplete="off" spellcheck="false" />
          <button onclick="doLogin()">Kirish</button>
        </div>
        <div class="err" id="te"></div>
        <div class="hint">🔑 Kalit URL da #key=KALIT shaklida ham berilishi mumkin</div>
      </div>`;

    /* tryToken — localStorage ga yozib sahifani reload qiladi
       (file:// da ham ishlaydi) */
    window.doLogin = function () {
      const val = document.getElementById('ti').value.trim();
      if (!val) { document.getElementById('te').textContent = "Kalit bo'sh"; return; }

      // Tokenni tekshir
      const ok = VALID_TOKENS.some(v => v.active && v.token === val);
      if (!ok) {
        document.getElementById('te').textContent = '❌ Noto\'g\'ri kalit';
        document.getElementById('ti').style.borderColor = '#ef4444';
        return;
      }
      // Saqlash va reload
      try { localStorage.setItem(STORAGE_KEY, val); } catch {}
      // file:// da location.reload() ba'zan xato beradi — href orqali qilamiz
      try {
        const href = window.location.href.split('?')[0].split('#')[0];
        window.location.replace(href);
      } catch {
        window.location.reload();
      }
    };

    document.addEventListener('keydown', e => {
      if (e.key === 'Enter') window.doLogin && window.doLogin();
    });
  }

  /* ── ASOSIY TEKSHIRUV ── */
  const urlToken   = getTokenFromUrl();
  const savedToken = getSaved();

  if (urlToken && isValid(urlToken)) {
    save(urlToken);
    cleanUrl();
    return; // ruxsat
  }

  if (!urlToken && isValid(savedToken)) {
    return; // saqlangan token bilan ruxsat
  }

  if (urlToken && !isValid(urlToken)) clear();

  // Kirish taqiqlash
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', showAccessDenied);
  } else {
    showAccessDenied();
  }

})();
