/**
 * login.js — Profile picker and profile management notice and hero visuals.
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

  function configuredContact() {
    const value = document.querySelector('meta[name="academy-profile-contact"]')?.content.trim();
    if (!value) return null;
    try {
      const url = new URL(value);
      if (['https:', 'mailto:', 'tel:'].includes(url.protocol)) return url.href;
    } catch {
      // An incomplete configuration uses the name-only fallback.
    }
    return null;
  }

  function openProfileNotice(event) {
    const origin = event.currentTarget;
    if (document.querySelector('.profile-contact[open]')) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'profile-modal profile-contact';
    dialog.setAttribute('aria-labelledby', 'profileContactHeading');
    dialog.setAttribute('aria-describedby', 'profileContactMessage');
    const contact = configuredContact();
    dialog.innerHTML = `<h2 id="profileContactHeading">Profile changes are managed by Sainath.</h2>
      <p id="profileContactMessage">To add, update, or delete a profile, please contact Sainath.</p>
      <div class="modal-actions">
        ${contact ? '<a class="btn-primary">Contact Sainath</a>' : '<strong>Sainath</strong>'}
        <button type="button" class="btn-secondary">Close</button>
      </div>`;
    const link = dialog.querySelector('a');
    if (link) link.href = contact;
    const close = dialog.querySelector('button');
    const closeDialog = () => {
      if (!dialog.open || dialog.classList.contains('closing')) return;
      dialog.classList.add('closing');
      const animations = dialog.getAnimations();
      if (animations.length) {
        Promise.allSettled(animations.map(animation => animation.finished)).then(() => dialog.close());
      } else dialog.close();
    };
    close.onclick = closeDialog;
    dialog.oncancel = event => { event.preventDefault(); closeDialog(); };
    dialog.onkeydown = event => {
      event.stopPropagation();
      if (event.key !== 'Tab') return;
      const first = link || close;
      const edge = event.shiftKey ? first : close;
      if (document.activeElement === edge) {
        event.preventDefault();
        (event.shiftKey ? close : first).focus();
      }
    };
    dialog.addEventListener('close', () => {
      window.removeEventListener('hashchange', closeDialog);
      dialog.remove();
      if (origin.isConnected) origin.focus({ preventScroll: true });
    }, { once: true });
    window.addEventListener('hashchange', closeDialog);
    document.body.append(dialog);
    dialog.showModal();
    (link || close).focus();
  }

  const pinRecords = {
    sainath: { salt: '4b3979a61765a7365114db9dc3c291ad', digest: '98c6ca46b696b1c25a1d08ac059313f974b9495c11ff7b611fd25ec29f90d0dd' },
    bhavana: { salt: 'f6e9a2696379367575c761e2917b5d8d', digest: '4e994c68df7474e1ba55792217f7eda0cb92222d47a1a893bf577e4d81d3ca61' },
    bhargavi: { salt: 'a104a253fc173f0df22035f21e39b9ba', digest: 'bdacaaa5d0fda74922547ec542a9527316657a6fc160a76fdb98c173d09250fe' }
  };

  function requestProfilePin(id, origin) {
    if (!Object.hasOwn(pinRecords, id)) return Promise.resolve(true);
    const record = pinRecords[id];
    const profile = global.EAMProfiles.getProfiles().find(item => item.id === id);
    if (!profile) return Promise.resolve(false);
    const dialog = document.createElement('dialog');
    dialog.className = 'profile-modal profile-lock';
    dialog.setAttribute('aria-labelledby', 'lockTitle');
    dialog.innerHTML = `<form>
      <svg class="lock-art" viewBox="0 0 96 96" fill="none" aria-hidden="true">
        <circle cx="48" cy="48" r="42" class="lock-orbit"/>
        <circle cx="48" cy="48" r="32" fill="#e3ecff"/>
        <path class="lock-shackle" d="M36 45V36a12 12 0 0 1 24 0v9" stroke="#2856bd" stroke-width="5" stroke-linecap="round"/>
        <rect x="29" y="42" width="38" height="30" rx="9" fill="#2759ca"/>
        <circle cx="48" cy="54" r="3" fill="white"/><path d="M48 55v6" stroke="white" stroke-width="3" stroke-linecap="round"/>
      </svg>
      <h2 id="lockTitle">Unlock ${escHtml(profile.name)}’s profile</h2>
      <label for="profilePin">Enter your 4-digit PIN</label>
      <input id="profilePin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off" aria-describedby="pinStatus">
      <p id="pinStatus" role="status"></p>
      <div class="modal-actions"><button type="button" class="btn-secondary">Cancel</button>
        <button type="submit" class="btn-primary">Unlock profile</button></div>
    </form>`;
    document.body.append(dialog);
    const input = dialog.querySelector('input');
    const status = dialog.querySelector('[role="status"]');
    const cancel = () => dialog.close();
    let unlocked = false;
    dialog.querySelector('[type="button"]').onclick = cancel;
    dialog.onkeydown = event => event.stopPropagation();
    dialog.querySelector('form').onsubmit = async event => {
      event.preventDefault();
      if (input.readOnly) return;
      input.readOnly = true;
      input.removeAttribute('aria-invalid');
      status.textContent = 'Checking PIN…';
      try {
        const encoder = new TextEncoder();
        const key = await crypto.subtle.importKey('raw', encoder.encode(input.value), 'PBKDF2', false, ['deriveBits']);
        const bits = await crypto.subtle.deriveBits({
          name: 'PBKDF2', salt: encoder.encode(record.salt), iterations: 210000, hash: 'SHA-256'
        }, key, 256);
        if (!dialog.open) return;
        const digest = Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('');
        input.value = '';
        if (digest === record.digest) {
          status.textContent = 'Profile unlocked';
          dialog.classList.add('unlocked');
          await Promise.allSettled(dialog.querySelector('.lock-shackle').getAnimations().map(a => a.finished));
          if (dialog.open) { unlocked = true; dialog.close(); }
          return;
        }
        input.setAttribute('aria-invalid', 'true');
        status.textContent = 'Incorrect PIN. Try again.';
        input.focus();
      } catch {
        status.textContent = 'PIN verification is unavailable. Reopen the Academy over HTTPS and try again.';
      } finally {
        input.readOnly = false;
      }
    };
    window.addEventListener('hashchange', cancel);
    return new Promise(resolve => {
      dialog.onclose = () => {
        window.removeEventListener('hashchange', cancel);
        dialog.remove();
        if (!unlocked && origin?.isConnected) origin.focus();
        resolve(unlocked);
      };
      dialog.showModal();
      input.focus();
    });
  }

  function renderProfileCardsHtml(allProfiles) {
    if (!allProfiles.length) {
      return '<p class="empty-profiles">No learner profiles yet. Contact Sainath to get started.</p>';
    }
    return allProfiles.map((profile, idx) =>
      `<div class="person-card" data-profile-card="${escHtml(profile.id)}">
        <button type="button" class="person" data-select-profile="${escHtml(profile.id)}" aria-label="${Object.hasOwn(pinRecords, profile.id) ? 'Unlock' : 'Open'} ${escHtml(profile.name)} profile">
          <span class="row"><span class="avatar" aria-hidden="true">${escHtml(profile.initials)}</span>${idx < 9 ? `<kbd aria-hidden="true">${idx + 1}</kbd>` : ''}</span>
          <span class="row"><b>${escHtml(profile.name)}</b><span class="go" aria-hidden="true">${Object.hasOwn(pinRecords, profile.id) ? '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6.5 9V6a3.5 3.5 0 017 0v3"/><rect x="4" y="8" width="12" height="9" rx="2.5"/></svg>' : '›'}</span></span>
        </button>
        <div class="person-actions" role="group" aria-label="Manage ${escHtml(profile.name)}">
          <button type="button" class="person-act" data-edit-profile="${escHtml(profile.id)}" aria-label="Edit profile for ${escHtml(profile.name)}">Edit Profile</button>
          <button type="button" class="person-act is-danger" data-delete-profile="${escHtml(profile.id)}" aria-label="Delete ${escHtml(profile.name)} profile">Delete Profile</button>
        </div>
      </div>`
    ).join('');
  }

  function profileWelcomeScreen() {
    const allProfiles = global.EAMProfiles.getProfiles ? global.EAMProfiles.getProfiles() : global.EAMProfiles.LEARNERS;
    const hint = allProfiles.length === 0
      ? 'Contact Sainath to get started'
      : (allProfiles.length <= 3 ? `Press ${allProfiles.map((_, i) => i + 1).join(', ')} to select` : `Press 1–${Math.min(allProfiles.length, 9)} to select`);
    return `<section id="login" class="sky login-surface" aria-labelledby="welcomeHeading">
    <div class="aurora a" aria-hidden="true"></div><div class="aurora b" aria-hidden="true"></div>
    <div class="wrap top"><div class="brand"><span class="mark" aria-hidden="true"></span><span>EAM Academy</span></div><span class="pill">HxGN EAM · Infor 11.6 Field Guide</span></div>
    <div class="hello">
      <span class="pill in">Interactive Training &amp; Offline SQL Workspace</span>
      <h1 class="rise" id="welcomeHeading">Who’s learning today?</h1>
      <p class="in" style="--d:.5s">Select your profile to open your curriculum, live SQL labs, and saved notes.</p>
      <div class="picker in" style="--d:.65s">
        <header><span>Choose a learner profile</span><span id="shortcutHint">${escHtml(hint)}</span></header>
        <div class="people" aria-label="Saved learner profiles">${renderProfileCardsHtml(allProfiles)}</div>
        <button type="button" class="btn primary" data-add-profile>Add Profile</button>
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

    const refreshPickerCards = () => {
      const peopleEl = loginHost.querySelector('.people');
      const hintEl = document.getElementById('shortcutHint');
      const allProfiles = global.EAMProfiles.getProfiles();
      if (hintEl) {
        hintEl.textContent = allProfiles.length === 0
          ? 'Contact Sainath to get started'
          : (allProfiles.length <= 3 ? `Press ${allProfiles.map((_, i) => i + 1).join(', ')} to select` : `Press 1–${Math.min(allProfiles.length, 9)} to select`);
      }
      if (peopleEl) peopleEl.innerHTML = renderProfileCardsHtml(allProfiles);
      wireCards();
    };

    function wireCards() {
      const peopleEl = loginHost.querySelector('.people');
      if (peopleEl) {
        peopleEl.dataset.sig = global.EAMProfiles.getProfiles().map(p => `${p.id}:${p.name}:${p.initials}`).join('|');
      }
      const cards = [...loginHost.querySelectorAll('[data-select-profile]')];
      cards.forEach(btn => {
        btn.addEventListener('pointermove', e => {
          const rect = btn.getBoundingClientRect();
          btn.style.setProperty('--x', (e.clientX - rect.left) + 'px');
          btn.style.setProperty('--y', (e.clientY - rect.top) + 'px');
        });
        btn.onclick = () => {
          if (global.profileTransitionBusy) return;
          btn.classList.add('on');
          pickProfile(btn.dataset.selectProfile, btn);
        };
      });
      loginHost.querySelectorAll('[data-edit-profile], [data-delete-profile]').forEach(button => {
        button.onclick = openProfileNotice;
      });
    }

    wireCards();
    loginHost.querySelector('[data-add-profile]').onclick = openProfileNotice;

    const onKeyDown = e => {
      if (document.body.dataset.view !== 'profiles' || global.profileTransitionBusy || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('dialog[open]') || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)) return;
      const cards = [...loginHost.querySelectorAll('[data-select-profile]')];
      const idx = Number(e.key) - 1;
      if (Number.isInteger(idx) && idx >= 0 && idx < cards.length) {
        e.preventDefault();
        cards[idx].click();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    const onProfilesChanged = () => {
      if (document.body.dataset.view === 'profiles' && document.getElementById('login')) {
        const peopleEl = loginHost.querySelector('.people');
        const nextSig = global.EAMProfiles.getProfiles().map(p => `${p.id}:${p.name}:${p.initials}`).join('|');
        if (peopleEl && peopleEl.dataset.sig === nextSig) return;
        if (peopleEl) peopleEl.dataset.sig = nextSig;
        refreshPickerCards();
      }
    };
    window.addEventListener('academyProfilesChanged', onProfilesChanged);

    activeCleanup = () => {
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('academyProfilesChanged', onProfilesChanged);
    };
    return activeCleanup;
  }

  function consumePendingLogin() {
    const p = pendingSelection;
    pendingSelection = null;
    return p;
  }

  global.mountOrbitsAndWaves = mountOrbitsAndWaves;
  global.riseWords = riseWords;
  global.requestProfilePin = requestProfilePin;
  global.profileWelcomeScreen = profileWelcomeScreen;
  global.wireLoginSurface = wireLoginSurface;
  global.consumePendingLogin = consumePendingLogin;
  global.EAMSyncUI = {
    openProfileNotice
  };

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
