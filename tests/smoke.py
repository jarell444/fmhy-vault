"""Run with Python Playwright and Chromium installed: python tests/smoke.py"""
import json
import shutil
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / "www"
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
legacy = {"https://example.org": {"url": "https://example.org", "title": "Legacy"}}
errors = []
with sync_playwright() as engine:
    browser = engine.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width": 360, "height": 800})
    page.set_default_timeout(4000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("localStorage.setItem('fmhy_pinned_essentials_v1', JSON.stringify(" + json.dumps(legacy) + "))")
    partial_sync = False

    def respond(route):
        if partial_sync and "privacy" in route.request.url:
            route.fulfill(status=503)
        else:
            route.fulfill(body="# Audio\n* ⭐ [Editor](https://editor.example) - Edit / [Manual](https://manual.example)\n* [Player](https://player.example) - Play audio")

    def click(action):
        page.locator('[data-action="' + action + '"]').first.click()

    page.route("https://raw.githubusercontent.com/**", respond)
    page.goto(f"http://127.0.0.1:{server.server_port}")
    page.wait_for_selector(".rail")
    page.wait_for_function("!syncing")
    assert page.locator(".rail").inner_text().endswith("Legacy")
    assert page.locator("article").count() == 1
    page.locator("summary").click()
    assert page.locator("details a").is_visible()
    click("go:Search")
    page.fill("#query", "player")
    click("save:0")
    click("menu:0")
    click("pin")
    click("menu:0")
    page.on("dialog", lambda d: d.accept("Media"))
    click("create")
    click("go:Saved")
    click("mode:Collections")
    click("folder:0")
    assert "Player" in page.locator("section").inner_text()
    click("go:Settings")
    click("go:Appearance")
    click("theme:Material")
    click("density:Compact")
    click("go:Settings")
    click("go:Backup & restore")
    with page.expect_download() as download:
        click("export")
    saved = json.loads(download.value.path().read_text())
    assert saved["items"][0]["groups"] == ["Media"]
    assert saved["items"][0]["pinned"]
    page.evaluate("library.items=[];library.groups=[];persist()")
    for data in (legacy, saved):
        page.set_input_files("#backup", {"name":"backup.json","mimeType":"application/json","buffer":json.dumps(data).encode()})
        page.wait_for_function("library.items.length === " + str(1 if data == legacy else 2))
    click("go:Settings")
    click("go:Base64 utility")
    page.fill("#raw", "Hello")
    click("encode")
    assert page.input_value("#output") == "SGVsbG8="
    click("go:Home")
    partial_sync = True
    click("sync")
    page.wait_for_function("!syncing")
    assert page.evaluate("resources.length") == 18
    page.route("https://raw.githubusercontent.com/**", lambda route: route.abort())
    page.reload()
    page.wait_for_selector(".Material.Compact .rail")
    assert page.evaluate("resources.length") == 18
    assert page.evaluate("library.items.find(i=>i.title==='Player').groups[0]") == "Media"
    for width in (320, 390, 600):
        page.set_viewport_size({"width": width, "height": 800})
        for tab in ("Home", "Browse", "Saved", "Settings"):
            click("go:" + tab)
            assert page.evaluate("document.body.scrollWidth<=innerWidth"), (width, tab)
    assert not errors, errors
    browser.close()
server.shutdown()
