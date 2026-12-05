// Admin page: add / edit / delete / reorder questions. Needs the PIN (same as the host).
const PIN_KEY = 'bday_pin';
let pin = sessionStorage.getItem(PIN_KEY);
let questions = [];
let editingId = null;

function buildAnswerInputs() {
  $('fAnswers').innerHTML = [1, 2, 3, 4].map((i) => `
    <div class="ansrow">
      <div class="sw ${ANSWERS[i].cls}">${ANSWERS[i].shape}</div>
      <input type="text" id="fA${i}" maxlength="120" placeholder="תשובה ${i}">
      <label><input type="radio" name="fCorrect" value="${i}"> נכונה</label>
    </div>`).join('');
}

async function login() {
  const p = $('pin').value.trim();
  $('loginErr').textContent = '';
  try {
    if (await rpc('bday_host_login', { p_pin: p })) {
      pin = p;
      sessionStorage.setItem(PIN_KEY, p);
      enter();
    } else $('loginErr').textContent = 'קוד שגוי';
  } catch (e) { $('loginErr').textContent = friendlyError(e); }
}

async function enter() {
  show('s-admin');
  await load();
}

async function load() {
  try {
    questions = await rpc('bday_admin_list', { p_pin: pin });
  } catch (e) {
    if (String(e.message).includes('bad pin')) { sessionStorage.removeItem(PIN_KEY); return location.reload(); }
    alert(friendlyError(e));
    return;
  }
  $('qTotal').textContent = questions.length;
  $('list').innerHTML = questions.length ? questions.map((q, n) => `
    <div class="card q-item">
      <div class="num">${n + 1}</div>
      <div>
        <div style="font-weight:800;font-size:1.15rem">${esc(q.text)}</div>
        <div class="ans">${[1, 2, 3, 4].map((i) =>
          `<span class="${q.correct === i ? 'right' : ''}">${ANSWERS[i].shape} ${esc(q['a' + i])}${q.correct === i ? ' ✔' : ''}</span>`).join('')}</div>
        <div style="font-size:.85rem;color:#777;margin-top:4px">⏱ ${q.time_limit} שניות</div>
      </div>
      <div class="acts">
        <button data-act="edit" data-id="${q.id}">✏️ עריכה</button>
        <button data-act="up" data-n="${n}" ${n === 0 ? 'disabled' : ''}>⬆</button>
        <button data-act="down" data-n="${n}" ${n === questions.length - 1 ? 'disabled' : ''}>⬇</button>
        <button data-act="del" data-id="${q.id}" style="color:var(--bad)">🗑</button>
      </div>
    </div>`).join('')
    : '<div class="card" style="text-align:center">אין עדיין שאלות. לחצו על "+ שאלה חדשה".</div>';
}

function openForm(q) {
  editingId = q ? q.id : null;
  $('formTitle').textContent = q ? 'עריכת שאלה' : 'שאלה חדשה';
  $('fText').value = q ? q.text : '';
  for (let i = 1; i <= 4; i++) $('fA' + i).value = q ? q['a' + i] : '';
  document.querySelectorAll('input[name=fCorrect]').forEach((r) => (r.checked = q ? Number(r.value) === q.correct : false));
  $('fTime').value = String(q ? q.time_limit : 20);
  $('formErr').textContent = '';
  $('formCard').classList.remove('hidden');
  $('fText').focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeForm() { $('formCard').classList.add('hidden'); editingId = null; }

async function save() {
  const text = $('fText').value.trim();
  const a = [1, 2, 3, 4].map((i) => $('fA' + i).value.trim());
  const correct = Number((document.querySelector('input[name=fCorrect]:checked') || {}).value || 0);
  if (!text) return ($('formErr').textContent = 'חסרה שאלה');
  if (a.some((x) => !x)) return ($('formErr').textContent = 'צריך למלא את כל 4 התשובות');
  if (!correct) return ($('formErr').textContent = 'סמנו איזו תשובה נכונה');
  const existing = questions.find((q) => q.id === editingId);
  $('saveBtn').disabled = true;
  try {
    await rpc('bday_admin_save', {
      p_pin: pin, p_id: editingId, p_text: text, p_a1: a[0], p_a2: a[1], p_a3: a[2], p_a4: a[3],
      p_correct: correct, p_time_limit: Number($('fTime').value), p_ord: existing ? existing.ord : null,
    });
    closeForm();
    await load();
  } catch (e) { $('formErr').textContent = friendlyError(e); }
  finally { $('saveBtn').disabled = false; }
}

async function move(n, dir) {
  const order = questions.slice();
  const m = n + dir;
  if (m < 0 || m >= order.length) return;
  [order[n], order[m]] = [order[m], order[n]];
  try {
    for (let k = 0; k < order.length; k++) {           // renumber 1..N in the new order
      const q = order[k];
      if (q.ord === k + 1) continue;
      await rpc('bday_admin_save', { p_pin: pin, p_id: q.id, p_text: q.text, p_a1: q.a1, p_a2: q.a2, p_a3: q.a3, p_a4: q.a4,
        p_correct: q.correct, p_time_limit: q.time_limit, p_ord: k + 1 });
    }
  } catch (e) { alert(friendlyError(e)); }
  await load();
}

$('list').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'edit') openForm(questions.find((q) => q.id === Number(b.dataset.id)));
  if (act === 'up') move(Number(b.dataset.n), -1);
  if (act === 'down') move(Number(b.dataset.n), +1);
  if (act === 'del') {
    const q = questions.find((x) => x.id === Number(b.dataset.id));
    if (confirm(`למחוק את השאלה "${q.text}"?`)) {
      try { await rpc('bday_admin_remove', { p_pin: pin, p_id: q.id }); } catch (err) { alert(friendlyError(err)); }
      load();
    }
  }
});
$('newBtn').onclick = () => openForm(null);
$('cancelBtn').onclick = closeForm;
$('saveBtn').onclick = save;
$('loginBtn').onclick = login;
$('pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); });

buildAnswerInputs();
if (pin) enter(); else show('s-login');
