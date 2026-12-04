(async()=>{
write('learnerFullName','Sample Learner');
write('sqlTutorialDone',SQL_TUTORIAL.chapters.map(g=>g.id));
write('tutorialGuides',Object.fromEntries(tutorialProjects.map(g=>[g.id,{passed:true,draft:g.solution}])));
const tracks=()=>EAMCertificates.getCertificateTracks().filter(t=>t.key.startsWith('sql')).map(t=>t.evaluate().eligible);
const before=tracks();
for(const g of [...tutorialProjects,...tutorialGuides]){
 location.hash='sql-tutorial/'+guideRoute(g.id);
 await new Promise(r=>window.addEventListener('hashchange',r,{once:true}));
 const editor=$('guideAnswer');
 if(!editor||document.querySelectorAll('#guideAnswer').length!==1)return g.id+' editor';
 if(g.reference)continue;
 document.querySelectorAll('input[name=guideCheck]')[g.correct].click();
 if(projectChecks[g.id]){
 editor.value=g.answer[1].map(row=>'SELECT '+row.map((v,i)=>JSON.stringify(v)+' AS '+g.answer[0][i]).join(',')).join(' UNION ALL ');
 editor.oninput();
 await $('gradeGuide').onclick();
 if(!$('guideFeedback').textContent.includes('Changed dataset failed'))return [g.id,$('guideFeedback').textContent]
 }
 editor.value=g.solution||'SELECT 1'; editor.oninput();
 await $('gradeGuide').onclick();
 if(!guideState(g.id).passed)return [g.id,$('guideFeedback').textContent];
}
return [before,tracks(),read('certificates',[]).map(c=>c.courseKey)]
})()