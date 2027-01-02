"""python3 -I tests/browser/performance.py [page] — load time, frame rate and memory with the CPU slowed 4x.
A desktop-browser estimate only; it is not a measurement on a phone."""
import pathlib, sys
from playwright.sync_api import sync_playwright
PAGE = (pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[2] / 'dist-test' / 'neon-mind.html').as_uri()
with sync_playwright() as p:
    br = p.chromium.launch(args=['--js-flags=--expose-gc', '--enable-precise-memory-info'])
    pg = br.new_page(viewport={'width': 360, 'height': 800}, device_scale_factor=2, has_touch=True)
    cdp = pg.context.new_cdp_session(pg)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    pg.goto(PAGE); pg.wait_for_selector('#s-menu.active')
    print('DOM ready: %d ms' % pg.evaluate("performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd"))
    pg.wait_for_timeout(2000); pg.evaluate("NM.UI.closeModal(); NM.Store.data.unlocked=500; NM.Store.data.seen={match:1,blocks:1,logic:1,matrix:1,memory:1,hex:1,shift:1,laser:1}")
    fps = """ms => new Promise(done => { const t = []; let last = performance.now(), end = last + ms;
        (function f(now) { t.push(now - last); last = now; now < end ? requestAnimationFrame(f) : done([Math.round(1000 * t.length / t.reduce((a, b) => a + b, 0)), Math.round(t.sort((a, b) => a - b)[Math.floor(t.length * .95)])]); })(last); })"""
    def busy():
        cdp.send('Performance.enable'); m = lambda: {x['name']: x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
        a = m(); pg.wait_for_timeout(4000); b = m()
        return round((b['TaskDuration'] - a['TaskDuration']) / 4 * 100, 1)
    print('menu idle: main thread busy %s%% of the time' % busy())
    print('menu: %s fps, 95th percentile frame %s ms' % tuple(pg.evaluate(fps, 3000)))
    pg.evaluate("NM.Game.start(NM.Levels.level(401))"); pg.wait_for_timeout(500); pg.evaluate("NM.UI.closeModal(); NM.debug.session.paused=false")
    pg.evaluate("NM.Store.data.boosters.bomb=99")
    pg.click('.boost[data-k="bomb"]'); b = pg.locator('.board').bounding_box()
    pg.mouse.click(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
    print('match cascade: %s fps, 95th percentile frame %s ms' % tuple(pg.evaluate(fps, 1500)))
    cycle = """async () => { for (let n = 1; n <= 80; n++) { NM.Game.start(NM.Levels.level(n)); NM.UI.closeModal(); await new Promise(r => requestAnimationFrame(r)); }
        NM.App.show('menu'); await new Promise(r => setTimeout(r, 1200)); gc(); gc();
        return [Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10, document.querySelectorAll('*').length]; }"""
    def counts():
        heap, nodes = pg.evaluate(cycle)
        cdp.send('Performance.enable'); m = {x['name']: x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
        return heap, nodes, int(m['JSEventListeners'])
    a = counts(); c = counts(); d = counts()
    print('after 80 / 160 / 240 sessions: heap MB %s %s %s, elements %s %s %s, listeners %s %s %s' % (a[0], c[0], d[0], a[1], c[1], d[1], a[2], c[2], d[2]))
    br.close()
