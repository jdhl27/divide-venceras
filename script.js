// ─── STATE ───────────────────────────────────────────
const state = {
  people: [],    // { id, name, colorIndex }
  expenses: [],  // { id, desc, amount, payerId, participantIds }
};
let personIdCounter = 0;
let expenseIdCounter = 0;
const COLORS = 8; // av0..av7

// ─── TOAST ───────────────────────────────────────────
function showToast(msg, type = '') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => {
    t.classList.add('out');
    setTimeout(() => t.remove(), 350);
  }, 2200);
}

// ─── PEOPLE ──────────────────────────────────────────
function addPerson() {
  const input = document.getElementById('person-input');
  const name = input.value.trim();
  if (!name) { showToast('Escribe un nombre primero.', 'error'); return; }
  if (state.people.find(p => p.name.toLowerCase() === name.toLowerCase())) {
    showToast('Esa persona ya está en la lista.', 'error'); return;
  }
  const person = { id: ++personIdCounter, name, colorIndex: (personIdCounter - 1) % COLORS };
  state.people.push(person);
  input.value = '';
  renderPeople();
  updateExpenseForm();
  showToast(`✓ ${name} agregado/a`);
}

function removePerson(id) {
  const person = state.people.find(p => p.id === id);
  if (!person) return;
  // Remove from expenses
  state.expenses = state.expenses.filter(e => e.payerId !== id);
  state.expenses.forEach(e => {
    e.participantIds = e.participantIds.filter(pid => pid !== id);
  });
  state.expenses = state.expenses.filter(e => e.participantIds.length > 0);
  state.people = state.people.filter(p => p.id !== id);
  renderPeople();
  renderExpenses();
  updateExpenseForm();
  clearResults();
}

function renderPeople() {
  const list = document.getElementById('people-list');
  if (state.people.length === 0) {
    list.innerHTML = '<span style="font-size:0.8rem;color:var(--muted)">Aún no hay personas. Agrega al menos dos.</span>';
    return;
  }
  list.innerHTML = state.people.map(p => `
    <div class="person-tag">
      <div class="avatar av${p.colorIndex}">${p.name[0].toUpperCase()}</div>
      ${escHtml(p.name)}
      <button onclick="removePerson(${p.id})" title="Eliminar">×</button>
    </div>
  `).join('');
}

// ─── EXPENSE FORM ─────────────────────────────────────
function updateExpenseForm() {
  // Update payer dropdown
  const select = document.getElementById('expense-payer');
  const prevPayer = select.value;
  select.innerHTML = '<option value="">— ¿Quién pagó? —</option>' +
    state.people.map(p => `<option value="${p.id}">${escHtml(p.name)}</option>`).join('');
  if (prevPayer) select.value = prevPayer;

  // Update participant checkboxes
  const container = document.getElementById('expense-participants');
  const prevChecked = [...container.querySelectorAll('input:checked')].map(i => i.value);
  container.innerHTML = state.people.length === 0
    ? '<span style="font-size:0.78rem;color:var(--muted)">Agrega personas primero.</span>'
    : state.people.map(p => `
        <label class="check-item">
          <input type="checkbox" value="${p.id}" ${prevChecked.includes(String(p.id)) || prevChecked.length === 0 ? 'checked' : ''} />
          <span>${escHtml(p.name)}</span>
        </label>
      `).join('');
}

// ─── EXPENSES ─────────────────────────────────────────
function addExpense() {
  const desc = document.getElementById('expense-desc').value.trim();
  const amountRaw = document.getElementById('expense-amount').value;
  const payerId = parseInt(document.getElementById('expense-payer').value);
  const checkedBoxes = [...document.querySelectorAll('#expense-participants input:checked')];
  const participantIds = checkedBoxes.map(i => parseInt(i.value));

  if (!desc) { showToast('Agrega una descripción.', 'error'); return; }
  if (!amountRaw || isNaN(parseFloat(amountRaw)) || parseFloat(amountRaw) <= 0) {
    showToast('Ingresa un monto válido mayor a 0.', 'error'); return;
  }
  if (!payerId || isNaN(payerId)) { showToast('Selecciona quién pagó.', 'error'); return; }
  if (participantIds.length === 0) { showToast('Selecciona al menos un participante.', 'error'); return; }

  const amount = Math.round(parseFloat(amountRaw) * 100) / 100;
  state.expenses.push({ id: ++expenseIdCounter, desc, amount, payerId, participantIds });

  document.getElementById('expense-desc').value = '';
  document.getElementById('expense-amount').value = '';
  document.getElementById('expense-payer').value = '';
  renderExpenses();
  clearResults();
  showToast(`✓ Gasto "${desc}" registrado`);
}

function removeExpense(id) {
  state.expenses = state.expenses.filter(e => e.id !== id);
  renderExpenses();
  clearResults();
}

function renderExpenses() {
  const list = document.getElementById('expenses-list');
  if (state.expenses.length === 0) {
    list.innerHTML = '<div class="empty-state">Aún no hay gastos registrados.</div>';
    return;
  }
  const total = state.expenses.reduce((s, e) => s + e.amount, 0);
  list.innerHTML = state.expenses.map(e => {
    const payer = state.people.find(p => p.id === e.payerId);
    const parts = e.participantIds.map(id => state.people.find(p => p.id === id)?.name).filter(Boolean);
    return `
      <div class="expense-item">
        <div class="ei-info">
          <div class="ei-desc">${escHtml(e.desc)}</div>
          <div class="ei-meta">Pagó: ${escHtml(payer?.name || '?')} · Entre: ${escHtml(parts.join(', '))}</div>
        </div>
        <div class="ei-amount">$${fmt(e.amount)}</div>
        <button class="ei-delete" onclick="removeExpense(${e.id})" title="Eliminar">×</button>
      </div>
    `;
  }).join('') + `<div style="text-align:right;padding:10px 0 0;font-size:0.8rem;color:var(--muted)">Total registrado: <strong style="color:var(--text)">$${fmt(total)}</strong></div>`;
}

// ─── CALCULATE ────────────────────────────────────────
function calculate() {
  if (state.people.length < 2) { showToast('Necesitas al menos 2 personas.', 'error'); return; }
  if (state.expenses.length === 0) { showToast('Registra al menos un gasto.', 'error'); return; }

  // Compute net balance per person
  const balance = {}; // id -> net amount (positive = gets money, negative = owes)
  state.people.forEach(p => balance[p.id] = 0);

  state.expenses.forEach(e => {
    const share = e.amount / e.participantIds.length;
    // Payer receives credit
    balance[e.payerId] += e.amount;
    // Each participant owes their share
    e.participantIds.forEach(pid => {
      balance[pid] -= share;
    });
  });

  // Simplify debts: greedy algorithm
  const transfers = simplifyDebts(balance);

  renderResults(balance, transfers);
  document.getElementById('section-results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function simplifyDebts(balance) {
  const creditors = []; // owe money to them
  const debtors = [];   // owe money

  Object.entries(balance).forEach(([id, amt]) => {
    const rounded = Math.round(amt * 100) / 100;
    if (rounded > 0.005) creditors.push({ id: parseInt(id), amt: rounded });
    else if (rounded < -0.005) debtors.push({ id: parseInt(id), amt: Math.abs(rounded) });
  });

  creditors.sort((a, b) => b.amt - a.amt);
  debtors.sort((a, b) => b.amt - a.amt);

  const transfers = [];
  let ci = 0, di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const credit = creditors[ci];
    const debt = debtors[di];
    const amount = Math.min(credit.amt, debt.amt);
    if (amount > 0.005) {
      transfers.push({ from: debt.id, to: credit.id, amount: Math.round(amount * 100) / 100 });
    }
    credit.amt -= amount;
    debt.amt -= amount;
    if (credit.amt < 0.005) ci++;
    if (debt.amt < 0.005) di++;
  }
  return transfers;
}

function renderResults(balance, transfers) {
  const container = document.getElementById('results-container');

  const balanceCards = state.people.map((p, i) => {
    const amt = Math.round(balance[p.id] * 100) / 100;
    const cls = amt > 0.005 ? 'positive' : amt < -0.005 ? 'negative' : 'zero';
    const label = amt > 0.005 ? 'le deben' : amt < -0.005 ? 'debe' : 'está al día';
    const sign = amt > 0.005 ? '+' : '';
    return `
      <div class="balance-card" style="animation-delay:${i * 0.05}s">
        <div class="bc-name">
          <div class="avatar av${p.colorIndex}" style="width:20px;height:20px;font-size:0.6rem;border-radius:50%;display:inline-flex;align-items:center;justify-content:center">${p.name[0].toUpperCase()}</div>
          ${escHtml(p.name)}
        </div>
        <div class="bc-amount ${cls}">${sign}$${fmt(Math.abs(amt))}</div>
        <div class="bc-label">${label}</div>
      </div>
    `;
  }).join('');

  let transfersHtml = '';
  if (transfers.length === 0) {
    transfersHtml = `
      <div class="all-settled">
        <div class="settled-emoji">🎉</div>
        <p>¡Todo está saldado! No hay transferencias pendientes.</p>
      </div>`;
  } else {
    const rows = transfers.map((t, i) => {
      const from = state.people.find(p => p.id === t.from);
      const to = state.people.find(p => p.id === t.to);
      return `
        <div class="transfer-row" style="animation-delay:${i * 0.07}s">
          <span class="tr-from">${escHtml(from?.name || '?')}</span>
          <span class="tr-arrow">→</span>
          <span class="tr-to">${escHtml(to?.name || '?')}</span>
          <span class="tr-amount">$${fmt(t.amount)}</span>
        </div>`;
    }).join('');
    transfersHtml = `<div class="transfers-title">Transferencias mínimas necesarias</div>${rows}`;
  }

  container.innerHTML = `
    <div class="balance-grid">${balanceCards}</div>
    <div id="transfers-section">${transfersHtml}</div>
  `;
}

function clearResults() {
  document.getElementById('results-container').innerHTML = '';
}

// ─── HELPERS ─────────────────────────────────────────
function fmt(n) {
  return Number(n).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── ENTER KEY SUPPORT ───────────────────────────────
document.getElementById('person-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') addPerson();
});

// ─── INIT ─────────────────────────────────────────────
renderPeople();
updateExpenseForm();
renderExpenses();