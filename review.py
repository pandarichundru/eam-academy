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
