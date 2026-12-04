// Run from the repository root with node tests/sql-outcomes.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = vm.createContext({
  window: {},
  importScripts() {},
  initSqlJs: require('../sql-asm.js'),
  fetch: async path => new Response(fs.readFileSync(path)),
  postMessage(result) { context.result = result; }
});
for (const file of ['training-worker.js','sql-tutorial.js']) {
  vm.runInContext(fs.readFileSync(file,'utf8'), context);
}
const {tutorialGuides, tutorialProjects, schemaProbes, projectChecks, gradeMatches} =
  vm.runInContext('({tutorialGuides,tutorialProjects,schemaProbes,projectChecks,gradeMatches})', context);

async function matches(sql, tables, expected) {
  const dataset = tables ? 'tutorial-sandbox' : 'training';
  await context.onmessage({data:{sql,tables,dataset}});
  assert.ok(!context.result.error, context.result.error);
  return gradeMatches(context.result, ...expected);
}

async function audit() {
  const outcomes = new Set();
  for (const g of [...tutorialGuides,...tutorialProjects]) {
    assert.ok(g.outcome && !outcomes.has(g.outcome), g.id);
    outcomes.add(g.outcome);
    if (g.reference) {
      assert.ok(g.explanation, g.id);
      continue;
    }
    assert.ok(g.question && g.choices[g.correct], g.id);
    if (g.walkthrough) continue;
    assert.ok(await matches(g.sql,g.sandbox,g.expected), g.id);
    const fixture = g.sandbox && {...g.sandbox,probe:schemaProbes[g.id]};
    assert.ok(await matches(g.solution,fixture,g.answer), g.id);
    if (!tutorialProjects.includes(g)) continue;
    const check = projectChecks[g.id];
    assert.ok(check.lessons.every(id=>tutorialGuides.some(l=>l.id===id)),g.id);
    const changed = {...fixture,setup:fixture.setup+' '+check.change};
    const [columns,rows] = g.answer;
    const expected = [columns,check.rows];
    const literal = value => typeof value === 'string' ? "'"+value.replaceAll("'","''")+"'" : String(value);
    const fixed = rows.map(row=>'SELECT '+row.map((v,i)=>literal(v)+' AS '+columns[i]).join(',')).join(' UNION ALL ');
    assert.ok(await matches(fixed,fixture,g.answer),g.id);
    assert.ok(!await matches(fixed,changed,expected),g.id);
    assert.ok(await matches(g.solution,changed,expected),g.id);
  }
  console.log(outcomes.size+' outcomes checked');
}
audit().catch(error=>{ console.error(error); process.exitCode=1; });
