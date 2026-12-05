// Shared code for host, player and admin pages.
// The publishable key is meant to be public: the database only lets browsers READ the game and the players;
// every write goes through server functions, and host/admin ones need the PIN.
const SUPABASE_URL = 'https://ykncqujmvosqllvcvctg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_vNk6udtTXHOubcBjcBkXoQ_SDEeCNdX';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });

const ANSWERS = [
  null,
  { cls: 'c1', shape: '▲' },
  { cls: 'c2', shape: '◆' },
  { cls: 'c3', shape: '●' },
  { cls: 'c4', shape: '■' },
];

const $ = (id) => document.getElementById(id);
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('hidden', s.id !== id));
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function rpc(name, args) {
  const { data, error } = await sb.rpc(name, args || {});
  if (error) throw error;
  return data;
}

// Server clock offset, so every screen counts down to the same deadline.
let clockOffset = 0;
async function syncClock() {
  try {
    let best = null;
    for (let i = 0; i < 3; i++) {
      const t0 = Date.now();
      const s = await rpc('bday_server_now');
      const t1 = Date.now();
      const rtt = t1 - t0;
      if (!best || rtt < best.rtt) best = { rtt, off: new Date(s).getTime() - (t0 + t1) / 2 };
    }
    clockOffset = best.off;
  } catch (e) { console.warn('clock sync failed', e); }
}
const serverNow = () => Date.now() + clockOffset;
function secondsLeft(game) {
  if (!game || !game.deadline) return 0;
  return Math.max(0, Math.ceil((new Date(game.deadline).getTime() - serverNow()) / 1000));
}

async function getGame() {
  const { data, error } = await sb.from('bday_game').select('*').eq('id', 1).single();
  if (error) throw error;
  return data;
}

async function getPlayers(gameNo) {
  const { data, error } = await sb.from('bday_players').select('id,name,emoji,score,last_points,last_correct,joined_at')
    .eq('game_no', gameNo).order('score', { ascending: false }).order('joined_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

// Calls cb(game) whenever the game row changes: realtime push, plus polling as a safety net.
function watchGame(cb, pollMs = 2500) {
  let lastKey = null;
  const handle = (g) => {
    if (!g) return;
    const key = [g.game_no, g.phase, g.q_index, g.q_count, g.correct, g.updated_at].join('|');
    if (key === lastKey) return;
    lastKey = key;
    cb(g);
  };
  sb.channel('bday-game')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bday_game' }, (p) => handle(p.new))
    .subscribe();
  const poll = async () => { try { handle(await getGame()); } catch (e) { console.warn('poll failed', e); } };
  poll();
  setInterval(poll, pollMs);
  return { refresh: poll, force: () => { lastKey = null; return poll(); } };
}

function friendlyError(e) {
  const m = (e && (e.message || e.toString())) || '';
  if (m.includes('bad pin')) return 'קוד שגוי';
  if (m.includes('game over')) return 'המשחק כבר הסתיים';
  if (m.includes('name required')) return 'צריך לכתוב שם';
  if (m.includes('game full')) return 'המשחק מלא';
  if (m.includes('Failed to fetch') || m.includes('NetworkError')) return 'אין חיבור לאינטרנט, נסו שוב';
  return 'משהו השתבש, נסו שוב';
}

// Keep the screen on (TV / laptop / phones) while the page is open. Browsers drop the lock when the
// page is hidden, so it is asked again when the page comes back. Silently does nothing where unsupported.
let wakeLock = null;
async function keepAwake() {
  try {
    if (!('wakeLock' in navigator) || document.hidden) return;
    if (wakeLock && !wakeLock.released) return;
    wakeLock = await navigator.wakeLock.request('screen');
  } catch (e) { /* not allowed yet (needs a tap on some phones) - retried on the next tap */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
document.addEventListener('click', () => keepAwake(), { passive: true });
