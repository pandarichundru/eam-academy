'use strict';
const $ = id => document.getElementById(id);
const E = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const U = encodeURIComponent;
const HMark = v => E(v).replace(/\[\[H\]\]/g, '<mark>').replace(/\[\[\/H\]\]/g, '</mark>');
const read = (k, d) => {
  const pid = window.EAMProfiles?.getActiveProfileId();
  if (pid) return window.EAMProfiles.readFor(pid, k, d);
  try { return JSON.parse(localStorage.getItem('eam3:' + k)) ?? d; } catch { return d; }
};
const write = (k, v) => {
  const pid = window.EAMProfiles?.getActiveProfileId();
  if (pid) { window.EAMProfiles.writeFor(pid, k, v); return; }
  try { localStorage.setItem('eam3:' + k, JSON.stringify(v)); } catch {}
};

let recoveryAudit;
let lessons = [], catalog = {}, extended = {}, enrichment = {}, codeMeta = {}, quizzes = [], groups = {};
let done = [], marks = [], notes = {}, quizState = {}, sqlHist = [];
let generation = 0;

function reloadProfileState() {
  done = read('done', []);
  marks = read('marks', []);
  notes = read('notes', {});
  quizState = read('quiz', {});
  sqlHist = read('sqlhist', []);
}
reloadProfileState();

function renderProfileMenu() {
  const host = $('profileMenu');
  if (!host || !window.EAMProfiles) return;
  const p = window.EAMProfiles.getActiveProfile();
  if (!p) { host.innerHTML = ''; return; }
  const syncLabel = window.EAMProfiles.getSyncStatus();
  host.innerHTML = `<button type="button" class="profile-trigger" id="profileMenuBtn" aria-label="Learner profile: ${E(p.name)}" aria-expanded="false" aria-haspopup="menu">`
    + `<span class="profile-avatar" aria-hidden="true">${E(p.initials)}</span>`
    + `<span class="profile-name-label">${E(p.name)}</span>`
    + `</button>`
    + `<div class="profile-dropdown" id="profileDropdown" role="menu" hidden>`
    + `<div class="profile-drop-head"><strong>${E(p.name)}</strong><small>${E(syncLabel)}</small></div>`
    + `<button type="button" class="profile-drop-item" role="menuitem" id="menuSwitchProfile">Switch profile</button>`
    + `<button type="button" class="profile-drop-item" role="menuitem" id="menuMyProgress">My learning progress</button>`
    + `<button type="button" class="profile-drop-item" role="menuitem" id="menuSignOut">Sign out</button>`
    + `</div>`;
  const btn = $('profileMenuBtn'), drop = $('profileDropdown');
  const setDropOpen = (open, focusFirst = false) => {
    drop.toggleAttribute('hidden', !open);
    btn.setAttribute('aria-expanded', String(open));
    if (open && focusFirst) drop.querySelector('.profile-drop-item')?.focus();
  };
  btn.onclick = ev => {
    ev.stopPropagation();
    setDropOpen(drop.hasAttribute('hidden'));
  };
  btn.onkeydown = ev => {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      ev.stopPropagation();
      setDropOpen(true, true);
    } else if (ev.key === 'Escape' && !drop.hasAttribute('hidden')) {
      ev.preventDefault();
      ev.stopPropagation();
      setDropOpen(false);
    }
  };
  drop.onkeydown = ev => {
    const items = [...drop.querySelectorAll('.profile-drop-item')];
    const idx = items.indexOf(document.activeElement);
    if (ev.key === 'ArrowDown') { ev.preventDefault(); items[(idx + 1) % items.length]?.focus(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); items[(idx - 1 + items.length) % items.length]?.focus(); }
    else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); setDropOpen(false); btn.focus(); }
  };
  $('menuSwitchProfile').onclick = () => {
    setDropOpen(false);
    location.hash = 'profiles';
  };
  $('menuMyProgress').onclick = () => {
    setDropOpen(false);
    location.hash = 'progress';
  };
  $('menuSignOut').onclick = () => {
    setDropOpen(false);
    window.EAMProfiles.setActiveProfileId('');
    reloadProfileState();
    renderProfileMenu();
    route();
  };
}

document.addEventListener('click', ev => {
  const drop = $('profileDropdown'), btn = $('profileMenuBtn');
  if (drop && !drop.hasAttribute('hidden') && !ev.target.closest('#profileMenu')) {
    drop.setAttribute('hidden', '');
    btn?.setAttribute('aria-expanded', 'false');
  }
});

function profileWelcomeScreen() {
  const cards = window.EAMProfiles.LEARNERS.map(p => {
    const s = window.EAMProfiles.getProfileSummary(p.id, lessons.length);
    const meta = s.completed > 0
      ? `${s.pct}% · ${s.completed}/${lessons.length} lessons${s.streak ? ` · ${s.streak}d` : ''}`
      : 'Ready to start';
    return `<button type="button" class="profile-card" data-select-profile="${E(p.id)}">`
      + `<span class="profile-avatar lg" aria-hidden="true">${E(p.initials)}</span>`
      + `<span class="profile-card-text"><strong>${E(p.name)}</strong><small>${E(meta)}</small></span>`
      + `</button>`;
  }).join('');
  return `<section class="profile-welcome-shell" aria-labelledby="welcomeHeading">`
    + `<div class="profile-welcome-panel">`
    + `<div class="profile-welcome-logo"><span class="brandmark" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="12" height="12" rx="2.5"></rect><path d="M5.5 6h5M5.5 8.2h3.5M5.5 10.4h5"></path></svg></span><span class="brand-text">EAM <b>Academy</b> <small class="muted">Field Manual</small></span></div>`
    + `<h1 id="welcomeHeading">Who's learning today?</h1>`
    + `<p class="muted">Choose your profile to enter EAM Academy with your own progress, notes, quizzes, and SQL practice.</p>`
    + `<div class="profile-grid">${cards}</div><label class="welcome-theme">Theme ${document.querySelector('[data-appearance]').outerHTML}</label>`
    + `</div>`
    + `</section>`;
}

const roles = {
  'Beginner': ['Introduction to EAM', 'Fundamentals', 'Equipment management', 'Work management'],
  'Maintenance technician': ['Fundamentals', 'Equipment management', 'Work management', 'Inspection, safety and calibration'],
  'Maintenance planner': ['Equipment management', 'Work management', 'Preventive maintenance', 'Materials and inventory'],
  'Inventory specialist': ['Fundamentals', 'Materials and inventory', 'Purchasing management'],
  'Purchasing specialist': ['Materials and inventory', 'Purchasing management'],
  'Functional consultant': ['Fundamentals', 'Equipment management', 'Work management', 'Preventive maintenance', 'Materials and inventory', 'Purchasing management', 'Administration', 'Implementation and troubleshooting'],
  'Technical consultant': ['Database and SQL', 'Customization and integration', 'Administration', 'Implementation and troubleshooting'],
  'System administrator': ['Administration', 'Customization and integration', 'Fundamentals'],
  'Implementation specialist': ['Implementation and troubleshooting', 'Administration', 'Equipment management', 'Materials and inventory', 'Work management'],
  'Interview preparation': ['Fundamentals', 'Work management', '