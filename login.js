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

  function renderProfileCardsHtml(allProfiles) {
    if (!allProfiles.length) {
      return '<p class="empty-profiles">No learner profiles yet. Contact Sainath to get started.</p>';
    }
    return allProfiles.map((profile, idx) =>
      `<div class="person-card" data-profile-card="${escHtml(profile.id)}">
        <button type="button" class="person" data-select-profile="${escHtml(profile.id)}" aria-label="Open ${escHtml(profile.name)} profile">
          <span class="row"><span class="avatar" aria-hidden="true">${escHtml(profile.initials)}</span>${idx < 9 ? `<kbd aria-hidden="true">${idx + 1}</kbd>` : ''}</span>
          <span class="row"><b>${escHtml(profile.name)}</b><span class="go" aria-hidden="true">›</span></span>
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
