from playwright.sync_api import sync_playwright
with sync_playwright() as w:
    browser=w.chromium.launch(channel='chrome')
    p=browser.new_page()
    p.add_init_script("sessionStorage.setItem('eam3:activeProfile','sainath')")
    p.goto('http://localhost:8000/#sql-tutorial/first-select')
    e=p.get_by_label('Your SQL',exact=True)
    e.fill('SELECT 42 AS x')
    e.press('Tab')
    assert p.evaluate('document.activeElement.id')=='practiceRun'
    p.keyboard.press('Enter')
    p.wait_for_function("document.querySelector('#practiceResult').innerText.includes('42')")
    p.reload()
    assert e.input_value()=='SELECT 42 AS x'
    for width in [390,640,1280]:
        p.set_viewport_size({'width':width,'height':800})
        for route in ['home','learn','sql','sql-tutorial/first-select','sql-tutorial/project-backlog','progress']:
            p.evaluate('(r)=>location.hash=r',route)
            p.wait_for_timeout(350)
            p.screenshot(path=f"shot-{width}-{route.replace('/','-')}.png")
            print(route,width,p.evaluate('document.documentElement.scrollWidth'))
    from PIL import Image,ImageChops
    from pathlib import Path
    import shutil
    base='http://localhost:8000/'
    old=browser.new_page()
    old.add_init_script("sessionStorage.setItem('eam3:activeProfile','sainath')")
    old.goto(base+'prior/#sql-tutorial/first-select')
    old.locator('#guideAnswer').fill('SELECT 42 AS x')
    old.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    for width in [390,1280]:
        old.set_viewport_size({'width':width,'height':800})
        for route in ['home','learn','sql','sql-tutorial/first-select','sql-tutorial/project-backlog','progress']:
            old.evaluate('(r)=>location.hash=r',route)
            old.wait_for_timeout(400)
            file=f"shot-{width}-{route.replace('/','-')}.png"
            old.screenshot(path='shot-base-'+file)
            diff=ImageChops.difference(Image.open(file).convert('RGB'),Image.open('shot-base-'+file).convert('RGB'))
            print('AUDIT screenshot',width,route,diff.getbbox())
    for path in 'sw.js app.js profiles.js certificates.js sql-tutorial.js sql-formatter/app.js data/database-reference.html data/database-reference.js'.split():
        shutil.copy(path,'prior/'+path)
    svg=Path('prior/academy.svg')
    svg.rename('prior/temp.svg')
    update="""async()=>{let r=await navigator.serviceWorker.getRegistration();await r.update();let s=r.installing;if(!s)return 'missing';return new Promise(resolve=>s.onstatechange=()=>{if(['activated','redundant'].includes(s.state))resolve(s.state)})}"""
    print('AUDIT interruption',old.evaluate(update))
    Path('prior/temp.svg').rename(svg)
    print('AUDIT retry',old.evaluate(update))
    old.context.set_offline(True)
    old.goto(base+'prior/#sql-tutorial/first-select')
    old.reload()
    assert old.locator('#guideAnswer').input_value()=='SELECT 42 AS x'
    assert old.evaluate("typeof projectChecks")=='object'
    print('AUDIT offline upgraded')
    p.goto(base+'#sql-tutorial/first-select')
    p.locator('#guideAnswer').wait_for()
    result=p.evaluate(Path('grade.js').read_text())
    print('AUDIT grades',result)
    assert result[1]==[True]*3
    ctx=w.chromium.launch_persistent_context('/tmp/zoom-review',channel='chrome',no_viewport=True,args=['--window-size=1280,900'])
    z=ctx.pages[0]
    z.goto('chrome://settings/appearance')
    z.evaluate('new Promise(r=>chrome.settingsPrivate.setDefaultZoom(2,r))')
    z.add_init_script("sessionStorage.setItem('eam3:activeProfile','sainath')")
    z.goto(base+'#sql-tutorial/project-backlog')
    z.locator('#guideAnswer').fill('SELECT 42 AS x')
    z.keyboard.press('Tab')
    z.keyboard.press('Enter')
    z.wait_for_function("document.querySelector('#practiceResult').innerText.includes('42')")
    print('AUDIT zoom',z.evaluate('[devicePixelRatio,innerWidth,document.documentElement.scrollWidth]'))
    print('AUDIT accessibility',z.locator('#practiceResult').aria_snapshot())
    z.screenshot(path='shot-zoom.png')
