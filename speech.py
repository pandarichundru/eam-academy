from playwright.sync_api import sync_playwright
import time,subprocess
with sync_playwright() as w:
    b=w.chromium.launch(channel='chrome',headless=False,args=['--force-renderer-accessibility'])
    p=b.new_page()
    p.add_init_script("sessionStorage.setItem('eam3:activeProfile','sainath')")
    p.goto('http://localhost:8000/#sql-tutorial/project-backlog')
    p.locator('#guideAnswer').fill('SELECT 73 AS saved')
    p.bring_to_front()
    time.sleep(3)
    for key in ['Tab','shift+Tab','Tab','Return']:
        subprocess.run(['xdotool','key',key])
        time.sleep(2)
    time.sleep(4)
    print('AUDIT spoken test result',p.locator('#practiceResult').inner_text())
