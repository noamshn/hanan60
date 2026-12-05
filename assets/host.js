// Host page (the big screen). Drives the game; players follow the bday_game row.
const PIN_KEY = 'bday_pin';
let pin = sessionStorage.getItem(PIN_KEY);
let game = null, watcher = null;
let timerInt = null, statsInt = null, playersInt = null;
let revealedKey = null;          // "game_no:q_index" already sent to reveal
let finalShownFor = null;        // game_no whose podium was already animated
let musicWanted = true;
let busy = false;

const joinUrl = new URL('./', location.href).href;

function stopLoops() {
  clearInterval(timerInt); clearInterval(statsInt); clearInterval(playersInt);
  timerInt = statsInt = playersInt = null;
}

async function act(fn) {           // run a host action once, then refresh the state
  if (busy) return;
  busy = true;
  try { await fn(); await watcher.force(); }
  catch (e) {
    if (String(e.message || '').includes('bad pin')) return logout();
    alert(friendlyError(e));
  } finally { busy = false; }
}

function logout() {
  sessionStorage.removeItem(PIN_KEY);
  location.reload();
}

async function login() {
  const p = $('pin').value.trim();
  $('loginErr').textContent = '';
  $('loginBtn').disabled = true;
  try {
    if (await rpc('bday_host_login', { p_pin: p })) {
      pin = p;
      sessionStorage.setItem(PIN_KEY, p);
      startMusic();
      begin();
    } else $('loginErr').textContent = 'קוד שגוי';
  } catch (e) { $('loginErr').textContent = friendlyError(e); }
  finally { $('loginBtn').disabled = false; }
}

function startMusic() { if (musicWanted) Music.start(); updateMusicBtn(); }
function updateMusicBtn() { $('musicBtn').textContent = Music.playing ? '🔊 מוזיקה' : '🔇 מוזיקה'; }

async function begin() {
  show('s-loading');
  $('topBar').classList.remove('hidden');
  syncClock();            // in the background: the timer corrects itself once it is done
  keepAwake();            // the TV / laptop must not go to sleep mid-game
  $('joinUrl').textContent = joinUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  $('qr').innerHTML = '';
  new QRCode($('qr'), { text: joinUrl, width: 320, height: 320, colorDark: '#000000', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
  watcher = watchGame(onGame, 1500);
}

function onGame(g) {
  game = g;
  stopLoops();
  hidePeek();
  ({ lobby: renderLobby, question: renderQuestion, reveal: renderReveal, leaderboard: renderBoard, final: renderFinal }[g.phase] || renderLobby)(g);
}

// ---------- lobby ----------
async function refreshPlayers(g) {
  try {
    const ps = await getPlayers(g.game_no);
    $('pCount').textContent = ps.length;
    const box = $('players');
    const have = new Set([...box.children].map((c) => c.dataset.id));
    const ids = new Set(ps.map((p) => p.id));
    [...box.children].forEach((c) => { if (!ids.has(c.dataset.id)) c.remove(); });
    ps.slice().sort((a, b) => new Date(a.joined_at) - new Date(b.joined_at)).forEach((p) => {
      if (have.has(p.id)) return;
      const d = document.createElement('div');
      d.className = 'chip';
      d.dataset.id = p.id;
      d.textContent = `${p.emoji} ${p.name}`;
      box.appendChild(d);
      box.scrollTop = box.scrollHeight;          // the newest guest is always visible
    });
    $('startBtn').disabled = !(g.q_count > 0 && ps.length > 0);
  } catch (e) { console.warn(e); }
}

function renderLobby(g) {
  show('s-lobby');
  $('players').innerHTML = '';
  $('lobbyNote').textContent = g.q_count > 0 ? `${g.q_count} שאלות מוכנות` : '⚠️ אין עדיין שאלות - לחצו על "✏️ שאלות" כדי להוסיף';
  refreshPlayers(g);
  playersInt = setInterval(() => refreshPlayers(g), 2000);
}

// ---------- Hanan peeking in (one picture + place per question) ----------
// Keyed by question id (bday_questions.id). "at" = which edge he peeks over; "f" = position along it (0..1).
// Pictures come from tools/peek-gen.js. Places: 'answers' (over the answer tiles), 'card' (over the question card),
// 'card-under' (hanging upside down under the question card); f = 0..1 along that edge; tilt = extra degrees.
const P = (n) => `assets/peek/${n}.svg`;
const PEEKS = {
  9:  { src: P('q01-date'),     at: 'card',       f: 0.5 },
  10: { src: P('q02-wedding'),  at: 'answers',    f: 0.74 },
  11: { src: P('q03-kid'),      at: 'card-under', f: 0.3 },
  12: { src: P('q04-baby'),     at: 'card-under', f: 0.72 },
  13: { src: P('q05-chef'),     at: 'answers',    f: 0.28 },
  14: { src: P('q06-fix'),      at: 'answers',    f: 0.5 },
  15: { src: P('q07-scared'),   at: 'card',       f: 0.35 },
  16: { src: P('q08-army'),     at: 'card',       f: 0.75 },
  17: { src: P('q09-music'),    at: 'card-under', f: 0.5 },
  18: { src: P('q10-passport'), at: 'answers',    f: 0.74, tilt: 8 },
  19: { src: P('q11-pin'),      at: 'card',       f: 0.5,  tilt: -6 },
  20: { src: P('q12-snow'),     at: 'card-under', f: 0.3,  tilt: 8 },
  21: { src: P('q13-curse'),    at: 'answers',    f: 0.28, tilt: -8 },
  22: { src: P('q14-phone'),    at: 'card',       f: 0.35, tilt: 6 },
  23: { src: P('q15-trip'),     at: 'answers',    f: 0.5,  tilt: -6 },
};
const PEEK_RATIO = 380 / 250;          // width / height of every peek picture
let peekCfg = null;

function hidePeek() {
  peekCfg = null;
  $('qPeek').classList.add('hidden');
  $('qPeek').innerHTML = '';
  $('qBalloon').style.visibility = '';
}

function placePeek() {
  if (!peekCfg) return;
  const p = $('qPeek');
  const card = $('qText').getBoundingClientRect(), ans = $('qAnswers').getBoundingClientRect();
  const rect = (id) => $(id).getBoundingClientRect();
  const band = Math.max(100, ans.top - card.bottom);                 // free space between card and answers
  const f = peekCfg.f ?? 0.5;
  let x, y, angle = 0, h;
  switch (peekCfg.at) {
    case 'answers':      x = ans.left + ans.width * f;  y = ans.top + 10;    h = Math.min(260, band + 8); break;
    case 'card':         x = card.left + card.width * f; y = card.top + 10;  h = Math.min(200, Math.max(90, card.top + 4)); break;
    case 'card-under':   x = card.left + card.width * f; y = card.bottom - 10; angle = 180; h = Math.min(240, band + 8); break;
    case 'timer':        { const r = rect('qTimer'); x = r.left + r.width / 2; y = r.top + 14; h = Math.min(200, r.top - card.bottom + 20); break; }
    case 'counter':      { const r = rect('qCounter'); x = r.left + r.width / 2; y = r.top + 14; h = Math.min(200, r.top - card.bottom + 20); break; }
    case 'top':          x = innerWidth * f; y = 4; angle = 180; h = Math.min(200, Math.max(90, card.top + 30)); break;
    default:             x = ans.left + ans.width / 2; y = ans.top + 10; h = Math.min(260, band + 8);
  }
  h = Math.max(90, h);
  const w = h * PEEK_RATIO;
  Object.assign(p.style, { width: `${w}px`, height: `${h}px`, left: `${x - w / 2}px`, top: `${y - h}px`, transform: `rotate(${angle + (peekCfg.tilt || 0)}deg)` });
}

function showPeek(g) {
  hidePeek();
  const cfg = PEEKS[g.q_id];
  if (!cfg) return;
  peekCfg = cfg;
  $('qPeek').innerHTML = `<img src="${cfg.src}?v=7" alt="">`;
  $('qPeek').classList.remove('hidden');
  if ((cfg.at === 'answers' || cfg.at === 'card-under') && (cfg.f ?? 0.5) === 0.5) $('qBalloon').style.visibility = 'hidden';   // he takes the balloon's spot
  requestAnimationFrame(placePeek);
}
window.addEventListener('resize', placePeek);

// ---------- question ----------
function answerTiles(g, container, opts = {}) {
  container.innerHTML = '';
  for (let i = 1; i <= 4; i++) {
    const d = document.createElement('div');
    d.className = `answer ${ANSWERS[i].cls}`;
    if (opts.correct) d.classList.add(i === opts.correct ? 'right' : 'dim');
    d.innerHTML = `<span class="shape">${ANSWERS[i].shape}</span><span>${esc(g['a' + i])}</span>` +
      (opts.correct === i ? '<span class="tick">✔</span>' : '');
    container.appendChild(d);
  }
}

function renderQuestion(g) {
  show('s-question');
  $('qNum').textContent = `שאלה ${g.q_index + 1} מתוך ${g.q_count}`;
  $('qText').textContent = g.q_text;
  $('qAnswered').textContent = '0';
  answerTiles(g, $('qAnswers'));
  showPeek(g);
  const key = `${g.game_no}:${g.q_index}`;
  const reveal = async () => {          // auto (timer / everyone answered) or the button
    if (revealedKey === key) return;
    revealedKey = key;
    try { await rpc('bday_host_reveal', { p_pin: pin }); await watcher.force(); }
    catch (e) { revealedKey = null; console.warn('reveal failed, will retry', e); }   // next tick tries again
  };
  const tick = () => {
    const s = secondsLeft(g);
    $('qTimer').textContent = s;
    $('qTimer').classList.toggle('low', s <= 5);
    if (s <= 0) reveal();
  };
  tick();
  timerInt = setInterval(tick, 250);
  const stats = async () => {
    try {
      const st = await rpc('bday_host_stats', { p_pin: pin });
      $('qAnswered').textContent = `${st.answered}/${st.players}`;
      if (st.players > 0 && st.answered >= st.players) reveal();   // everyone answered
    } catch (e) { console.warn(e); }
  };
  stats();
  statsInt = setInterval(stats, 1000);
  $('revealNowBtn').onclick = reveal;
}

// ---------- reveal ----------
async function renderReveal(g) {
  show('s-reveal');
  $('rText').textContent = g.q_text;
  answerTiles(g, $('rAnswers'), { correct: g.correct });
  $('rBars').innerHTML = '';
  $('toBoardBtn').onclick = () => act(() => rpc('bday_host_phase', { p_pin: pin, p_phase: 'leaderboard' }));
  try {
    const st = await rpc('bday_host_stats', { p_pin: pin });
    const counts = [st.c1, st.c2, st.c3, st.c4];
    const max = Math.max(1, ...counts);
    counts.forEach((c, k) => {
      const i = k + 1;
      const bar = document.createElement('div');
      bar.className = 'bar' + (i === g.correct ? '' : ' dim');
      bar.innerHTML = `<span>${c}${i === g.correct ? ' ✔' : ''}</span><div class="fill ${ANSWERS[i].cls}" style="height:0"></div><span class="shape">${ANSWERS[i].shape}</span>`;
      $('rBars').appendChild(bar);
      requestAnimationFrame(() => { bar.querySelector('.fill').style.height = `${Math.round((c / max) * 16)}vh`; });
    });
  } catch (e) { console.warn(e); }
}

// ---------- leaderboard ----------
async function renderBoard(g) {
  show('s-board');
  const last = g.q_index + 1 >= g.q_count;
  $('nextBtn').textContent = last ? '🏆 לפודיום!' : 'שאלה הבאה ←';
  $('nextBtn').onclick = () => act(() => last
    ? rpc('bday_host_phase', { p_pin: pin, p_phase: 'final' })
    : rpc('bday_host_question', { p_pin: pin, p_index: g.q_index + 1 }));
  try {
    const ps = await getPlayers(g.game_no);
    $('board').innerHTML = ps.slice(0, 5).map((p, i) =>
      `<div class="row" style="animation-delay:${i * 0.12}s"><span class="rk">${i + 1}</span><span>${esc(p.emoji)} ${esc(p.name)}</span>` +
      `<span class="sc">${p.score}${p.last_points ? ` <small style="color:#26890c">(<bdi class="plus">+${p.last_points}</bdi>)</small>` : ''}</span></div>`).join('');
  } catch (e) { console.warn(e); }
}

// ---------- final ----------
function confettiShow(seconds) {
  if (!window.confetti) return;
  const end = Date.now() + seconds * 1000;
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0 } });
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1 } });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}

function playBirthday() {
  const wasPlaying = Music.playing;
  Music.stop();
  const len = Music.happyBirthday();
  setTimeout(() => { if (wasPlaying && musicWanted) Music.start(); updateMusicBtn(); }, len * 1000 + 300);
  updateMusicBtn();
}

async function renderFinal(g) {
  show('s-final');
  try {
    const ps = await getPlayers(g.game_no);
    const order = [1, 0, 2];          // 2nd, 1st, 3rd (right-to-left reads 1st in the middle)
    $('podium').innerHTML = order.filter((i) => ps[i]).map((i) => {
      const p = ps[i];
      return `<div class="pod p${i + 1}"><div class="emo">${esc(p.emoji)}</div><div class="who">${esc(p.name)}</div>` +
             `<div class="pts">${p.score} נק'</div><div class="blk">${i + 1}</div></div>`;
    }).join('');
  } catch (e) { console.warn(e); }
  if (finalShownFor !== g.game_no) {
    finalShownFor = g.game_no;
    setTimeout(() => { confettiShow(9); playBirthday(); }, 1800);
  }
}

// ---------- wiring ----------
$('loginBtn').onclick = login;
$('pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); });
$('startBtn').onclick = () => { startMusic(); act(() => rpc('bday_host_question', { p_pin: pin, p_index: 0 })); };
$('musicBtn').onclick = () => { musicWanted = !Music.playing; Music.toggle(); updateMusicBtn(); };
$('fsBtn').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
$('hbBtn').onclick = () => { confettiShow(4); playBirthday(); };
$('resetBtn').onclick = () => {
  if (confirm('להתחיל משחק חדש? כל המשתתפים יצטרכו להצטרף מחדש.')) act(() => rpc('bday_host_reset', { p_pin: pin }));
};
// Enter / space / arrow-left (clicker) = the main button on screen.
document.addEventListener('keydown', (e) => {
  if (!pin || e.target.tagName === 'INPUT') return;
  if (!['Enter', ' ', 'ArrowLeft', 'PageDown'].includes(e.key)) return;
  const btn = [...document.querySelectorAll('.screen:not(.hidden) .primary')].find((b) => !b.disabled);
  if (btn) { e.preventDefault(); btn.click(); }
});
// Any first click on the page may start the music (browsers block sound until a click).
document.addEventListener('click', () => { if (pin && musicWanted && !Music.playing) { Music.start(); updateMusicBtn(); } }, { once: true });
// TV: hide the control bar and the pointer after 3 s without mouse movement; any movement brings them back.
let idleTimer = null;
function wake() {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { if (pin) document.body.classList.add('idle'); }, 3000);
}
['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach((ev) => document.addEventListener(ev, wake, { passive: true }));
wake();

if (pin) begin(); else show('s-login');
