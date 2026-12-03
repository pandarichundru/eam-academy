/**
 * login.js — Lightweight profile picker and hero SVG/text helpers.
 * Loaded cleanly before the heavier curriculum/SQL workspace scripts so the
 * learner picker renders immediately on throttled connections.
 */
'use strict';

(function (global) {
  function escHtml(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function svgEl(tag, attrs, parent) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.append(node);
    return node;
  }

  function mountOrbitsAndWaves(host, { waveModes = ['', 'w2'] } = {}) {
    if (!host || host.querySelector(':scope > svg.orbits')) return;
    const o = svgEl('svg', { class: 'orbits', viewBox: '0 0 1200 1200', 'aria-hidden': 'true' });
    host.prepend(o);
    [[270, 14], [400, 22], [540, 32]].forEach(([r, t], i) => {
      svgEl('circle', { cx: 600, cy: 600, r }, o);
      const g = svgEl('g', { class: 'spin', style: `--t:${t}s;animation-delay:-${i * 5}s` }, o);
      svgEl('circle', { cx: 600, cy: 600, r, class: 'trail', transform: `rotate(${(-120 * 180 / Math.PI / r).toFixed(2)} 600 600)` }, g);
      svgEl('circle', { cx: 600 + r, cy: 600, r: 6, class: 'dot' }, g);
    });
    waveModes.forEach(c => {
      const w = svgEl('svg', { class: ('waves ' + c).trim(), viewBox: '0 0 2400 130', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, host);
      svgEl('path', {
        d: c === 'w3'
          ? 'M0 75Q150 15 300 75T600 75T900 75T1200 75T1500 75T1800 75T2100 75T2400 75V130H0Z'
          : 'M0 60Q300 0 600 60T1200 60T1800 60T2400 60V130H0Z'
      }, w);
    });
  }

  function riseWords(node, text, start = 0) {
    if (!node) return;
    if (node.matches('h1')) node.setAttribute('aria-label', text);
    node.textContent = '';
    const parts = String(text ?? '').split(' ');
    parts.forEach((t, k) => {
      if (!t) return;
      const w = document.createElement('span');
      const i = document.createElement('i');
      w.className = 'w';
      w.setAttribute('aria-hidden', 'true');
      i.textContent = t;
      i.style.setProperty('--i', start + k);
      w.append(i);
      node.append(w, ' ');
    });
  }

  function profileWelcomeScreen() {
    const allProfiles = global.EAMProfiles.getProfiles ? global.EAMProfiles.getProfiles() : global.EAMProfiles.LEARNERS;
    const hint = allProfiles.length <= 3 ? 'Press 1, 2, or 3' : `Press 1–${Math.min(allProfiles.length, 9)} to select`;
    const cards = allProfiles.map((profile, idx) =>
      `<button type="button" class="person" data-select-profile="${escHtml(profile.id)}" aria-label="Open ${escHtml(profile.name)} profile">
      <span class="row"><span class="avatar" aria-hidden="true">${escHtml(profile.initials)}</span>${idx < 9 ? `<kbd aria-hidden="true">${idx + 1}</kbd>` : ''}</span>
      <span class="row"><b>${escHtml(profile.name)}</b><span class="go" aria-hidden="true">›</span></span>
    </button>`
    ).join('');
    return `<section id="login" class="sky login-surface" aria-labelledby="welcomeHeading">
    <div class="aurora a" aria-hidden="true"></div><div class="aurora b" aria-hidden="true"></div>
    <div class="wrap top"><div class="brand"><span class="mark" aria-hidden="true"></span><span>EAM Academy</span></div><span class="pill">HxGN EAM · Infor 11.6 Field Guide</span></div>
    <div class="hello">
      <span class="pill in">Interactive Training &amp; Offline SQL Workspace</span>
      <h1 class="rise" id="welcomeHeading">Who’s learning today?</h1>
      <p class="in" style="--d:.5s">Select your profile to open your curriculum, live SQL labs, and saved notes.</p>
      <div class="picker in" style="--d:.65s">
        <header><span>Choose a learner profile</span><span id="shortcutHint">${escHtml(hint)}</span></header>
        <div class="people" aria-label="Saved learner profiles">${cards}</div>
        <form id="form" novalidate>
          <div class="create-field"><label for="who">Create or open a profile</label><input id="who" name="who" autocomplete="off" maxlength="30" placeholder="Enter your name" aria-describedby="err"></div>
          <button class="btn primary" type="submit">Continue <span aria-hidden="true">→</span></button>
          <div class="error" id="err" role="alert"></div>
        </form>
        <p class="local-note">No password required · Progress is saved separately on this device.</p>
      </div>
    </div>
  </section>`;
  }

  let activeCleanup = () => {};
  let pendingSelection = null;

  function wireLoginSurface(main, currentRoute, { settled = false, reuseExisting = false, onSelect = null } = {}) {
    activeCleanup();
    activeCleanup = () => {};
    if (!reuseExisting) {
      main.innerHTML = profileWelcomeScreen();
    }
    const loginHost = document.getElementById('login');
    if (!loginHost) return () => {};
    mountOrbitsAndWaves(loginHost, { waveModes: ['', 'w2'] });
    if (!reuseExisting) {
      if (settled) loginHost.classList.add('settled');
      else riseWords(document.getElementById('welcomeHeading'), 'Who’s learning today?');
      main.focus({ preventScroll: true });
    }
    const cards = [...main.querySelectorAll('[data-select-profile]')];
    const whoInput = document.getElementById('who');
    const errEl = document.getElementById('err');

    const pickProfile = (id, card) => {
      const handler = onSelect || global.openProfileWithTransition;
      if (typeof handler === 'function') {
        handler(id, card, currentRoute);
        return;
      }
      if (pendingSelection) return;
      pendingSelection = { id, card, currentRoute };
      const hintEl = document.getElementById('shortcutHint');
      if (hintEl) hintEl.textContent = 'Opening workspace…';
    };

    const onKeyDown = e => {
      if (document.body.dataset.view !== 'profiles' || global.profileTransitionBusy || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('dialog[open]') || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)) return;
      const idx = Number(e.key) - 1;
      if (Number.isInteger(idx) && idx >= 0 && idx < cards.length) {
        e.preventDefault();
        cards[idx].click();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    cards.forEach(btn => {
      if (!reuseExisting) {
        btn.addEventListener('pointermove', e => {
          const rect = btn.getBoundingClientRect();
          btn.style.setProperty('--x', (e.clientX - rect.left) + 'px');
          btn.style.setProperty('--y', (e.clientY - rect.top) + 'px');
        });
      }
      btn.onclick = () => {
        if (global.profileTransitionBusy) return;
        btn.classList.add('on');
        pickProfile(btn.dataset.selectProfile, btn);
      };
    });

    if (whoInput) {
      whoInput.oninput = () => {
        if (errEl) errEl.textContent = '';
        whoInput.removeAttribute('aria-invalid');
      };
    }

    const form = document.getElementById('form');
    if (form) {
      form.onsubmit = e => {
        e.preventDefault();
        if (global.profileTransitionBusy) return;
        const clean = String(whoInput?.value || '').trim().replace(/\s+/g, ' ');
        if (!clean) {
          if (errEl) errEl.textContent = 'Enter your name to continue.';
          whoInput?.setAttribute('aria-invalid', 'true');
          whoInput?.focus();
          return;
        }
        const profile = global.EAMProfiles.createOrFindProfile(clean);
        if (!profile) return;
        const matchCard = cards.find(c => c.dataset.selectProfile === profile.id) || null;
        pickProfile(profile.id, matchCard);
      };
    }

    activeCleanup = () => document.removeEventListener('keydown', onKeyDown);
    return activeCleanup;
  }

  function consumePendingLogin() {
    const p = pendingSelection;
    pendingSelection = null;
    return p;
  }

  global.mountOrbitsAndWaves = mountOrbitsAndWaves;
  global.riseWords = riseWords;
  global.profileWelcomeScreen = profileWelcomeScreen;
  global.wireLoginSurface = wireLoginSurface;
  global.consumePendingLogin = consumePendingLogin;

  // Render the login picker right away on initial load when no active profile exists.
  if (global.EAMProfiles && document.getElementById('main')) {
    const hash = location.hash.slice(1) || document.body.dataset.initialRoute || 'home';
    const pos = hash.indexOf('/');
    const r = pos < 0 ? hash : hash.slice(0, pos);
    if (!global.EAMProfiles.getActiveProfileId() || r === 'profiles') {
      document.body.dataset.view = 'profiles';
      const main = document.getElementById('main');
      wireLoginSurface(main, r);
      const loginEl = document.getElementById('login');
      if (loginEl) loginEl.dataset.earlyLogin = '1';
    }
  }
})(window);
