/**
 * simulator.js — Controlled Synthetic EAM Screen & Flex SQL Simulator (#simulator)
 * Educational simulation showing before-and-after database record changes.
 */
'use strict';

(function (global) {
  function defaultState() {
    return {
      workOrders: [
        { code: 101, org: 'PLANT01', equip: 'PUMP-001', desc: 'Cooling water seal leak', status: 'Open', closingCode: '', estHours: 3.0 },
        { code: 103, org: 'PLANT01', equip: 'COMP-001', desc: 'Air compressor belt check', status: 'Open', closingCode: '', estHours: 2.0 }
      ],
      stock: [
        { part: 'SEAL-25', store: 'MAIN', onHand: 3, reserved: 1 },
        { part: 'SEAL-25', store: 'REMOTE', onHand: 8, reserved: 0 },
        { part: 'FILTER-10', store: 'MAIN', onHand: 2, reserved: 1 }
      ],
      transLines: [],
      poLines: [
        { order: 301, line: 1, part: 'SEAL-25', store: 'MAIN', ordered: 5, received: 3 }
      ],
      lastDiff: null,
      flexSql: "IF :NEW.EVT_STATUS = 'Closed' AND COALESCE(:NEW.EVT_CLOSING, '') = '' THEN\n  RAISE_ERROR('Closing code is required before closing work order.');\nEND IF;",
      flexResult: ''
    };
  }

  let simState = defaultState();

  function simulatorPage(tab = 'wo') {
    const activeTab = ['wo', 'stock', 'po', 'flex'].includes(tab) ? tab : 'wo';
    const tabs = [
      ['wo', 'Work Orders (R5EVENTS)'],
      ['stock', 'Stores & Issues (R5STOCK)'],
      ['po', 'PO Receipts (R5RECEIPTS)'],
      ['flex', 'Flex SQL Sandbox']
    ].map(([id, label]) => `<a class="button${activeTab === id ? ' primary' : ''}" href="#simulator/${id}">${E(label)}</a>`).join('');

    let panelHtml = '';
    if (activeTab === 'wo') {
      panelHtml = `<section class="panel mb-md"><h2>Work Orders (Simulated R5EVENTS)</h2>`
        + `<p class="muted mb-sm">Create a work order or advance status. Closing requires a closing code.</p>`
        + table(['EVT_CODE', 'EVT_ORG', 'EVT_OBJECT', 'EVT_DESC', 'EVT_STATUS', 'Closing Code'], simState.workOrders.map(w => [String(w.code), w.org, w.equip, w.desc, w.status, w.closingCode || '—']))
        + `<form id="simWoForm" class="row mt-md"><label class="sim-field">Equipment<input id="simWoEquip" value="PUMP-001" placeholder="Equipment" required></label><label class="sim-field">Work order description<input id="simWoDesc" placeholder="Work order description" required></label><button type="submit" class="primary">Create Open WO</button></form>`
        + `<div class="row mt-sm"><label class="sim-field">Work order<select id="simWoPick">${simState.workOrders.map(w => `<option value="${w.code}">WO ${w.code} (${E(w.status)})</option>`).join('')}</select></label><label class="sim-field">Closing code<input id="simWoCloseCode" placeholder="Closing code (e.g. MECH-SEAL)"></label><button type="button" id="simWoCloseBtn">Close Selected WO</button></div></section>`;
    } else if (activeTab === 'stock') {
      panelHtml = `<section class="panel mb-md"><h2>Stores &amp; Issues (Simulated R5STOCK / R5TRANSLINES)</h2>`
        + `<p class="muted mb-sm">Available = On-Hand − Reserved at the (Part + Store) grain.</p>`
        + table(['STO_PART', 'STO_STORE', 'On-Hand', 'Reserved', 'Available'], simState.stock.map(s => [s.part, s.store, String(s.onHand), String(s.reserved), String(s.onHand - s.reserved)]))
        + `<div class="row mt-md"><label class="sim-field">Part and store<select id="simStockPick">${simState.stock.map((s, idx) => `<option value="${idx}">${E(s.part)} @ ${E(s.store)} (Avail: ${s.onHand - s.reserved})</option>`).join('')}</select></label><label class="sim-field">Quantity to issue<input id="simIssueQty" type="number" min="1" max="10" value="1" style="width:80px"></label><button type="button" id="simIssueBtn" class="primary">Issue to WO 101</button></div>`
        + (simState.transLines.length ? `<h3 class="mt-md">Transaction Ledger (R5TRANSLINES)</h3>` + table(['WO', 'Part', 'Store', 'Type', 'Qty'], simState.transLines.map(t => [String(t.wo), t.part, t.store, t.type, String(t.qty)])) : '')
        + `</section>`;
    } else if (activeTab === 'po') {
      panelHtml = `<section class="panel mb-md"><h2>Purchase Order Receipts (Simulated R5ORDERLINES / R5RECEIPTS)</h2>`
        + table(['PO', 'Line', 'Part', 'Store', 'Ordered', 'Received', 'Outstanding'], simState.poLines.map(p => [String(p.order), String(p.line), p.part, p.store, String(p.ordered), String(p.received), String(p.ordered - p.received)]))
        + `<div class="row mt-md"><label class="sim-field">Quantity received<input id="simRecQty" type="number" min="1" max="5" value="1" style="width:80px"></label><button type="button" id="simRecBtn" class="primary">Post Receipt on PO 301 Line 1</button></div></section>`;
    } else {
      panelHtml = `<section class="panel mb-md"><h2>Flex SQL Rule Sandbox (Educational Simulation)</h2>`
        + `<p class="muted mb-sm">Simulated Pre-Update rule on <code>R5EVENTS</code>. This is an educational simulation, not actual EAM server runtime.</p>`
        + `<label class="sim-field">Flex SQL rule<textarea id="simFlexSql" rows="5" style="width:100%;font-family:var(--font-mono)">${E(simState.flexSql)}</textarea></label>`
        + `<div class="row mt-sm"><label class="sim-field">New status<select id="simFlexStatus"><option value="Open">New Status: Open</option><option value="Closed">New Status: Closed</option></select></label><label class="sim-field">Closing code<input id="simFlexClosing" placeholder="EVT_CLOSING (blank or MECH)"></label><button type="button" id="simFlexRun" class="primary">Test Flex SQL Rule</button></div>`

        + `</section>`;
    }

    const diffHtml = simState.lastDiff
      ? `<section class="panel mb-md"><h3>Database Inspection (Before → After)</h3><p class="muted">${E(simState.lastDiff.summary)}</p><div class="grid"><div><strong>Before</strong><pre>${E(JSON.stringify(simState.lastDiff.before, null, 2))}</pre></div><div><strong>After</strong><pre>${E(JSON.stringify(simState.lastDiff.after, null, 2))}</pre></div></div></section>`
      : '';

    return H('Synthetic Training Environment', 'Interactive EAM Simulator', 'Practice representative EAM operations on synthetic records and inspect before-and-after database changes. Simulated educational behavior only.')
      + `<div class="row between mb-md"><div class="row">${tabs}</div><button type="button" id="simResetBtn">Reset Simulator</button></div>`
      + panelHtml
      + `<p id="simFeedback" role="status">${activeTab === 'flex' ? E(simState.flexResult) : ''}</p>`
      + diffHtml;
  }

  function wireSimulator(tab = 'wo') {
    const showError = (fieldId, message) => {
      const field = $(fieldId);
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', 'simFeedback');
      $('simFeedback').textContent = message;
      field.focus();
    };
    const refresh = async (controlId, message) => {
      const currentPage = location.hash;
      await route();
      if (location.hash !== currentPage || !$('simFeedback')) return;
      $(controlId)?.focus();
      $('simFeedback').textContent = message;
    };
    const resetBtn = $('simResetBtn');
    if (resetBtn) resetBtn.onclick = () => { simState = defaultState(); refresh('simResetBtn', 'Simulator reset.'); };

    const woForm = $('simWoForm');
    if (woForm) woForm.onsubmit = e => {
      e.preventDefault();
      const nextCode = Math.max(...simState.workOrders.map(w => w.code)) + 1;
      const newWo = { code: nextCode, org: 'PLANT01', equip: $('simWoEquip').value.trim() || 'PUMP-001', desc: $('simWoDesc').value.trim(), status: 'Open', closingCode: '', estHours: 1.0 };
      simState.workOrders.push(newWo);
      simState.lastDiff = { summary: `Inserted WO ${nextCode} into R5EVENTS`, before: [], after: [newWo] };
      refresh('simWoDesc', simState.lastDiff.summary);
    };

    const closeBtn = $('simWoCloseBtn');
    if (closeBtn) closeBtn.onclick = () => {
      const code = Number($('simWoPick').value);
      const wo = simState.workOrders.find(w => w.code === code);
      const cc = $('simWoCloseCode').value.trim();
      if (!wo) return;
      if (!cc) {
        showError('simWoCloseCode', `Enter a closing code for WO ${code}.`);
        return;
      }
      const before = { ...wo };
      wo.status = 'Closed';
      wo.closingCode = cc;
      simState.lastDiff = { summary: `Updated WO ${code} status Open -> Closed`, before, after: { ...wo } };
      refresh('simWoCloseBtn', simState.lastDiff.summary);
    };

    const issueBtn = $('simIssueBtn');
    if (issueBtn) issueBtn.onclick = () => {
      const idx = Number($('simStockPick').value);
      const qty = Number($('simIssueQty').value);
      const s = simState.stock[idx];
      if (!s) return;
      const avail = s.onHand - s.reserved;
      if (!Number.isInteger(qty) || qty < 1 || qty > avail) {
        showError('simIssueQty', avail ? `Enter a whole quantity from 1 to ${avail} for ${s.part} in ${s.store}.` : 'No available stock. Choose another part or store.');
        return;
      }
      const before = { ...s };
      s.onHand -= qty;
      simState.transLines.push({ wo: 101, part: s.part, store: s.store, type: 'ISSUE', qty });
      simState.lastDiff = { summary: `Issued ${qty} x ${s.part} from ${s.store} to WO 101`, before, after: { ...s } };
      refresh('simIssueBtn', simState.lastDiff.summary);
    };

    const recBtn = $('simRecBtn');
    if (recBtn) recBtn.onclick = () => {
      const qty = Number($('simRecQty').value);
      const p = simState.poLines[0];
      const remaining = p.ordered - p.received;
      if (!Number.isInteger(qty) || qty < 1 || qty > remaining) {
        showError('simRecQty', remaining ? `Enter a whole quantity from 1 to ${remaining} for this receipt.` : 'This purchase order line is fully received.');
        return;
      }
      const before = { ...p };
      p.received += qty;
      const st = simState.stock.find(x => x.part === p.part && x.store === p.store);
      if (st) st.onHand += qty;
      simState.lastDiff = { summary: `Posted receipt of ${qty} on PO 301 Line 1 and updated ${p.store} stock`, before, after: { ...p } };
      refresh('simRecBtn', simState.lastDiff.summary);
    };

    const flexBtn = $('simFlexRun');
    if (flexBtn) flexBtn.onclick = () => {
      simState.flexSql = $('simFlexSql').value;
      const st = $('simFlexStatus').value;
      const cl = $('simFlexClosing').value.trim();
      if (st === 'Closed' && !cl && simState.flexSql.includes('EVT_CLOSING')) {
        simState.flexResult = 'BLOCKED (Simulated Flex SQL): Closing code is required before closing work order.';
      } else {
        simState.flexResult = `PASSED (Simulated Flex SQL): Status=${st}, Closing=${cl || 'none'}.`;
      }
      const result = $('simFeedback');
      result.textContent = simState.flexResult;
      if (simState.flexResult.startsWith('BLOCKED')) showError('simFlexClosing', simState.flexResult);
      else $('simFlexClosing').removeAttribute('aria-invalid');
    };
  }

  global.EAMSimulator = { simulatorPage, wireSimulator };
})(window);
