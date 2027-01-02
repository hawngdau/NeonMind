"""python3 -I tests/browser/browser_test.py [screenshot-dir]
Plays the real game in headless Chromium with a touch phone viewport. Run `npm run build:test` first."""
import functools, http.server, json, pathlib, shutil, sys, tempfile, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
PAGE = (ROOT / 'dist-test' / 'neon-mind.html').as_uri()
SHOTS = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'tests' / 'browser' / 'shots'); SHOTS.mkdir(parents=True, exist_ok=True)
errors, fails, passes = [], [], 0

def check(cond, msg):
    global passes
    if cond: passes += 1
    else: fails.append(msg); print('FAIL', msg)

class Game:
    def __init__(self, page): self.pg = page
    def ev(self, js, arg=None): return self.pg.evaluate(js, arg)
    def wait(self, ms): self.pg.wait_for_timeout(ms)
    def modal(self): return self.ev("document.querySelector('#modal').hidden ? '' : document.querySelector('#card').innerText")
    def m(self, i): self.wait(260); self.pg.click(f'#card [data-m="{i}"]')
    def act(self, sel): self.wait(260); self.pg.click(sel)
    def nav(self, to): self.ev(f"NM.App.show('{to}')"); self.wait(150)
    def boost(self, k): self.pg.click(f'.boost[data-k="{k}"]')
    def score(self): return int(self.pg.inner_text('#score'))
    def moves(self): return self.pg.inner_text('#moves')
    def goal(self): return self.pg.inner_text('#goaltext')
    def rich(self): self.ev("Object.keys(NM.Store.data.boosters).forEach(k=>NM.Store.data.boosters[k]=99)")
    def unlock(self): self.ev("NM.Store.data.unlocked=500")
    def start(self, expr):
        self.ev(f"NM.Game.start({expr})"); self.wait(200)
        if self.modal(): self.m('go')
        self.wait(120)
    def level(self, n): self.start(f"NM.Levels.level({n})")
    def idle(self):
        for _ in range(90):
            if self.ev("NM.debug.session && NM.debug.session.over"): self.wait(800); return
            if self.ev("!NM.debug.session || !NM.debug.session.mode.busy()"): return
            self.wait(100)
    def state(self): return self.ev("NM.debug.session.mode.save()")
    def box(self, sel='#stage .board'): return self.pg.locator(sel).first.bounding_box()
    def cellxy(self, r, c, n):
        b = self.box(); return b['x'] + (c + .5) * b['width'] / n, b['y'] + (r + .5) * b['height'] / n
    def click_cell(self, r, c, n): self.pg.mouse.click(*self.cellxy(r, c, n))
    def pos(self, cell, hexa):
        size = self.ev("NM.debug.session.cfg.size")
        geo = self.ev(f"(()=>{{const g=NM.Logic.Flow.{'hex' if hexa else 'square'}({size});return [g.pos,g.width]}})()")
        b = self.box(); u = b['width'] / geo[1]
        return b['x'] + geo[0][cell][0] * u, b['y'] + geo[0][cell][1] * u
    def drag(self, path, hexa):
        self.pg.mouse.move(*self.pos(path[0], hexa)); self.pg.mouse.down()
        for c in path[1:]: self.pg.mouse.move(*self.pos(c, hexa))
        self.pg.mouse.up(); self.wait(60)

    # one solver per mode; each returns when the win dialog should be up
    def win_match(self):
        self.rich()
        for _ in range(45):
            if self.modal(): break
            self.boost('extra'); self.boost('hint'); self.wait(60)
            pts = self.ev("[...document.querySelectorAll('.tile.hint')].map(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})")
            for x, y in pts: self.pg.mouse.click(x, y)
            self.wait(120); self.idle()
    def win_blocks(self):
        self.rich()
        for _ in range(80):
            if self.modal(): break
            self.boost('extra'); self.boost('hint'); self.wait(40)
            t = self.ev("""(()=>{const h=[...document.querySelectorAll('.cell')].map((e,i)=>e.classList.contains('hint')?i:-1).filter(i=>i>=0);
                return h.length?{r:Math.min(...h.map(i=>Math.floor(i/8))),c:Math.min(...h.map(i=>i%8))}:null})()""")
            if not t: self.boost('shuffle'); continue
            self.click_cell(t['r'], t['c'], 8); self.wait(100); self.idle(); self.wait(220)
    def win_flow(self, hexa):
        s = self.state()
        for i, path in enumerate(s['solution']):
            if not s['gone'][i]: self.drag(path, hexa)
    def win_matrix(self):
        s = self.state()
        for r, row in enumerate(s['puzzle']['given']):
            for c, given in enumerate(row):
                if given or self.modal(): continue
                self.pg.click(f'.num[data-r="{r}"][data-c="{c}"]')
                for d in str(s['puzzle']['values'][r][c]): self.pg.click(f'.numpad [data-k="{d}"]')
                self.pg.click('.numpad [data-k="OK"]')
    def win_memory(self):
        for _ in range(6):
            self.idle(); self.wait(150)
            if self.modal(): break
            seq = self.state()['seq']
            if self.ev("NM.debug.session.cfg.variant") == 'reverse': seq = seq[::-1]
            for i in seq: self.pg.click(f'.pad[data-i="{i}"]', force=True); self.wait(50)
            self.wait(800)
    def win_shift(self):
        v = self.ev("NM.debug.session.cfg.variant")
        if v == 'slide':
            for i in reversed(self.state()['p']['trail']):
                if self.modal(): break
                self.pg.click(f'.qtile[data-i="{i}"]')
        elif v == 'rotate':
            s = self.state()
            for i, (m, sol) in enumerate(zip(s['mask'], s['sol'])):
                while m != sol:
                    if self.modal(): return
                    self.pg.click(f'.wire[data-i="{i}"]'); m = ((m << 1) | (m >> 3)) & 15
        else:
            for _ in range(9):
                self.idle()
                if self.modal(): break
                self.pg.click(f'.choice[data-v="{self.state()["q"]["answer"]}"]'); self.wait(500)
    def win_laser(self):
        s = self.state(); n = self.ev("NM.debug.session.cfg.size")
        for i, c in enumerate(s['cells']):
            if self.modal(): break
            if c and c.get('sol') and not c.get('decoy') and c['o'] != c['sol']:
                b = self.box(); u = b['width'] / (n + 1)
                self.pg.mouse.click(b['x'] + u / 2 + (i % n + .5) * u, b['y'] + u / 2 + (i // n + .5) * u); self.wait(40)
    def solve(self):
        mode = self.ev("NM.debug.session.cfg.mode")
        {'match': self.win_match, 'blocks': self.win_blocks, 'logic': lambda: self.win_flow(False), 'hex': lambda: self.win_flow(True),
         'matrix': self.win_matrix, 'memory': self.win_memory, 'shift': self.win_shift, 'laser': self.win_laser}[mode]()
        self.wait(1300)

def watch(pg):
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' and 'net::ERR_' not in msg.text else None)

with sync_playwright() as p:
    br = p.chromium.launch()
    cx = br.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
    pg = cx.new_page(); watch(pg); g = Game(pg); wait = g.wait
    pg.goto(PAGE); wait(600)
    check('Welcome' in g.modal(), 'first run shows the welcome'); pg.screenshot(path=str(SHOTS / 'welcome.png')); g.m('no'); wait(200)
    pg.reload(); wait(600)
    check('Daily reward' in g.modal(), 'login reward offered'); g.m('ok'); wait(200)
    check(g.ev("NM.Store.data.coins") >= 230, 'login coins added')
    coins = g.ev("NM.Store.data.coins"); pg.reload(); wait(600)
    check(not g.modal() and g.ev("NM.Store.data.coins") == coins, 'login reward not repeated after reload')
    check(g.ev("!!document.querySelector('meta[http-equiv=\\'Content-Security-Policy\\']')"), 'content security policy present')
    pg.screenshot(path=str(SHOTS / 'menu.png'))
    for start, to in [('menu', 'campaign'), ('menu', 'challenges'), ('menu', 'modes'), ('menu', 'missions'), ('menu', 'rewards'), ('menu', 'shop'),
                      ('menu', 'profile'), ('menu', 'achievements'), ('profile', 'records'), ('menu', 'settings')]:
        g.nav(start); src = '#tabs' if to in ('campaign', 'shop') else f'#s-{start}'; g.act(f'{src} [data-to="{to}"] >> nth=0'); wait(350)
        check(pg.is_visible(f'#s-{to}'), 'screen ' + to); pg.screenshot(path=str(SHOTS / f'{to}.png'))
        if pg.locator(f'#s-{to} .bar [data-act="nav"]').count(): g.act(f'#s-{to} .bar [data-act="nav"]')
        else: g.act('#tabs [data-to="menu"]')
    g.act('#tabs [data-to="shop"]'); check(pg.locator('#tabs [aria-current="page"]').get_attribute('data-to') == 'shop', 'bottom bar marks the current tab')
    g.nav('menu'); g.act('#s-menu [data-act="play"]'); wait(200)
    check(g.ev("NM.debug.session.cfg.id") == 1 and 'Swipe a tile' in g.modal(), 'first game explains its puzzle'); pg.screenshot(path=str(SHOTS / 'tutorial.png')); g.m('go')
    pg.click('#s-game [data-act="pause"]'); g.m('how'); check('Swipe a tile' in g.modal(), 'how to play from pause'); g.m('ok'); check('Paused' in g.modal(), 'back to pause'); g.m('menu'); wait(200)

    # ---- locked content
    g.nav('campaign'); g.act('.world[data-w="1"]'); check(pg.is_visible('#s-campaign'), 'locked world stays closed')
    g.act('.world[data-w="0"]'); g.act('.lvl[data-n="2"]'); check(pg.is_visible('#s-levels'), 'locked level stays closed')
    check(g.ev("NM.Game.start(NM.Levels.level(300))") is False, 'session refuses a locked level')

    # ---- every mode: campaign level 1..8 from a fresh unlock chain
    g.rich()
    g.level(1)
    for n in range(1, 9):
        cfg = g.ev("NM.debug.session.cfg"); check(cfg['id'] == n, f'on level {n}')
        pg.screenshot(path=str(SHOTS / f'play-{cfg["mode"]}.png'))
        g.solve()
        check('complete' in g.modal().lower(), f'level {n} ({cfg["mode"]}) won: ' + g.modal()[:40].replace('\n', ' '))
        check(g.ev("NM.Store.data.unlocked") == n + 1, f'level {n + 1} unlocked')
        if n == 1: pg.screenshot(path=str(SHOTS / 'victory.png'))
        if n < 8:
            g.m('next'); wait(400)
            if g.modal(): g.m('go')
            wait(150)
    g.m('menu'); wait(200)

    # ---- later mechanics, solved through the real controls
    g.unlock()
    picks = g.ev("""(()=>{const L=NM.Levels,want={hexWalls:c=>c.mode==='hex'&&c.walls,waypoints:c=>c.mode==='logic'&&c.waypoints,hexWaypoints:c=>c.mode==='hex'&&c.waypoints,
        reverse:c=>c.mode==='memory'&&c.variant==='reverse',moving:c=>c.mode==='memory'&&c.variant==='moving',slide:c=>c.mode==='shift'&&c.variant==='slide'&&c.size===4,
        rotate:c=>c.mode==='shift'&&c.variant==='rotate'&&c.size>=6,sequence:c=>c.mode==='shift'&&c.variant==='sequence'&&c.level===4,
        splitter:c=>c.mode==='laser'&&c.splitters&&c.fixed,product:c=>c.mode==='matrix'&&c.type==='product',crates:c=>c.mode==='match'&&c.crates,gems:c=>c.mode==='blocks'&&c.gems},out={};
        for(const k in want){for(let n=9;n<=500;n++){const c=L.level(n);if(!c.boss&&c.special!=='tight'&&want[k](c)){out[k]=n;break}}}return out})()""")
    check(len(picks) == 12, 'every late mechanic appears in the campaign: ' + ', '.join(picks))
    for name, n in picks.items():
        g.level(n); g.rich(); pg.screenshot(path=str(SHOTS / f'late-{name}.png'))
        if name in ('crates', 'gems'):
            before = g.goal(); key = 'Crates' if name == 'crates' else 'Gems'
            check(key in before, name + ' objective shown')
            g.boost('bomb'); g.click_cell(5, 3, g.ev("NM.debug.session.cfg.size") or 8); wait(300); g.idle()
            check(g.ev("!!document.querySelector('#stage .board')"), name + ' board survives a bomb')
            continue
        g.solve(); check('complete' in g.modal().lower(), f'{name} level {n} won: ' + g.modal()[:30].replace('\n', ' '))

    # ---- hints, undo, bombs on the new modes
    def fresh(n): g.level(n); g.rich()
    fresh(6); g.boost('hint'); wait(900); check('Pairs 1 /' in g.goal(), 'hex hint'); g.boost('undo'); check('Pairs 0 /' in g.goal(), 'hex undo')
    fresh(8); before = g.state(); g.boost('hint'); wait(200); check(g.state() != before, 'laser hint fixes a mirror'); g.boost('undo'); check(g.state()['cells'] == before['cells'], 'laser undo')
    g.boost('shuffle'); check(g.state()['cells'] != before['cells'], 'laser shuffle')
    g.boost('bomb'); b = g.box(); pg.mouse.click(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); wait(200); check(g.ev("NM.Store.data.boosters.bomb") == 98, 'laser bomb charged once')
    fresh(7); g.boost('hint'); wait(100); check(g.ev("!!document.querySelector('.qtile.hint')"), 'slide hint')
    g.boost('bomb'); check(g.ev("NM.Store.data.boosters.bomb") == 99, 'unusable bomb is not charged')
    fresh(picks['sequence']); g.boost('hint'); check(pg.locator('.choice:disabled').count() == 1, 'sequence hint removes a wrong answer')
    fresh(picks['rotate']); a = g.state()['mask']; g.boost('hint'); check(g.state()['mask'] != a, 'circuit hint'); g.boost('undo'); check(g.state()['mask'] == a, 'circuit undo')
    fresh(1); g.boost('bomb'); g.boost('shuffle'); check(not g.ev("document.querySelector('.board').classList.contains('armed')"), 'another booster disarms the bomb')

    # ---- booster shop confirmation and ads absent
    g.ev("NM.Store.data.boosters.hint=0;NM.Store.data.coins=100"); g.level(1); g.boost('hint')
    check('Buy Hint?' in g.modal() and 'ad' not in g.modal().lower().split(), 'buy confirmation, no ad button without a provider')
    g.m('no'); check(g.ev("NM.Store.data.coins") == 100, 'cancel spends nothing')
    g.boost('hint'); g.m('buy'); wait(200); check(g.ev("NM.Store.data.coins") == 70 and g.ev("NM.Store.data.boosters.hint") == 0, 'bought and used')
    g.nav('shop'); g.ev("NM.Store.data.coins=1000"); g.act('[data-act="buy"][data-k="bomb"]'); check('Buy Bomb?' in g.modal(), 'shop asks first'); g.m('yes'); wait(150)
    check(g.ev("NM.Store.data.coins") == 940, 'shop purchase')
    g.act('[data-act="cosmetic"][data-id="theme:ember"]'); g.m('yes'); wait(150); check(g.ev("document.body.dataset.theme") == 'ember', 'theme bought and applied')

    # ---- an ad provider registered by a test adapter (nothing like this ships)
    g.ev("""NM.Store.data.consent.ads=true;let k=0;window.__ad={done:false};NM.Ads.register({isReady:t=>t==='rewarded',showRewarded:async()=>({completed:window.__ad.done,id:'t'+(++k)})})""")
    g.level(4); g.rich()
    for _ in range(3):
        for d in '99999': pg.click(f'.numpad [data-k="{d}"]')
        pg.click('.numpad [data-k="OK"]')
    wait(900); check('Game over' in g.modal() and 'Watch an ad' in g.modal(), 'rescue offered')
    g.m('adrescue'); wait(200); check('Game over' in g.modal(), 'unfinished ad gives no rescue')
    g.ev("window.__ad.done=true"); g.m('adrescue'); wait(200); check(not g.modal() and g.moves() == '1', 'completed ad rescues')
    g.ev("NM.Ads.register(null)")

    # ---- restart confirmation, pause, timer, freeze
    g.level(400); g.rich(); g.level(200); g.rich()
    check(pg.is_visible('#timebox'), 'timed boss shows a clock')
    g.boost('freeze'); t = pg.inner_text('#time'); wait(1500); check(pg.inner_text('#time') == t, 'freeze stops the clock')
    pg.click('#s-game [data-act="pause"]'); wait(1200); check(pg.inner_text('#time') == t, 'pause stops the clock')
    g.m('again'); check('Restart?' in g.modal(), 'restart asks first'); g.m('yes'); wait(300)
    if g.modal(): g.m('go')
    g.ev("NM.debug.session.timeLeft=200"); wait(1200); check('Game over' in g.modal(), 'time-out ends the game'); g.m('menu'); wait(200)
    g.level(10); g.rich()  # Pure challenge
    check(g.ev("NM.debug.session.cfg.noBoosters") is True and pg.locator('.boost.off').count() == 6, 'pure level disables boosters')

    # ---- endless, timed, practice for all eight modes
    g.ev("NM.Store.data.seen={match:1,blocks:1,logic:1,matrix:1,memory:1,hex:1,shift:1,laser:1}")
    for mode in ['match', 'blocks', 'logic', 'matrix', 'memory', 'hex', 'shift', 'laser']:
        for expr in [f"NM.Levels.free('{mode}','endless')", f"NM.Levels.free('{mode}','timed')", f"NM.Levels.practice('{mode}',2)"]:
            g.start(expr); check(pg.is_visible('#stage .board'), 'starts: ' + expr)
    for mode in ['logic', 'matrix', 'hex', 'shift', 'laser']:
        g.start(f"NM.Levels.free('{mode}','endless')"); g.rich()
        g.solve() if mode not in ('matrix',) else g.win_matrix()
        wait(900); check(g.score() > 0 and not g.modal(), mode + ' endless moves on after a solve')
    g.start("NM.Levels.free('laser','timed')"); g.ev("NM.debug.session.timeLeft=100"); wait(700); check('Run complete' in g.modal(), 'timed run ends with results'); g.m('menu'); wait(200)

    # ---- daily, weekly, event pay once
    for name, expr in [('daily', "NM.Levels.daily(NM.Missions.Clock.today())"), ('weekly', "NM.Levels.weekly(NM.Missions.Clock.today())"),
                       ('event', "NM.Levels.eventStage(NM.Levels.activeEvent('2027-01-02'),0)")]:
        g.start(expr); g.rich(); g.solve()
        first = g.modal()
        if 'complete' not in first.lower():
            print('DEBUG', name, g.ev("JSON.stringify([NM.debug.session&&NM.debug.session.cfg, NM.debug.session&&NM.debug.session.moves])"), first[:80]); pg.screenshot(path=str(SHOTS / 'debug.png'))
        g.m('again'); wait(400)
        if g.modal(): g.m('go')
        g.rich(); g.solve(); second = g.modal()
        check('complete' in first.lower() and 'already claimed' in second.lower(), name + ' rewards only once')
        g.m('menu'); wait(200)

    # ---- the match and blocks win rules apply in every objective-based kind
    for mode in ['match', 'blocks']:
        g.start(f"NM.Levels.practice('{mode}',0)"); g.solve()
        check('Practice solved' in g.modal(), mode + ' practice can be won'); g.m('menu'); wait(200)

    # ---- missions and calendar claims
    g.nav('missions'); n = pg.locator('[data-act="claim"]:not([disabled])').count(); check(n >= 1, 'some mission is complete')
    c = g.ev("NM.Store.data.coins"); g.act('[data-act="claim"]:not([disabled]) >> nth=0'); wait(200); check(g.ev("NM.Store.data.coins") > c, 'mission claimed')
    g.nav('rewards'); g.act('[data-act="gift"]'); wait(200); check(pg.locator('[data-act="gift"][disabled]').count() == 1, 'free gift once')

    # ---- settings and consent
    g.nav('settings'); g.act('[data-act="toggle"][data-k="sound"]'); check(g.ev("NM.Store.data.settings.sound") is False and not g.ev("NM.Audio.playing()"), 'mute stops music')
    g.act('[data-act="toggle"][data-k="sound"]'); wait(400); check(g.ev("NM.Audio.playing()"), 'music resumes')
    check(g.ev("localStorage.getItem('neonmind.analytics.v1')") is None, 'no analytics before consent')
    g.act('[data-act="toggle"][data-k="analytics"]'); g.level(1); check(g.ev("NM.Analytics.report().daysPlayed") == 1, 'analytics after consent')

    # ---- persistence
    g.nav('menu')
    snap = "JSON.stringify([NM.Store.data.unlocked,NM.Store.data.coins,NM.Store.data.xp,NM.Store.data.stars,NM.Store.data.boosters,NM.Store.data.claims])"
    before = g.ev(snap); pg.reload(); wait(600); check(g.ev(snap) == before, 'progress survives reload')
    g.ev("NM.Store.save=()=>{};localStorage.setItem('neonmind.save.v2','{broken')"); pg.reload(); wait(600)
    check(g.ev("NM.Store.recovered") == 'backup' and g.ev("NM.Store.data.unlocked") == 500, 'corrupt save recovered from backup')

    # ---- layout at the required sizes
    for w, h in [(320, 568), (360, 800), (390, 844), (412, 915), (780, 360), (820, 1180), (1280, 800)]:
        pg.set_viewport_size({'width': w, 'height': h})
        g.ev("NM.UI.closeModal()")
        for name, n in [('match', 1), ('blocks', 2), ('logic', 491), ('matrix', 492), ('memory', 493), ('hex', 494), ('slide', picks['slide']), ('rotate', picks['rotate']), ('sequence', picks['sequence']), ('laser', 496)]:
            g.level(n); wait(200)
            bad = g.ev("""(()=>{const out=[],st=document.querySelector('#stage').getBoundingClientRect();
              for(const s of ['#stage .board','.tray','.numpad','#boosters','.choices','.rule']){const e=document.querySelector(s);if(!e)continue;const r=e.getBoundingClientRect();
              if(r.right>innerWidth+1||r.left<-1||r.bottom>innerHeight+1||r.width<1)out.push(s+' offscreen');if(s!=='#boosters'&&(r.bottom>st.bottom+2||r.top<st.top-2))out.push(s+' clipped')}return out})()""")
            check(not bad, f'{w}x{h} {name} layout {bad}')
            pg.screenshot(path=str(SHOTS / f'{w}x{h}-{name}.png'))
        g.level(1); wait(150)
        small = g.ev("[...document.querySelectorAll('#s-game button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&!e.closest('#stage')&&(r.width<40||r.height<40)}).map(e=>e.className)")
        check(not small, f'{w}x{h} game controls large enough {small}')
        for screen in ['menu', 'campaign', 'levels', 'challenges', 'missions', 'rewards', 'shop', 'profile', 'modes', 'achievements', 'records', 'settings']:
            g.nav(screen)
            if screen == 'menu':
                ok = g.ev("(()=>{const r=document.querySelector('[data-act=play]').getBoundingClientRect(),t=document.querySelector('#tabs').getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!e&&!!e.closest('[data-act=play]')&&t.bottom<=innerHeight+1})()")
                check(ok, f'{w}x{h} Play and the tab bar are reachable')
            wide = g.ev(f"[...document.querySelectorAll('#s-{screen} *')].filter(e=>{{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1)}}).length")
            check(wide == 0, f'{w}x{h} {screen}: {wide} elements overflow sideways')
            pg.screenshot(path=str(SHOTS / f'{w}x{h}-s-{screen}.png'))

    # ---- keyboard only
    pg.set_viewport_size({'width': 390, 'height': 844})
    g.nav('menu'); g.ev("NM.Store.data.settings.tips=false"); g.level(8); g.ev("NM.UI.closeModal();NM.debug.session.paused=false")
    i = g.ev("NM.debug.session.mode.save().cells.findIndex(c=>c&&(c.t==='mirror'||c.t==='split')&&!c.fixed)"); n = g.ev("NM.debug.session.cfg.size")
    old = g.state()['cells'][i]['o']; pg.focus('#stage .board')
    for _ in range(i // n): pg.keyboard.press('ArrowDown')
    for _ in range(i % n): pg.keyboard.press('ArrowRight')
    pg.keyboard.press('Enter'); wait(150); check(g.state()['cells'][i]['o'] != old, 'keyboard turns a mirror')
    g.level(1); pg.focus('#stage .board'); a, b = g.ev("""(()=>{const s=NM.debug.session.mode.save(),M=NM.Logic.Match;return M.moves(s.grid)[0]})()""")
    for _ in range(a[0]): pg.keyboard.press('ArrowDown')
    for _ in range(a[1]): pg.keyboard.press('ArrowRight')
    before = g.moves(); pg.keyboard.press('Enter')
    pg.keyboard.press({(1, 0): 'ArrowDown', (-1, 0): 'ArrowUp', (0, 1): 'ArrowRight', (0, -1): 'ArrowLeft'}[(b[0] - a[0], b[1] - a[1])]); pg.keyboard.press('Enter'); wait(900)
    check(g.moves() != before, 'keyboard swaps tiles')
    g.level(3); pg.focus('#stage .board'); s = g.state(); geo = g.ev("NM.Logic.Flow.square(NM.debug.session.cfg.size).pos"); path = s['solution'][0]
    def steps(frm, to):
        dx, dy = round(geo[to][0] - geo[frm][0]), round(geo[to][1] - geo[frm][1])
        return ['ArrowRight' if dx > 0 else 'ArrowLeft'] * abs(dx) + ['ArrowDown' if dy > 0 else 'ArrowUp'] * abs(dy)
    for k in steps(0, path[0]): pg.keyboard.press(k)
    pg.keyboard.press('Enter')
    for a_, b_ in zip(path, path[1:]):
        for k in steps(a_, b_): pg.keyboard.press(k)
    pg.keyboard.press('Enter'); wait(200); check('Pairs 1 /' in g.goal(), 'keyboard draws a line')
    pg.keyboard.press('Escape'); check('Paused' in g.modal(), 'Escape pauses')
    for _ in range(8): pg.keyboard.press('Tab')
    check(g.ev("!!document.activeElement.closest('#card')"), 'focus stays in the dialog')
    wait(260); pg.keyboard.press('Escape'); wait(300); check(not g.modal(), 'Escape resumes')

    # ---- result sharing, streak repair, restore safety
    g.ev("NM.Store.data.settings.tips=false"); g.start("NM.Levels.practice('logic',0)"); g.solve(); check(pg.locator('#card [data-m="share"]').count() == 0, 'no share for practice'); g.m('menu')
    cx.grant_permissions(['clipboard-read', 'clipboard-write'])
    g.level(3); g.solve(); g.m('share'); wait(200); check('copied' in pg.inner_text('#toast').lower(), 'result can be copied'); g.m('menu'); wait(200)
    g.ev("(()=>{const d=NM.Store.data;d.gems=20;d.daily={last:NM.Missions.Clock.today(-2),streak:3,best:3}})()")
    g.nav('challenges'); g.act('[data-act="repair"]'); wait(200); check(g.ev("NM.Store.data.gems") == 15 and '3-day streak' in pg.inner_text('#challengebody'), 'streak repaired')
    evil = json.dumps({'coins': 5, 'unlocked': 2, 'name': '<img src=x onerror="window.PWNED=1">', 'cosmetics': {'avatar': '<img src=x onerror="window.PWNED=1">'}, 'ledger': [{'reason': 'x', 'coins': '<img src=x onerror="window.PWNED=1">'}]})
    g.nav('settings'); g.act('[data-act="import"]'); pg.fill('#backup', evil); g.m('ok'); check('Replace your progress?' in g.modal(), 'restore asks before replacing'); g.m('yes'); wait(200)
    for scr in ['menu', 'profile', 'rewards']: g.nav(scr); wait(150)
    check(g.ev("window.PWNED === undefined && NM.Store.data.unlocked === 2"), 'restored text cannot run as script')

    # ---- an unreadable save is not replaced without consent
    g.ev("NM.Store.save=()=>{};localStorage.clear();localStorage.setItem('neonmind.save.v2','garbage')"); pg.reload(); wait(600)
    check('could not be read' in g.modal() and g.ev("localStorage.getItem('neonmind.save.v2')") == 'garbage', 'recovery dialog, data untouched'); pg.screenshot(path=str(SHOTS / 'recovery.png'))
    g.m('fresh'); g.m('no'); check(g.ev("localStorage.getItem('neonmind.save.v2')") == 'garbage', 'still untouched after backing out')
    g.m('fresh'); g.m('yes'); wait(200); check(g.ev("JSON.parse(localStorage.getItem('neonmind.save.v2')).unlocked") == 1, 'new game only when chosen')

    # ---- two tabs
    pgb = cx.new_page(); watch(pgb); pgb.goto(PAGE); wait(600); gb = Game(pgb)
    gb.ev("NM.Store.data.coins+=500;NM.Store.data.unlocked=7;NM.Store.save()"); wait(400)
    check(g.ev("NM.Store.data.unlocked") == 7 and g.ev("NM.Store.data.coins") == gb.ev("NM.Store.data.coins"), 'another tab’s progress arrives')
    pgb.close()

    # ---- install and offline, served over http from a copy of dist/web
    copy = pathlib.Path(tempfile.mkdtemp()) / 'web'; shutil.copytree(ROOT / 'dist-test' / 'web', copy)
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(copy)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    cx2 = br.new_context(viewport={'width': 390, 'height': 844}); pg2 = cx2.new_page(); watch(pg2); g2 = Game(pg2)
    url = f'http://127.0.0.1:{server.server_port}/index.html'
    outside = []
    pg2.on('request', lambda r: outside.append(r.url) if not r.url.startswith(url.rsplit('/', 1)[0]) and not r.url.startswith('data:') else None)
    pg2.goto(url); pg2.evaluate("navigator.serviceWorker.ready.then(() => 1)"); g2.wait(2000)
    cdp = cx2.new_cdp_session(pg2)
    man = cdp.send('Page.getAppManifest'); check(not man['errors'] and man['url'].endswith('manifest.webmanifest'), 'manifest parses ' + json.dumps(man['errors']))
    inst = cdp.send('Page.getInstallabilityErrors').get('installabilityErrors', [])
    check(not [e for e in inst if e['errorId'] != 'in-incognito'], 'installable ' + json.dumps(inst))
    # a changed service worker offers an update, and applying it reloads
    if g2.modal(): g2.m('no')
    (copy / 'sw.js').write_text((copy / 'sw.js').read_text().replace("'neonmind-", "'neonmind-next"))
    pg2.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())"); g2.wait(2500)
    check(pg2.is_visible('#m-update'), 'update notice shown')
    g2.act('#m-update'); g2.wait(3000)
    check(pg2.evaluate("caches.keys()").__str__().count('neonmind-next') == 1, 'update applied and old cache removed')
    check(not outside, 'no requests to other hosts ' + json.dumps(outside[:3]))
    server.shutdown(); server.server_close(); cx2.set_offline(True)
    pg2.reload(); g2.wait(1500)
    check(pg2.evaluate("!!window.NM && !!document.querySelector('#m-play')"), 'loads with the server gone and network off')
    if g2.modal(): g2.m('ok')
    g2.level(1); check(pg2.is_visible('#stage .board'), 'plays offline')
    g2.start("NM.Levels.free('laser','endless')"); check(pg2.is_visible('.board.laser'), 'another mode plays offline')
    br.close()

check(not errors, 'no console errors ' + json.dumps(errors[:5]))
print(f'browser: {passes} checks passed, {len(fails)} failed'); sys.exit(1 if fails else 0)
