// Player (phone) page.
const EMOJIS = ['🎂', '🎉', '🥳', '🎈', '🎁', '🍰', '⭐', '😎', '👑', '❤️', '🦁', '🐯', '🐼', '🦊', '🐸', '🦄', '🌺', '⚽', '🚀', '🍕'];
const ME_KEY = 'bday_me';
let me = JSON.parse(localStorage.getItem(ME_KEY) || 'null');   // { id, game_no, name, emoji }
let game = null;
let chosenEmoji = EMOJIS[0];
let timerInt = null;
let watcher = null;
let renderSeq = 0;
let lastFinalConfetti = null;

const ansKey = (g) => `bday_ans_${g.game_no}_${g.q_index}`;

function buildEmojis() {
  const box = $('emojis');
  box.innerHTML = '';
  EMOJIS.forEach((e) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = e;
    if (e === chosenEmoji) b.classList.add('sel');
    b.onclick = () => { chosenEmoji = e; buildEmojis(); };
    box.appendChild(b);
  });
}

function forgetMe() { me = null; localStorage.removeItem(ME_KEY); }

async function join() {
  const name = $('name').value.trim();
  $('joinErr').textContent = '';
  if (!name) { $('joinErr').textContent = 'צריך לכתוב שם'; return; }
  $('joinBtn').disabled = true;
  try {
    const id = await rpc('bday_join', { p_name: name, p_emoji: chosenEmoji });
    const g = await getGame();
    me = { id, game_no: g.game_no, name, emoji: chosenEmoji };
    localStorage.setItem(ME_KEY, JSON.stringify(me));
    onGame(g);
  } catch (e) {
    $('joinErr').textContent = friendlyError(e);
  } finally {
    $('joinBtn').disabled = false;
  }
}

function onGame(g) {
  game = g;
  clearInterval(timerInt);
  if (me && me.game_no !== g.game_no) forgetMe();          // a new game started: join again
  if (!me) {
    if (g.phase === 'final') return show('s-over');
    if (!$('name').value && localStorage.getItem('bday_last_name')) $('name').value = localStorage.getItem('bday_last_name');
    return show('s-join');
  }
  localStorage.setItem('bday_last_name', me.name);
  if (g.phase === 'lobby') {
    $('wEmo').textContent = me.emoji;
    $('wName').textContent = me.name;
    return show('s-wait');
  }
  if (g.phase === 'question') return renderQuestion(g);
  if (g.phase === 'reveal' || g.phase === 'leaderboard') return renderResult(g);
  if (g.phase === 'final') return renderFinal(g);
}

function renderQuestion(g) {
  const chosen = localStorage.getItem(ansKey(g));
  if (chosen) return showSent(Number(chosen));
  $('pNum').textContent = `שאלה ${g.q_index + 1} מתוך ${g.q_count}`;
  $('pText').textContent = g.q_text || '';
  $('qErr').textContent = '';
  const box = $('pAnswers');
  box.innerHTML = '';
  for (let i = 1; i <= 4; i++) {
    const b = document.createElement('button');
    b.className = ANSWERS[i].cls;
    b.innerHTML = `<span class="shape">${ANSWERS[i].shape}</span><span>${esc(g['a' + i])}</span>`;
    b.onclick = () => answer(i);
    box.appendChild(b);
  }
  show('s-q');
  const tick = () => {
    const s = secondsLeft(g);
    $('pTimer').textContent = s;
    if (s <= 0) {
      clearInterval(timerInt);
      if (!localStorage.getItem(ansKey(g))) showTimeUp();
    }
  };
  tick();
  timerInt = setInterval(tick, 250);
}

function showSent(choice) {
  clearInterval(timerInt);
  $('sentShape').innerHTML = `<span class="shape">${ANSWERS[choice].shape}</span>`;
  $('sentTitle').textContent = 'התשובה נשלחה!';
  $('sentSub').textContent = 'מחכים לשאר...';
  show('s-sent');
}

function showTimeUp() {
  $('sentShape').textContent = '⏰';
  $('sentTitle').textContent = 'הזמן נגמר';
  $('sentSub').textContent = 'מחכים לתשובה הנכונה...';
  show('s-sent');
}

async function answer(choice) {
  const g = game;
  if (!g || g.phase !== 'question' || localStorage.getItem(ansKey(g))) return;   // question already closed / answered
  const stillThisQuestion = () => game && game.phase === 'question' && game.q_index === g.q_index && game.game_no === g.game_no;
  document.querySelectorAll('#pAnswers button').forEach((b) => (b.disabled = true));
  localStorage.setItem(ansKey(g), String(choice));
  try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) { /* no vibration */ }
  showSent(choice);
  try {
    const res = await rpc('bday_answer', { p_player: me.id, p_choice: choice });
    if ((res === 'late' || res === 'closed') && stillThisQuestion()) showTimeUp();
    else if (res === 'unknown') { forgetMe(); onGame(await getGame()); }
  } catch (e) {
    localStorage.removeItem(ansKey(g));     // let them try again
    if (game && game.phase === 'question' && game.q_index === g.q_index) {
      renderQuestion(game);
      $('qErr').textContent = friendlyError(e);
    }
  }
}

async function myStanding() {
  const players = await getPlayers(me.game_no);
  const idx = players.findIndex((p) => p.id === me.id);
  return { players, idx, p: players[idx] };
}

async function renderResult(g) {
  const seq = ++renderSeq;
  try {
    const { players, idx, p } = await myStanding();
    if (seq !== renderSeq) return;
    if (!p) { forgetMe(); return onGame(g); }
    const box = $('rBox');
    if (p.last_correct === true) {
      box.className = 'result ok';
      $('rTitle').textContent = '✔ נכון!';
      $('rPts').textContent = `+${p.last_points}`;
    } else if (p.last_correct === false) {
      box.className = 'result bad';
      $('rTitle').textContent = '✘ לא הפעם';
      $('rPts').textContent = '+0';
    } else if (g.started_at && new Date(p.joined_at) > new Date(g.started_at)) {
      box.className = 'result none';                 // joined in the middle of this question
      $('rTitle').textContent = '🎉 ברוכים הבאים!';
      $('rPts').textContent = '';
    } else {
      box.className = 'result none';
      $('rTitle').textContent = '⏰ לא ענית';
      $('rPts').textContent = '+0';
    }
    $('rCorrect').textContent = g.correct ? `התשובה הנכונה: ${g['a' + g.correct]}` : '';
    $('rRank').textContent = `מקום ${idx + 1} מתוך ${players.length} · ${p.score} נקודות`;
    $('rMe').textContent = `${me.emoji} ${me.name}`;
    show('s-result');
  } catch (e) {
    setTimeout(() => { if (game === g) renderResult(g); }, 1500);
  }
}

async function renderFinal(g) {
  const seq = ++renderSeq;
  try {
    const { players, idx, p } = await myStanding();
    if (seq !== renderSeq) return;
    if (!p) return show('s-over');
    const medals = ['🥇', '🥈', '🥉'];
    $('fMedal').textContent = idx < 3 ? medals[idx] : '🎉';
    $('fTitle').textContent = idx === 0 ? 'ניצחת!!!' : idx < 3 ? 'על הפודיום!' : 'כל הכבוד!';
    $('fRank').textContent = `מקום ${idx + 1} מתוך ${players.length} · ${p.score} נקודות`;
    show('s-final');
    if (idx < 3 && lastFinalConfetti !== g.game_no && window.confetti) {
      lastFinalConfetti = g.game_no;
      confetti({ particleCount: 160, spread: 90, origin: { y: 0.6 } });
    }
  } catch (e) {
    setTimeout(() => { if (game === g) renderFinal(g); }, 1500);
  }
}

$('joinBtn').onclick = join;
$('name').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
buildEmojis();
syncClock();                       // in the background: the timer corrects itself once it is done
watcher = watchGame(onGame);
keepAwake();                       // keep the phone screen on between questions
// Come back from the background (phone screen off) -> refresh at once.
document.addEventListener('visibilitychange', () => { if (!document.hidden && watcher) watcher.force(); });
