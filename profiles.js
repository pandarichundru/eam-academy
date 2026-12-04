/**
 * EAM Academy — Password-free Learner Profiles & Isolated Progress Store
 * Exclusive learners: Sainath, Bhavana, Bhargavi.
 * Supports isolated localStorage + optional Supabase REST sync (zero external SDKs).
 */
(function (global) {
  'use strict';

  const LEARNERS = [
    { id: 'sainath', name: 'Sainath', initials: 'SA', role: 'EAM Learner' },
    { id: 'bhavana', name: 'Bhavana', initials: 'BH', role: 'EAM Learner' },
    { id: 'bhargavi', name: 'Bhargavi', initials: 'BG', role: 'EAM Learner' },
  ];

  const ACTIVE_KEY = 'eam3:activeProfile';
  const CUSTOM_PROFILES_KEY = 'eam3:customProfiles';
  const PROFILE_KEYS = [
    'noteSections', 'done', 'marks', 'notes', 'quiz', 'sqlhist', 'activity',
    'lastLesson', 'recentLessons', 'activePath', 'practiceSolved', 'realSolved',
    'tutorialGuides', 'sqlTutorialResume', 'sqlTutorialDone', 'practiceDrafts', 'lastExercise', 'dbBookmarks', 'dbLast', 'missedOnly',
    'resumeTask', 'workspaceDrafts', 'readingPositions',
    'socraticDone', 'feynmanDrafts', 'certificates', 'learnerFullName', 'lifecycleStage'
  ];

  function normalizeName(name) {
    return String(name ?? '').trim().replace(/\s+/g, ' ');
  }

  function computeInitials(name) {
    const clean = normalizeName(name);
    if (!clean) return '?';
    const parts = clean.split(' ');
    return (parts.length > 1 ? parts.slice(0, 2).map(w => w[0]).join('') : clean.slice(0, 2)).toUpperCase();
  }

  function readCustomProfiles() {
    try {
      const raw = JSON.parse(localStorage.getItem(CUSTOM_PROFILES_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && p.id && normalizeName(p.name));
    } catch {
      return [];
    }
  }

  function writeCustomProfiles(list) {
    try {
      localStorage.setItem(CUSTOM_PROFILES_KEY, JSON.stringify(list));
    } catch {}
  }

  function getProfiles() {
    const custom = readCustomProfiles().filter(cp => !LEARNERS.some(lp => lp.id === cp.id || lp.name.toLowerCase() === cp.name.toLowerCase()));
    return [...LEARNERS, ...custom];
  }

  function createOrFindProfile(rawName) {
    const clean = normalizeName(rawName);
    if (!clean) return null;
    const all = getProfiles();
    const existing = all.find(p => p.name.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    const slugBase = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'learner';
    let id = 'u-' + slugBase.slice(0, 24);
    let n = 2;
    while (all.some(p => p.id === id)) {
      id = 'u-' + slugBase.slice(0, 20) + '-' + n++;
    }
    const profile = { id, name: clean, initials: computeInitials(clean), role: 'EAM Learner', custom: true };
    writeCustomProfiles([...readCustomProfiles(), profile]);
    return profile;
  }

  function getSupabaseConfig() {
    if (global.EAM_SUPABASE && global.EAM_SUPABASE.url && global.EAM_SUPABASE.anonKey) {
      return global.EAM_SUPABASE;
    }
    const urlMeta = document.querySelector('meta[name="supabase-url"]')?.content?.trim();
    const keyMeta = document.querySelector('meta[name="supabase-anon-key"]')?.content?.trim();
    if (urlMeta && keyMeta) return { url: urlMeta, anonKey: keyMeta };
    return null;
  }

  function validProfileId(id) {
    return getProfiles().some(p => p.id === id) ? id : '';
  }

  function getActiveProfileId() {
    try {
      try { localStorage.removeItem(ACTIVE_KEY); } catch {}
      return validProfileId(sessionStorage.getItem(ACTIVE_KEY) || '');
    } catch {
      return '';
    }
  }

  function setActiveProfileId(id) {
    try {
      try { localStorage.removeItem(ACTIVE_KEY); } catch {}
      if (validProfileId(id)) sessionStorage.setItem(ACTIVE_KEY, id);
      else sessionStorage.removeItem(ACTIVE_KEY);
    } catch {}
  }

  function getActiveProfile() {
    const id = getActiveProfileId();
    return getProfiles().find(p => p.id === id) || null;
  }

  function storageKey(profileId, key) {
    return `eam3:p:${profileId}:${key}`;
  }

  function readFor(profileId, key, fallback) {
    if (!profileId) return fallback;
    try {
      const raw = localStorage.getItem(storageKey(profileId, key));
      return raw === null ? fallback : (JSON.parse(raw) ?? fallback);
    } catch {
      return fallback;
    }
  }

  function writeFor(profileId, key, val) {
    if (!profileId) return;
    try {
      localStorage.setItem(storageKey(profileId, key), JSON.stringify(val));
      localStorage.setItem(storageKey(profileId, '_updatedAt'), new Date().toISOString());
    } catch {
      statuses.set(profileId,'Needs attention · device storage unavailable');
      return;
    }
    scheduleSync(profileId);
  }

  function exportProfileSnapshot(profileId) {
    const state = {};
    for (const k of PROFILE_KEYS) {
      const v = readFor(profileId, k, undefined);
      if (v !== undefined) state[k] = v;
    }
    let updatedAt = '';
    try { updatedAt = localStorage.getItem(storageKey(profileId, '_updatedAt')) || ''; } catch {}
    return { profile_id: profileId, state, updated_at: updatedAt || new Date().toISOString() };
  }

  function importProfileSnapshot(profileId, state, updatedAt) {
    if (!profileId || !state || typeof state !== 'object') return;
    for (const k of PROFILE_KEYS) {
      if (k in state) {
        try { localStorage.setItem(storageKey(profileId, k), JSON.stringify(state[k])); } catch {}
      }
    }
    if (updatedAt) {
      try { localStorage.setItem(storageKey(profileId, '_updatedAt'), updatedAt); } catch {}
    }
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

  // Optional Supabase REST sync (requires learner_profiles table)
  // SQL: create table learner_profiles (profile_id text primary key, state jsonb not null default '{}', updated_at timestamptz not null default now());
  const syncTimers = new Map(), queues = new Map(), statuses = new Map();
  const draftKeys = new Set(['notes','practiceDrafts','workspaceDrafts','feynmanDrafts','tutorialGuides']);
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  // PostgreSQL jsonb can reorder object fields on a round trip.
  const canonical = value => JSON.stringify(value, (_,item) =>
    object(item) ? Object.fromEntries(Object.keys(item).sort().map(k=>[k,item[k]])) : item);
  const equal = (a,b) => canonical(a) === canonical(b);
  function mergeState(base, local, remote, conflicts) {
    function merge(key,id,b,l,r) {
      if (equal(l,r) || equal(b,r)) return l;
      if (equal(b,l)) return r;
      if (id === null && object(l) && object(r)) {
        const entries = [...new Set([...Object.keys(l),...Object.keys(r)])].map(field =>
          [field,merge(key,field,b?.[field],l[field],r[field])]);
        return Object.fromEntries(entries.filter(([,value])=>value!==undefined));
      }
      if (Array.isArray(l) && Array.isArray(r)) {
        const rows = [...l,...r].filter(x=>!b?.some?.(y=>equal(x,y)) ||
          (l.some(y=>equal(x,y)) && r.some(y=>equal(x,y))));
        return [...new Map(rows.map(x=>[canonical(x),x])).values()];
      }
      if (draftKeys.has(key) && id!==null) {
        const conflict = {key,id,local:l??null,remote:r??null};
        if (!conflicts.some(c=>equal(c,conflict))) conflicts.push(conflict);
      }
      return l;
    }
    const state = {...remote};
    for (const key of PROFILE_KEYS) {
      const value = merge(key,null,base[key],local[key],remote[key]);
      if (value!==undefined) state[key]=value;
      else delete state[key];
    }
    return state;
  }
  function scheduleSync(id) {
    if (!getSupabaseConfig() || !id) return;
    statuses.set(id,'Saved on this device · sync pending');
    clearTimeout(syncTimers.get(id));
    syncTimers.set(id,setTimeout(()=>pullFromSupabase(id),600));
  }
  async function syncProfile(id,cfg,onHydrated) {
    const url=cfg.url.replace(/\/$/,'')+'/rest/v1/learner_profiles';
    const filter='?profile_id=eq.'+encodeURIComponent(id);
    const headers={apikey:cfg.anonKey,Authorization:'Bearer '+cfg.anonKey,'Content-Type':'application/json',Prefer:'return=representation'};
    const save=(key,value)=>localStorage.setItem(storageKey(id,key),JSON.stringify(value));
    for(let attempt=0;attempt<4;attempt++) {
      const res=await fetch(url+filter+'&select=state,updated_at',{headers,cache:'no-store'});
      if(!res.ok) throw Error('Read failed');
      const [remote]=await res.json();
      const local=exportProfileSnapshot(id).state;
      const conflicts=readFor(id,'syncConflicts',[]);
      const merged=remote ? mergeState(readFor(id,'syncBase',{}),local,remote.state,conflicts) : local;
      save('syncConflicts',conflicts);
      if(!equal(merged,remote?.state)) {
        const timestamp=new Date(Math.max(Date.now(),remote ? Date.parse(remote.updated_at)+1 : 0)).toISOString();
        const update=await fetch(remote ? url+filter+'&updated_at=eq.'+encodeURIComponent(remote.updated_at) : url,{
          method:remote?'PATCH':'POST',headers,body:JSON.stringify({profile_id:id,state:merged,updated_at:timestamp})
        });
        if(update.status===409) continue;
        if(!update.ok) throw Error('Write failed');
        if(!(await update.json()).length) continue;
      }
      const latest=exportProfileSnapshot(id).state;
      const next=mergeState(local,latest,merged,conflicts);
      save('syncConflicts',conflicts);
      for(const key of PROFILE_KEYS) {
        if(equal(latest[key],next[key])) continue;
        if(next[key]===undefined) localStorage.removeItem(storageKey(id,key));
        else save(key,next[key]);
      }
      save('syncBase',merged);
      statuses.set(id,'Synced');
      if(!equal(latest,local)) scheduleSync(id);
      if(getActiveProfileId()===id && !equal(latest,next)) {
        if(onHydrated) onHydrated();
        else global.dispatchEvent(new Event('academyProfileUpdated'));
      }
      return true;
    }
    throw Error('Concurrent edits');
  }
  function pullFromSupabase(id,onHydrated) {
    const cfg=getSupabaseConfig();
    if(!cfg || !id) return Promise.resolve(false);
    const run=()=>syncProfile(id,cfg,onHydrated);
    const pending=(queues.get(id)||Promise.resolve()).then(()=>global.navigator?.locks ?
      navigator.locks.request('academy-sync-'+id,run) : run()).catch(()=>{
      statuses.set(id,'Needs attention · sync interrupted');return false;
    });
    queues.set(id,pending);
    return pending;
  }
  global.addEventListener('online',()=>pullFromSupabase(getActiveProfileId()));

  global.EAMProfiles = {
    LEARNERS,
    PROFILE_KEYS,
    getProfiles,
    createOrFindProfile,
    computeInitials,
    getActiveProfileId,
    setActiveProfileId,
    getActiveProfile,
    readFor,
    writeFor,
    getProfileSummary,
    exportProfileSnapshot,
    importProfileSnapshot,
    pullFromSupabase,
    pushToSupabase: id => pullFromSupabase(id),
    getSyncStatus: () => readFor(getActiveProfileId(),'syncConflicts',[]).length ?
      'Needs attention · review conflicting edits' : statuses.get(getActiveProfileId()) || 'Saved on this device',
  };
})(window);
