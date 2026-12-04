const vm=require('vm'),fs=require('fs'),assert=require('assert');
let row;
const store=()=>{const data=new Map;return {setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null,removeItem:k=>data.delete(k)}};
function device(){
 const ctx={localStorage:store(),sessionStorage:store(),addEventListener(){},setTimeout(){},clearTimeout(){},EAM_SUPABASE:{url:'mock',anonKey:'mock'}, fetch:async(url,o)=>{
 if(o.body)row=JSON.parse(o.body);
 return Response.json(row?[row]:[])
 }};
 ctx.window=ctx;
 vm.runInNewContext(fs.readFileSync('profiles.js','utf8'),ctx);
 return ctx.EAMProfiles
}
(async()=>{
const a=device(),b=device(),id='sainath',k='tutorialGuides';
for(const d of [a,b])d.setActiveProfileId(id);
a.writeFor(id,k,{x:{draft:'one'}});b.writeFor(id,k,{y:{draft:'two'}});
for(const d of [a,b,a])await d.pullFromSupabase(id);
assert.equal(a.readFor(id,k).y.draft,'two');
for(const [d,draft] of [[a,'left'],[b,'right']])d.writeFor(id,k,{...d.readFor(id,k),x:{draft}});
for(const d of [a,b])await d.pullFromSupabase(id);
assert.equal(b.readFor(id,'syncConflicts')[0].remote.draft,'left');
console.log('merged independent drafts, retained conflicting copies')
})()
