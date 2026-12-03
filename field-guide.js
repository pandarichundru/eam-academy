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
  return '<section class="panel"><div class="dashboard-head"><div><h2>' + (profile ? E(profile.name) + '’s progress' : 'Your progress') + '</h2><p class="muted mb-sm">' + E(syncLabel) + ' · ' + pct + '% curriculum complete.</p></div>' + progressRing(count, lessons.length) + '</div>' +
    (recentItems.length ? '<div class="recent-lessons"><strong>Recently visited</strong>' + recentItems.map(l => lessonLink(l)).join('') + '</div>' : '<p class="recent-lessons muted">Recently visited · No lessons yet</p>') + '<div class="metrics">' +
    metric(count + '/' + lessons.length, 'Lessons complete') + metric(solved + '/110', 'Synthetic SQL') +
    metric(realSolved + '/55', 'Real 11.6 SQL') + metric(streak, 'Day streak') + metric(correct, 'Quizzes passed') + metric(earnedCerts, 'Certificates') + '</div>' + progress(count, lessons.length) +

    '<div class="badge-row"><span class="muted">Milestones</span>' + badges.map(([label, earned]) => '<span class="badge-pill' + (earned ? ' is-earned' : '') + '">' + (earned ? ICON_CHECK : '') + '<span>' + E(label) + '</span></span>').join('') + '</div>' +
    '<details><summary>Completion by module</summary>' + Object.entries(groups).map(([name, items]) => {
      const n = items.filter(l => done.includes(l.id)).length;
      return '<p>' + A('module/' + U(name),name) + ' · ' + n + '/' + items.length + '</p>' + progress(n,items.length);
    }).join('') + '</details>' + A('progress','Open My Learning, Certificates & exports') + '</section>';
}
function fitLifecycleFrame(frame) {
  frame.contentDocument.documentElement.dataset.theme = document.documentElement.dataset.theme;
  const body = frame.contentDocument.body;
  const resize = () => { frame.style.height = Math.ceil(body.getBoundingClientRect().height) + 'px'; };
  new frame.contentWindow.ResizeObserver(resize).observe(body);
  resize();
}
function fieldHome(fromPicker) {
  const resume = nextLearningTask();
  const profile = window.EAMProfiles?.getActiveProfile();
  const count = lessons.filter(l => done.includes(l.id)).length;
  const pct = lessons.length ? Math.round((count / lessons.length) * 100) : 0;
  const greet = typeof getIstGreeting === 'function' ? getIstGreeting().replace(/\.$/, '') : 'Welcome back';
  const lesson = resume.route === 'lesson' && lessons.find(item => item.id === resume.id);
  const isExercise = resume.route === 'exercise';
  const title = lesson?.title || resume.title || resume.label.replace(/^(Resume|Continue) /i, '');
  const action = resume.firstVisit ? 'Start first lesson' : lesson ? 'Resume lesson' :
    isExercise ? 'Continue exercise ' + resume.id : 'Resume SQL lab';
  const entryTiles = [
    ['sql-real', 'Real 11.6 SQL Lab', '1,713 tables', ICON_DATABASE, 'Query restored R5 tables and test your joins against real schema keys.', 'cerulean'],
    ['learn', 'Curriculum', `${lessons.length} lessons`, ICON_BOOK, 'Follow the work from an EAM screen to the record it changes.', 'lavender'],
    ['sql', 'Synthetic SQL Lab', '110 challenges', ICON_TERMINAL, 'Practice joins and reports on training data with instant grading.', 'frost-sql'],
    ['technical', 'Technical Library', '4,034 objects', ICON_COMPASS, 'Look up triggers, procedures, ER diagrams, and R5/U5 mappings.', 'frost-tech']
  ];
  const lifecycle = `<section class="atlas-stage" aria-label="The asset lifecycle">
    <div class="atlas-section-head atlas-section-head--center">
      <span class="eyebrow">Lifecycle Explorer</span>
      <h2 class="atlas-section-title">From purchase to retirement</h2>
      <p class="atlas-section-sub">Inspect how assets move across every HxGN &amp; Infor EAM operational stage and database table.</p>
    </div>
    <div class="atlas-frame">
      <div class="atlas-frame-head">
        <div class="atlas-frame-title"><span class="atlas-window-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="atlas-frame-badge">Interactive asset lifecycle · 7 stages</span></div>
        ${aboutMethodLink()}
      </div>
      <iframe class="asset-lifecycle-frame" src="asset-lifecycle.html" title="Explore the seven asset lifecycle stages" onload="fitLifecycleFrame(this)"></iframe>
    </div></section>`;
  const workspaces = `<section class="atlas-workspaces" aria-labelledby="workspaceHeading">
    <div class="atlas-section-head atlas-section-head--center">
      <span class="eyebrow">Workspaces</span>
      <h2 id="workspaceHeading" class="atlas-section-title">How EAM Academy accelerates mastery</h2>
      <p class="atlas-section-sub">Four purpose-built environments anchored in live SQLite databases, real schema keys, and field workflows.</p>
    </div>
    <div class="grid home-tiles">${entryTiles.map(([route, name, meta, icon, description, kind]) => {
      let mockup = '';
      if (kind === 'cerulean') {
        mockup = `<div class="tile-mockup tile-mockup--dark" aria-hidden="true">
          <div class="tile-mockup-bar"><span>R5EVENTS · R5OBJECTS</span><span>SQLite 11.6</span></div>
          <pre class="entry-sql-preview"><code><span class="kw">SELECT</span> e.EVT_CODE, o.OBJ_DESC\n<span class="kw">FROM</span> R5EVENTS e\n<span class="kw">JOIN</span> R5OBJECTS o <span class="kw">ON</span> o.OBJ_CODE = e.EVT_OBJECT;</code></pre>
        </div>`;
      } else if (kind === 'lavender') {
        mockup = `<div class="tile-mockup tile-mockup--light" aria-hidden="true">
          <div class="tile-mockup-row"><span class="tm-tag">Screen</span><strong>WSJOBS</strong><span class="tm-sep">→</span><span class="tm-code">R5EVENTS</span></div>
          <div class="tile-mockup-row"><span class="tm-tag">Screen</span><strong>OSOBJA</strong><span class="tm-sep">→</span><span class="tm-code">R5OBJECTS</span></div>
          <div class="entry-chips"><span>Fundamentals</span><span>Work</span><span>Preventive</span><span>Database &amp; SQL</span></div>
        </div>`;
      } else if (kind === 'frost-sql') {
        mockup = `<div class="tile-mini-pill" aria-hidden="true"><span class="tm-dot"></span><span>Instant query grading · JOIN R5ACTIVITIES</span></div>`;
      } else if (kind === 'frost-tech') {
        mockup = `<div class="tile-mini-pill" aria-hidden="true"><code>R5EVENTS</code><span>─</span><code>R5ACTIVITIES</code><span>─</span><code>R5BOOKEDHOURS</code></div>`;
      }
      return `<a class="tile entry-tile entry-tile--${kind}" href="#${route}"><div class="entry-head"><span class="entry-icon" aria-hidden="true">${icon}</span>
      <span class="pill tabular">${E(meta)}</span></div><h3>${E(name)}</h3><p>${E(description)}</p>${mockup}
      <span class="atlas-arrow" aria-hidden="true">${ICON_ARROW_RIGHT}</span></a>`;
    }).join('')}</div></section>`;
  const closingAndFooter = `<section class="atlas-closing-wrap">
    <div class="atlas-closing-cta">
      <h2>Master every screen, table, and SQL join.</h2>
      <p>Pick up your field guide or query 1,713 real HxGN &amp; Infor EAM tables directly in your browser.</p>
      <div class="atlas-closing-actions">
        <a class="atlas-primary" href="#${E(resumeLink(resume))}"><span>${E(action)}</span><span class="atlas-btn-arrow" aria-hidden="true">${ICON_ARROW_RIGHT}</span></a>
        <a class="atlas-secondary-pill" href="#sql-real">Open Real 11.6 SQL Lab</a>
      </div>
    </div>
    <footer class="atlas-home-footer" aria-label="Academy directory">
      <div class="atlas-footer-brand">
        <div class="atlas-logo"><i aria-hidden="true"></i><span>EAM Academy</span></div>
        <p>Independent HxGN &amp; Infor EAM 11.6 training, SQL practice lab, and technical dictionary.</p>
      </div>
      <div class="atlas-footer-cols">
        <div><h4>Practice &amp; Labs</h4>${A('practice', 'SQL Practice · 110')}${A('sql-real', 'Restored 11.6 SQL (1,713)')}<a href="sql-formatter/">Offline SQL Formatter</a></div>
        <div><h4>Case Studies &amp; Flows</h4>${A('pump', 'Pump Case Study')}${A('flows', 'Business Process Flows')}${A('coverage', 'Curriculum Coverage')}</div>
        <div><h4>Technical Reference</h4><a href="data/database-reference.html">Database Reference</a>${A('er/R5EVENTS', 'Visual ER Explorer')}${A('crosswalk', 'R5 &amp; U5 Crosswalk')}</div>
      </div>
    </footer>
  </section>`;
  return `<div class="home-content">
    <section class="atlas-hero" aria-label="Welcome">
      <div class="atlas-sky-glow" aria-hidden="true"></div>
      <div class="atlas-hero-centered">
        <div class="atlas-hero-pills">
          <span class="atlas-greeting"><i class="atlas-live-dot" aria-hidden="true"></i>${E(greet)}${profile ? ', ' + E(profile.name) : ''}</span>
          <span class="atlas-hero-badge">HxGN · Infor EAM 11.6</span>
        </div>
        <h1>Learn enterprise asset management, one lifecycle at a time</h1>
        <p class="atlas-hero-sub">Follow the records from purchase to retirement across ${lessons.length} lessons, 110 SQL challenges, and 1,713 real tables.</p>
        <div class="atlas-hero-ctas">
          <a class="atlas-primary${fromPicker ? ' from-picker' : ''}" href="#${E(resumeLink(resume))}" aria-label="${E(action + ' · ' + title)}"><span>${E(action)}</span><span class="atlas-btn-arrow" aria-hidden="true">${ICON_ARROW_RIGHT}</span></a>
          <a class="atlas-hero-ghost" href="#learn">Browse ${lessons.length} lessons</a>
        </div>
      </div>
      <div class="atlas-console-wrap">
        <article class="atlas-task">
          <div class="atlas-task-winbar">
            <div class="atlas-frame-title"><span class="atlas-window-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="atlas-task-meta">${resume.firstVisit ? 'Your first lesson' : 'Continue learning'} · ${E(lesson?.id || (isExercise ? 'Exercise ' + resume.id : 'SQL'))}</span></div>
            <span class="atlas-task-pct tabular">${count}/${lessons.length} complete · ${pct}%</span>
          </div>
          <div class="atlas-task-grid">
            <div class="atlas-task-main">
              <h2>${E(title)}</h2>
              <p>${E(lesson?.module || (isExercise ? 'SQL practice' : 'SQL workspace'))} — resume right where you left off with interactive guides, visualizers, and SQL checks.</p>
              <div class="atlas-task-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>
              <div class="atlas-task-actions">
                <a class="atlas-task-launch" href="#${E(resumeLink(resume))}"><span>Open ${lesson ? 'lesson' : 'workspace'}</span>${ICON_ARROW_RIGHT}</a>
                <a class="atlas-secondary" href="#progress">My Learning dashboard</a>
              </div>
            </div>
            <div class="atlas-task-side" aria-label="Quick workspaces">
              <a class="atlas-quick-row" href="#sql-real"><span>Restored EAM 11.6 SQL</span><code>1,713 tables</code></a>
              <a class="atlas-quick-row" href="#er/R5EVENTS"><span>Visual ER Explorer</span><code>R5EVENTS</code></a>
              <a class="atlas-quick-row" href="#technical"><span>Triggers &amp; Procs</span><code>4,034 objects</code></a>
            </div>
          </div>
        </article>
      </div>
      ${atlasMountains()}
    </section>
    <div class="atlas-home-body">${resume.firstVisit ? lifecycle + workspaces : workspaces + lifecycle}
    ${learningDashboard()}
    </div>${closingAndFooter}</div>`;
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
