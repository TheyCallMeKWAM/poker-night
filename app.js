(function () {
  'use strict';

  const STORAGE_KEY = 'pokerNight';

  // --- DOM refs ---
  const els = {};

  // --- Data layer ---
  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore */ }
    return { sessions: [], activeSessionId: null };
  }

  function saveData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      alert('Could not save data. localStorage may be full.');
    }
  }

  let state = loadData();

  function getActiveSession() {
    if (!state.activeSessionId) return null;
    return state.sessions.find(s => s.id === state.activeSessionId) || null;
  }

  function saveAndRender() {
    saveData(state);
    render();
  }

  // --- Business logic ---
  function createSession() {
    const session = {
      id: String(Date.now()),
      date: new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
      status: 'active',
      players: []
    };
    state.sessions.unshift(session);
    state.activeSessionId = session.id;
    saveAndRender();
  }

  function addPlayer(name) {
    const session = getActiveSession();
    if (!session) return;

    const trimmed = name.trim();
    if (!trimmed) {
      showError('player-error', 'Name cannot be empty.');
      return;
    }
    if (session.players.some(p => p.name.toLowerCase() === trimmed.toLowerCase())) {
      showError('player-error', 'Player already exists.');
      return;
    }

    session.players.push({
      id: 'p' + Date.now(),
      name: trimmed,
      buyIns: [],
      cashOut: null
    });
    hideError('player-error');
    saveAndRender();
  }

  function addBuyIn(playerId, amount) {
    const session = getActiveSession();
    if (!session) return;
    const player = session.players.find(p => p.id === playerId);
    if (!player) return;
    player.buyIns.push(amount);
    saveAndRender();
  }

  function undoLastBuyIn(playerId) {
    const session = getActiveSession();
    if (!session) return;
    const player = session.players.find(p => p.id === playerId);
    if (!player || player.buyIns.length === 0) return;
    player.buyIns.pop();
    saveAndRender();
  }

  function setCashOut(playerId, amount) {
    const session = getActiveSession();
    if (!session) return;
    const player = session.players.find(p => p.id === playerId);
    if (!player) return;
    player.cashOut = amount;
    saveAndRender();
  }

  function undoCashOut(playerId) {
    const session = getActiveSession();
    if (!session) return;
    const player = session.players.find(p => p.id === playerId);
    if (!player) return;
    player.cashOut = null;
    saveAndRender();
  }

  function endSession() {
    const session = getActiveSession();
    if (!session) return;

    const uncashed = session.players.filter(p => p.cashOut === null);
    if (uncashed.length > 0) {
      if (!confirm(`${uncashed.length} player(s) haven't cashed out yet. End session anyway?`)) return;
    } else {
      if (!confirm('End this poker night?')) return;
    }

    session.status = 'ended';
    state.activeSessionId = null;
    saveAndRender();
  }

  // --- Helpers ---
  function getTotalBuyIns(player) {
    return player.buyIns.reduce((sum, v) => sum + v, 0);
  }

  function getNet(player) {
    if (player.cashOut === null) return null;
    return player.cashOut - getTotalBuyIns(player);
  }

  function formatMoney(val) {
    if (val === null || val === undefined) return '—';
    const prefix = val >= 0 ? '' : '-';
    return prefix + '$' + Math.abs(val).toFixed(2);
  }

  function showError(id, msg) {
    const el = els[id];
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function hideError(id) {
    const el = els[id];
    if (!el) return;
    el.textContent = '';
    el.classList.add('hidden');
  }

  // --- Rendering ---
  function render() {
    const session = getActiveSession();

    // Toggle views
    els['no-session'].classList.toggle('hidden', !!session);
    els['active-session'].classList.toggle('hidden', !session);
    els['past-session-detail'].classList.add('hidden');
    els['session-date'].classList.toggle('hidden', !session);

    if (session) {
      renderActiveSession(session);
    }

    renderPastSessions();
  }

  function renderActiveSession(session) {
    els['session-date'].textContent = session.date;

    // Populate buy-in player dropdown
    const buyInSelect = els['buy-in-player'];
    const currentBuyInVal = buyInSelect.value;
    buyInSelect.innerHTML = '<option value="">Player</option>';
    session.players.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      buyInSelect.appendChild(opt);
    });
    buyInSelect.value = currentBuyInVal;

    // Populate cash-out player dropdown (only uncashed players)
    const cashOutSelect = els['cash-out-player'];
    const currentCashOutVal = cashOutSelect.value;
    cashOutSelect.innerHTML = '<option value="">Player</option>';
    session.players.filter(p => p.cashOut === null).forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      cashOutSelect.appendChild(opt);
    });
    cashOutSelect.value = currentCashOutVal;

    // Build summary table
    renderSummaryTable(session, els['summary-body'], els['summary-foot'], true);

    // Balance indicator
    renderBalanceIndicator(session);
  }

  function renderSummaryTable(session, tbody, tfoot, interactive) {
    tbody.innerHTML = '';

    let totalBuyIns = 0;
    let totalCashOuts = 0;
    let allCashedOut = true;

    session.players.forEach(p => {
      const pBuyIn = getTotalBuyIns(p);
      const net = getNet(p);
      totalBuyIns += pBuyIn;
      if (p.cashOut !== null) {
        totalCashOuts += p.cashOut;
      } else {
        allCashedOut = false;
      }

      const tr = document.createElement('tr');

      // Player name cell
      const tdName = document.createElement('td');
      const nameSpan = document.createElement('span');
      nameSpan.textContent = p.name;
      tdName.appendChild(nameSpan);

      if (interactive && p.buyIns.length > 1) {
        const detail = document.createElement('div');
        detail.className = 'player-buyins';
        detail.textContent = p.buyIns.map(b => '$' + b.toFixed(2)).join(' + ');
        tdName.appendChild(detail);
      }
      tr.appendChild(tdName);

      // Buy-ins cell
      const tdBuyIn = document.createElement('td');
      tdBuyIn.textContent = pBuyIn > 0 ? formatMoney(pBuyIn) : '—';
      if (interactive && p.buyIns.length > 0) {
        const undoBtn = document.createElement('button');
        undoBtn.className = 'undo-buyin';
        undoBtn.textContent = '↩';
        undoBtn.title = 'Undo last buy-in';
        undoBtn.addEventListener('click', () => undoLastBuyIn(p.id));
        tdBuyIn.appendChild(document.createTextNode(' '));
        tdBuyIn.appendChild(undoBtn);
      }
      tr.appendChild(tdBuyIn);

      // Cashout cell
      const tdCashOut = document.createElement('td');
      if (p.cashOut !== null) {
        tdCashOut.textContent = formatMoney(p.cashOut);
        if (interactive) {
          const undoBtn = document.createElement('button');
          undoBtn.className = 'undo-buyin';
          undoBtn.textContent = '↩';
          undoBtn.title = 'Undo cashout';
          undoBtn.addEventListener('click', () => undoCashOut(p.id));
          tdCashOut.appendChild(document.createTextNode(' '));
          tdCashOut.appendChild(undoBtn);
        }
      } else {
        tdCashOut.textContent = '—';
        tdCashOut.classList.add('muted');
      }
      tr.appendChild(tdCashOut);

      // Net cell
      const tdNet = document.createElement('td');
      if (net !== null) {
        tdNet.textContent = formatMoney(net);
        tdNet.classList.add(net >= 0 ? 'positive' : 'negative');
      } else {
        tdNet.textContent = '—';
        tdNet.classList.add('muted');
      }
      tr.appendChild(tdNet);

      tbody.appendChild(tr);
    });

    // Footer totals
    tfoot.innerHTML = '';
    if (session.players.length > 0) {
      const tr = document.createElement('tr');
      const tdLabel = document.createElement('td');
      tdLabel.textContent = 'Total';
      tr.appendChild(tdLabel);

      const tdBuy = document.createElement('td');
      tdBuy.textContent = formatMoney(totalBuyIns);
      tr.appendChild(tdBuy);

      const tdCash = document.createElement('td');
      tdCash.textContent = allCashedOut ? formatMoney(totalCashOuts) : formatMoney(totalCashOuts) + '*';
      tr.appendChild(tdCash);

      const tdNet = document.createElement('td');
      if (allCashedOut) {
        const diff = totalCashOuts - totalBuyIns;
        tdNet.textContent = formatMoney(diff);
        tdNet.classList.add(diff === 0 ? 'positive' : 'negative');
      } else {
        tdNet.textContent = '—';
        tdNet.classList.add('muted');
      }
      tr.appendChild(tdNet);

      tfoot.appendChild(tr);
    }
  }

  function renderBalanceIndicator(session) {
    const el = els['balance-indicator'];
    if (session.players.length === 0) {
      el.textContent = '';
      el.className = '';
      return;
    }

    const totalBuyIns = session.players.reduce((s, p) => s + getTotalBuyIns(p), 0);
    const allCashedOut = session.players.every(p => p.cashOut !== null);
    const totalCashOuts = session.players.reduce((s, p) => s + (p.cashOut || 0), 0);
    const playing = session.players.filter(p => p.cashOut === null).length;

    el.className = '';

    if (!allCashedOut) {
      el.textContent = playing + ' player' + (playing !== 1 ? 's' : '') + ' still playing';
      el.classList.add('pending');
    } else {
      const diff = Math.round((totalCashOuts - totalBuyIns) * 100) / 100;
      if (diff === 0) {
        el.textContent = 'Table is balanced';
        el.classList.add('balanced');
      } else {
        el.textContent = 'Off by ' + formatMoney(Math.abs(diff));
        el.classList.add('unbalanced');
      }
    }
  }

  function renderPastSessions() {
    const container = els['past-sessions'];
    const past = state.sessions.filter(s => s.status === 'ended');

    if (past.length === 0) {
      container.innerHTML = '';
      return;
    }

    let html = '<h3>Past Sessions</h3>';
    past.forEach(s => {
      const totalPot = s.players.reduce((sum, p) => sum + getTotalBuyIns(p), 0);
      html += `<div class="past-session-item" data-id="${s.id}">
        <span class="date">${s.date}</span>
        <span class="info">${s.players.length} players &middot; $${totalPot.toFixed(2)} pot</span>
      </div>`;
    });
    container.innerHTML = html;

    container.querySelectorAll('.past-session-item').forEach(item => {
      item.addEventListener('click', () => showPastSession(item.dataset.id));
    });
  }

  function showPastSession(sessionId) {
    const session = state.sessions.find(s => s.id === sessionId);
    if (!session) return;

    els['no-session'].classList.add('hidden');
    els['past-session-detail'].classList.remove('hidden');
    els['detail-title'].textContent = session.date;

    renderSummaryTable(session, els['detail-body'], els['detail-foot'], false);
  }

  // --- Init ---
  function init() {
    // Cache DOM refs
    const ids = [
      'no-session', 'active-session', 'past-session-detail', 'session-date',
      'add-player-form', 'player-name', 'player-error',
      'buy-in-form', 'buy-in-player', 'buy-in-amount',
      'cash-out-form', 'cash-out-player', 'cash-out-amount',
      'summary-body', 'summary-foot', 'balance-indicator',
      'start-btn', 'end-session-btn', 'back-btn',
      'past-sessions', 'detail-title', 'detail-body', 'detail-foot'
    ];
    ids.forEach(id => { els[id] = document.getElementById(id); });

    // Event listeners
    els['start-btn'].addEventListener('click', createSession);
    els['end-session-btn'].addEventListener('click', endSession);
    els['back-btn'].addEventListener('click', () => {
      els['past-session-detail'].classList.add('hidden');
      els['no-session'].classList.remove('hidden');
    });

    els['add-player-form'].addEventListener('submit', (e) => {
      e.preventDefault();
      addPlayer(els['player-name'].value);
      els['player-name'].value = '';
      els['player-name'].focus();
    });

    els['buy-in-form'].addEventListener('submit', (e) => {
      e.preventDefault();
      const playerId = els['buy-in-player'].value;
      const amount = parseFloat(els['buy-in-amount'].value);
      if (!playerId || isNaN(amount) || amount <= 0) return;
      addBuyIn(playerId, amount);
      els['buy-in-amount'].value = '';
      els['buy-in-amount'].focus();
    });

    els['cash-out-form'].addEventListener('submit', (e) => {
      e.preventDefault();
      const playerId = els['cash-out-player'].value;
      const amount = parseFloat(els['cash-out-amount'].value);
      if (!playerId || isNaN(amount) || amount < 0) return;
      setCashOut(playerId, amount);
      els['cash-out-amount'].value = '';
      els['cash-out-player'].value = '';
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
