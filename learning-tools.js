// All task state is scoped by the existing profile store.
function nextLearningTask() {
  const task = read('resumeTask', null);
  if (task && ['lesson', 'exercise', 'sql', 'sql-real'].includes(task.route)) return task;
  const lesson = lessons.find(item => item.id === read('lastLesson', ''));
  if (lesson) return {route: 'lesson', id: lesson.id, label: 'Continue ' + lesson.title};
  const exercise = Number(read('lastExercise', 0));
  if (exercise) return {route: 'exercise', id: String(exercise), label: 'Continue exercise ' + exercise};
  if (done.length) {
    const next = lessons.find(item => !done.includes(item.id));
    if (next) return {route: 'lesson', id: next.id, label: 'Continue ' + next.title};
    const last = lessons.find(item => item.id === done[done.length - 1]);
    if (last) return {route: 'lesson', id: last.id, label: 'Review ' + last.title};
  }
  return {route: 'lesson', id: 'INTRO01', label: 'Start first lesson', firstVisit: true};
}

function resumeLink(task) {
  return task.route + (task.id ? '/' + U(task.id) : '');
}

let stopTrackingTask = () => {};
function trackTask(route, id) {
  const lesson = route === 'lesson' && lessons.find(item => item.id === id);
  const editor = $('sqlText');
  if (!lesson && !(route === 'exercise' && $('answerSQL')) && !(['sql','sql-real'].includes(route) && editor)) return;
  const key = route + '/' + id;
  const selected = editor && ($('sqlExample')?.selectedOptions[0] || $('realSqlExample')?.selectedOptions[0]);
  const label = lesson ? 'Continue ' + lesson.title : route === 'exercise' ? 'Continue exercise ' + id :
    'Resume ' + (route === 'sql-real' ? 'restored' : 'synthetic') + ' SQL Lab' + (selected?.value ? ' · ' + selected.textContent : '');
  const title = route === 'exercise' ? document.querySelector('.lab-question h1')?.textContent : undefined;
  write('resumeTask', {route, id, label, title});
  const saved = read('workspaceDrafts', {})[key];
  if (editor && typeof saved === 'string') editor.value = saved;
  const offset = lesson ? read('readingPositions', {})[key] || 0 : 0;
  if (offset) window.scrollTo({top: offset, behavior: 'instant'});
  const profile = window.EAMProfiles.getActiveProfileId();
  // Save against the originating profile even during sign-out or a profile switch.
  function save(name, value) {
    const profiles = window.EAMProfiles;
    const values = profiles.readFor(profile, name, {});
    if (values[key] === value) return;
    profiles.writeFor(profile, name, {...values, [key]: value});
  }
  const saveDraft = () => save('workspaceDrafts', editor.value);
  let position = offset;
  const rememberPosition = () => { position = window.scrollY; };
  const flush = () => {
    if (editor) saveDraft();
    if (lesson) save('readingPositions', position);
  };
  if (lesson) window.addEventListener('scroll', rememberPosition, {passive: true});
  editor?.addEventListener('input', saveDraft);
  window.addEventListener('pagehide', flush);
  stopTrackingTask = () => {
    flush();
    window.removeEventListener('pagehide', flush);
    window.removeEventListener('scroll', rememberPosition);
    editor?.removeEventListener('input', saveDraft);
    stopTrackingTask = () => {};
  };
}

function learningDialog(title, body, origin, className) {
  const dialog = document.createElement('dialog');
  dialog.className = 'learning-dialog ' + className;
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = '<div class="row between"><h2>' + E(title) + '</h2><button type="button" data-close>Close</button></div>' + body;
  document.body.append(dialog);
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  const close = () => dialog.close();
  window.addEventListener('hashchange', close);
  dialog.addEventListener('close', () => {
    window.removeEventListener('hashchange', close);
    dialog.remove();
    if (origin?.isConnected) origin.focus({preventScroll:true});
  }, {once:true});
  dialog.showModal();
  return dialog;
}

function inspectField(t, c, origin) {
  const relations = [];
  for (const fk of t.out_fks || []) for (const [child,parent] of fk.cols) {
    if (child === c[0]) relations.push(t.name + '.' + child + ' → ' + fk.to + '.' + parent);
  }
  for (const fk of t.in_fks || []) for (const [child,parent] of fk.cols) {
    if (parent === c[0]) relations.push(fk.from + '.' + child + ' → ' + t.name + '.' + parent);
  }
  learningDialog(c[0], '<p><code>' + E(t.name) + '</code> · ' + E(c[1]) + (c[2] ? ' · nullable' : ' · required') +
    '</p><p>' + E(c[4]) + '</p><p>' + E(c[6]) + '</p><h3>Foreign keys</h3>' +
    (relations.length ? '<ul>' + relations.map(text => '<li>' + E(text) + '</li>').join('') + '</ul>' : '<p>No foreign key listed for this field.</p>') +
    A('sql-real/' + U(t.name), 'Try in SQL Lab', 'button'), origin, 'field-sheet');
}

let searchItems;
async function searchIndex() {
  if (!searchItems) searchItems = Promise.all([library('tables'), getPractice(), asset('data/search-catalog.json'),loadRealExercises()]).then(([tables, practice,technical,real]) => {
    const entries = [];
    function add(kind, name, route, extra = '', field = null) {
      entries.push({kind, name, route, field, searchable:(name + ' ' + extra).toLowerCase()});
    }
    for (const t of tables) {
      add('Table', t.name, 'table/' + U(t.name), t.title+(t.name==='R5EVENTS'?' work order':''));
      for (const c of t.cols) add('Field', c[0], '', t.name + ' ' + c[4], [t,c]);
    }
    for (const [kind,name,route] of technical) add(kind,name,route);
    for (const x of real.exercises || real) add('Exercise',x.title,'sql-real/ex/'+U(x.id));
    for (const q of quizzes) {
      const lesson=lessons.find(l=>l.title===q.lesson);
      if(lesson)add('Quiz',q.q,'lesson/'+lesson.id,q.module);
    }
    for (const l of lessons) {
      const fp = (typeof firstPrinciples !== 'undefined' && firstPrinciples[l.id]) || {};
      add('Lesson', l.title, 'lesson/' + U(l.id), [l.concept, fp.bedrock, fp.mentalModel, fp.failureMode].filter(Boolean).join(' '));
    }
    if (window.EAMArchitecture) {
      for (const op of window.EAMArchitecture.ARCH_OPERATIONS) add('Architecture', op.title, 'architecture/' + U(op.id), op.layerSummary + ' ' + op.tables.join(' '));
      for (const tc of window.EAMArchitecture.TROUBLESHOOT_CASES) add('Troubleshoot', tc.symptom, 'troubleshoot/' + U(tc.id), tc.rootCause + ' ' + tc.causes.join(' '));
    }
    for (const [key,c] of Object.entries(guidedCases)) add('Guided practice',c.title,'simulator/guide-'+key,c.table+' '+(c.row.order_id?'work order':''));
    add('Simulator', 'Work Orders Simulator (R5EVENTS)', 'simulator/wo', 'create close work order status');
    add('Simulator', 'Stores & Stock Issues Simulator (R5STOCK)', 'simulator/stock', 'issue part reservation available on hand');
    add('Simulator', 'PO Receipts Simulator (R5RECEIPTS)', 'simulator/po', 'partial receipt purchase order');
    add('Simulator', 'Flex SQL Validation Sandbox', 'simulator/flex', 'flex sql trigger validation');
    for (const x of practice.exercises) add('Exercise', x.title, 'exercise/' + x.id, [x.prompt, x.reason, x.sql, /\bJOIN\b/i.test(x.sql) ? 'joins' : '', ...x.tables].filter(Boolean).join(' '));
    add('SQL example','Work orders without activities','sql/trace-left','missing activities unmatched left join');
    return entries;
  }).catch(error => { searchItems = null; throw error; });
  return searchItems;
}

function openTaskSearch(initial = '') {
  if (document.body.dataset.view === 'profiles' || document.querySelector('dialog[open]')) return;
  const origin = document.activeElement;
  const dialog = learningDialog('Search the academy',
    '<label>Task, table, or field<input type="search" data-term placeholder="Try @R5EVENTS, #ex joins, or > commands"></label><p data-status role="status"></p><div data-results></div>', origin, 'task-search');
  const input = dialog.querySelector('[data-term]'), results = dialog.querySelector('[data-results]');
  input.value = initial;
  input.focus();
  async function render() {
    const q = input.value.trim().toLowerCase();
    results.replaceChildren();
    const status = dialog.querySelector('[data-status]');
    if (!q) { status.textContent = 'Enter a name or describe a task.'; return; }
    status.textContent = 'Searching…';
    try {
      let partial=false;
      const entries = await searchIndex().catch(()=>{
        partial=true;
        return lessons.map(l=>({kind:'Lesson',name:l.title,route:'lesson/'+l.id,searchable:(l.title+' '+l.concept).toLowerCase()}));
      });
      if (input.value.trim().toLowerCase() !== q || !dialog.open) return;
      const prefix = q.startsWith('@')?'Table':q.startsWith('#ex')?'Exercise':q.startsWith('>')?'Command':'';
      const term = q.slice(prefix==='Exercise'?3:prefix?1:0).trim();
      const words = term.split(/\s+/);
      const personal = lessons.flatMap(l => [
        ...(marks.includes(l.id)?[{kind:'Bookmark',name:l.title,route:'lesson/'+l.id,searchable:l.title.toLowerCase()}]:[]),
        ...(notes[l.id]?[{kind:'Note',name:l.title,route:'lesson/'+l.id,searchable:(l.title+' '+notes[l.id]).toLowerCase()}]:[])
      ]);
      const commands = [['Continue learning',resumeLink(nextLearningTask())],['Open SQL workbench','sql'],['Switch profile','profiles'],['Open database reference','database'],['Toggle sidebar','sidebar']];
      if ($('formatSQL')) commands.push(['Format SQL','format']);
      const corpus=prefix==='Command'?commands.map(([name,route])=>({kind:'Command',name,route,searchable:name.toLowerCase()})):[...personal,...entries];
      const hits = corpus.filter(x => (!prefix || x.kind===prefix) && words.every(w => x.searchable.includes(w)));
      const rank = x => x.name.toLowerCase() === term ? 0 : x.name.toLowerCase().startsWith(term) ? 1 : 2;
      hits.sort((a,b) => rank(a)-rank(b));
      status.textContent = hits.length ? 'Showing ' + Math.min(12,hits.length) + ' of ' + hits.length + ' matches.' : 'No matches in tasks or identifiers.';
      if(partial)status.textContent+=' Technical index unavailable. Searching local lessons and personal items.';
      function highlight(name){
        const start=term?name.toLowerCase().indexOf(term):-1;
        return start<0?E(name):E(name.slice(0,start))+'<mark>'+E(name.slice(start,start+term.length))+'</mark>'+E(name.slice(start+term.length));
      }
      results.innerHTML = hits.slice(0,12).map((x,i) => '<button type="button" data-hit="' + i + '"><small>' + E(x.kind) + '</small> ' + highlight(x.name) + (x.field ? ' · ' + E(x.field[0].name) : '') + '</button>').join('') + A('search/' + U(input.value.trim()), 'Search all documentation');
      results.querySelector('a').onclick = () => dialog.close();
      results.querySelectorAll('button').forEach((btn,i) => btn.onclick = () => {
        const item = hits[i];
        if (item.field) inspectField(...item.field, btn);
        else {
          dialog.close();
          if(item.kind==='Command' && item.route==='theme'){
            document.querySelector('[data-appearance]').click();
          }else if(item.route==='database')location.href='data/database-reference.html';
          else if(item.route==='format')$('formatSQL')?.click();
          else if(item.route==='sidebar')$('menu')?.click();
          else location.hash=item.route;
        }
      });
    } catch { status.textContent = 'Search index unavailable. Try again.'; }
  }
  let timer; input.oninput = () => {clearTimeout(timer);timer=setTimeout(render,100);};
  dialog.addEventListener('close',()=>clearTimeout(timer),{once:true});
  results.onkeydown = event => {
    if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
    const links = [...results.querySelectorAll('button,a')];
    const index = links.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1);
    event.preventDefault();
    (links[Math.min(index,links.length-1)] || input).focus();
  };
  input.onkeydown = event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); results.querySelector('button,a')?.focus(); }
    if (event.key === 'Enter') { event.preventDefault(); results.querySelector('button,a')?.click(); }
  };
  render();
}

const traceExamples = [
  {id:'join', title:'One order, multiple activities', select:'e.EVT_CODE, a.ACT_ACT', join:'JOIN', filter:'WHERE e.EVT_CODE = 101'},
  {id:'left', title:'Work orders without activities', select:'e.EVT_CODE, a.ACT_ACT', join:'LEFT JOIN', filter:'WHERE a.ACT_EVENT IS NULL'},
  {id:'count', title:'Count activities per work order', select:'e.EVT_CODE, COUNT(a.ACT_ACT) AS activities', join:'LEFT JOIN', filter:'GROUP BY e.EVT_CODE'}
];
function traceQuery(x) {
  return 'SELECT ' + x.select + '\nFROM R5EVENTS e\n' + x.join + ' R5ACTIVITIES a ON a.ACT_EVENT = e.EVT_CODE\n' + x.filter + '\nORDER BY 1, 2;';
}
function wireTrace(id) {
  const host = document.createElement('section');
  host.className = 'section';
  host.innerHTML = '<h2>Why did this row appear?</h2><div class="row">' +
    traceExamples.map(x => A('sql/trace-' + x.id, x.title, 'button')).join('') + '</div><div data-trace></div>';
  $('main').append(host);
  const x = traceExamples.find(x => id === 'trace-' + x.id);
  if (!x) return;
  const sql = traceQuery(x);
  $('sqlText').value = sql;
  const out = host.querySelector('[data-trace]');
  out.innerHTML = '<p>Select a row from the example to trace its inputs.</p><pre>' + E(sql) + '</pre>';
  Promise.all([runTrainingQuery(sql), runTrainingQuery('SELECT EVT_CODE, EVT_STATUS FROM R5EVENTS ORDER BY EVT_CODE'),
    runTrainingQuery('SELECT ACT_EVENT, ACT_ACT, ACT_TRADE FROM R5ACTIVITIES ORDER BY ACT_EVENT, ACT_ACT')]).then(([result,orders,activities]) => {
    out.insertAdjacentHTML('beforeend', '<p>' + result.columns.map(E).join(' · ') + '</p><div class="row">' +
      result.rows.map((row,i) => '<button data-row="' + i + '">' + row.map(v => E(v ?? 'NULL')).join(' · ') + '</button>').join('') + '</div><div data-source aria-live="polite"></div>');
    const source = out.querySelector('[data-source]');
    out.querySelectorAll('[data-row]').forEach((btn,i) => btn.onclick = () => {
      const [key,value] = result.rows[i];
      const matches = activities.rows.filter(row => row[0] === key);
      const inputs = x.id === 'join' ? matches.filter(row => row[1] === value) : matches;
      const explanation = x.id === 'count' ? 'COUNT(ACT_ACT) counts the ' + matches.length + ' matching activity rows.' : x.id === 'left' ?
        'The order has no activity. LEFT JOIN keeps it and supplies NULL for the activity columns.' :
        'This order has ' + matches.length + ' activities. Each produces a separate result row. The selected row uses activity ' + value + '.';
      source.innerHTML = '<div class="trace-input"><h3>1 · Work order</h3>' + table(orders.columns,orders.rows.filter(row => row[0] === key)) +
        '<h3>2 · Contributing activities</h3>' + (inputs.length ? table(activities.columns,inputs) : '<p>Zero matching rows</p>') +
        '<p><strong>3 · Result</strong> ' + E(explanation) + '</p></div>';
      out.querySelectorAll('[data-row]').forEach(item => item.setAttribute('aria-pressed', String(item === btn)));
    });
  }).catch(error => { out.append(document.createTextNode(error.message)); });
}

const METHOD_STAGES = [
  ['Bedrock & Model', 'Understand the fundamentals and build a mental model.'],
  ['Pause & Predict', 'Stop and predict what will happen before revealing the next step.'],
  ['Execute Walkthrough', 'Practise the concept through a step-by-step practical walkthrough.'],
  ['Check Failure Mode', 'Understand possible errors, failure scenarios, and troubleshooting approaches.'],
  ['Feynman & Quiz', 'Explain the concept in your own words and test your understanding through a quiz.']
];

function aboutMethodLink(className = '') {
  return '<a href="#method" class="about-method-link' + (className ? ' ' + className : '') + '" data-about-method>About this method</a>';
}

function methodStagesHtml() {
  return '<p class="muted">Every lesson follows a five-stage First Principles and Claude Method learning loop:</p>'
    + '<ol class="method-modal-list">'
    + METHOD_STAGES.map(([name, desc]) => '<li><strong>' + E(name) + ':</strong> ' + E(desc) + '</li>').join('')
    + '</ol>';
}

function openMethodModal(origin) {
  if (document.querySelector('dialog[open]')) document.querySelectorAll('dialog[open]').forEach(d => d.close());
  const dialog = learningDialog(
    'About this method',
    methodStagesHtml() + '<div class="row between mt-md"><a href="#method" data-full-method>Open study prompts &amp; examples</a><button type="button" class="primary" data-close-method>Got it</button></div>',
    origin || document.activeElement,
    'method-dialog'
  );
  dialog.querySelector('[data-close-method]').onclick = () => dialog.close();
  dialog.querySelector('[data-full-method]').onclick = () => dialog.close();
  return dialog;
}

document.addEventListener('click', e => {
  const trigger = e.target.closest('[data-about-method]');
  if (!trigger) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  openMethodModal(trigger);
});
