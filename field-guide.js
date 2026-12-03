function workshopCards(items) {
  return '<div class="case-grid">' + items.map(w => '<a class="case-card" href="#workshop/' + U(w.module) + '"><small>' + E(w.role) + '</small><h3>' + E(w.title) + '</h3><p>' + E(w.module) + '</p></a>').join('') + '</div>';
}
function workshopPage(moduleName) {
  const w = workshops.find(x => x.module === moduleName);
  if (!w) return H('Guided practice','Functional workshops','Choose a business question. Strip away assumptions with the First-Principles axiom, pause on the Socratic hint, then verify the source records.') + '<p class="method-link-row">' + aboutMethodLink() + '</p>' + workshopCards(workshops);
  const fpCard = w.axiom
    ? `<section class="fp-card" aria-label="First principles framing"><h3>First-Principles framing</h3><p class="fp-bedrock">${E(w.axiom)}</p>${w.assumptionTrap ? `<div class="fp-autopsy-col"><span class="fp-tag myth">Common assumption trap</span><p>${E(w.assumptionTrap)}</p></div>` : ''}</section>`
    : '';
  const hintBox = w.socraticHint
    ? `<details class="mb-sm"><summary>Claude Method · Pause &amp; Predict hint</summary><p>${E(w.socraticHint)}</p></details>`
    : '';
  return H(w.role,w.title,w.situation) + '<p class="method-link-row">' + aboutMethodLink() + '</p>' + fpCard + (w.module==='Work management'?laborLifecycle():'') + '<div class="reader">' + w.choices.map(([id,title,body],i) => {
    const l = lessons.find(x => x.id === id);
    return '<section class="decision"><small>Decision ' + (i+1) + '</small><h2>' + E(title) + '</h2><p>' + E(body) + '</p><div class="row">' + lessonLink(l) + sourceLink(l.source.hex.id,'HxGN · p. ' + l.source.hex.page) + '</div></section>';
  }).join('') + '<section class="section"><h2>Test your reasoning</h2><p>' + E(w.check) + '</p>' + hintBox + '<details><summary>Compare your answer</summary><p>' + E(w.answer) + '</p></details></section>'
    + '<div class="row">' + (w.sql ? A('lesson/' + w.sql,'Study the related SQL lesson','button primary') : '') + A('workshops','Browse workshops','button') + A('practice','SQL Practice · 110','button')+'<a class="button" href="data/database-reference.html">Database Reference</a>'+ A('practice/Hard~Joins','Hard join exercises')+'</div></div>';
}
function activityDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
function logActivity() {
  const days = read('activity', []);
  const today = activityDay();
  if (!days.includes(today)) write('activity', [...days, today]);
}
function learningDashboard() {
  const profile = window.EAMProfiles?.getActiveProfile();
  const days = new Set(read('activity', [])), date = new Date();
  if (!days.has(activityDay(date))) date.setDate(date.getDate()-1);
  let streak = 0;
  while (days.has(activityDay(date))) { streak++; date.setDate(date.getDate()-1); }
  const count = lessons.filter(l => done.includes(l.id)).length;
  const pct = lessons.length ? Math.round((count / lessons.length) * 100) : 0;
  const correct = quizzes.filter(q => quizState[q.id] === true).length;
  const solved = read('practiceSolved', []).length;
  const realSolved = read('realSolved', []).length;
  const earnedCerts = window.EAMCertificates ? window.EAMCertificates.readCertificates().length : 0;
  const recentIds = read('recentLessons', []);
  const recentItems = (Array.isArray(recentIds) ? recentIds : []).map(id => lessons.find(l => l.id === id)).filter(Boolean).slice(0, 5);
  const badges = [
    ['First lesson', count >= 1],
    ['Quiz specialist', correct >= 5],
    ['SQL explorer', solved + realSolved >= 5],
    ['Streak builder', streak >= 3],
    ['Certified', earnedCerts >= 1]
  ];
  const syncLabel = window.EAMProfiles ? window.EAMProfiles.getSyncStatus() : 'Local progress';
  const dashOffset = (540.36 * (pct / 100)).toFixed(2);
  return `<section class="block wrap" id="homeProgress" aria-labelledby="dashHeading">
    <div class="progress reveal">
      <div class="dial" aria-label="${pct}% curriculum complete">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="86"/>
          <circle class="arc" cx="100" cy="100" r="86" style="stroke-dasharray:${dashOffset} 540.36"/>
        </svg>
        <b>${pct}%</b>
      </div>
      <div>
        <h2 id="dashHeading">${profile ? `<span class="name">${E(profile.name)}</span>’s progress` : 'Your progress'}</h2>
        <p class="muted" id="progressSummary">${E(syncLabel)} · ${count} of ${lessons.length} lessons complete (${pct}%)</p>
        <div class="stats">
          <div><b>${count}/${lessons.length}</b>Lessons complete</div>
          <div><b>${solved}/110</b>Synthetic SQL</div>
          <div><b>${realSolved}/55</b>SQL Lab</div>
          <div><b id="streak">${streak}</b>Day streak</div>
          <div><b>${correct}</b>Quizzes passed</div>
          <div><b>${earnedCerts}</b>Certificates</div>
        </div>
        <div class="tags" id="recent"><strong>Recently visited</strong>${recentItems.length ? recentItems.map(l => lessonLink(l)).join('') : '<span>No lesson visited yet</span>'}</div>
        <div class="tags" id="milestones"><strong>Milestones</strong>${badges.map(([label, earned]) => `<span class="${earned ? 'is-earned' : ''}">${earned ? ICON_CHECK : ''}<span>${E(label)}</span></span>`).join('')}</div>
        <details><summary>Completion by module</summary>${Object.entries(groups).map(([name, items]) => {
          const n = items.filter(l => done.includes(l.id)).length;
          return `<p>${A('module/' + U(name), name)} · ${n}/${items.length}</p>${progress(n, items.length)}`;
        }).join('')}</details>
        <a class="link" href="#progress">My Learning, Certificates &amp; exports →</a>
      </div>
    </div>
  </section>`;
}
function fitLifecycleFrame(frame) {
  frame.contentDocument.documentElement.dataset.theme = document.documentElement.dataset.theme;
  const body = frame.contentDocument.body;
  const resize = () => { frame.style.height = Math.ceil(body.getBoundingClientRect().height) + 'px'; };
  new frame.contentWindow.ResizeObserver(resize).observe(body);
  resize();
}

const HOME_LIFECYCLE_STAGES = [
  ['Plan', 'Define what the asset must do and what it should cost.', ['Budgets', 'Requirements'], 'lesson/INTRO04', 'Study lifecycle lesson'],
  ['Acquire', 'Request, order and receive the asset cleanly into R5REQUISITIONS.', ['Requisitions', 'Purchase orders', 'Receipts'], 'lesson/L047', 'Study requisition headers'],
  ['Register', 'Create the R5OBJECTS asset record and place it in the hierarchy.', ['Assets', 'Hierarchy', 'Warranty'], 'lesson/L012', 'Study asset creation'],
  ['Operate', 'Put the asset into service and track physical or logical meters.', ['Meters', 'Status'], 'lesson/L021', 'Study equipment meters'],
  ['Maintain & repair', 'Preventive and corrective work flows from PM plan to close-out.', ['PM schedules', 'Work orders', 'Parts & labor', 'Mobile'], 'lesson/L067', 'Study work order lifecycle'],
  ['Analyze', 'Review actual cost, downtime and reliability history.', ['Reports', 'Costs', 'Downtime'], 'lesson/L070', 'Study cost distribution'],
  ['Retire', 'Withdraw the asset and retain compliance and maintenance history.', ['Disposal', 'History'], 'pump', 'Open pump case study']
];

function formatHomeDate(now = new Date()) {
  try {
    return now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  } catch {
    return now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  }
}

function fieldHome(fromPicker) {
  const resume = nextLearningTask();
  const profile = window.EAMProfiles?.getActiveProfile();
  const count = lessons.filter(l => done.includes(l.id)).length;
  const greet = typeof getIstGreeting === 'function' ? getIstGreeting().replace(/\.$/, '') : 'Welcome back';
  const lesson = resume.route === 'lesson' && lessons.find(item => item.id === resume.id);
  const isExercise = resume.route === 'exercise';
  const title = lesson?.title || resume.title || resume.label.replace(/^(Resume|Continue) /i, '');
  const action = resume.firstVisit ? 'Start first lesson' : lesson ? 'Resume lesson' :
    isExercise ? 'Continue exercise ' + resume.id : 'Resume SQL lab';
  const totalObjCount = codeMeta?.counts
    ? ((codeMeta.counts.trigger || 0) + (codeMeta.counts.procedure || 0) || 4034)
    : 4034;

  return `<div id="home" class="home-content${fromPicker ? ' from-picker' : ''}">
    <section class="hero" id="top" aria-label="Welcome">
      <div class="welcome atlas-hero">
        <div class="aurora a" aria-hidden="true"></div>
        <div class="aurora b" aria-hidden="true"></div>
        <div class="wrap hero-content">
          <div class="date" id="homeDate">${E(formatHomeDate())}</div>
          <h1 id="homeHeroTitle" aria-label="${E(greet)}, ${E(profile ? profile.name : 'Learner')}"><span id="homeGreet">${E(greet)},</span><b class="name" style="font-weight:500">${E(profile ? profile.name : 'Learner')}</b></h1>
          <p>Follow every asset record from planning to retirement across ${lessons.length} lessons, 110 SQL challenges and 1,713 database tables.</p>
          <div class="actions">
            <a class="btn primary${fromPicker ? ' from-picker' : ''}" href="#${E(resumeLink(resume))}">${E(action)}</a>
            <a class="btn" href="#learn">Browse ${lessons.length} lessons</a>
          </div>
        </div>
      </div>
      <div class="wrap resume reveal">
        <div>
          <span class="eyebrow">${resume.firstVisit ? 'Start here' : 'Continue learning'} · ${E(lesson?.id || (isExercise ? 'Exercise ' + resume.id : 'SQL'))}</span>
          <h3 id="resumeTitle">${E(title)}</h3>
          <p>${E(lesson?.module || (isExercise ? 'SQL practice' : 'SQL workspace'))} · ${count} of ${lessons.length} lessons complete, with interactive guides, visualizers and SQL checks.</p>
          <p style="margin-top:12px"><a class="link" href="#${E(resumeLink(resume))}">Open ${lesson ? 'lesson' : 'workspace'} →</a></p>
        </div>
        <div class="quick">
          <a href="#sql-real">Restored 11.6 SQL Lab <span>1,713 tables</span></a>
          <a href="#er/R5EVENTS">Visual ER Explorer <span>R5EVENTS</span></a>
          <a href="#technical">Triggers &amp; procedures <span>${totalObjCount.toLocaleString('en-US')} objects</span></a>
        </div>
      </div>
    </section>

    <section class="block learn wrap" id="path" aria-labelledby="pathHeading">
      <div class="head reveal">
        <span class="eyebrow">Learning path</span>
        <h2 id="pathHeading">From planning to retirement</h2>
        <p>Seven stages of the asset lifecycle. Complete each one to unlock the next, or launch its matching lesson directly.</p>
        <div class="meter"><div class="bar"><i id="homePathFill"></i></div><span id="homePathCount" aria-live="polite"></span></div>
        <div><button type="button" class="reset" id="homePathReset">Reset path</button></div>
        <details class="lifecycle-embed">
          <summary>Interactive visual lifecycle simulator</summary>
          <div class="lifecycle-frame-box"><iframe class="asset-lifecycle-frame" src="asset-lifecycle.html" title="Explore the seven asset lifecycle stages" onload="fitLifecycleFrame(this)"></iframe></div>
        </details>
      </div>
      <ol class="path" id="homeLifecycleSteps"></ol>
    </section>

    <section class="block wrap" id="spaces" aria-labelledby="spacesHeading">
      <div class="head reveal">
        <span class="eyebrow">Workspaces</span>
        <h2 id="spacesHeading">Learn it, then practice it</h2>
        <p>Practice environments built around real schema keys and field workflows.</p>
      </div>
      <div class="grid">
        <a class="card reveal" href="#sql-real"><span class="eyebrow">1,713 tables</span><h3>SQL Lab</h3><p>Query restored R5 tables and test your joins against real schema keys.</p><pre class="demo" id="homeSqlDemo" aria-label="Sample SQL query"></pre></a>
        <a class="card reveal" href="#learn"><span class="eyebrow">${lessons.length} lessons</span><h3>Curriculum</h3><p>Follow the work from an application screen to the record it changes.</p><div class="demo" style="white-space:normal"><div class="flow">WSJOBS<span class="wire"></span>R5EVENTS</div><div class="flow">OSOBJA<span class="wire"></span>R5OBJECTS</div>Fundamentals · Work · Preventive · SQL</div></a>
        <a class="card reveal" href="#practice"><span class="eyebrow">110 challenges</span><h3>Synthetic SQL Lab</h3><p>Practice joins and reports on training data with instant grading.</p><div class="demo"><span class="live"></span>Instant query grading · JOIN R5ACTIVITIES</div></a>
      </div>
    </section>

    <section class="block wrap" id="library" aria-labelledby="libraryHeading">
      <div class="head reveal">
        <span class="eyebrow">Library</span>
        <h2 id="libraryHeading">Explore the technical reference</h2>
        <p>Trace relationships, database objects and screen-to-table mappings.</p>
      </div>
      <div class="library-grid">
        <a class="card reveal" href="#technical"><span class="eyebrow">${totalObjCount.toLocaleString('en-US')} objects</span><h3>Technical Library</h3><p>Look up triggers, procedures, ER diagrams and R5/U5 mappings.</p><div class="demo chain">R5EVENTS<span class="wire"></span>R5ACTIVITIES<span class="wire"></span>R5BOOKEDHOURS</div></a>
        <div class="quick reveal">
          <h3>Reference shortcuts</h3>
          <a href="data/database-reference.html">Database Reference <span>1,713 R5 tables</span></a>
          <a href="#er/R5EVENTS">Visual ER Explorer <span>R5EVENTS</span></a>
          <a href="#triggers">Triggers &amp; procedures <span>${totalObjCount.toLocaleString('en-US')} objects</span></a>
          <a href="#crosswalk">R5 &amp; U5 Crosswalk <span>Mappings</span></a>
        </div>
      </div>
    </section>

    ${learningDashboard()}

    <section class="finale wrap reveal">
      <h2>Master every screen, table and SQL join</h2>
      <p>Pick up where you left off, or query 1,713 tables directly in your browser.</p>
      <div class="actions">
        <a class="btn primary" href="#${E(resumeLink(resume))}">${E(action)}</a>
        <a class="btn" href="#sql-real">Open SQL Lab</a>
      </div>
    </section>
  </div>`;
}

let homeSqlTimer = null;
let homeClockTimer = null;
function mountHomeExperience() {
  const homeEl = document.getElementById('home');
  if (!homeEl) return;
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  const welcome = homeEl.querySelector('.welcome');
  const finale = homeEl.querySelector('.finale');

  if (typeof mountOrbitsAndWaves === 'function') {
    if (welcome) mountOrbitsAndWaves(welcome, { waveModes: ['w3', '', 'w2'] });
    if (finale) mountOrbitsAndWaves(finale, { waveModes: ['', 'w2'] });
  }
  const greetNode = document.getElementById('homeGreet');
  const nameNode = homeEl.querySelector('#homeHeroTitle .name');
  if (typeof riseWords === 'function') {
    const gText = greetNode?.textContent || 'Welcome back,';
    const nText = nameNode?.textContent || 'Learner';
    if (greetNode) riseWords(greetNode, gText, 0);
    if (nameNode) riseWords(nameNode, nText, 2);
  }

  // Pointer parallax on welcome hero + subtle magnetic CTAs
  if (welcome && !calm && fine) {
    welcome.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = welcome.getBoundingClientRect();
      welcome.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5) * 28 + 'px');
      welcome.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5) * 24 + 'px');
    });
    welcome.addEventListener('pointerleave', () => {
      welcome.style.setProperty('--px', '0px');
      welcome.style.setProperty('--py', '0px');
    });
  }
  if (!calm && fine) {
    homeEl.querySelectorAll('.btn').forEach(b => {
      b.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        const r = b.getBoundingClientRect();
        b.style.setProperty('--bx', ((e.clientX - r.left) / r.width - 0.5) * 7 + 'px');
        b.style.setProperty('--by', ((e.clientY - r.top) / r.height - 0.5) * 5 + 'px');
      });
      b.addEventListener('pointerleave', () => {
        b.style.removeProperty('--bx');
        b.style.removeProperty('--by');
      });
    });
  }

  // Interactive 7-stage lifecycle path persisted per profile
  let stageDone = Math.max(0, Math.min(7, Number(read('lifecycleStage', 0)) || 0));
  let openAt = Math.min(stageDone, 6);
  const stepsEl = document.getElementById('homeLifecycleSteps');
  const checkSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const lockSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3"/></svg>';

  const watchMotion = window.IntersectionObserver
    ? new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('motion-paused', !e.isIntersecting)), { rootMargin: '100px 0px' })
    : null;
  const seen = window.IntersectionObserver
    ? new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('on'); seen.unobserve(e.target); }
      }), { threshold: 0.08 })
    : null;

  function paintSteps() {
    if (!stepsEl) return;
    const rows = [...stepsEl.querySelectorAll('.step')];
    rows.forEach((li, i) => {
      const s = i < stageDone ? 'done' : i === stageDone ? 'current' : 'locked';
      const o = i === openAt;
      li.classList.remove('done', 'current', 'locked');
      li.classList.add('step', s);
      if (s === 'current') li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
      li.querySelector('.dot').innerHTML = s === 'done' ? checkSvg : String(i + 1);
      li.querySelector('.state').innerHTML = s === 'done' ? 'Completed' : s === 'current' ? 'In progress' : lockSvg + 'Locked';
      li.querySelector('.tile').classList.toggle('open', o);
      li.querySelector('.toggle').setAttribute('aria-expanded', String(o));
      const [,, , routeTarget, routeLabel] = HOME_LIFECYCLE_STAGES[i];
      const actEl = li.querySelector('.act');
      const lessonBtn = `<a class="btn" href="#${E(routeTarget)}">${E(routeLabel)} →</a>`;
      actEl.innerHTML = s === 'current'
        ? `<div class="act-row"><button type="button" class="btn primary complete">Mark stage complete</button>${lessonBtn}</div>`
        : s === 'done'
          ? `<div class="act-row"><span class="hint">Stage completed · ${lessonBtn}</span></div>`
          : `<p class="hint">Complete “${E(HOME_LIFECYCLE_STAGES[i - 1]?.[0])}” to unlock this stage. ${lessonBtn}</p>`;
    });
    const completeBtn = stepsEl.querySelector('.complete');
    if (completeBtn) {
      completeBtn.onclick = () => {
        stageDone = Math.min(7, stageDone + 1);
        openAt = Math.min(stageDone, 6);
        write('lifecycleStage', stageDone);
        paintSteps();
        stepsEl.querySelectorAll('.step .dot')[stageDone - 1]?.classList.add('pop');
        document.getElementById('ht-' + openAt)?.focus({ preventScroll: true });
      };
    }
    const fill = document.getElementById('homePathFill');
    const countEl = document.getElementById('homePathCount');
    if (fill) fill.style.transform = `scaleX(${stageDone / 7})`;
    if (countEl) countEl.textContent = stageDone === 7 ? 'All 7 stages completed' : `${stageDone} of 7 completed`;
  }

  if (stepsEl) {
    stepsEl.innerHTML = HOME_LIFECYCLE_STAGES.map(([t, d, chips], i) =>
      `<li class="step"><span class="dot" aria-hidden="true"></span><div class="tile"><button type="button" class="toggle" id="ht-${i}" aria-controls="hb-${i}"><span class="title"><small>Stage ${i + 1} of 7</small><b>${E(t)}</b></span><span class="state"></span><span class="chev" aria-hidden="true"></span></button><div class="body" id="hb-${i}" role="region" aria-labelledby="ht-${i}"><div><div class="inner"><p>${E(d)}</p><div class="chips">${chips.map(x => `<span>${E(x)}</span>`).join('')}</div><div class="act"></div></div></div></div></div></li>`
    ).join('');
    stepsEl.querySelectorAll('.toggle').forEach((b, i) => {
      b.onclick = () => { openAt = openAt === i ? -1 : i; paintSteps(); };
    });
    paintSteps();
  }
  const resetBtn = document.getElementById('homePathReset');
  if (resetBtn) {
    resetBtn.onclick = () => {
      if (!stageDone || confirm('Reset only this profile’s 7-stage lifecycle path?')) {
        stageDone = 0; openAt = 0; write('lifecycleStage', 0); paintSteps();
      }
    };
  }

  // Reveal & motion-pause observers
  homeEl.querySelectorAll('.resume,.head,.step,.card,.progress,.finale').forEach(n => {
    if (seen && !calm) { n.classList.add('reveal'); seen.observe(n); }
    else n.classList.add('reveal', 'on');
    watchMotion?.observe(n);
  });
  homeEl.querySelectorAll('.welcome,.card,.finale').forEach(n => watchMotion?.observe(n));

  // Typing SQL snippet inside #homeSqlDemo
  clearInterval(homeSqlTimer);
  const sqlEl = document.getElementById('homeSqlDemo');
  const query = "SELECT e.EVT_CODE, o.OBJ_DESC\nFROM R5EVENTS e\nJOIN R5OBJECTS o\n  ON o.OBJ_CODE = e.EVT_OBJECT;";
  let typed = calm ? query.length : 0, hold = 0;
  function drawSQL() {
    if (!sqlEl) return;
    sqlEl.innerHTML = query.slice(0, typed).replace(/\b(SELECT|FROM|JOIN|ON)\b/g, '<em>$1</em>') + '<span class="caret"></span>';
  }
  drawSQL();
  if (!calm && sqlEl) {
    homeSqlTimer = setInterval(() => {
      if (!sqlEl.isConnected) { clearInterval(homeSqlTimer); return; }
      if (document.hidden || sqlEl.closest('.card')?.classList.contains('motion-paused')) return;
      if (typed < query.length) { typed++; drawSQL(); }
      else if (++hold > 90) { typed = hold = 0; }
    }, 40);
  }

  // Periodic greeting & date refresh while on home
  clearInterval(homeClockTimer);
  homeClockTimer = setInterval(() => {
    if (!homeEl.isConnected) { clearInterval(homeClockTimer); return; }
    const dEl = document.getElementById('homeDate');
    if (dEl) dEl.textContent = formatHomeDate();
  }, 60000);
}
let outlineObserver;
function attachLessonContents() {
  if (outlineObserver) { outlineObserver.disconnect(); outlineObserver = null; }
  const article = document.querySelector('.lesson-content');
  if (!article) return;
  const headings = [...article.querySelectorAll('section > h2')];
  if (!headings.length) return;
  const details = document.createElement('details');
  details.className = 'lesson-contents';
  details.innerHTML = '<summary>On this page</summary><div class="row"></div>';
  const rail = document.querySelector('.rail');
  let railBox = null, railLinks = [];
  if (rail) {
    railBox = document.createElement('div');
    railBox.className = 'rail-outline';
    railBox.innerHTML = '<h3>On this page</h3><nav aria-label="Section outline"></nav><hr>';
  }
  headings.forEach((h, idx) => {
    h.tabIndex = -1;
    if (!h.id) h.id = 'sec-' + (idx + 1);
    const jump = () => {
      details.open = false;
      h.focus({ preventScroll: true });
      h.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    };
    const btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = h.textContent;
    btn.onclick = jump;
    details.lastChild.append(btn);
    if (railBox) {
      const link = document.createElement('a');
      link.href = '#' + h.id;
      link.textContent = h.textContent;
      link.onclick = e => { e.preventDefault(); jump(); };
      railBox.querySelector('nav').append(link);
      railLinks.push({ h, link });
    }
  });
  const first = article.querySelector('section');
  if (first) first.before(details);
  if (rail && railBox) {
    rail.prepend(railBox);
    if ('IntersectionObserver' in window) {
      const setCurrent = target => {
        railLinks.forEach(({ h, link }) => link.classList.toggle('is-current', h === target));
      };
      setCurrent(headings[0]);
      outlineObserver = new IntersectionObserver(entries => {
        const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) setCurrent(visible[0].target);
      }, { rootMargin: '-18% 0px -65% 0px', threshold: 0 });
      headings.forEach(h => outlineObserver.observe(h));
    }
  }
}

// Move live lesson controls, so each note and assessment has one source of state.
let releaseCompanion = () => {};
function attachCompanion(article) {
  const rail = document.querySelector('.lesson-layout .rail');
  if (!rail) return;
  const quiz = article.querySelector('.notes-card')?.closest('section');
  if (!quiz) return;
  const visual = article.querySelector('.study-figure,.pumpsim,.sql-output');
  const notes = quiz.querySelector('.notes-card');
  const items = [['Visual',visual],['Check',quiz],['Notes',notes]].filter(([,node])=>node);
  const host=document.createElement('section');
  host.className='lesson-companion';
  const nav=document.createElement('div');nav.className='row';host.append(nav);
  const entries=items.map(([name,node])=>{
    const slot=document.createComment(name);node.before(slot);
    const button=document.createElement('button');button.type='button';button.textContent=name;nav.append(button);
    const panel=document.createElement('div');host.append(panel);
    button.onclick=()=>{for(const entry of entries){entry.panel.hidden=entry.node!==node;entry.button.setAttribute('aria-pressed',String(entry.node===node));}};
    return {button,panel,node,slot};
  });
  const media=matchMedia('(min-width:1500px)');
  function layout(){
    if(media.matches&&!document.body.classList.contains('reader-focus')){
      rail.prepend(host);
      for(const e of entries)e.panel.append(e.node);
      entries[0].button.click();
    }else{
      for(const e of entries)e.slot.after(e.node);
      host.remove();
    }
  }
  media.addEventListener('change',layout);document.addEventListener('readerlayout',layout);layout();
  releaseCompanion=()=>{media.removeEventListener('change',layout);document.removeEventListener('readerlayout',layout);host.remove();releaseCompanion=()=>{};};
}

function laborLifecycle() {
  const stages = [
    ['Asset','R5OBJECTS','OBJ_CODE + OBJ_ORG','Identify the pump within its organization. Several maintenance orders can refer to the same equipment.','L012'],
    ['PM schedule','R5PPMS','PPM_CODE + PPM_REVISION','Define recurring maintenance. A schedule describes planned work and can produce multiple work orders over time.','L082'],
    ['Work order','R5EVENTS','EVT_CODE','Follow one generated work order. Its event code connects the header to all activities planned for that job.','L083'],
    ['Activity','R5ACTIVITIES','ACT_EVENT + ACT_ACT','Identify one task within one work order. An activity number can repeat across different jobs.','L068'],
    ['Labor booking','R5BOOKEDHOURS','BOO_CODE','Identify one time entry. Aggregate its hours by BOO_EVENT and BOO_ACT before comparing actual and planned labor.','L152']
  ];
  return '<section class="journey"><h2>Follow one maintenance job</h2><p>Select a stage to trace the record and the identifier it carries forward.</p><div class="journey-stages">'+stages.map(([name,t,key,body,l],i)=>'<details name="labor-stage"'+(i===0?' open':'')+'><summary>'+E(name)+'</summary><div><code>'+E(key)+'</code><p>'+E(body)+'</p><a href="data/database-reference.html#Table:'+t+'">'+t+'</a> · '+A('lesson/'+l,'Read lesson')+'</div></details>').join('')+'</div><div class="row">'+A('exercise/53','Practice the activity join','button primary')+'<a href="data/database-reference.html#Study:Work-order%20labor">Trace the matching bookings</a></div></section>';
}
