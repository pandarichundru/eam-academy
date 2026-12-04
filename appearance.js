(() => {
  const root = document.documentElement;
  root.dataset.theme = 'light';
  root.style.colorScheme = 'light';
  document.addEventListener('DOMContentLoaded', () => {
    root.dataset.theme = 'light';
    const frame = document.querySelector('.asset-lifecycle-frame');
    if (frame?.contentDocument) {
      frame.contentDocument.documentElement.dataset.theme = 'light';
    }
  });
})();

document.addEventListener('DOMContentLoaded',()=>{
  if(window!==window.top || !/database-reference\.html|asset-lifecycle\.html|sql-formatter\//.test(location.pathname))return;
  let context;
  try {context=JSON.parse(sessionStorage.getItem('academyToolReturn'));} catch {return;}
  if(!context || context.path!==location.pathname || context.profile!==sessionStorage.getItem('eam3:unlockedProfile'))return;
  const origin=new URL(context.origin);
  if(origin.origin!==location.origin || document.referrer.split('#')[0]!==origin.href.split('#')[0])return;
  const back=document.createElement('a');
  back.href=origin.href;
  back.className='button';
  back.textContent='← Return to '+context.title;
  document.body.prepend(back);
});
