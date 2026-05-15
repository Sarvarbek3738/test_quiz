# QuizMaster Pro — Deploy va Havola Yaratish

## 🚀 ENG OSON YO'L: Netlify Drop (5 daqiqa, bepul)

### 1-qadam: Netlify ga kiring
👉 https://app.netlify.com/drop

### 2-qadam: Papkani sudrab tashlang
"test sayti" papkasini (barcha fayllar bilan) Netlify sahifasiga sudrab tashlang.

### 3-qadam: Havola tayyor!
Netlify sizga shunday havola beradi:
```
https://random-name-123.netlify.app
```

### 4-qadam: Maxfiy havolalarni tarqating
Foydalanuvchilarga shu havolalarni bering:

| Kim uchun | Havola |
|-----------|--------|
| Siz (admin) | `https://yoursite.netlify.app/?key=admin-qmp-2025` |
| Foydalanuvchi 1 | `https://yoursite.netlify.app/?key=user-abc-001` |
| Foydalanuvchi 2 | `https://yoursite.netlify.app/?key=user-abc-002` |
| Foydalanuvchi 3 | `https://yoursite.netlify.app/?key=user-abc-003` |
| Guruh A | `https://yoursite.netlify.app/?key=group-a-2025` |
| Guruh B | `https://yoursite.netlify.app/?key=group-b-2025` |

> `yoursite` o'rniga Netlify bergan nom yozing.

---

## 🔑 Tokenlarni o'zgartirish

`access.js` faylini oching, `VALID_TOKENS` massivini tahrirlang:

```javascript
const VALID_TOKENS = [
  { label: 'Talaba Alisher', token: 'alisher-2025', active: true },
  { label: 'Talaba Malika',  token: 'malika-2025',  active: true },
  // Bloklash uchun:
  { label: 'Eski token',     token: 'old-token',    active: false },
];
```

Keyin faylni qayta Netlify ga yuklang (drag & drop).

---

## ⚙️ Qo'shimcha sozlamalar

### Domen nomi o'zgartirish (Netlify)
Site settings → Domain management → Custom domains

### Token muddati qo'shish (ixtiyoriy)
`access.js` da tokenga `expires` qo'shish mumkin:
```javascript
{ label: 'Vaqtinchalik', token: 'temp-001', active: true, expires: '2025-12-31' }
```

---

## 📱 Foydalanuvchi qanday kiradi?

1. Siz ularga havola yuborasiz (Telegram, WhatsApp, email)
2. Ular havolani bosadi → sayt ochiladi
3. Keyingi safar xuddi shu qurilmadan kalit shart emas (saqlangan)
4. Boshqa qurilmadan kirsa — yana kalit kerak

---

## 🔒 Xavfsizlik darajasi

Bu **oddiy kirish nazorati** — jiddiy himoya emas.
- Token URL da ko'rinadi → faqat ishonchli odamlarga bering
- Bir token ni bir nechta odam ishlatishi mumkin
- Server-side himoya uchun backend kerak bo'ladi
