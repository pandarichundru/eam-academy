/**
 * EAM Academy — Profile Registry, Isolated Local Store & Owner-Scoped Supabase Sync
 * Supports Create/Edit/Delete profiles with stable IDs, tombstones, durable offline queue,
 * authenticated Supabase REST + Auth sync (zero external SDKs), and safe first-connect migration.
 */
(function (global) {
  'use strict';

  const LEARNERS = [
    { id: 'sainath', name: 'Sainath', initials: 'SA', role: 'EAM Learner' },
  ];

  function isRetiredBuiltInId(id, isDefaultFlag = false) {
    const pid = String(id || '').trim();
    if (!pid || LEARNERS.some(d => d.id === pid)) return false;
    return Boolean(isDefaultFlag) || !pid.startsWith('u-');
  }

  // Pre-lock sessions must pass the picker before opening a workspace.
  const ACTIVE_KEY = 'eam3:unlockedProfile';
  const CUSTOM_PROFILES_KEY = 'eam3:customProfiles';
  const REGISTRY_KEY = 'eam3:profiles:v2';
  const SYNC_QUEUE_KEY = 'eam3:syncQueue';
  const MIGRATED_OWNERS_KEY = 'eam3:migratedOwners';
  const LAST_SYNC_OWNER_KEY = 'eam3:lastSyncOwner';
  const SUPABASE_AUTH_KEY = 'eam3:supabaseAuth';
  const BASELINE_TIME = '1970-01-01T00:00:00.000Z';

  const GUIDE_CASE_KEYS = ['guide:seal', 'guide:close', 'guide:labor', 'guide:pm', 'guide:receipt', 'guide:swap'];
  const PROFILE_KEYS = [
    'noteSections', 'done', 'marks', 'notes', 'quiz', 'sqlhist', 'activity',
    'lastLesson', 'recentLessons', 'visitedLessons', 'activePath', 'practiceSolved', 'realSolved',
    'tutorialGuides', 'sqlTutorialResume', 'sqlTutorialDone', 'practiceDrafts', 'lastExercise', 'dbBookmarks', 'dbLast', 'missedOnly',
    'resumeTask', 'workspaceDrafts', 'readingPositions',
    'socraticDone', 'feynmanDrafts', 'certificates', 'learnerFullName', 'lifecycleStage',
    ...GUIDE_CASE_KEYS
  ];

  const draftKeys = new Set(['notes', 'practiceDrafts', 'workspaceDrafts', 'feynmanDrafts', 'tutorialGuides']);
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  // PostgreSQL jsonb can reorder object fields on a round trip.
  const canonical = value => JSON.stringify(value, (_, item) =>
    object(item) ? Object.fromEntries(Object.keys(item).sort().map(k => [k, item[k]])) : item);
  const equal = (a, b) => canonical(a) === canonical(b);

  function normalizeName(name) {
    return String(name ?? '').trim().replace(/\s+/g, ' ');
  }

  function computeInitials(name) {
    const clean = normalizeName(name);
    if (!clean) return '?';
    const parts = clean.split(' ');
    return (parts.length > 1 ? parts.slice(0, 2).map(w => w[0]).join('') : clean.slice(0, 2)).toUpperCase();
  }

  function randomHex(len = 6) {
    try {
      const bytes = new Uint8Array(Math.ceil(len / 2));
      global.crypto.getRandomValues(bytes);
      return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').slice(0, len);
    } catch {
      return Math.random().toString(16).slice(2, 2 + len).padEnd(len, '0');
    }
  }

  function monotonicIso(afterIso) {
    const afterMs = afterIso ? Date.parse(afterIso) || 0 : 0;
    return new Date(Math.max(Date.now(), afterMs + 1)).toISOString();
  }

  function safeJsonParse(raw, fallback) {
    if (raw === null || raw === undefined) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch {
      return fallback;
    }
  }

  function lsGet(key, fallback) {
    try {
      return safeJsonParse(localStorage.getItem(key), fallback);
    } catch {
      return fallback;
    }
  }

  function lsSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function emit(name, detail) {
    try {
      global.dispatchEvent(new CustomEvent(name, { detail }));
    } catch {
      try { global.dispatchEvent(new Event(name)); } catch {}
    }
  }

  function readCustomProfilesLegacy() {
    const raw = lsGet(CUSTOM_PROFILES_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && p.id && !isRetiredBuiltInId(p.id, p.isDefault) && normalizeName(p.name));
  }

  function sanitizeProfileRecord(rec) {
    if (!rec || typeof rec.id !== 'string' || !rec.id.trim()) return null;
    const cleanName = normalizeName(rec.name || rec.display_name || rec.id);
    if (!cleanName) return null;
    return {
      id: rec.id.trim(),
      name: cleanName,
      initials: computeInitials(cleanName),
      role: typeof rec.role === 'string' && rec.role.trim() ? rec.role.trim() : 'EAM Learner',
      isDefault: Boolean(rec.isDefault ?? rec.is_default ?? LEARNERS.some(d => d.id === rec.id)),
      createdAt: typeof (rec.createdAt ?? rec.created_at) === 'string' ? (rec.createdAt ?? rec.created_at) : BASELINE_TIME,
      updatedAt: typeof (rec.updatedAt ?? rec.updated_at) === 'string' ? (rec.updatedAt ?? rec.updated_at) : BASELINE_TIME,
      deletedAt: rec.deletedAt ?? rec.deleted_at ?? null
    };
  }

  function purgeRetiredBuiltInStorage() {
    const PROFILE_PREFIX = 'eam3:p:';
    const RECOVERY_PREFIX = 'eam3:recovery:';
    const NAV_CTX_PREFIX = 'eam3:navContext:';
    const SEARCH_PREFIX = 'eam3:searchState:';
    try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (key.startsWith(PROFILE_PREFIX)) {
          const pid = key.slice(PROFILE_PREFIX.length).split(':')[0];
          if (isRetiredBuiltInId(pid)) toRemove.push(key);
        } else if (key.startsWith(RECOVERY_PREFIX)) {
          const pid = key.slice(RECOVERY_PREFIX.length);
          if (isRetiredBuiltInId(pid)) toRemove.push(key);
        }
      }
      for (const key of toRemove) localStorage.removeItem(key);
    } catch {}
    try {
      const toRemove = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (!key) continue;
        if (key === ACTIVE_KEY || key === 'eam3:activeProfile') {
          const pid = sessionStorage.getItem(key) || '';
          if (pid && isRetiredBuiltInId(pid)) toRemove.push(key);
        } else if (key.startsWith(NAV_CTX_PREFIX)) {
          const pid = key.slice(NAV_CTX_PREFIX.length);
          if (pid !== 'anon' && isRetiredBuiltInId(pid)) toRemove.push(key);
        } else if (key.startsWith(SEARCH_PREFIX)) {
          const pid = key.slice(SEARCH_PREFIX.length);
          if (pid !== 'anon' && isRetiredBuiltInId(pid)) toRemove.push(key);
        }
      }
      for (const key of toRemove) sessionStorage.removeItem(key);
    } catch {}
    const q = readQueue();
    let queueDirty = false;
    for (const pid of Object.keys(q.profiles)) {
      if (isRetiredBuiltInId(pid)) {
        delete q.profiles[pid];
        queueDirty = true;
      }
    }
    if (queueDirty) writeQueue(q);
  }

  function loadRegistry() {
    const existing = lsGet(REGISTRY_KEY, null);
    if (Array.isArray(existing)) {
      const out = [];
      const seen = new Set();
      let stripped = false;
      for (const item of existing) {
        const clean = sanitizeProfileRecord(item);
        if (!clean) continue;
        if (isRetiredBuiltInId(clean.id, clean.isDefault)) {
          stripped = true;
          clearProfileLocalData(clean.id);
          continue;
        }
        if (!seen.has(clean.id)) {
          seen.add(clean.id);
          out.push(clean);
        }
      }
      if (stripped) saveRegistry(out);
      return out;
    }
    const now = new Date().toISOString();
    const list = LEARNERS.map(d => ({
      id: d.id,
      name: d.name,
      initials: d.initials,
      role: d.role,
      isDefault: true,
      createdAt: BASELINE_TIME,
      updatedAt: BASELINE_TIME,
      deletedAt: null
    }));
    const seen = new Set(list.map(p => p.id));
    for (const cp of readCustomProfilesLegacy()) {
      if (seen.has(cp.id)) continue;
      seen.add(cp.id);
      list.push({
        id: cp.id,
        name: normalizeName(cp.name),
        initials: computeInitials(cp.name),
        role: cp.role || 'EAM Learner',
        isDefault: false,
        createdAt: now,
        updatedAt: now,
        deletedAt: null
      });
    }
    lsSet(REGISTRY_KEY, list);
    return list;
  }

  function saveRegistry(list) {
    const clean = list.map(sanitizeProfileRecord).filter(Boolean);
    lsSet(REGISTRY_KEY, clean);
    // Keep legacy customProfiles mirror updated for backwards compatibility.
    const customOnly = clean
      .filter(p => !p.deletedAt && !LEARNERS.some(d => d.id === p.id))
      .map(p => ({ id: p.id, name: p.name, initials: p.initials, role: p.role, custom: true }));
    lsSet(CUSTOM_PROFILES_KEY, customOnly);
    return clean;
  }

  function getAllProfileRecords() {
    return loadRegistry();
  }

  function getProfiles() {
    return loadRegistry().filter(p => !p.deletedAt);
  }

  function readQueue() {
    const q = lsGet(SYNC_QUEUE_KEY, null);
    return {
      registry: Boolean(q?.registry),
      profiles: object(q?.profiles) ? { ...q.profiles } : {},
      lastSyncAt: typeof q?.lastSyncAt === 'string' ? q.lastSyncAt : '',
      lastError: typeof q?.lastError === 'string' ? q.lastError : ''
    };
  }

  function writeQueue(q) {
    lsSet(SYNC_QUEUE_KEY, q);
  }

  function hasPendingQueue(q = readQueue()) {
    return Boolean(q.registry || Object.keys(q.profiles).length);
  }

  function storageKey(profileId, key) {
    return `eam3:p:${profileId}:${key}`;
  }

  function listKeysForProfile(profileId) {
    const keys = new Set(PROFILE_KEYS);
    const prefix = `eam3:p:${profileId}:`;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(prefix)) continue;
        const sub = k.slice(prefix.length);
        if (sub.startsWith('guide:')) keys.add(sub);
      }
    } catch {}
    return [...keys];
  }

  function clearProfileLocalData(profileId) {
    if (!profileId) return;
    const prefix = `eam3:p:${profileId}:`;
    const toRemove = [`eam3:recovery:${profileId}`];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) toRemove.push(k);
      }
      for (const k of toRemove) localStorage.removeItem(k);
    } catch {}
  }

  function validProfileId(id) {
    return getProfiles().some(p => p.id === id) ? id : '';
  }

  function getActiveProfileId() {
    try {
      try { localStorage.removeItem('eam3:activeProfile'); } catch {}
      return validProfileId(sessionStorage.getItem(ACTIVE_KEY) || '');
    } catch {
      return '';
    }
  }

  function setActiveProfileId(id) {
    try {
      try { localStorage.removeItem('eam3:activeProfile'); } catch {}
      if (validProfileId(id)) sessionStorage.setItem(ACTIVE_KEY, id);
      else sessionStorage.removeItem(ACTIVE_KEY);
    } catch {}
  }

  function getActiveProfile() {
    const id = getActiveProfileId();
    return getProfiles().find(p => p.id === id) || null;
  }

  function createProfile(rawName) {
    const clean = normalizeName(rawName);
    if (!clean) return null;
    const reg = loadRegistry();
    const slugBase = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'learner';
    let id = `u-${slugBase.slice(0, 18)}-${randomHex(6)}`;
    while (reg.some(p => p.id === id)) {
      id = `u-${slugBase.slice(0, 18)}-${randomHex(6)}`;
    }
    const now = new Date().toISOString();
    const profile = {
      id,
      name: clean,
      initials: computeInitials(clean),
      role: 'EAM Learner',
      isDefault: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null
    };
    saveRegistry([...reg, profile]);
    markRegistryDirty(id, false);
    emit('academyProfilesChanged', { action: 'create', profile });
    scheduleSync(id, true);
    return profile;
  }

  function createOrFindProfile(rawName) {
    const clean = normalizeName(rawName);
    if (!clean) return null;
    const existing = getProfiles().find(p => p.name.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    return createProfile(clean);
  }

  function renameProfile(id, rawName) {
    const clean = normalizeName(rawName);
    if (!id || !clean) return null;
    const reg = loadRegistry();
    const idx = reg.findIndex(p => p.id === id && !p.deletedAt);
    if (idx < 0) return null;
    const prev = reg[idx];
    const updated = {
      ...prev,
      name: clean,
      initials: computeInitials(clean),
      updatedAt: monotonicIso(prev.updatedAt)
    };
    reg[idx] = updated;
    saveRegistry(reg);
    markRegistryDirty(id, false);
    emit('academyProfilesChanged', { action: 'rename', profile: updated });
    if (getActiveProfileId() === id) emit('academyProfileUpdated', { profileId: id, renamed: true });
    scheduleSync(id, true);
    return updated;
  }

  function deleteProfile(id) {
    if (!id) return false;
    const reg = loadRegistry();
    const idx = reg.findIndex(p => p.id === id && !p.deletedAt);
    if (idx < 0) return false;
    const wasActive = getActiveProfileId() === id;
    const prev = reg[idx];
    const deletedAt = monotonicIso(prev.updatedAt);
    reg[idx] = { ...prev, deletedAt, updatedAt: deletedAt };
    saveRegistry(reg);
    clearProfileLocalData(id);
    if (wasActive) setActiveProfileId('');
    const q = readQueue();
    q.registry = true;
    q.profiles[id] = { dirty: true, deleted: true, deletedAt, queuedAt: deletedAt };
    q.lastError = '';
    writeQueue(q);
    emit('academyProfilesChanged', { action: 'delete', id, wasActive });
    if (wasActive) emit('academyActiveProfileDeleted', { id, name: prev.name });
    scheduleSync(id, true);
    return true;
  }

  function readFor(profileId, key, fallback) {
    if (!profileId || isRetiredBuiltInId(profileId)) return fallback;
    try {
      const raw = localStorage.getItem(storageKey(profileId, key));
      return raw === null ? fallback : (JSON.parse(raw) ?? fallback);
    } catch {
      return fallback;
    }
  }

  function markProfileDirty(profileId) {
    if (!profileId) return;
    const q = readQueue();
    const existing = q.profiles[profileId];
    if (existing?.deleted) return;
    q.profiles[profileId] = { dirty: true, queuedAt: new Date().toISOString() };
    q.lastError = '';
    writeQueue(q);
  }

  function markRegistryDirty(profileId, deleted) {
    const q = readQueue();
    q.registry = true;
    if (profileId) {
      q.profiles[profileId] = deleted
        ? { dirty: true, deleted: true, deletedAt: new Date().toISOString(), queuedAt: new Date().toISOString() }
        : { dirty: true, queuedAt: new Date().toISOString() };
    }
    q.lastError = '';
    writeQueue(q);
  }

  function writeFor(profileId, key, val) {
    if (!profileId || isRetiredBuiltInId(profileId)) return;
    try {
      localStorage.setItem(storageKey(profileId, key), JSON.stringify(val));
      localStorage.setItem(storageKey(profileId, '_updatedAt'), new Date().toISOString());
    } catch {
      setRuntimeError('Device storage unavailable');
      return;
    }
    if (key !== 'syncBase' && key !== 'syncConflicts') {
      markProfileDirty(profileId);
      scheduleSync(profileId);
    }
  }

  function exportProfileSnapshot(profileId) {
    const state = {};
    for (const k of listKeysForProfile(profileId)) {
      const v = readFor(profileId, k, undefined);
      if (v !== undefined) state[k] = v;
    }
    let updatedAt = '';
    try { updatedAt = localStorage.getItem(storageKey(profileId, '_updatedAt')) || ''; } catch {}
    return { profile_id: profileId, state, updated_at: updatedAt || new Date().toISOString() };
  }

  function importProfileSnapshot(profileId, state, updatedAt) {
    if (!profileId || isRetiredBuiltInId(profileId) || !state || typeof state !== 'object') return;
    const keys = new Set([...listKeysForProfile(profileId), ...Object.keys(state).filter(k => PROFILE_KEYS.includes(k) || k.startsWith('guide:'))]);
    for (const k of keys) {
      if (k in state) {
        try { localStorage.setItem(storageKey(profileId, k), JSON.stringify(state[k])); } catch {}
      }
    }
    if (updatedAt) {
      try { localStorage.setItem(storageKey(profileId, '_updatedAt'), updatedAt); } catch {}
    }
  }

  function hasMeaningfulProgress(state) {
    if (!object(state)) return false;
    for (const [k, v] of Object.entries(state)) {
      if (Array.isArray(v) && v.length > 0) return true;
      if (object(v) && Object.keys(v).length > 0) return true;
      if (typeof v === 'string' && v.trim() !== '' && k !== 'activePath') return true;
      if (typeof v === 'number' && v > 0) return true;
      if (typeof v === 'boolean' && v === true) return true;
    }
    return false;
  }

  function getProfileUsageSummary(profileId) {
    const done = readFor(profileId, 'done', []);
    const quiz = readFor(profileId, 'quiz', {});
    const solved = readFor(profileId, 'practiceSolved', []);
    const realSolved = readFor(profileId, 'realSolved', []);
    const notes = readFor(profileId, 'notes', {});
    const marks = readFor(profileId, 'marks', []);
    const dbBookmarks = readFor(profileId, 'dbBookmarks', []);
    const sqlTutorialDone = readFor(profileId, 'sqlTutorialDone', []);
    const tutorialGuides = readFor(profileId, 'tutorialGuides', {});
    const practiceDrafts = readFor(profileId, 'practiceDrafts', {});
    const workspaceDrafts = readFor(profileId, 'workspaceDrafts', {});
    const feynmanDrafts = readFor(profileId, 'feynmanDrafts', {});
    const certificates = readFor(profileId, 'certificates', []);
    const readingPositions = readFor(profileId, 'readingPositions', {});

    const guidesPassed = Object.values(object(tutorialGuides) ? tutorialGuides : {}).filter(g => g?.passed === true).length;
    const guideDrafts = Object.values(object(tutorialGuides) ? tutorialGuides : {}).filter(g => typeof g?.draft === 'string' && g.draft.trim()).length;
    const notesCount = Object.values(object(notes) ? notes : {}).filter(v => typeof v === 'string' && v.trim()).length;
    const draftsCount = guideDrafts
      + Object.values(object(practiceDrafts) ? practiceDrafts : {}).filter(v => typeof v === 'string' && v.trim()).length
      + Object.values(object(workspaceDrafts) ? workspaceDrafts : {}).filter(v => typeof v === 'string' && v.trim()).length
      + Object.values(object(feynmanDrafts) ? feynmanDrafts : {}).filter(v => typeof v === 'string' && v.trim()).length;

    const summary = {
      lessonsDone: Array.isArray(done) ? done.length : 0,
      sqlChaptersDone: Array.isArray(sqlTutorialDone) ? sqlTutorialDone.length : 0,
      sqlGuidesAndProjectsPassed: guidesPassed,
      exercisesSolved: (Array.isArray(solved) ? solved.length : 0) + (Array.isArray(realSolved) ? realSolved.length : 0),
      quizzesAnswered: Object.keys(object(quiz) ? quiz : {}).length,
      notesCount,
      bookmarksCount: (Array.isArray(marks) ? marks.length : 0) + (Array.isArray(dbBookmarks) ? dbBookmarks.length : 0),
      draftsCount,
      readingPositionsCount: Object.keys(object(readingPositions) ? readingPositions : {}).length,
      certificatesCount: Array.isArray(certificates) ? certificates.length : 0
    };
    summary.hasAnyProgress = Object.values(summary).some(n => typeof n === 'number' && n > 0)
      || Boolean(readFor(profileId, 'resumeTask', null))
      || Boolean(readFor(profileId, 'lastLesson', ''));
    return summary;
  }

  function getProfileSummary(profileId, totalLessons) {
    const done = readFor(profileId, 'done', []);
    const act = new Set(readFor(profileId, 'activity', []));
    const quiz = readFor(profileId, 'quiz', {});
    const solved = readFor(profileId, 'practiceSolved', []);
    const realSolved = readFor(profileId, 'realSolved', []);
    const lastId = readFor(profileId, 'lastLesson', '');
    const d = new Date();
    const dayStr = dt => [dt.getFullYear(), String(dt.getMonth() + 1).padStart(2, '0'), String(dt.getDate()).padStart(2, '0')].join('-');
    if (!act.has(dayStr(d))) d.setDate(d.getDate() - 1);
    let streak = 0;
    while (act.has(dayStr(d))) { streak++; d.setDate(d.getDate() - 1); }
    const count = Array.isArray(done) ? done.length : 0;
    const pct = totalLessons ? Math.round((count / totalLessons) * 100) : 0;
    const quizCorrect = Object.values(quiz || {}).filter(v => v === true).length;
    return {
      completed: count,
      pct,
      streak,
      quizCorrect,
      solvedCount: Array.isArray(solved) ? solved.length : 0,
      realSolvedCount: Array.isArray(realSolved) ? realSolved.length : 0,
      lastLessonId: typeof lastId === 'string' ? lastId : '',
    };
  }

  // ── Supabase Config & Auth Session Management ─────────────────────────────

  function normalizeUrl(url) {
    return String(url ?? '').trim().replace(/\/+$/, '');
  }

  function getSupabaseConfig() {
    if (global.EAM_SUPABASE && global.EAM_SUPABASE.url && (global.EAM_SUPABASE.anonKey || global.EAM_SUPABASE.publishableKey)) {
      return {
        url: normalizeUrl(global.EAM_SUPABASE.url),
        anonKey: String(global.EAM_SUPABASE.anonKey || global.EAM_SUPABASE.publishableKey).trim()
      };
    }
    const urlMeta = document.querySelector('meta[name="supabase-url"]')?.content?.trim();
    const keyMeta = document.querySelector('meta[name="supabase-anon-key"]')?.content?.trim();
    if (urlMeta && keyMeta) return { url: normalizeUrl(urlMeta), anonKey: keyMeta };
    return null;
  }

  function getAuthSession() {
    const cfg = getSupabaseConfig();
    if (!cfg) return null;
    const stored = lsGet(SUPABASE_AUTH_KEY, null);
    if (typeof stored?.access_token !== 'string' || !stored.access_token.trim() || !stored.user?.id) return null;
    if (stored.url && normalizeUrl(stored.url) !== cfg.url) return null;
    return stored;
  }

  function isAccessTokenCurrent(session) {
    return Boolean(session?.access_token && (!session.expires_at || Date.now() < session.expires_at));
  }

  function getSyncSession() {
    const session = getAuthSession();
    return session && (isAccessTokenCurrent(session) || session.refresh_token) ? session : null;
  }

  function sessionMatches(session) {
    const current = getAuthSession();
    return Boolean(current && current.user.id === session.user.id && current.access_token === session.access_token);
  }

  function saveAuthSession(cfg, data) {
    if (!data?.access_token || !data?.user?.id) return null;
    const expiresAt = typeof data.expires_at === 'number'
      ? (data.expires_at < 1e12 ? data.expires_at * 1000 : data.expires_at)
      : Date.now() + ((Number(data.expires_in) || 3600) * 1000);
    const session = {
      url: cfg.url,
      access_token: data.access_token,
      refresh_token: data.refresh_token || '',
      expires_at: expiresAt,
      user: {
        id: data.user.id,
        email: data.user.email || ''
      }
    };
    lsSet(SUPABASE_AUTH_KEY, session);
    return session;
  }

  function clearAuthSession() {
    try { localStorage.removeItem(SUPABASE_AUTH_KEY); } catch {}
  }

  async function ensureFreshSession(cfg) {
    const session = getSyncSession();
    if (!cfg || !session) return null;
    if (!session.refresh_token || (session.expires_at && Date.now() < session.expires_at - 45000)) return session;
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: cfg.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    });
    if (!res.ok) {
      if (!sessionMatches(session)) return null;
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        clearAuthSession();
        emit('academyAuthChanged', { user: null });
      }
      throw Error('Session expired · sign in again');
    }
    const data = await res.json();
    // A response from an old session must not sign the device in again after sign-out.
    if (!sessionMatches(session)) return null;
    const updated = saveAuthSession(cfg, data);
    if (!updated) throw Error('Invalid session response');
    emit('academyAuthChanged', { user: updated.user });
    return updated;
  }

  async function signUpWithPassword(email, password) {
    const cfg = getSupabaseConfig();
    if (!cfg) throw Error('Configure Supabase URL and key first.');
    const res = await fetch(`${cfg.url}/auth/v1/signup`, {
      method: 'POST',
      headers: { apikey: cfg.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: String(email || '').trim(), password: String(password || '') })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(data.msg || data.error_description || data.message || 'Sign-up failed');
    if (!data.access_token) {
      return { needsConfirmation: true, email: data.user?.email || email };
    }
    const session = saveAuthSession(cfg, data);
    emit('academyAuthChanged', { user: session.user });
    emitStatus();
    await flushSyncQueue({ reason: 'signup' });
    return { session, user: session.user };
  }

  async function signInWithPassword(email, password) {
    const cfg = getSupabaseConfig();
    if (!cfg) throw Error('Configure Supabase URL and key first.');
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: cfg.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: String(email || '').trim(), password: String(password || '') })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(data.msg || data.error_description || data.message || 'Sign-in failed');
    const session = saveAuthSession(cfg, data);
    if (!session) throw Error('Authentication failed');
    const q = readQueue();
    q.lastError = '';
    writeQueue(q);
    emit('academyAuthChanged', { user: session.user });
    emitStatus();
    await flushSyncQueue({ reason: 'signin' });
    return { session, user: session.user };
  }

  async function signOutSupabase() {
    const cfg = getSupabaseConfig();
    const session = getAuthSession();
    if (cfg && session?.access_token) {
      fetch(`${cfg.url}/auth/v1/logout`, {
        method: 'POST',
        headers: { apikey: cfg.anonKey, Authorization: `Bearer ${session.access_token}` }
      }).catch(() => {});
    }
    clearAuthSession();
    const q = readQueue();
    q.lastError = '';
    writeQueue(q);
    emit('academyAuthChanged', { user: null });
    emitStatus();
  }

  // ── 3-Way Merge Engine ────────────────────────────────────────────────────

  const emptyValue = v => v === undefined || v === null || v === '';

  function mergeGuideEntry(b, l, r, conflicts, id) {
    if (equal(l, r) || equal(b, r)) return l;
    if (equal(b, l)) return r;
    if (!object(l) || !object(r)) {
      conflicts.push({ key: 'tutorialGuides', id, local: l ?? null, remote: r ?? null });
      return l;
    }
    const merged = { ...r, ...l };
    const fields = [...new Set([...Object.keys(b || {}), ...Object.keys(l), ...Object.keys(r)])];
    let hasTextConflict = false;
    for (const f of fields) {
      const bv = b?.[f], lv = l[f], rv = r[f];
      if (equal(lv, rv) || equal(bv, rv)) {
        if (lv === undefined) delete merged[f];
        else merged[f] = lv;
      } else if (equal(bv, lv)) {
        if (rv === undefined) delete merged[f];
        else merged[f] = rv;
      } else if (f === 'opened') {
        merged.opened = Boolean(lv || rv);
      } else if (f === 'passed' || f === 'rubricVersion') {
        const lVer = Number(l.rubricVersion || 0), rVer = Number(r.rubricVersion || 0);
        if (l.passed === true && r.passed === true) {
          merged.passed = true;
          if (Math.max(lVer, rVer) > 0) merged.rubricVersion = Math.max(lVer, rVer);
        } else if (r.passed === true && rVer >= lVer) {
          merged.passed = true;
          if (rVer > 0) merged.rubricVersion = rVer;
        } else if (l.passed === true) {
          merged.passed = true;
          if (lVer > 0) merged.rubricVersion = lVer;
        }
      } else if (f === 'draft' || f === 'prediction') {
        hasTextConflict = true;
        merged[f] = lv;
      } else {
        merged[f] = lv !== undefined ? lv : rv;
      }
    }
    if (hasTextConflict) {
      const conflict = { key: 'tutorialGuides', id, local: l, remote: r };
      if (!conflicts.some(c => equal(c, conflict))) conflicts.push(conflict);
    }
    return merged;
  }

  function mergeState(base, local, remote, conflicts) {
    function merge(key, id, b, l, r) {
      if (b === undefined && emptyValue(l) && !emptyValue(r)) return r;
      if (equal(l, r) || equal(b, r)) return l;
      if (equal(b, l)) return r;
      if (id === null && object(l) && object(r)) {
        const entries = [...new Set([...Object.keys(l), ...Object.keys(r)])].map(field =>
          [field, merge(key, field, b?.[field], l[field], r[field])]);
        return Object.fromEntries(entries.filter(([, value]) => value !== undefined));
      }
      if (key === 'tutorialGuides' && id !== null && object(l) && object(r)) {
        return mergeGuideEntry(b, l, r, conflicts, id);
      }
      if (Array.isArray(l) && Array.isArray(r)) {
        const rows = [...l, ...r].filter(x => !b?.some?.(y => equal(x, y)) ||
          (l.some(y => equal(x, y)) && r.some(y => equal(x, y))));
        return [...new Map(rows.map(x => [canonical(x), x])).values()];
      }
      if (draftKeys.has(key) && id !== null) {
        const conflict = { key, id, local: l ?? null, remote: r ?? null };
        if (!conflicts.some(c => equal(c, conflict))) conflicts.push(conflict);
      }
      return l;
    }
    const allKeys = [...new Set([...PROFILE_KEYS, ...Object.keys(local || {}), ...Object.keys(remote || {})])]
      .filter(k => PROFILE_KEYS.includes(k) || k.startsWith('guide:'));
    const state = {};
    for (const key of allKeys) {
      const value = merge(key, null, base?.[key], local?.[key], remote?.[key]);
      if (value !== undefined) state[key] = value;
    }
    return state;
  }

  // ── Durable Sync Engine (account_profiles + learner_profiles) ─────────────

  let syncTimer = 0;
  let inFlightCount = 0;
  let activeSyncPromise = null;
  let runtimeError = '';

  function formatSyncTime(iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
    } catch {
      return String(iso).slice(11, 16);
    }
  }

  function getSyncDetails() {
    const cfg = getSupabaseConfig();
    const session = getSyncSession();
    const q = readQueue();
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const pending = hasPendingQueue(q);
    const activeId = getActiveProfileId();
    const conflicts = activeId ? readFor(activeId, 'syncConflicts', []) : [];
    const err = runtimeError || q.lastError;
    let label = 'Saved on this device';
    let state = 'disconnected';
    let canRetry = false;

    if (!session) {
      label = 'Saved on this device';
      state = 'disconnected';
    } else if (inFlightCount > 0) {
      label = 'Syncing…';
      state = 'syncing';
    } else if (offline && pending) {
      label = 'Offline · changes pending';
      state = 'offline-pending';
    } else if (offline) {
      label = q.lastSyncAt ? `Offline · synced ${formatSyncTime(q.lastSyncAt)}` : 'Offline · up to date';
      state = 'offline';
    } else if (err) {
      label = 'Needs attention · Retry';
      state = 'error';
      canRetry = true;
    } else if (pending) {
      label = 'Syncing…';
      state = 'pending';
    } else if (q.lastSyncAt) {
      label = `Synced · ${formatSyncTime(q.lastSyncAt)}`;
      state = 'synced';
    } else {
      label = 'Synced · Ready';
      state = 'synced';
    }

    return {
      state,
      label,
      canRetry,
      configured: Boolean(cfg),
      autoSync: Boolean(session),
      signedIn: Boolean(cfg && session),
      email: session?.user?.email || '',
      userId: session?.user?.id || '',
      pending,
      lastError: session ? err : '',
      lastSyncAt: q.lastSyncAt,
      conflictCount: Array.isArray(conflicts) ? conflicts.length : 0
    };
  }

  function emitStatus() {
    emit('academySyncStatus', getSyncDetails());
  }

  function setRuntimeError(msg) {
    runtimeError = String(msg || '');
    const q = readQueue();
    q.lastError = runtimeError;
    writeQueue(q);
    emitStatus();
  }

  function scheduleSync(_profileId, fast = false) {
    emitStatus();
    clearTimeout(syncTimer);
    if (!getSyncSession() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    syncTimer = setTimeout(() => { flushSyncQueue({ reason: 'debounced' }); }, fast ? 50 : 400);
  }

  function resolveSyncTarget(cfg, session) {
    return {
      url: cfg.url,
      anonKey: cfg.anonKey,
      session,
      profilesTable: 'account_profiles',
      progressTable: 'learner_profiles',
      scopeCol: 'owner_id',
      scopeVal: session.user.id,
      ownerKey: session.user.id
    };
  }

  async function apiFetch(target, path, options = {}) {
    if (!sessionMatches(target.session) || !isAccessTokenCurrent(target.session)) {
      throw Error('Session expired · sign in again');
    }
    const headers = {
      apikey: target.anonKey,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(options.headers || {}),
      Authorization: `Bearer ${target.session.access_token}`
    };
    const res = await fetch(`${target.url}${path}`, {
      ...options,
      headers,
      cache: 'no-store'
    });
    if (!sessionMatches(target.session)) throw Error('Session changed');
    return res;
  }

  function rowToLocalProfile(row) {
    return sanitizeProfileRecord({
      id: row.profile_id,
      name: row.display_name,
      initials: row.initials,
      role: row.role,
      isDefault: row.is_default,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at
    });
  }

  async function upsertAccountProfile(target, rec, existingRemote) {
    const payload = {
      [target.scopeCol]: target.scopeVal,
      profile_id: rec.id,
      display_name: rec.name,
      initials: rec.initials,
      role: rec.role || 'EAM Learner',
      is_default: Boolean(rec.isDefault),
      created_at: rec.createdAt || new Date().toISOString(),
      updated_at: rec.updatedAt || new Date().toISOString(),
      deleted_at: rec.deletedAt || null
    };
    const filter = `?${target.scopeCol}=eq.${encodeURIComponent(target.scopeVal)}&profile_id=eq.${encodeURIComponent(rec.id)}`;
    if (!existingRemote) {
      const res = await apiFetch(target, `/rest/v1/${target.profilesTable}`, {
        method: 'POST',
        headers: { Prefer: 'return=representation,resolution=merge-duplicates' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw Error(`Profile sync write failed (${res.status})`);
      const rows = await res.json();
      return rows[0] || payload;
    }
    const res = await apiFetch(target, `/rest/v1/${target.profilesTable}${filter}`, {
      method: 'PATCH',
      body: JSON.stringify({
        display_name: payload.display_name,
        initials: payload.initials,
        updated_at: payload.updated_at,
        deleted_at: payload.deleted_at
      })
    });
    if (!res.ok) throw Error(`Profile sync update failed (${res.status})`);
    const rows = await res.json();
    return rows[0] || payload;
  }

  async function syncRegistryWithCloud(target, remoteRows) {
    const remoteMap = new Map(remoteRows.map(r => [r.profile_id, r]));
    const localList = loadRegistry();
    const localMap = new Map(localList.map(p => [p.id, p]));
    const migratedOwners = lsGet(MIGRATED_OWNERS_KEY, {});
    const isFirstOwnerSync = !migratedOwners[target.ownerKey];
    const remoteHasAny = remoteRows.length > 0;
    const prevActiveId = getActiveProfileId();
    const q = readQueue();

    const allIds = [...new Set([...localList.map(p => p.id), ...remoteRows.map(r => r.profile_id)])];
    const nextList = [];
    let registryChanged = false;
    let activeDeleted = null;

    for (const pid of allIds) {
      const local = localMap.get(pid);
      const remote = remoteMap.get(pid);

      if (isRetiredBuiltInId(pid, remote?.is_default ?? local?.isDefault)) {
        if (local) registryChanged = true;
        clearProfileLocalData(pid);
        delete q.profiles[pid];
        if (prevActiveId === pid) setActiveProfileId('');
        continue;
      }

      // Tombstone reconciliation: remote deletion always prevents stale resurrection.
      if (remote?.deleted_at) {
        const mergedTomb = {
          ...(local || rowToLocalProfile(remote)),
          name: remote.display_name || local?.name || pid,
          initials: remote.initials || local?.initials || computeInitials(pid),
          deletedAt: remote.deleted_at,
          updatedAt: remote.updated_at || remote.deleted_at
        };
        if (!local || !local.deletedAt) registryChanged = true;
        clearProfileLocalData(pid);
        delete q.profiles[pid];
        if (prevActiveId === pid) activeDeleted = mergedTomb;
        nextList.push(mergedTomb);
        continue;
      }

      if (local?.deletedAt) {
        await upsertAccountProfile(target, local, remote);
        nextList.push(local);
        continue;
      }

      if (remote && !local) {
        nextList.push(rowToLocalProfile(remote));
        registryChanged = true;
        continue;
      }

      if (local && !remote) {
        const snap = exportProfileSnapshot(pid).state;
        const shouldPush = !remoteHasAny || !local.isDefault || hasMeaningfulProgress(snap) || local.updatedAt !== BASELINE_TIME;
        if (shouldPush) {
          const uploaded = await upsertAccountProfile(target, local, null);
          remoteMap.set(pid, uploaded);
        }
        nextList.push(local);
        continue;
      }

      // Both exist and neither is deleted: compare updatedAt timestamps.
      const lTime = Date.parse(local.updatedAt || 0) || 0;
      const rTime = Date.parse(remote.updated_at || 0) || 0;
      if (lTime > rTime && (local.name !== remote.display_name || local.updatedAt !== remote.updated_at)) {
        const uploaded = await upsertAccountProfile(target, local, remote);
        remoteMap.set(pid, uploaded);
        nextList.push(local);
      } else if (rTime > lTime && local.name !== remote.display_name) {
        nextList.push(rowToLocalProfile(remote));
        registryChanged = true;
      } else if (rTime > lTime) {
        nextList.push({ ...local, updatedAt: remote.updated_at });
      } else {
        nextList.push(local);
      }
    }

    writeQueue(q);
    saveRegistry(nextList);

    if (activeDeleted) {
      setActiveProfileId('');
      emit('academyActiveProfileDeleted', { id: activeDeleted.id, name: activeDeleted.name });
    }
    if (registryChanged) {
      emit('academyProfilesChanged', { action: 'sync' });
    }
    return { registry: nextList, isFirstOwnerSync, remoteMap };
  }

  async function syncSingleProfileProgress(id, target, initialRemote, registryRec, onHydrated) {
    const baseFilter = `?${target.scopeCol}=eq.${encodeURIComponent(target.scopeVal)}&profile_id=eq.${encodeURIComponent(id)}`;
    const saveKey = (key, value) => lsSet(storageKey(id, key), value);

    // Tombstoned profile: delete cloud state cleanly and clear local remnants.
    if (registryRec?.deletedAt) {
      if (initialRemote && (!initialRemote.deleted_at || Object.keys(initialRemote.state || {}).length > 0)) {
        const res = await apiFetch(target, `/rest/v1/${target.progressTable}${baseFilter}`, {
          method: 'PATCH',
          body: JSON.stringify({
            state: {},
            deleted_at: registryRec.deletedAt,
            updated_at: registryRec.deletedAt
          })
        });
        if (!res.ok) throw Error(`Failed deleting cloud progress (${res.status})`);
      }
      clearProfileLocalData(id);
      const q = readQueue();
      delete q.profiles[id];
      writeQueue(q);
      return false;
    }

    let cachedRemote = initialRemote;
    for (let attempt = 0; attempt < 4; attempt++) {
      let remote = cachedRemote;
      if (attempt > 0) {
        const res = await apiFetch(target, `/rest/v1/${target.progressTable}${baseFilter}&select=profile_id,state,updated_at,deleted_at`);
        if (!res.ok) throw Error(`Read failed (${res.status})`);
        remote = (await res.json())[0] || null;
      }
      if (remote?.deleted_at) {
        // Server marked this profile deleted mid-sync -> obey tombstone!
        clearProfileLocalData(id);
        const reg = loadRegistry().map(p => p.id === id ? { ...p, deletedAt: remote.deleted_at, updatedAt: remote.deleted_at } : p);
        saveRegistry(reg);
        const q = readQueue();
        delete q.profiles[id];
        writeQueue(q);
        if (getActiveProfileId() === id) {
          setActiveProfileId('');
          emit('academyActiveProfileDeleted', { id, name: registryRec?.name || id });
        }
        emit('academyProfilesChanged', { action: 'sync' });
        return true;
      }

      const localSnap = exportProfileSnapshot(id);
      const local = localSnap.state;
      const q = readQueue();
      const isDirty = Boolean(q.profiles[id]?.dirty);
      const syncBase = readFor(id, 'syncBase', undefined);
      const hasLocal = hasMeaningfulProgress(local);

      // Fresh/empty device: never overwrite existing cloud state with an empty local snapshot,
      // and don't create an empty cloud row unless this profile actually has progress or dirty edits.
      if (!remote && !hasLocal && !isDirty) {
        return false;
      }

      const conflicts = readFor(id, 'syncConflicts', []);
      const base = syncBase || {};
      const merged = remote ? mergeState(base, local, remote.state || {}, conflicts) : local;
      saveKey('syncConflicts', conflicts);

      if (!remote || !equal(merged, remote.state || {})) {
        const timestamp = monotonicIso(remote?.updated_at);
        const endpoint = remote
          ? `/rest/v1/${target.progressTable}${baseFilter}&updated_at=eq.${encodeURIComponent(remote.updated_at)}`
          : `/rest/v1/${target.progressTable}`;
        const res = await apiFetch(target, endpoint, {
          method: remote ? 'PATCH' : 'POST',
          headers: remote ? {} : { Prefer: 'return=representation,resolution=merge-duplicates' },
          body: JSON.stringify({
            [target.scopeCol]: target.scopeVal,
            profile_id: id,
            state: merged,
            updated_at: timestamp,
            deleted_at: null
          })
        });
        if (res.status === 409) { cachedRemote = null; continue; }
        if (!res.ok) throw Error(`Write failed (${res.status})`);
        const updatedRows = await res.json();
        if (!updatedRows.length) { cachedRemote = null; continue; }
      }

      const latest = exportProfileSnapshot(id).state;
      const next = mergeState(local, latest, merged, conflicts);
      saveKey('syncConflicts', conflicts);
      let activeHydrated = false;
      const allKeys = [...new Set([...listKeysForProfile(id), ...Object.keys(next)])];
      for (const key of allKeys) {
        if (equal(latest[key], next[key])) continue;
        if (next[key] === undefined) {
          try { localStorage.removeItem(storageKey(id, key)); } catch {}
        } else {
          saveKey(key, next[key]);
        }
        activeHydrated = true;
      }
      saveKey('syncBase', merged);
      // Clear dirty flag ONLY if no newer edit occurred while syncing.
      const qAfter = readQueue();
      if (equal(latest, next) || equal(latest, local)) {
        delete qAfter.profiles[id];
        writeQueue(qAfter);
      } else {
        qAfter.profiles[id] = { dirty: true, queuedAt: new Date().toISOString() };
        writeQueue(qAfter);
      }

      if (getActiveProfileId() === id && (activeHydrated || !equal(latest, next))) {
        if (onHydrated) onHydrated();
        else emit('academyProfileUpdated', { profileId: id });
      }
      return true;
    }
    throw Error('Concurrent edits retry limit reached');
  }

  async function runFullSync(ownerId, onHydrated) {
    const cfg = getSupabaseConfig();
    if (!cfg || getSyncSession()?.user.id !== ownerId ||
        (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      emitStatus();
      return false;
    }

    inFlightCount++;
    runtimeError = '';
    emitStatus();

    try {
      const session = await ensureFreshSession(cfg);
      if (!session || session.user.id !== ownerId || !sessionMatches(session) || !isAccessTokenCurrent(session)) return false;
      const target = resolveSyncTarget(cfg, session);
      const prevOwner = lsGet(LAST_SYNC_OWNER_KEY, '');
      if (prevOwner && prevOwner !== target.ownerKey) {
        // Clear previous scope's cached merge baselines before reconciling another scope.
        for (const rec of loadRegistry()) {
          try {
            localStorage.removeItem(storageKey(rec.id, 'syncBase'));
            localStorage.removeItem(storageKey(rec.id, 'syncConflicts'));
          } catch {}
        }
        const qReset = readQueue();
        qReset.lastSyncAt = '';
        writeQueue(qReset);
      }
      lsSet(LAST_SYNC_OWNER_KEY, target.ownerKey);

      const scopeFilter = `${target.scopeCol}=eq.${encodeURIComponent(target.scopeVal)}`;
      // 1. Fetch remote profile list + learner progress snapshots in parallel.
      const [accRes, progRes] = await Promise.all([
        apiFetch(target, `/rest/v1/${target.profilesTable}?${scopeFilter}&select=profile_id,display_name,initials,role,is_default,created_at,updated_at,deleted_at`),
        apiFetch(target, `/rest/v1/${target.progressTable}?${scopeFilter}&select=profile_id,state,updated_at,deleted_at`)
      ]);
      if (!accRes.ok) throw Error(`Profiles read failed (${accRes.status})`);
      if (!progRes.ok) throw Error(`Progress read failed (${progRes.status})`);
      const remoteAcc = await accRes.json();
      const remoteProg = await progRes.json();
      const progMap = new Map(remoteProg.map(r => [r.profile_id, r]));

      // 2. Reconcile profile registry (creates, renames, non-resurrection tombstones).
      const { registry } = await syncRegistryWithCloud(target, remoteAcc);

      // 3. Reconcile progress for ALL queued / dirty profiles AND all active cloud profiles.
      const qInit = readQueue();
      const pids = [...new Set([...registry.map(r => r.id), ...Object.keys(qInit.profiles)])]
        .filter(pid => !isRetiredBuiltInId(pid));
      const regById = new Map(registry.map(r => [r.id, r]));
      const activeId = getActiveProfileId();

      for (const pid of pids) {
        await syncSingleProfileProgress(pid, target, progMap.get(pid) || null, regById.get(pid), pid === activeId ? onHydrated : null);
      }

      // 4. Mark owner migration complete + clear registry queue cleanly.
      const owners = lsGet(MIGRATED_OWNERS_KEY, {});
      owners[target.ownerKey] = true;
      lsSet(MIGRATED_OWNERS_KEY, owners);

      const qFinal = readQueue();
      qFinal.registry = false;
      qFinal.lastError = '';
      qFinal.lastSyncAt = new Date().toISOString();
      writeQueue(qFinal);
      runtimeError = '';
      return true;
    } catch (err) {
      runtimeError = err?.message || 'Sync interrupted';
      const qErr = readQueue();
      qErr.lastError = runtimeError;
      writeQueue(qErr);
      return false;
    } finally {
      inFlightCount = Math.max(0, inFlightCount - 1);
      emitStatus();
      // If edits arrived while a sync was in flight, schedule the follow-up flush.
      const qAfter = readQueue();
      if (getSyncSession() && hasPendingQueue(qAfter) && !qAfter.lastError &&
          !(typeof navigator !== 'undefined' && navigator.onLine === false)) {
        clearTimeout(syncTimer);
        syncTimer = setTimeout(() => { flushSyncQueue({ reason: 'trailing' }); }, 250);
      }
    }
  }

  function flushSyncQueue(_opts = {}, onHydrated) {
    const session = getSyncSession();
    if (!session) {
      emitStatus();
      return Promise.resolve(false);
    }
    const lockId = session.user.id;
    const exec = () => {
      const work = () => runFullSync(lockId, onHydrated);
      return global.navigator?.locks
        ? navigator.locks.request(`academy-sync-${lockId}`, work)
        : work();
    };
    const next = (activeSyncPromise || Promise.resolve()).then(exec, exec);
    activeSyncPromise = next;
    const clearActive = () => { if (activeSyncPromise === next) activeSyncPromise = null; };
    next.then(clearActive, clearActive);
    return next;
  }

  function pullFromSupabase(_id, onHydrated) {
    return flushSyncQueue({ reason: 'pull' }, onHydrated);
  }

  global.addEventListener('online', () => {
    runtimeError = '';
    const q = readQueue();
    q.lastError = '';
    writeQueue(q);
    emitStatus();
    flushSyncQueue({ reason: 'online' });
  });
  global.addEventListener('offline', () => { emitStatus(); });
  global.addEventListener('focus', () => {
    if (getSupabaseConfig()) flushSyncQueue({ reason: 'focus' });
  });
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && getSupabaseConfig()) flushSyncQueue({ reason: 'visible' });
    });
  }

  // Bootstrap registry synchronously so startup/login sees accurate migrated list immediately,
  // then run automatic silent background sync once initial scripts finish attaching listeners.
  purgeRetiredBuiltInStorage();
  loadRegistry();
  if (getSupabaseConfig()) {
    setTimeout(() => { flushSyncQueue({ reason: 'startup' }); }, 0);
    setInterval(() => {
      if ((typeof document === 'undefined' || !document.hidden) &&
          !(typeof navigator !== 'undefined' && navigator.onLine === false) &&
          inFlightCount === 0) {
        flushSyncQueue({ reason: 'poll' });
      }
    }, 20000);
  }

  global.EAMProfiles = {
    LEARNERS,
    PROFILE_KEYS,
    getProfiles,
    getAllProfileRecords,
    createProfile,
    createOrFindProfile,
    renameProfile,
    deleteProfile,
    computeInitials,
    getActiveProfileId,
    setActiveProfileId,
    getActiveProfile,
    readFor,
    writeFor,
    getProfileSummary,
    getProfileUsageSummary,
    exportProfileSnapshot,
    importProfileSnapshot,
    getSupabaseConfig,
    getAuthSession,
    getAuthUser: () => getAuthSession()?.user || null,
    isSignedIn: () => Boolean(getSyncSession()),
    signUpWithPassword,
    signInWithPassword,
    signOutSupabase,
    pullFromSupabase,
    pushToSupabase: (id, onHydrated) => flushSyncQueue({ reason: 'push', profileId: id }, onHydrated),
    syncAll: onHydrated => flushSyncQueue({ reason: 'manual' }, onHydrated),
    getSyncDetails,
    getSyncStatus: () => getSyncDetails().label,
  };
})(window);
