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
    # Reproduce guide links and comparison rows from the Music directory.
    page.evaluate("""() => {
      resources = parseFMHYMarkdown([
        '## ▷ Streaming Apps',
        '* 🌐 **[/music streaming/](https://example.org)** or [Wiki](https://wiki.example) - Streaming Service Comparisons',
        '* ↪️ **[Spotify Clients](https://www.reddit.com/r/FREEMEDIAHECKYEAH/wiki/audio/)**',
        '## Audio Players',
        '* [Player](https://github.com/example/player)',
      ].join('\\n'), 'audio', 'Music')
    }""")
    page.set_viewport_size({"width": 360, "height": 800})
    click("go:Browse")
    click("go:audio")
    assert page.locator("article").count() == 3
    assert "Music Streaming" in page.locator("article").first.inner_text()
    assert page.locator("article small").first.inner_text() == "Streaming Service Comparisons"
    assert page.locator("article small").nth(1).inner_text() == "reddit.com"
    page.wait_for_selector('.mark.loaded img[src="brands/spotify.svg"]')
    assert page.locator("article .mark svg").first.is_visible()
    click("subcategories")
    assert "3" in page.locator(".options .active").inner_text()
    page.fill("#subcategories input", "players")
    page.locator(".options button").click()
    page.wait_for_selector("#subcategories", state="hidden")
    assert page.locator("article").count() == 1
    click("subcategories")
    assert "Audio Players" in page.locator(".options .active").inner_text()
    page.go_back()
    page.wait_for_selector("#subcategories", state="hidden")
    assert page.locator(".sub-trigger").inner_text() == "Audio Players"
    click("subcategories")
    page.keyboard.press("Escape")
    page.wait_for_selector("#subcategories", state="hidden")
    click("subcategories")
    page.locator(".options button").first.click()
    page.wait_for_selector("#subcategories", state="hidden")
    assert page.locator("article").count() == 3
    click("go:Settings")
    click("go:Appearance")
    click("icons:Online")
    page.route("https://icons.duckduckgo.com/**", lambda route: route.abort())
    with page.expect_request("https://icons.duckduckgo.com/ip3/example.org.ico"):
        click("go:Browse")
        click("go:audio")
    page.wait_for_selector("article:first-of-type .mark img", state="detached")
    assert page.locator("article .mark svg").first.is_visible()
    click("go:Settings")
    click("go:About FMHY Vault")
    assert page.locator(".about").is_visible()
    assert page.locator(".stats").inner_text().startswith("3")
    click("go:Settings")
    click("go:Base64 utility")
    for action in ("paste", "decodeText", "encode", "copyOutput"):
        assert page.locator(f'[data-action="{action}"]').bounding_box()["height"] >= 44
    page.fill("#raw", "SGVsbG8=")
    click("decodeText")
    assert page.input_value("#output") == "Hello"
    click("go:Settings")
    click("go:Privacy")
    assert not page.is_checked("#remember")
    page.check("#remember")
    page.evaluate("""() => {
      resources = Array.from({length: 40}, (_, i) => ({
        ...resources[2], url: 'https://github.com/example/' + i, title: 'Player ' + i
      }));
      library.groups = Array.from({length: 25}, (_, i) => 'Collection ' + i);
      main.addEventListener('click', e => {
        if (e.target.closest('.row a')) e.preventDefault();
      });
    }""")
    click("go:Browse")
    click("go:audio")
    click("sort")
    click("order:Z–A")
    assert page.locator("article").first.inner_text().startswith("Player 9")
    page.locator(".row a").first.click()
    click("go:Home")
    assert "Recently visited" in page.locator("main").inner_text()
    assert page.evaluate("visitUrls().length") == 1
    click("go:Browse")
    click("go:audio")
    page.locator(".row a").nth(10).click(delay=650)
    page.wait_for_selector("#actions[open]")
    assert page.evaluate("visitUrls().length") == 1
    before = page.evaluate("scrollY")
    assert before > 0
    page.mouse.move(180, 10)
    page.mouse.wheel(0, 450)
    page.wait_for_timeout(200)
    assert page.evaluate("scrollY") == before
    page.mouse.move(180, 500)
    page.mouse.wheel(0, 450)
    page.wait_for_function("document.querySelector('#actions').scrollTop > 0")
    page.keyboard.press("Escape")
    page.wait_for_selector("#actions", state="hidden")
    assert page.evaluate("scrollY") == before
    page.mouse.wheel(0, 300)
    page.wait_for_function("scrollY > " + str(before))
    click("go:Settings")
    click("go:Privacy")
    page.uncheck("#remember")
    assert page.evaluate("localStorage.getItem(historyKey)") is None
    assert page.evaluate("latestChanges().removed") == 0
    changes = page.evaluate("""directoryChanges(
      [{url:'x'}, {url:'y'}, {url:'z'}],
      [{url:'x'}, {url:'y', title:'New'}, {url:'a'}, {url:'a'}])""")
    assert changes == {"added": 1, "removed": 1, "updated": 1, "examples": ["y", "a"]}
    click("go:Settings")
    click("go:Appearance")
    click("theme:Midnight")
    click("accent:Rose")
    click("header:Plain")
    click("motion:Quick")
    page.check("#haptics")
    page.reload()
    page.wait_for_selector(".Midnight.quick.Compact .appearance")
    assert page.is_checked("#haptics")
    assert page.evaluate("currentAccent()") == "Rose"
    assert page.evaluate("document.body.dataset.header") == "Plain"
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_selector("body.reduce")
    click("go:Browse")
    assert page.evaluate("document.getAnimations().length") == 0
    page.emulate_media(reduced_motion="no-preference")
    click("go:Settings")
    click("go:Appearance")
    click("motion:Off")
    assert page.evaluate("motionOff()")
    page.set_viewport_size({"width": 320, "height": 720})
    page.locator("#size").press("End")
    assert page.locator("output").inner_text() == "21 px"
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    click("resetStyle")
    assert page.evaluate("currentAccent()") == "Cyan"
    assert not page.is_checked("#haptics")
    assert not errors, errors
    browser.close()
server.shutdown()
