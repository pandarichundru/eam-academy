/**
 * login.js — Profile picker (Create / Open / Edit name / Delete), hero visuals,
 * and shared Sync Account / Status UI helpers.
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

  function openModal(title, bodyHtml, origin, className = 'profile-modal') {
    document.querySelectorAll('dialog.profile-modal').forEach(d => { try { d.close(); } catch {} d.remove(); });
    const dialog = document.createElement('dialog');
    dialog.className = 'learning-dialog ' + className;
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `<div class="modal-head"><h2>${escHtml(title)}</h2><button type="button" class="modal-close" data-modal-close aria-label="Close dialog">Close</button></div>${bodyHtml}`;
    document.body.append(dialog);
    dialog.querySelectorAll('[data-modal-close]').forEach(btn => { btn.onclick = () => dialog.close(); });
    const closeOnNav = () => dialog.close();
    window.addEventListener('hashchange', closeOnNav);
    dialog.addEventListener('close', () => {
      window.removeEventListener('hashchange', closeOnNav);
      dialog.remove();
      if (origin?.isConnected) origin.focus({ preventScroll: true });
    }, { once: true });
    dialog.showModal();
    return dialog;
  }

  function syncBannerMarkup() {
    const details = global.EAMProfiles?.getSyncDetails?.() || { state: 'disconnected', label: 'Connect to sync' };
    const text = escHtml(details.label);
    if (details.state === 'disconnected') {
      return `<button type="button" class="sync-pill is-disconnected" data-sync-open data-sync-status>${text}</button>`;
    }
    if (details.state === 'error') {
      return `<button type="button" class="sync-pill is-error" data-sync-retry data-sync-status>${text}</button>`
        + `<button type="button" class="sync-link" data-sync-open>${details.email ? escHtml(details.email) : 'Account'}</button>`;
    }
    const cls = details.state === 'syncing' || details.state === 'pending'
      ? 'is-syncing'
      : (details.state === 'offline' || details.state === 'offline-pending' ? 'is-offline' : 'is-synced');
    return `<span class="sync-pill ${cls}" data-sync-status>${text}</span>`
      + `<button type="button" class="sync-link" data-sync-open>${details.email ? escHtml(details.email) : 'Account'}</button>`;
  }

  function refreshSyncStatusDom() {
    if (!global.EAMProfiles?.getSyncDetails) return;
    const details = global.EAMProfiles.getSyncDetails();
    document.querySelectorAll('[data-sync-slot]').forEach(slot => {
      slot.innerHTML = syncBannerMarkup();
    });
    document.querySelectorAll('[data-sync-status]:not([data-sync-slot] [data-sync-status])').forEach(el => {
      el.textContent = details.label;
      el.classList.toggle('is-error', details.state === 'error');
      el.classList.toggle('is-offline', details.state === 'offline' || details.state === 'offline-pending');
      el.classList.toggle('is-syncing', details.state === 'syncing' || details.state === 'pending');
      el.classList.toggle('is-synced', details.state === 'synced');
      el.classList.toggle('is-disconnected', details.state === 'disconnected');
    });
  }

  function openAccountDialog(origin) {
    const P = global.EAMProfiles;
    if (!P) return;
    const details = P.getSyncDetails();
    const cfg = P.getSupabaseConfig();

    const buildBody = () => {
      const curDetails = P.getSyncDetails();
      const curCfg = P.getSupabaseConfig();
      if (curDetails.signedIn) {
        return `<p class="muted">Signed in as <strong>${escHtml(curDetails.email || curDetails.userId)}</strong>. Only profiles and learning progress owned by this account can be read or written.</p>`
          + `<div class="sync-dialog-status" data-sync-slot>${syncBannerMarkup()}</div>`
          + (curDetails.lastError ? `<p class="error" role="alert">${escHtml(curDetails.lastError)}</p>` : '')
          + `<div class="modal-actions">`
          + `<button type="button" class="btn-secondary" id="syncNowBtn">${curDetails.canRetry ? 'Retry sync' : 'Sync now'}</button>`
          + `<button type="button" class="btn-danger" id="syncSignOutBtn">Sign out</button>`
          + `</div>`;
      }
      if (!curCfg) {
        return `<p class="muted">Cloud sync is not configured for this build yet. Enter your Supabase Project URL and Publishable key to enable authenticated multi-device sync, or follow <code>docs/supabase-sync.md</code> for deployment configuration.</p>`
          + `<form id="supaCfgForm" class="modal-form" novalidate>`
          + `<label for="supaUrlInput">Supabase URL</label><input id="supaUrlInput" type="url" required placeholder="https://your-project.supabase.co">`
          + `<label for="supaKeyInput">Publishable / anon key</label><input id="supaKeyInput" type="text" required placeholder="sb_publishable_...">`
          + `<p class="error" id="supaModalErr" role="alert"></p>`
          + `<div class="modal-actions"><button type="submit" class="btn-primary">Save endpoint</button></div>`
          + `</form>`;
      }
      return `<p class="muted">Sign in or create an account on <code>${escHtml(curCfg.url)}</code> to sync your profile list and learning progress across devices.</p>`
        + `<form id="supaAuthForm" class="modal-form" novalidate>`
        + `<label for="supaEmail">Email</label><input id="supaEmail" type="email" autocomplete="email" required placeholder="learner@example.com">`
        + `<label for="supaPass">Password</label><input id="supaPass" type="password" autocomplete="current-password" required minlength="6" placeholder="At least 6 characters">`
        + `<p class="error" id="supaModalErr" role="alert"></p>`
        + `<div class="modal-actions">`
        + `<button type="submit" class="btn-primary" data-auth-mode="signin">Sign in</button>`
        + `<button type="button" class="btn-secondary" id="supaSignUpBtn">Create account</button>`
        + `</div></form>`;
    };

    const dlg = openModal(details.signedIn ? 'Cloud sync account' : 'Connect to sync', buildBody(), origin);
    const wire = () => {
      const syncNowBtn = dlg.querySelector('#syncNowBtn');
      if (syncNowBtn) {
        syncNowBtn.onclick = async () => {
          syncNowBtn.disabled = true;
          await P.syncAll();
          if (dlg.open) {
            dlg.querySelector('.modal-head')?.nextElementSibling && refreshBody();
          }
        };
      }
      const signOutBtn = dlg.querySelector('#syncSignOutBtn');
      if (signOutBtn) {
        signOutBtn.onclick = async () => {
          await P.signOutSupabase();
          dlg.close();
        };
      }
      const cfgForm = dlg.querySelector('#supaCfgForm');
      if (cfgForm) {
        cfgForm.onsubmit = e => {
          e.preventDefault();
          const url = dlg.querySelector('#supaUrlInput').value.trim();
          const key = dlg.querySelector('#supaKeyInput').value.trim();
          const err = dlg.querySelector('#supaModalErr');
          if (!/^https?:\/\/.+/.test(url) || !key) {
            err.textContent = 'Enter a valid Supabase URL and Publishable / anon key.';
            return;
          }
          P.setCustomSupabaseConfig(url, key);
          refreshBody();
        };
      }
      const authForm = dlg.querySelector('#supaAuthForm');
      if (authForm) {
        const submitAuth = async isSignUp => {
          const email = dlg.querySelector('#supaEmail').value.trim();
          const pass = dlg.querySelector('#supaPass').value;
          const err = dlg.querySelector('#supaModalErr');
          err.textContent = '';
          if (!email || pass.length < 6) {
            err.textContent = 'Enter a valid email address and a password with at least 6 characters.';
            return;
          }
          authForm.querySelectorAll('button').forEach(b => { b.disabled = true; });
          try {
            const res = isSignUp ? await P.signUpWithPassword(email, pass) : await P.signInWithPassword(email, pass);
            if (res?.needsConfirmation) {
              err.textContent = `Account created for ${res.email}. Confirm your email, then sign in.`;
              authForm.querySelectorAll('button').forEach(b => { b.disabled = false; });
              return;
            }
            dlg.close();
          } catch (ex) {
            err.textContent = ex?.message || 'Authentication failed';
            authForm.querySelectorAll('button').forEach(b => { b.disabled = false; });
          }
        };
        authForm.onsubmit = e => { e.preventDefault(); submitAuth(false); };
        dlg.querySelector('#supaSignUpBtn').onclick = () => submitAuth(true);
      }
    };
    const refreshBody = () => {
      const head = dlg.querySelector('.modal-head');
      while (head.nextSibling) head.nextSibling.remove();
      head.insertAdjacentHTML('afterend', buildBody());
      wire();
    };
    wire();
    dlg.querySelector('input, button:not(.modal-close)')?.focus();
    void cfg;
  }

  function renderProfileCardsHtml(allProfiles) {
    if (!allProfiles.length) {
      return '<p class="empty-profiles">No learner profiles yet. Create a profile below to get started.</p>';
    }
    return allProfiles.map((profile, idx) =>
      `<div class="person-card" data-profile-card="${escHtml(profile.id)}">
        <button type="button" class="person" data-select-profile="${escHtml(profile.id)}" aria-label="Open ${escHtml(profile.name)} profile">
          <span class="row"><span class="avatar" aria-hidden="true">${escHtml(profile.initials)}</span>${idx < 9 ? `<kbd aria-hidden="true">${idx + 1}</kbd>` : ''}</span>
          <span class="row"><b>${escHtml(profile.name)}</b><span class="go" aria-hidden="true">›</span></span>
        </button>
        <div class="person-actions" role="group" aria-label="Manage ${escHtml(profile.name)}">
          <button type="button" class="person-act" data-edit-profile="${escHtml(profile.id)}" aria-label="Edit name for ${escHtml(profile.name)}">Edit name</button>
          <button type="button" class="person-act is-danger" data-delete-profile="${escHtml(profile.id)}" aria-label="Delete ${escHtml(profile.name)} profile">Delete</button>
        </div>
      </div>`
    ).join('');
  }

  function profileWelcomeScreen() {
    const allProfiles = global.EAMProfiles.getProfiles ? global.EAMProfiles.getProfiles() : global.EAMProfiles.LEARNERS;
    const hint = allProfiles.length === 0
      ? 'Create a profile below'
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
        <form id="form" novalidate>
          <div class="create-field"><label for="who">Create a new profile</label><input id="who" name="who" autocomplete="off" maxlength="60" placeholder="Enter your name" aria-describedby="err"></div>
          <button class="btn primary" type="submit">Create profile</button>
          <div class="error" id="err" role="alert"></div>
          <div class="picker-status" id="pickerStatus" role="status" aria-live="polite"></div>
        </form>
        <div class="sync-bar" data-sync-slot>${syncBannerMarkup()}</div>
      </div>
    </div>
  </section>`;
  }

  let activeCleanup = () => {};
  let pendingSelection = null;

  function openRenameDialog(profileId, origin, onDone) {
    const profile = global.EAMProfiles.getProfiles().find(p => p.id === profileId);
    if (!profile) return;
    const dlg = openModal(
      `Edit name · ${profile.name}`,
      `<p class="muted">Changing the display name keeps all saved lessons, SQL progress, notes, bookmarks, and certificates intact.</p>
      <form id="renameForm" class="modal-form" novalidate>
        <label for="renameInput">Profile name</label>
        <input id="renameInput" type="text" maxlength="60" required value="${escHtml(profile.name)}">
        <p class="error" id="renameErr" role="alert"></p>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" data-modal-close>Cancel</button>
          <button type="submit" class="btn-primary">Save name</button>
        </div>
      </form>`,
      origin
    );
    const input = dlg.querySelector('#renameInput');
    const err = dlg.querySelector('#renameErr');
    input.focus();
    input.select();
    dlg.querySelector('[data-modal-close]:last-of-type').onclick = () => dlg.close();
    dlg.querySelector('#renameForm').onsubmit = e => {
      e.preventDefault();
      const updated = global.EAMProfiles.renameProfile(profileId, input.value);
      if (!updated) {
        err.textContent = 'Enter a non-empty profile name.';
        input.focus();
        return;
      }
      dlg.close();
      onDone?.(updated);
    };
  }

  function openDeleteDialog(profileId, origin, onDone) {
    const profile = global.EAMProfiles.getProfiles().find(p => p.id === profileId);
    if (!profile) return;
    const u = global.EAMProfiles.getProfileUsageSummary(profileId);
    const items = [
      u.lessonsDone ? `${u.lessonsDone} completed curriculum lesson${u.lessonsDone === 1 ? '' : 's'}` : '',
      u.sqlChaptersDone ? `${u.sqlChaptersDone} SQL Tutorial chapter${u.sqlChaptersDone === 1 ? '' : 's'}` : '',
      u.sqlGuidesAndProjectsPassed ? `${u.sqlGuidesAndProjectsPassed} guided SQL lesson or EAM project check${u.sqlGuidesAndProjectsPassed === 1 ? '' : 's'}` : '',
      u.exercisesSolved ? `${u.exercisesSolved} solved SQL exercise${u.exercisesSolved === 1 ? '' : 's'}` : '',
      u.quizzesAnswered ? `${u.quizzesAnswered} quiz answer${u.quizzesAnswered === 1 ? '' : 's'}` : '',
      u.notesCount ? `${u.notesCount} revision note${u.notesCount === 1 ? '' : 's'}` : '',
      u.bookmarksCount ? `${u.bookmarksCount} bookmark${u.bookmarksCount === 1 ? '' : 's'}` : '',
      u.draftsCount ? `${u.draftsCount} saved draft${u.draftsCount === 1 ? '' : 's'}` : '',
      u.readingPositionsCount ? `${u.readingPositionsCount} saved reading position${u.readingPositionsCount === 1 ? '' : 's'}` : '',
      u.certificatesCount ? `${u.certificatesCount} earned certificate${u.certificatesCount === 1 ? '' : 's'}` : ''
    ].filter(Boolean);

    const progressExplain = items.length
      ? `<p>The following saved progress for <strong>${escHtml(profile.name)}</strong> will be permanently removed:</p>
         <ul class="delete-summary">${items.map(text => `<li>${escHtml(text)}</li>`).join('')}<li>Reading positions, resume state, and any synced cloud copy for ${escHtml(profile.name)}.</li></ul>`
      : `<p>Deleting <strong>${escHtml(profile.name)}</strong> permanently removes this profile along with any curriculum completion, SQL tutorial/project progress, exercises, quizzes, notes, bookmarks, drafts, reading positions, resume state, certificates, and synced cloud data under it.</p>`;

    const dlg = openModal(
      `Delete ${profile.name}?`,
      `<div class="danger-banner"><strong>${escHtml(profile.name)}</strong> (${escHtml(profile.initials)})</div>
       ${progressExplain}
       <div class="modal-actions">
         <button type="button" class="btn-secondary" data-modal-cancel>Cancel</button>
         <button type="button" class="btn-danger" id="confirmDeleteBtn">Delete ${escHtml(profile.name)}</button>
       </div>`,
      origin
    );
    dlg.querySelector('[data-modal-cancel]').onclick = () => dlg.close();
    dlg.querySelector('#confirmDeleteBtn').onclick = () => {
      dlg.close();
      const deleted = global.EAMProfiles.deleteProfile(profileId);
      if (deleted) onDone?.(profile);
    };
    dlg.querySelector('[data-modal-cancel]').focus();
  }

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

    const refreshPickerCards = (focusTargetSelector = '') => {
      const peopleEl = loginHost.querySelector('.people');
      const hintEl = document.getElementById('shortcutHint');
      const allProfiles = global.EAMProfiles.getProfiles();
      if (hintEl) {
        hintEl.textContent = allProfiles.length === 0
          ? 'Create a profile below'
          : (allProfiles.length <= 3 ? `Press ${allProfiles.map((_, i) => i + 1).join(', ')} to select` : `Press 1–${Math.min(allProfiles.length, 9)} to select`);
      }
      if (peopleEl) peopleEl.innerHTML = renderProfileCardsHtml(allProfiles);
      wireCards();
    refreshSyncStatusDom();
      if (focusTargetSelector) {
        loginHost.querySelector(focusTargetSelector)?.focus({ preventScroll: true });
      }
    };

    function wireCards() {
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
      loginHost.querySelectorAll('[data-edit-profile]').forEach(btn => {
        btn.onclick = () => {
          const pid = btn.dataset.editProfile;
          openRenameDialog(pid, btn, updated => {
            refreshPickerCards(`[data-edit-profile="${CSS.escape(updated.id)}"]`);
            const st = document.getElementById('pickerStatus');
            if (st) st.textContent = `Renamed profile to ${updated.name}.`;
          });
        };
      });
      loginHost.querySelectorAll('[data-delete-profile]').forEach(btn => {
        btn.onclick = () => {
          const pid = btn.dataset.deleteProfile;
          openDeleteDialog(pid, btn, removed => {
            refreshPickerCards('#who');
            const st = document.getElementById('pickerStatus');
            if (st) st.textContent = `Deleted ${removed.name}.`;
          });
        };
      });
    }

    wireCards();
    refreshSyncStatusDom();

    const whoInput = document.getElementById('who');
    const errEl = document.getElementById('err');
    const pickerStatus = document.getElementById('pickerStatus');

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
          if (errEl) errEl.textContent = 'Enter a profile name to create.';
          whoInput?.setAttribute('aria-invalid', 'true');
          whoInput?.focus();
          return;
        }
        const profile = global.EAMProfiles.createProfile(clean);
        if (!profile) return;
        if (whoInput) whoInput.value = '';
        if (pickerStatus) pickerStatus.textContent = `Created profile ${profile.name}.`;
        refreshPickerCards(`[data-select-profile="${CSS.escape(profile.id)}"]`);
      };
    }

    const onProfilesChanged = () => {
      if (document.body.dataset.view === 'profiles' && document.getElementById('login')) {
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

  // Global sync status action handlers across picker, header dropdown, and #progress.
  document.addEventListener('click', e => {
    const openBtn = e.target.closest('[data-sync-open]');
    if (openBtn) {
      const drop = document.getElementById('profileDropdown');
      if (drop && !drop.hasAttribute('hidden')) {
        drop.setAttribute('hidden', '');
        document.getElementById('profileMenuBtn')?.setAttribute('aria-expanded', 'false');
      }
      openAccountDialog(openBtn);
      return;
    }
    const retryBtn = e.target.closest('[data-sync-retry]');
    if (retryBtn) {
      const drop = document.getElementById('profileDropdown');
      if (drop && !drop.hasAttribute('hidden')) {
        drop.setAttribute('hidden', '');
        document.getElementById('profileMenuBtn')?.setAttribute('aria-expanded', 'false');
      }
      global.EAMProfiles?.syncAll();
    }
  });
  window.addEventListener('academySyncStatus', refreshSyncStatusDom);
  window.addEventListener('academyAuthChanged', refreshSyncStatusDom);

  global.mountOrbitsAndWaves = mountOrbitsAndWaves;
  global.riseWords = riseWords;
  global.profileWelcomeScreen = profileWelcomeScreen;
  global.wireLoginSurface = wireLoginSurface;
  global.consumePendingLogin = consumePendingLogin;
  global.EAMSyncUI = {
    openAccountDialog,
    openRenameDialog,
    openDeleteDialog,
    syncBannerMarkup,
    refreshSyncStatusDom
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
