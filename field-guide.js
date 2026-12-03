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
// Native scroll, one scheduled frame, no new dependencies or pinned scroll trap.
let stopHomeMotion = () => {};
function startHomeMotion(root) {
  stopHomeMotion();
  const stage = root.querySelector('.hm-route');
  if (!stage || !window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const line = stage.querySelector('.hm-route-ink');
  const steps = [...stage.querySelectorAll('.hm-route-stop')];
  let frame = 0;
  const paint = () => {
    frame = 0;
    if (!stage.isConnected) { stopHomeMotion(); return; }
    const box = stage.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = Math.max(0, Math.min(1,(vh * .85 - box.top) / Math.max(1,box.height + vh * .45)));
    line.style.strokeDashoffset = String(1-p);
    steps.forEach((node,i) => node.classList.toggle('is-reached', p >= i/(steps.length-1)));
    stage.querySelector('.hm-route-count').textContent = String(Math.min(7,Math.floor(p*6)+1)).padStart(2,'0');
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  schedule();
  stopHomeMotion = () => {
    cancelAnimationFrame(frame); window.removeEventListener('scroll',schedule); window.removeEventListener('resize',schedule);
    stopHomeMotion = () => {};
  };
}
function homeRouteVisual() {
  const names = ['Plan','Acquire','Register','Operate','Maintain','Analyze','Retire'];
  const xs = [45,165,285,405,525,645,765];
  const ys = [48,98,48,98,48,98,48];
  const path = 'M45 48 C105 48 105 98 165 98 S225 48 285 48 S345 98 405 98 S465 48 525 48 S585 98 645 98 S705 48 765 48';
  return '<figure class="hm-route" aria-label="Illustrative seven-stage asset lifecycle"><div class="hm-route-label mono"><span>Asset lifecycle / 07 stages</span><span><b class="hm-route-count">07</b> / 07</span></div>'
    + '<svg viewBox="0 0 810 150" role="img" aria-label="Plan, acquire, register, operate, maintain, analyze, retire"><path class="hm-route-ghost" d="'+path+'"/><path class="hm-route-ink" pathLength="1" d="'+path+'"/>'
    + names.map((name,i) => '<g class="hm-route-stop is-reached"><circle cx="'+xs[i]+'" cy="'+ys[i]+'" r="6"/><text text-anchor="middle" x="'+xs[i]+'" y="'+(ys[i]+(i%2?25:-20))+'">'+name+'</text></g>').join('')+'</svg><figcaption>Scroll to trace the asset journey, then explore each stage below.</figcaption></figure>';
}
function fieldHome() {
  const profile = window.EAMProfiles?.getActiveProfile();
  const completed = new Set(Array.isArray(done) ? done : []);
  const count = lessons.filter(l => completed.has(l.id)).length;
  const total = lessons.length;
  const pct = total ? Math.round(100 * count / total) : 0;
  const resume = nextLearningTask();
  const nextLesson = lessons.find(l => !completed.has(l.id));
  const resumedLesson = resume.route === 'lesson' && lessons.find(l => l.id === resume.id);
  const task = resume.route === 'lesson' && (!resumedLesson || completed.has(resumedLesson.id))
    ? nextLesson ? {route:'lesson',id:nextLesson.id,label:'Continue '+nextLesson.title} : {route:'learn',label:'Review curriculum'}
    : resume;
  const day = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Kolkata',weekday:'long',day:'numeric',month:'long'}).format(new Date());
  const quizLesson = q => lessons.find(l => l.module === q.module && String(l.title).toLowerCase() === String(q.lesson).toLowerCase());
  const missed = quizzes.find(q => quizState[q.id] === false && quizLesson(q));
  const recall = missed || quizzes.find(q => quizState[q.id] === undefined && completed.has(quizLesson(q)?.id)) || quizzes.find(q => quizState[q.id] === undefined && quizLesson(q));
  const recallLesson = recall && quizLesson(recall);
  const saved = read('practiceSolved', []);
  const solved = new Set((Array.isArray(saved) ? saved : []).map(Number));
  let exercise = 1;
  while (exercise <= 110 && solved.has(exercise)) exercise++;
  const card = (href, kicker, title, description, action) => '<a class="hm-card" href="#'+E(href)+'"><span class="hm-kicker mono">'+E(kicker)+'</span><h3>'+E(title)+'</h3><p>'+E(description)+'</p><span class="hm-action">'+E(action)+' '+ICON_FLOW_ARROW+'</span></a>';
  const entryTiles = [
    ['learn', 'Curriculum', total+' lessons', ICON_BOOK, 'Functional and technical modules, diagrams and sources.'],
    ['sql-real', 'Real 11.6 SQL Lab', '1,713 tables', ICON_DATABASE, 'Query the restored schema with graded exercises.'],
    ['sql', 'Synthetic SQL Lab', '110 challenges', ICON_TERMINAL, 'Practice joins and reports with instant grading.'],
    ['technical', 'Technical Library', '4,034 objects', ICON_COMPASS, 'Explore triggers, procedures, ER diagrams and the R5/U5 crosswalk.']
  ];
  const modules = Object.entries(groups).map(([name, items]) => {
    const n = items.filter(l => completed.has(l.id)).length;
    const value = items.length ? Math.round(n/items.length*100) : 0;
    return '<a class="hm-module" href="#module/'+U(name)+'"><span class="hm-module-top"><strong>'+E(name)+'</strong><span class="mono tabular">'+n+'/'+items.length+'</span></span><progress value="'+n+'" max="'+Math.max(1,items.length)+'" aria-label="'+E(name)+' completion"></progress><small>'+ (value === 100 ? 'Complete' : n ? 'In progress' : 'Not started')+'</small></a>';
  }).join('');
  const greeting = getIstGreeting().replace(/[.!]$/, '');
  const summary = total && count === total ? 'Curriculum complete. Keep your knowledge fresh with revision and SQL practice.' : count ? count+' of '+total+' lessons complete. Make your next step count.' : 'Start with the big picture, then follow the records that connect each stage of the asset lifecycle.';
  return '<div class="home-content hm">'
    + '<section class="hm-hero" aria-labelledby="hm-title"><div><p class="hm-kicker mono">'+E(day)+'</p><h1 id="hm-title">'+E(greeting)+(profile ? ', <em>'+E(profile.name)+'</em>' : '')+'.</h1><p class="hm-intro">'+E(summary)+'</p><div class="row hero-links">'+A(resumeLink(task),task.label,'button primary')+A('practice','SQL practice','button')+A('pump','Pump case study')+'</div></div>'
    + '<div class="hm-ring" role="img" aria-label="'+pct+' percent, '+count+' of '+total+' lessons complete"><svg viewBox="0 0 128 128" aria-hidden="true"><circle class="hm-ring-track" cx="64" cy="64" r="54"/><circle class="hm-ring-value" cx="64" cy="64" r="54" pathLength="100" stroke-dasharray="'+pct+' 100" transform="rotate(-90 64 64)"/></svg><div><strong>'+pct+'%</strong><small class="mono">'+count+'/'+total+' lessons</small></div></div></section>'
    + '<section class="hm-section"><p class="hm-kicker mono">Today</p><h2>Three small steps</h2><div class="hm-today">'
    + card(resumeLink(task),'Your next step',task.label,'Pick up your learning journey.','Open task')
    + (recallLesson ? card('lesson/'+U(recallLesson.id),missed ? 'Retry a question' : 'Quick recall',recallLesson.title,'Review the lesson and try its knowledge check.','Open lesson') : card('learn','Quick recall','Review what you learned','Revisit a topic to reinforce your knowledge.','Browse curriculum'))
    + (exercise <= 110 ? card('exercise/'+exercise,'SQL practice','Exercise '+exercise+' of 110','Build confidence by querying the training database.','Solve exercise') : card('practice','SQL practice','All 110 exercises solved','Revisit the challenges or try the restored schema.','Review practice'))
    + '</div></section>'
    + '<section class="hm-section"><p class="hm-kicker mono">The big picture</p><h2>The full asset lifecycle</h2><p class="muted">Follow the records that connect each stage, from purchase to retirement.</p>'+homeRouteVisual()+'<iframe class="asset-lifecycle-frame" src="asset-lifecycle.html" loading="lazy" title="Explore the seven asset lifecycle stages" onload="fitLifecycleFrame(this)"></iframe></section>'
    + '<section class="hm-section"><p class="hm-kicker mono">Tools</p><h2>Choose where to work</h2><div class="grid home-tiles">'
    + entryTiles.map(([r,t,meta,icon,d]) => '<a class="tile entry-tile" href="#'+r+'"><div class="entry-head"><span class="entry-icon" aria-hidden="true">'+icon+'</span><span class="pill tabular">'+E(meta)+'</span></div><h3>'+E(t)+'</h3><p>'+E(d)+'</p></a>').join('')
    + '</div></section>'+'<section class="hm-section"><p class="hm-kicker mono">Your path</p><h2>Module by module</h2><div class="hm-modules">'+modules+'</div></section>'+learningDashboard()
    + '<div class="row footer-links">'+A('coverage','Inspect curriculum coverage')+A('flows','Browse business process flows')+'<a href="data/database-reference.html">Database Reference</a><a href="sql-formatter/">Offline SQL Formatter</a>'+aboutMethodLink()+'</div></div>';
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
