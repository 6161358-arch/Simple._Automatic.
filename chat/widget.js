/* ==========================================================
   הצ'אט של פשוט. אוטומט. - חלון צ'אט עם סוכן AI ומעבר ליוסי
   נטען באתר: <script src="chat/widget.js" defer></script>
   פותחים מכל מקום בעמוד: window.SAChat.open()
   ========================================================== */
(() => {
  if (window.SAChat) return;

  // ✏️ הגדרות
  const API = 'https://n8n.srv1256019.hstgr.cloud/webhook/site-chat-7c2e'; // השער ב-n8n
  const TEASER_AFTER_MS = 9000;   // אחרי כמה זמן מופיעה הבועה "יש לכם שאלה?"
  const IDLE_DAYS = 30;           // אחרי כמה ימים בלי פעילות החלון מתחיל שיחה חדשה (השיחה הישנה נשארת במרכז)
  const QUICK = ['מה זה בעצם אוטומציה?', 'רעיון לאוטומציה לעסק שלי', 'מה זה מייל פון?', 'אפשר לדבר עם יוסי?'];
  const WELCOME = 'שלום! 👋\nאני העוזר הדיגיטלי של **פשוט. אוטומט.**\nאפשר לשאול אותי כל דבר על אוטומציה לעסק, ואם צריך - אעביר אתכם ליוסי.';

  // ---------- אחסון בדפדפן (עטוף, כי לפעמים חסום) ----------
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  const rid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2));
  let convId = store.get('sa_chat_conv'), token = store.get('sa_chat_token');
  const touch = () => store.set('sa_chat_last', String(Date.now())); // זמן הפעילות האחרונה
  const forget = () => { ['sa_chat_conv', 'sa_chat_token', 'sa_chat_last'].forEach(store.del); convId = null; token = null; };
  const ensureIds = () => {
    if (!convId || !token) { convId = rid(); token = rid() + rid().slice(0, 8); store.set('sa_chat_conv', convId); store.set('sa_chat_token', token); touch(); }
  };
  // איפוס אוטומטי: שיחה שלא הייתה בה פעילות IDLE_DAYS ימים - לא מוצגת יותר בדפדפן הזה
  if (convId) {
    const last = Number(store.get('sa_chat_last')) || 0;
    if (!last) touch(); // שיחה מלפני שהיה איפוס - מתחילים לספור מהיום
    else if (Date.now() - last > IDLE_DAYS * 864e5) forget();
  }

  // ---------- עיצוב ----------
  const css = `
  .sac, .sac * { box-sizing: border-box; }
  .sac { --navy:#0f2b46; --navy2:#123a5c; --teal:#008f80; --mint:#1cc7b2; --paper:#f4f8f7; --line:#0f2b461c; --muted:#5a6f80; --amber:#ffb000;
    font-family: 'Heebo', 'Arial Hebrew', Arial, sans-serif; direction: rtl; color: var(--navy); -webkit-font-smoothing: antialiased; }
  .sac [hidden] { display: none !important; }
  /* באתר יש סמן עכבר מעוצב שמוסתר מאחורי החלון - בתוך הצ'אט חוזרים לסמן הרגיל */
  .sac, .sac * { cursor: auto !important; }
  .sac button, .sac a, .sac [role=button], .sac .sac-chip { cursor: pointer !important; }
  .sac textarea { cursor: text !important; }
  .sac .sac-send:disabled { cursor: default !important; }

  /* כפתור הפתיחה */
  .sac-launch { position: fixed; right: 24px; bottom: 24px; z-index: 2147483000; width: 66px; height: 66px; border-radius: 50%; border: 0; cursor: pointer;
    background: radial-gradient(120% 120% at 30% 20%, #1d4d74 0%, var(--navy) 60%); color: #fff; display: grid; place-items: center;
    box-shadow: 0 14px 34px -10px #0f2b46aa, 0 0 0 0 #1cc7b266; transition: transform .35s cubic-bezier(.2,1.4,.4,1), box-shadow .3s; animation: sac-breathe 3.2s ease-in-out infinite; }
  .sac-launch:hover { transform: scale(1.07) rotate(-4deg); }
  .sac-launch:focus-visible { outline: 3px solid var(--mint); outline-offset: 3px; }
  @keyframes sac-breathe { 60% { box-shadow: 0 14px 34px -10px #0f2b46aa, 0 0 0 14px #1cc7b200; } 0%,100% { box-shadow: 0 14px 34px -10px #0f2b46aa, 0 0 0 0 #1cc7b288; } }
  .sac-launch .sac-bubble-ic path { fill: #fff; transition: fill .3s; }
  .sac-launch .sac-x { stroke: #fff; }
  /* על רקע כהה: הכפתור מתהפך לבהיר עם טבעת טורקיז, כדי שלא ייבלע ברקע הכחול של האתר */
  .sac-launch.on-dark { background: radial-gradient(120% 120% at 30% 20%, #ffffff 0%, #dff7f3 70%); box-shadow: 0 14px 34px -10px #000a, 0 0 0 3px #1cc7b2;
    animation-name: sac-breathe-dark; transition: transform .35s cubic-bezier(.2,1.4,.4,1), box-shadow .3s, background .3s; }
  .sac-launch.on-dark .sac-bubble-ic path { fill: var(--navy); }
  .sac-launch.on-dark .sac-x { stroke: var(--navy); }
  .sac-launch.on-dark .sac-unread { box-shadow: 0 0 0 3px var(--navy); }
  @keyframes sac-breathe-dark { 0%,100% { box-shadow: 0 14px 34px -10px #000a, 0 0 0 3px #1cc7b2, 0 0 0 3px #1cc7b2aa; } 60% { box-shadow: 0 14px 34px -10px #000a, 0 0 0 3px #1cc7b2, 0 0 0 16px #1cc7b200; } }
  .sac-launch svg { width: 30px; height: 30px; transition: transform .35s, opacity .25s; }
  .sac-launch .sac-x { position: absolute; opacity: 0; transform: rotate(-90deg) scale(.6); }
  .sac.open .sac-launch { animation: none; }
  .sac.open .sac-launch .sac-bubble-ic { opacity: 0; transform: rotate(90deg) scale(.6); }
  .sac.open .sac-launch .sac-x { opacity: 1; transform: none; }
  .sac-dots3 circle { animation: sac-blink 1.4s infinite; fill: var(--mint); }
  .sac-dots3 circle:nth-child(2) { animation-delay: .2s; } .sac-dots3 circle:nth-child(3) { animation-delay: .4s; }
  @keyframes sac-blink { 0%, 60%, 100% { opacity: .35; } 30% { opacity: 1; } }
  .sac-unread { position: absolute; top: -2px; left: -2px; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 11px; background: var(--amber); color: var(--navy);
    font: 900 12px/22px 'Heebo', Arial, sans-serif; text-align: center; box-shadow: 0 0 0 3px #fff; }

  /* בועת הזמנה */
  .sac-teaser { position: fixed; right: 24px; bottom: 102px; z-index: 2147483000; max-width: 260px; background: #fff; color: var(--navy); border-radius: 18px 18px 4px 18px;
    padding: 14px 16px 14px 34px; box-shadow: 0 18px 40px -16px #0f2b4666, 0 0 0 1px var(--line); font-size: 15px; line-height: 1.45; cursor: pointer;
    animation: sac-pop .5s cubic-bezier(.2,1.3,.4,1); }
  .sac-teaser b { display: block; font-weight: 900; font-size: 16px; margin-bottom: 2px; }
  .sac-teaser button { position: absolute; top: 8px; left: 8px; width: 22px; height: 22px; border: 0; border-radius: 50%; background: var(--paper); color: var(--muted); cursor: pointer; font-size: 13px; line-height: 22px; }
  @keyframes sac-pop { from { opacity: 0; transform: translateY(12px) scale(.9); } }

  /* החלון */
  .sac-panel { position: fixed; right: 24px; bottom: 104px; z-index: 2147483001; width: 392px; height: min(640px, calc(100vh - 130px)); background: var(--paper);
    border-radius: 26px; overflow: hidden; display: grid; grid-template-rows: auto 1fr auto; box-shadow: 0 40px 80px -30px #0f2b4680, 0 0 0 1px #0f2b4614;
    transform-origin: 90% 100%; animation: sac-in .42s cubic-bezier(.2,1.2,.4,1); }
  @keyframes sac-in { from { opacity: 0; transform: translateY(18px) scale(.94); } }
  .sac-head { position: relative; padding: 18px 20px 20px; color: #fff; overflow: hidden;
    background: linear-gradient(135deg, var(--navy) 0%, var(--navy2) 55%, #0d5a63 100%); }
  .sac-head::after { content: ''; position: absolute; inset: auto -40px -60px auto; width: 190px; height: 190px; border-radius: 50%;
    background: radial-gradient(circle, #1cc7b244, transparent 65%); pointer-events: none; }
  .sac-head-row { display: flex; align-items: center; gap: 12px; position: relative; z-index: 1; }
  .sac-mark { width: 46px; height: 46px; border-radius: 15px; background: #ffffff14; border: 1px solid #ffffff22; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 10px; flex: none; }
  .sac-mark i { border-radius: 50%; background: var(--mint); animation: sac-dot 2.6s ease-in-out infinite; }
  .sac-mark i:nth-child(2n) { background: #fff; }
  .sac-mark i:nth-child(1){animation-delay:0s}.sac-mark i:nth-child(2){animation-delay:.15s}.sac-mark i:nth-child(3){animation-delay:.3s}
  .sac-mark i:nth-child(4){animation-delay:.15s}.sac-mark i:nth-child(5){animation-delay:.3s}.sac-mark i:nth-child(6){animation-delay:.45s}
  .sac-mark i:nth-child(7){animation-delay:.3s}.sac-mark i:nth-child(8){animation-delay:.45s}.sac-mark i:nth-child(9){animation-delay:.6s}
  @keyframes sac-dot { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(.55); opacity: .55; } }
  .sac-title { font-weight: 900; font-size: 19px; letter-spacing: -.3px; line-height: 1.15; }
  .sac-status { font-size: 13px; opacity: .85; display: flex; align-items: center; gap: 7px; margin-top: 3px; }
  .sac-status i { width: 8px; height: 8px; border-radius: 50%; background: var(--mint); box-shadow: 0 0 0 3px #1cc7b233; }
  .sac-status.human i { background: var(--amber); box-shadow: 0 0 0 3px #ffb00033; }
  .sac-head-txt { min-width: 0; }
  .sac-status { white-space: nowrap; }
  .sac-acts { margin-inline-start: auto; display: flex; align-items: center; gap: 8px; flex: none; }
  .sac-new { position: relative; width: 36px; height: 36px; border-radius: 50%; border: 0; background: #ffffff14; color: #fff; display: grid; place-items: center; transition: background .2s; padding: 0; }
  .sac-new:hover, .sac-new:focus-visible { background: #ffffff2a; }
  .sac-new svg { width: 19px; height: 19px; }
  /* תווית קטנה ליד הכפתור כשמרחפים עליו */
  .sac-new::after { content: attr(data-tip); position: absolute; top: 50%; left: calc(100% + 8px); transform: translateY(-50%); background: #fff; color: var(--navy); font: 500 12px 'Heebo', Arial, sans-serif; padding: 4px 9px; border-radius: 8px; white-space: nowrap; box-shadow: 0 4px 14px #0f2b4626; opacity: 0; pointer-events: none; transition: opacity .15s; }
  .sac-new:hover::after, .sac-new:focus-visible::after { opacity: 1; }
  .sac-confirm { align-self: stretch; background: #fff; border: 1.5px solid #008f8033; border-radius: 16px; padding: 14px 16px; text-align: center; font-size: 14px; line-height: 1.55; box-shadow: 0 6px 20px #0f2b4612; animation: sac-rise .3s; }
  .sac-confirm b { display: block; font-size: 15px; margin-bottom: 2px; }
  .sac-confirm div { display: flex; gap: 8px; justify-content: center; margin-top: 11px; }
  .sac-confirm button { border-radius: 999px; padding: 7px 16px; font: 500 14px 'Heebo', Arial, sans-serif; border: 1.5px solid #008f8088; background: #fff; color: var(--teal); }
  .sac-confirm button.yes { background: var(--teal); border-color: var(--teal); color: #fff; }
  .sac-close { width: 36px; height: 36px; border-radius: 50%; border: 0; background: #ffffff14; color: #fff; cursor: pointer; font-size: 18px; display: grid; place-items: center; transition: background .2s; }
  .sac-close:hover { background: #ffffff2a; }

  .sac-body { overflow-y: auto; padding: 18px 16px 8px; display: flex; flex-direction: column; gap: 10px; scroll-behavior: smooth; }
  .sac-body::-webkit-scrollbar { width: 6px; } .sac-body::-webkit-scrollbar-thumb { background: #0f2b4622; border-radius: 3px; }
  .sac-row { display: flex; gap: 8px; align-items: flex-end; animation: sac-rise .32s ease-out; }
  @keyframes sac-rise { from { opacity: 0; transform: translateY(8px); } }
  .sac-av { width: 30px; height: 30px; border-radius: 50%; flex: none; display: grid; place-items: center; font-size: 13px; font-weight: 900; color: #fff;
    background: linear-gradient(135deg, var(--navy), #0d5a63); }
  .sac-av.bot { display: grid; grid-template-columns: repeat(3, 4px); gap: 2.5px; place-content: center; }
  .sac-av.bot i { width: 4px; height: 4px; border-radius: 50%; background: var(--mint); }
  .sac-av.bot i:nth-child(2n) { background: #fff; }
  .sac-av.human { background: linear-gradient(135deg, #ffb000, #ff8a00); color: var(--navy); }
  .sac-b { max-width: 80%; padding: 11px 14px; border-radius: 18px; font-size: 15px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
  .sac-row.them .sac-b { background: #fff; border-top-right-radius: 5px; box-shadow: 0 1px 0 #0f2b460d, 0 0 0 1px #0f2b460f; }
  .sac-row.me { flex-direction: row-reverse; }
  .sac-row.me .sac-b { background: linear-gradient(135deg, var(--teal), #00a593); color: #fff; border-top-left-radius: 5px; }
  .sac-who { font-size: 11.5px; color: var(--muted); margin: 0 40px -4px 0; font-weight: 500; }
  .sac-b b { font-weight: 700; }
  .sac-b a { color: inherit; text-decoration: underline; }
  .sac-typing .sac-b { display: inline-flex; gap: 5px; align-items: center; padding: 14px 16px; }
  .sac-typing .sac-b span { width: 7px; height: 7px; border-radius: 50%; background: #0f2b4655; animation: sac-jump 1.2s infinite; }
  .sac-typing .sac-b span:nth-child(2) { animation-delay: .15s; } .sac-typing .sac-b span:nth-child(3) { animation-delay: .3s; }
  @keyframes sac-jump { 0%, 60%, 100% { transform: none; } 30% { transform: translateY(-5px); background: var(--teal); } }
  .sac-note { align-self: center; text-align: center; font-size: 13px; color: var(--navy); background: #fff4d6; border: 1px solid #ffb00055; padding: 9px 14px; border-radius: 14px; max-width: 92%; animation: sac-rise .3s; }
  .sac-note.ok { background: #e1f3f0; border-color: #008f8033; }
  .sac-chips { display: flex; flex-direction: column; align-items: flex-start; gap: 7px; padding: 2px 38px 4px 0; }
  .sac-chip { border: 1.5px solid #008f8044; background: #fff; color: var(--teal); border-radius: 999px; padding: 7px 13px; font: 500 14px 'Heebo', Arial, sans-serif; cursor: pointer; transition: all .2s; }
  .sac-chip:hover { background: var(--teal); color: #fff; border-color: var(--teal); transform: translateY(-1px); }

  .sac-foot { padding: 10px 14px 12px; background: var(--paper); }
  .sac-box { display: flex; align-items: flex-end; gap: 8px; background: #fff; border-radius: 22px; padding: 6px 6px 6px 6px; box-shadow: 0 0 0 1.5px var(--line); transition: box-shadow .2s; }
  .sac-box:focus-within { box-shadow: 0 0 0 2px var(--teal), 0 6px 18px -8px #008f8055; }
  .sac-box textarea { flex: 1; border: 0; outline: 0; resize: none; background: transparent; font: 400 15.5px/1.45 'Heebo', Arial, sans-serif; color: var(--navy); padding: 9px 10px; max-height: 120px; min-height: 40px; direction: rtl; }
  .sac-box textarea::placeholder { color: #8aa0ae; }
  .sac-send { width: 42px; height: 42px; flex: none; border-radius: 50%; border: 0; cursor: pointer; background: var(--teal); color: #fff; display: grid; place-items: center; transition: transform .15s, opacity .2s, background .2s; }
  .sac-send:disabled { opacity: .3; cursor: default; }
  .sac-send:not(:disabled):hover { background: #007a6d; }
  .sac-send:not(:disabled):active { transform: scale(.9); }
  .sac-legal { text-align: center; font-size: 11.5px; color: #8aa0ae; margin-top: 7px; }
  .sac-legal a { color: inherit; }

  /* מסך שבת: שני נרות דולקים */
  .sac-shabbat { margin: auto 0; padding: 26px 18px 18px; text-align: center; animation: sac-rise .5s ease-out; }
  .sac-candles { width: 190px; height: 190px; margin: 0 auto 4px; display: block; overflow: visible; }
  @media (max-width: 520px) { .sac-candles { width: 210px; height: 210px; } .sac-shabbat { margin: 6vh 0 auto; } }
  .sac-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: sac-flick 1.6s ease-in-out infinite; }
  .sac-flame.b { animation-duration: 1.9s; animation-delay: .35s; }
  .sac-glow { animation: sac-glow 2.4s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 50%; }
  @keyframes sac-flick { 0%,100% { transform: scale(1,1) rotate(0); } 25% { transform: scale(.94,1.06) rotate(-2deg); } 50% { transform: scale(1.04,.95) rotate(1.5deg); } 75% { transform: scale(.97,1.03) rotate(-1deg); } }
  @keyframes sac-glow { 0%,100% { opacity: .55; transform: scale(1); } 50% { opacity: .85; transform: scale(1.08); } }
  .sac-shabbat h3 { margin: 0; font: 900 30px/1.15 'Heebo', Arial, sans-serif; letter-spacing: -.5px; color: var(--navy); }
  .sac-shabbat p { margin: 10px auto 0; max-width: 270px; color: var(--muted); font-size: 15.5px; line-height: 1.55; }
  .sac-shabbat p b { color: var(--navy); }
  .sac-shabbat .sac-sep { width: 46px; height: 3px; border-radius: 3px; background: linear-gradient(90deg, #f5c26b, #ffb000); margin: 14px auto 0; }
  .sac-panel.is-shabbat .sac-body { background: radial-gradient(120% 70% at 50% 10%, #fff7e3 0%, var(--paper) 62%); }
  .sac-status.shabbat i { background: #ffb000; box-shadow: 0 0 0 3px #ffb00033; }
  @media (max-width: 520px) {
    .sac-launch { right: 16px; bottom: calc(16px + env(safe-area-inset-bottom)); width: 60px; height: 60px; }
    .sac-teaser { right: 16px; bottom: 88px; }
    .sac-panel { inset: 0; width: 100%; height: 100%; height: 100dvh; border-radius: 0; animation-name: sac-in-m; }
    .sac-foot { padding: 10px 14px calc(12px + env(safe-area-inset-bottom)); }
    .sac-body { padding-inline: 14px; }
    .sac.open .sac-launch { display: none; }
    @keyframes sac-in-m { from { opacity: 0; transform: translateY(30px); } }
  }
  @media (prefers-reduced-motion: reduce) {
    .sac *, .sac-launch { animation: none !important; transition: none !important; }
  }`;

  // ---------- מבנה ----------
  const root = document.createElement('div');
  root.className = 'sac';
  root.innerHTML = `
    <style>${css}</style>
    <div class="sac-teaser" hidden role="button" tabindex="0" aria-label="פתיחת הצ'אט">
      <button type="button" aria-label="סגירה">✕</button>
      <b>יש לכם שאלה? 👋</b>אני כאן לענות, ואפשר גם לדבר עם יוסי.
    </div>
    <section class="sac-panel" hidden role="dialog" aria-label="צ'אט עם פשוט. אוטומט.">
      <header class="sac-head">
        <div class="sac-head-row">
          <div class="sac-mark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
          <div class="sac-head-txt">
            <div class="sac-title">פשוט. אוטומט.</div>
            <div class="sac-status"><i></i><span>עוזר דיגיטלי · עונה מיד</span></div>
          </div>
          <div class="sac-acts">
            <button class="sac-new" type="button" hidden aria-label="שיחה חדשה" data-tip="שיחה חדשה">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12.5c0 4.1-3.6 7.5-8 7.5-1.2 0-2.3-.2-3.3-.6L4 20.5l1.2-3.8C4.4 15.5 4 14 4 12.5 4 8.4 7.6 5 12 5s8 3.4 8 7.5z"/><path d="M12 9.5v6M9 12.5h6"/></svg>
            </button>
            <button class="sac-close" type="button" aria-label="סגירת הצ'אט">✕</button>
          </div>
        </div>
      </header>
      <div class="sac-body" aria-live="polite"></div>
      <footer class="sac-foot">
        <div class="sac-box">
          <textarea rows="1" maxlength="800" placeholder="כתבו הודעה..." aria-label="הודעה"></textarea>
          <button class="sac-send" type="button" disabled aria-label="שליחה">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 5l-7 7 7 7"/></svg>
          </button>
        </div>
        <div class="sac-legal">השיחה נשמרת אצל פשוט. אוטומט. · <a href="privacy.html" target="_blank" rel="noopener">מדיניות פרטיות</a></div>
      </footer>
    </section>
    <button class="sac-launch" type="button" aria-label="פתיחת צ'אט">
      <svg class="sac-bubble-ic" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M16 4C8.8 4 3 8.9 3 15c0 3.2 1.6 6.1 4.2 8.1L6 28l5.6-2.6c1.4.4 2.9.6 4.4.6 7.2 0 13-4.9 13-11S23.2 4 16 4z" fill="#fff"/>
        <g class="sac-dots3"><circle cx="10.5" cy="15" r="1.9"/><circle cx="16" cy="15" r="1.9"/><circle cx="21.5" cy="15" r="1.9"/></g>
      </svg>
      <svg class="sac-x" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      <span class="sac-unread" hidden>1</span>
    </button>`;
  (document.body || document.documentElement).appendChild(root);
  const q = (s) => root.querySelector(s);
  const panel = q('.sac-panel'), body = q('.sac-body'), ta = q('textarea'), sendBtn = q('.sac-send');
  const launch = q('.sac-launch'), teaser = q('.sac-teaser'), unreadEl = q('.sac-unread'), statusEl = q('.sac-status'), newBtn = q('.sac-new');
  // כפתור "שיחה חדשה": רק כשיש שיחה, ולא בשבת או כשהשיחה הסתיימה
  const refreshNew = () => { newBtn.hidden = !convId || !!locked; };

  // ---------- מצב ----------
  let isOpen = false, lastId = 0, mode = 'bot', status = 'new', busy = false, unread = 0, started = false, typingEl = null, humanTypingEl = null;
  const shown = new Set();

  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(https?:\/\/[^\s<]+[^\s<.,!?)])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');

  function scrollDown() { body.scrollTop = body.scrollHeight; }
  function addMsg(role, text, opts = {}) {
    const me = role === 'visitor';
    const row = document.createElement('div');
    row.className = 'sac-row ' + (me ? 'me' : 'them');
    const av = me ? '' : role === 'human' ? '<div class="sac-av human" aria-hidden="true">י</div>' : '<div class="sac-av bot" aria-hidden="true">' + '<i></i>'.repeat(9) + '</div>';
    row.innerHTML = av + '<div class="sac-b">' + fmt(text) + '</div>';
    if (role === 'human' && !opts.noLabel) {
      const who = document.createElement('div');
      who.className = 'sac-who'; who.textContent = 'יוסי';
      body.appendChild(who);
    }
    body.appendChild(row);
    scrollDown();
    return row;
  }
  function addNote(text, ok) {
    const n = document.createElement('div');
    n.className = 'sac-note' + (ok ? ' ok' : ''); n.textContent = text;
    body.appendChild(n); scrollDown();
  }
  function showTyping(on, human) {
    const cur = human ? humanTypingEl : typingEl;
    if (on && !cur) {
      const el = addMsg(human ? 'human' : 'bot', '', { noLabel: true });
      el.classList.add('sac-typing'); el.querySelector('.sac-b').innerHTML = '<span></span><span></span><span></span>';
      if (human) humanTypingEl = el; else typingEl = el;
    } else if (!on && cur) {
      cur.remove(); if (human) humanTypingEl = null; else typingEl = null;
    }
    if (on) body.appendChild(human ? humanTypingEl : typingEl), scrollDown();
  }
  function setMode(m, s) {
    const was = mode, wasStatus = status;
    mode = m || mode; status = s || status;
    const human = mode === 'human';
    statusEl.classList.toggle('human', human);
    statusEl.querySelector('span').textContent = human ? (status === 'human' ? 'יוסי בשיחה' : 'השיחה הועברה ליוסי') : 'עוזר דיגיטלי · עונה מיד';
    if (started && was !== 'human' && human && status === 'waiting') addNote('⏳ העברתי את השיחה ליוסי. הוא יענה כאן בהקדם, ואפשר להמשיך לכתוב.');
    if (started && wasStatus !== 'human' && status === 'human') addNote('👋 יוסי הצטרף לשיחה', true);
    if (started && was === 'human' && !human) addNote('🤖 העוזר הדיגיטלי חזר לענות', true);
  }
  // נעילת החלון: בשבת/חג, או כשהשיחה הסתיימה
  let locked = '';
  const CANDLES = `<svg class="sac-candles" viewBox="0 0 150 150" aria-hidden="true">
      <defs>
        <radialGradient id="sacGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffc85a" stop-opacity="1"/><stop offset=".45" stop-color="#ffd98a" stop-opacity=".45"/><stop offset="1" stop-color="#ffe3a3" stop-opacity="0"/></radialGradient>
        <linearGradient id="sacWax" x1="0" x2="1"><stop offset="0" stop-color="#efe4c8"/><stop offset=".3" stop-color="#ffffff"/><stop offset=".65" stop-color="#f7efdc"/><stop offset="1" stop-color="#d9c9a2"/></linearGradient>
        <linearGradient id="sacWaxTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3cf" stop-opacity=".9"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></linearGradient>
        <linearGradient id="sacGold" x1="0" x2="1"><stop offset="0" stop-color="#e7b65a"/><stop offset=".5" stop-color="#f7dc95"/><stop offset="1" stop-color="#c8923a"/></linearGradient>
        <radialGradient id="sacFlame" cx="50%" cy="70%" r="60%"><stop offset="0" stop-color="#fffbe8"/><stop offset=".45" stop-color="#ffd25e"/><stop offset="1" stop-color="#ff8a1f"/></radialGradient>
      </defs>
      <circle class="sac-glow" cx="50" cy="34" r="34" fill="url(#sacGlow)"/>
      <circle class="sac-glow" cx="100" cy="34" r="34" fill="url(#sacGlow)" style="animation-delay:.6s"/>
      <ellipse cx="75" cy="142" rx="56" ry="5" fill="#0f2b46" opacity=".10"/>
      <rect x="41" y="52" width="18" height="66" rx="4" fill="url(#sacWax)" stroke="#d8c79d" stroke-width=".8"/>
      <rect x="91" y="52" width="18" height="66" rx="4" fill="url(#sacWax)" stroke="#d8c79d" stroke-width=".8"/>
      <rect x="41" y="52" width="18" height="14" rx="4" fill="url(#sacWaxTop)"/><rect x="91" y="52" width="18" height="14" rx="4" fill="url(#sacWaxTop)"/>
      <line x1="50" y1="52" x2="50" y2="45" stroke="#3b2a1a" stroke-width="2" stroke-linecap="round"/>
      <line x1="100" y1="52" x2="100" y2="45" stroke="#3b2a1a" stroke-width="2" stroke-linecap="round"/>
      <g class="sac-flame"><path d="M50 18 C59 30 59 40 50 47 C41 40 41 30 50 18 Z" fill="url(#sacFlame)"/><ellipse cx="50" cy="40" rx="3" ry="5" fill="#fffef6"/></g>
      <g class="sac-flame b"><path d="M100 18 C109 30 109 40 100 47 C91 40 91 30 100 18 Z" fill="url(#sacFlame)"/><ellipse cx="100" cy="40" rx="3" ry="5" fill="#fffef6"/></g>
      <path d="M33 118 H67 L63 126 H37 Z" fill="url(#sacGold)"/><rect x="45" y="126" width="10" height="10" fill="url(#sacGold)"/><ellipse cx="50" cy="139" rx="16" ry="4.5" fill="url(#sacGold)"/>
      <path d="M83 118 H117 L113 126 H87 Z" fill="url(#sacGold)"/><rect x="95" y="126" width="10" height="10" fill="url(#sacGold)"/><ellipse cx="100" cy="139" rx="16" ry="4.5" fill="url(#sacGold)"/>
    </svg>`;
  function shabbatScreen(holiday) {
    const isChag = holiday === 'chag';
    body.innerHTML = '';
    typingEl = null; humanTypingEl = null;
    panel.classList.add('is-shabbat');
    statusEl.classList.add('shabbat');
    statusEl.querySelector('span').textContent = isChag ? 'סגור בחג · נשוב במוצאי החג' : 'סגור בשבת · נשוב במוצאי שבת';
    const s = document.createElement('div');
    s.className = 'sac-shabbat';
    s.innerHTML = CANDLES + '<h3>' + (isChag ? 'חג שמח' : 'שבת שלום') + '</h3><div class="sac-sep"></div>'
      + "<p>הצ'אט סגור בשבת ובחג.<br><b>נשוב לפעול " + (isChag ? 'במוצאי החג' : 'במוצאי שבת') + '</b>, בעזרת השם.</p>';
    body.appendChild(s);
  }
  function lock(kind, holiday) {
    if (locked === kind) return;
    locked = kind; refreshNew();
    q('.sac-chips') && q('.sac-chips').remove();
    q('.sac-confirm') && q('.sac-confirm').remove();
    ta.disabled = true; sendBtn.disabled = true;
    ta.placeholder = kind === 'shabbat' ? (holiday === 'chag' ? "הצ'אט סגור בחג" : "הצ'אט סגור בשבת") : 'השיחה הסתיימה';
    if (kind === 'shabbat') shabbatScreen(holiday);
    else addNote('השיחה הסתיימה. לפנייה ליוסי: 053-3182643', false);
  }
  function unlock() {
    if (!locked) return;
    const wasShabbat = locked === 'shabbat';
    locked = ''; refreshNew(); ta.disabled = false; ta.placeholder = 'כתבו הודעה...'; sendBtn.disabled = !ta.value.trim();
    if (wasShabbat) {
      panel.classList.remove('is-shabbat'); statusEl.classList.remove('shabbat');
      statusEl.querySelector('span').textContent = 'עוזר דיגיטלי · עונה מיד';
      body.innerHTML = ''; shown.clear(); lastId = 0; welcome(!convId); if (convId) poll();
    }
  }
  function welcome(withChips) {
    addMsg('bot', WELCOME);
    if (!withChips) return;
    const chips = document.createElement('div');
    chips.className = 'sac-chips';
    chips.innerHTML = QUICK.map((t) => '<button class="sac-chip" type="button">' + esc(t) + '</button>').join('');
    chips.addEventListener('click', (e) => { const b = e.target.closest('.sac-chip'); if (b) { chips.remove(); send(b.textContent); } });
    body.appendChild(chips);
  }
  function handle(j, fromPoll) {
    if (!j) return;
    if (j.shabbat) { lock('shabbat', j.holiday); return; }
    if (j.error === 'ended') { lock('ended'); return; }
    if (!j.ok) return;
    if (locked === 'shabbat') unlock();
    let gotNew = false;
    for (const m of j.messages || []) {
      if (shown.has(m.id)) continue;
      shown.add(m.id); lastId = Math.max(lastId, m.id);
      if (m.role === 'visitor' && fromPoll === 'self') continue; // כבר מוצג
      if (m.role === 'visitor' && body.querySelector('[data-pending="1"]')) { body.querySelector('[data-pending="1"]').removeAttribute('data-pending'); continue; }
      showTyping(false, true);
      addMsg(m.role, m.text);
      if (m.role !== 'visitor') gotNew = true;
    }
    setMode(j.mode, j.status);
    if (j.status === 'blocked') lock('ended'); else if (locked === 'ended') unlock();
    showTyping(!!j.humanTyping && mode === 'human', true);
    if (gotNew) touch();
    if (gotNew && !isOpen) { unread++; unreadEl.textContent = unread; unreadEl.hidden = false; }
  }

  async function api(payload) {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(payload) });
    return r.json();
  }
  async function send(text) {
    text = String(text || '').trim();
    if (!text || busy || locked) return;
    ensureIds(); touch(); refreshNew();
    q('.sac-chips') && q('.sac-chips').remove();
    q('.sac-confirm') && q('.sac-confirm').remove();
    busy = true; sendBtn.disabled = true;
    const row = addMsg('visitor', text); row.setAttribute('data-pending', '1');
    ta.value = ''; ta.style.height = 'auto';
    if (mode !== 'human') setTimeout(() => busy && showTyping(true), 350);
    try {
      const j = await api({ action: 'send', convId, token, text, afterId: lastId, page: location.pathname });
      showTyping(false);
      if (j.error === 'shabbat' || j.error === 'ended') { row.remove(); handle(j); }
      else if (!j.ok) {
        row.removeAttribute('data-pending');
        addNote(j.error === 'too_many' ? 'השיחה ארוכה מדי. אפשר להתקשר ליוסי: 053-3182643' : 'ההודעה לא נשלחה. נסו שוב בעוד רגע.');
      } else handle(j, 'send');
    } catch (e) {
      showTyping(false); row.removeAttribute('data-pending');
      addNote('אין חיבור כרגע. נסו שוב, או התקשרו: 053-3182643');
    }
    busy = false; sendBtn.disabled = !ta.value.trim();
  }
  async function poll() {
    if (!convId || !token || busy || DEMO) return;
    const asked = convId;
    try { const j = await api({ action: 'poll', convId, token, afterId: lastId }); if (asked === convId) handle(j, 'poll'); } catch (e) {}
  }

  // ---------- פתיחה וסגירה ----------
  // מצב שבת: נבדק פעם אחת לביקור (לתצוגה אפשר להכריח: ?sachat=shabbat / ?sachat=chag)
  const DEMO = (location.search.match(/[?&]sachat=(shabbat|chag)/) || [])[1];
  let statusP = null;
  const getStatus = () => statusP || (statusP = DEMO ? Promise.resolve({ ok: true, shabbat: true, holiday: DEMO })
    : api({ action: 'status' }).catch(() => ({ ok: false })));
  launch.addEventListener('pointerenter', () => getStatus(), { once: true });

  async function open() {
    if (isOpen) return;
    isOpen = true; root.classList.add('open'); panel.hidden = false; teaser.hidden = true;
    store.sset('sa_chat_teased', '1');
    unread = 0; unreadEl.hidden = true;
    launch.setAttribute('aria-label', "סגירת הצ'אט");
    if (!started) {
      started = true;
      showTyping(true);
      const st = await Promise.race([getStatus(), new Promise((r) => setTimeout(() => r({}), 2500))]);
      showTyping(false);
      if (st && st.shabbat) lock('shabbat', st.holiday);
      else { welcome(!convId); if (convId) poll(); }
    }
    if (!locked) setTimeout(() => ta.focus(), 250);
    scrollDown();
  }
  function close() {
    isOpen = false; root.classList.remove('open'); panel.hidden = true;
    launch.setAttribute('aria-label', "פתיחת צ'אט");
  }
  // ---------- שיחה חדשה (הגולש מנקה בעצמו; השיחה הישנה נשארת במרכז השיחות) ----------
  function newConversation() {
    if (busy || locked) return;
    forget();
    body.innerHTML = ''; shown.clear(); lastId = 0; typingEl = null; humanTypingEl = null;
    mode = 'bot'; status = 'new';
    statusEl.classList.remove('human'); statusEl.querySelector('span').textContent = 'עוזר דיגיטלי · עונה מיד';
    unread = 0; unreadEl.hidden = true;
    refreshNew(); welcome(true);
    setTimeout(() => ta.focus(), 100);
  }
  newBtn.addEventListener('click', () => {
    if (q('.sac-confirm')) { q('.sac-confirm').scrollIntoView({ block: 'nearest' }); return; }
    const c = document.createElement('div');
    c.className = 'sac-confirm';
    c.innerHTML = '<b>להתחיל שיחה חדשה?</b>השיחה הנוכחית לא תוצג יותר בחלון הזה.<div><button class="yes" type="button">כן, שיחה חדשה</button><button class="no" type="button">ביטול</button></div>';
    c.querySelector('.yes').addEventListener('click', newConversation);
    c.querySelector('.no').addEventListener('click', () => c.remove());
    body.appendChild(c); scrollDown();
  });
  refreshNew();

  launch.addEventListener('click', () => (isOpen ? close() : open()));

  // ---------- צבע הכפתור לפי הרקע שמאחוריו ----------
  // באתר יש חלקים כהים (data-tone="dark"); בלי סימון כזה - בודקים את בהירות צבע הרקע
  const isDarkColor = (c) => {
    const m = String(c).match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/);
    if (!m || (m[4] !== undefined && +m[4] < 0.5)) return null;
    return (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255 < 0.45;
  };
  const toneBehind = () => {
    const r = launch.getBoundingClientRect();
    if (!r.width) return null;
    const els = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    for (const el of els) {
      if (root.contains(el)) continue;
      const t = el.closest('[data-tone]');
      if (t) return t.getAttribute('data-tone') === 'dark';
      const d = isDarkColor(getComputedStyle(el).backgroundColor);
      if (d !== null) return d;
    }
    return isDarkColor(getComputedStyle(document.body).backgroundColor) || false;
  };
  let toneRaf = 0;
  const updateTone = () => {
    if (toneRaf) return;
    toneRaf = requestAnimationFrame(() => { toneRaf = 0; try { launch.classList.toggle('on-dark', !!toneBehind()); } catch (e) {} });
  };
  addEventListener('scroll', updateTone, { passive: true });
  addEventListener('resize', updateTone);
  addEventListener('load', updateTone);
  setInterval(updateTone, 1500); // גיבוי: חלקים שמשנים גובה או אנימציה בלי גלילה
  updateTone();
  q('.sac-close').addEventListener('click', close);
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen) close(); });
  teaser.addEventListener('click', (e) => { if (e.target.closest('button')) { teaser.hidden = true; store.sset('sa_chat_teased', '1'); return; } open(); });
  teaser.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });

  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; sendBtn.disabled = busy || !ta.value.trim(); });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(ta.value); } });
  sendBtn.addEventListener('click', () => send(ta.value));

  // בועת ההזמנה - פעם אחת בביקור
  // בשבת ובחג - בלי בועת הזמנה
  if (!store.sget('sa_chat_teased')) setTimeout(() => {
    if (isOpen) return;
    getStatus().then((j) => { if (j && j.ok && !j.shabbat && !isOpen) teaser.hidden = false; });
  }, TEASER_AFTER_MS);

  // בדיקת הודעות חדשות: מהר כשהשיחה אצל יוסי, לאט כשלא
  (function loop() {
    const fast = mode === 'human';
    const wait = document.hidden ? 20000 : isOpen ? (fast ? 3000 : 8000) : (fast ? 8000 : 0);
    setTimeout(() => { if (wait) poll(); loop(); }, wait || 15000);
  })();
  // שיחה קיימת מביקור קודם: לבדוק אם יוסי ענה בינתיים
  if (convId) { started = false; api({ action: 'poll', convId, token, afterId: 0 }).then((j) => {
    if (!j || !j.ok) return;
    mode = j.mode || 'bot'; status = j.status || 'open';
    if (!isOpen && (j.messages || []).some((m) => m.role === 'human')) { unread = 1; unreadEl.textContent = '1'; unreadEl.hidden = false; }
  }).catch(() => {}); }

  // הסמן המעוצב של האתר (#cursor) נמצא מתחת לחלון: מסתירים אותו כשהעכבר על הצ'אט
  const siteCursor = () => document.getElementById('cursor');
  root.addEventListener('pointerover', () => { const c = siteCursor(); if (c) c.style.visibility = 'hidden'; });
  root.addEventListener('pointerout', (e) => { if (e.relatedTarget && root.contains(e.relatedTarget)) return; const c = siteCursor(); if (c) c.style.visibility = ''; });

  window.SAChat = { open, close };
})();
