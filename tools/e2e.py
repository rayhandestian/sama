"""End-to-end check of the built page in headless Chrome.

    python3 tools/e2e.py            # needs: pip install playwright, and Chrome installed

Plays the page the way a person would: taps, drags, keys, hints. For the first
puzzle of every level it asks for hints until the puzzle is solved, which checks
that the hint engine can always carry a player to the end.
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

import os

PAGE = pathlib.Path(os.environ.get('SAMA_PAGE') or pathlib.Path(__file__).resolve().parent.parent / 'docs' / 'index.html').resolve()
URL = PAGE.as_uri()
failures = []


def check(name, cond, detail=''):
    print(('ok   ' if cond else 'FAIL ') + name + (f'  [{detail}]' if detail and not cond else ''))
    if not cond:
        failures.append(name)


def state(pg):
    return json.loads(pg.evaluate("localStorage.getItem('sama.v1')") or '{}')


def grid(pg, key):
    return state(pg).get('progress', {}).get(key, {}).get('v')


def cell_xy(pg, r, c):
    pg.evaluate("document.querySelector('#board').scrollIntoView({block: 'center'})")
    box = pg.locator('#board').bounding_box()
    vb = pg.evaluate("document.querySelector('#board').getAttribute('viewBox')").split()
    cols, rows = int(vb[2]) // 100, int(vb[3]) // 100
    return box['x'] + (c + 0.5) * box['width'] / cols, box['y'] + (r + 0.5) * box['height'] / rows


def first_blank(pg):
    """Row and column of the first cell that is not a given."""
    return pg.evaluate("""() => {
        const svg = document.querySelector('#board');
        const cols = svg.viewBox.baseVal.width / 100;
        const tiles = [...svg.querySelectorAll('.tile')];
        const i = tiles.findIndex(t => !t.classList.contains('given'));
        const x = +tiles[i].getAttribute('x'), y = +tiles[i].getAttribute('y');
        return [Math.floor(y / 100), Math.floor(x / 100)];
    }""")


def solve_by_hints(pg, limit=600):
    for _ in range(limit):
        if pg.locator('#board.won').count():
            return True
        pg.click('#hint')
        btn = pg.locator('#say [data-do="apply"]')
        if not btn.count():
            return False
        btn.click()
    return pg.locator('#board.won').count() > 0


with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True)
    ctx = browser.new_context(viewport={'width': 1200, 'height': 900}, locale='en-GB')
    pg = ctx.new_page()
    errors = []
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.wait_for_selector('#board .tile')
    book = json.loads(pg.evaluate("document.querySelector('#book-data').textContent"))['puzzles']
    first = book[0]

    check('page loads on the first puzzle', pg.url.endswith('#b1'))
    check('the rule is the headline', pg.inner_text('#rule') == 'Every number counts the neighbours that match it.')
    check('one tile per cell', pg.locator('#board .tile').count() == first['rows'] * first['cols'])
    check('a first visit is greeted with the rule in full', 'from 0 to 4' in pg.inner_text('#say'))
    pg.click('#say [data-do="close"]')
    check('closing the greeting hides it', pg.locator('#say').is_hidden())
    check('five numbers and an eraser are on offer', pg.locator('#pad .key').count() == 6)

    r, c = first_blank(pg)
    tokens = pg.locator('#board .tok').count()
    pg.mouse.click(*cell_xy(pg, r, c))
    check('tapping a blank cell places the selected number', pg.locator('#board .tok').count() == tokens + 1)
    check('the placed number is the brush (2 by default)', grid(pg, 'b1').replace('/', '')[r * first['cols'] + c] == '2')
    pg.mouse.click(*cell_xy(pg, r, c))
    check('tapping it again clears it', pg.locator('#board .tok').count() == tokens)
    pg.click('#pad [data-brush="0"]')
    pg.mouse.click(*cell_xy(pg, r, c))
    pg.click('#undo')
    check('undo takes the number back', pg.locator('#board .tok').count() == tokens)
    pg.click('#redo')
    check('redo puts it back', pg.locator('#board .tok').count() == tokens + 1)
    pg.click('#restart')
    check('start over clears the grid', pg.locator('#board .tok').count() == tokens)

    # a wrong number, then ask for a hint
    sol = first['solution'].replace('/', '')
    wrong_value = next(v for v in '012' if v != sol[r * first['cols'] + c])
    pg.click(f'#pad [data-brush="{wrong_value}"]')
    pg.mouse.click(*cell_xy(pg, r, c))
    pg.click('#hint')
    check('a hint points out a wrong number first', 'cannot be right' in pg.inner_text('#say') and pg.locator('#board .wrong').count() == 1)
    pg.click('#say [data-do="apply"]')
    check('and offers to clear it', pg.locator('#board .tok').count() == tokens)

    # notes
    pg.click('#notes')
    pg.click('#pad [data-brush="1"]')
    pg.mouse.click(*cell_xy(pg, r, c))
    check('in notes mode a tap rules a number out', pg.locator('#board .note').count() == 1 and pg.locator('#board .note').first.text_content() == '1' and pg.locator('#board .strike').count() == 1)
    pg.click('#notes')

    # keyboard
    pg.keyboard.press('ArrowRight')
    check('an arrow key brings up the cursor', pg.locator('#board .cursor').count() == 1)

    # hints all the way
    check('hints carry the first puzzle to the end', solve_by_hints(pg))
    check('the solved grid is the stored solution', grid(pg, 'b1') == first['solution'])
    check('the page says so', 'Every number tells the truth' in pg.inner_text('#say'))
    check('the puzzle is ticked off in the list', pg.locator('#chips .chip.done').count() == 1)
    check('after a first solve it asks about 3 and 4', 'never will' in pg.inner_text('#say'))
    pg.click('#say [data-do="why"]')
    check('and can say why', 'leftmost 3' in pg.inner_text('#say'))
    pg.click('#say [data-do="retire"]')
    check('putting 3 and 4 away leaves three numbers and the eraser', pg.locator('#pad .key').count() == 4)
    pg.click('#say [data-do="next"]')
    check('next moves to puzzle 2', pg.url.endswith('#b2'))

    # one puzzle from every level, solved by hints alone
    for level in (2, 3, 4, 5, 6):
        # the first puzzle of each level; for the minimal chapter the last and hardest, 8x8 from three givens
        pz = [x for x in book if x['level'] == level][-1 if level == 6 else 0]
        pg.goto(URL + f"#b{pz['id']}")
        pg.reload()
        pg.wait_for_selector('#board .tile')
        ok = solve_by_hints(pg)
        check(f'hints carry a level-{level} puzzle to the end', ok and grid(pg, f"b{pz['id']}") == pz['solution'])

    # language
    pg.click('[data-lang="id"]')
    check('the page speaks Indonesian on request', pg.inner_text('#rule') == 'Setiap angka menghitung tetangga yang sama dengannya.')
    pg.reload()
    pg.wait_for_selector('#board .tile')
    check('language and progress survive a reload', pg.inner_text('#rule').startswith('Setiap') and state(pg)['progress']['b1']['done'] is True)
    pg.click('[data-lang="en"]')

    # daily and made puzzles
    pg.click('#daily')
    pg.wait_for_function("location.hash.startsWith('#d')")
    check('the puzzle of the day opens', pg.locator('#board .tile').count() > 0)
    daily_key = pg.url.split('#')[1]
    pg.select_option('#make-level', '2')
    pg.select_option('#make-size', '6x6')
    pg.click('#make-go')
    pg.wait_for_function("location.hash.startsWith('#m2-6x6-')")
    check('a made-to-order puzzle opens at the size asked for', pg.locator('#board .tile').count() == 36)
    made = pg.url
    check('a made puzzle can be solved by hints', solve_by_hints(pg))
    pg2 = ctx.new_page()
    pg2.goto(made)
    pg2.wait_for_selector('#board .tile')
    check('its link reopens the same puzzle, solved', pg2.locator('#board .tok').count() == 36)
    pg2.goto(URL + '#' + daily_key)
    pg2.reload()
    pg2.wait_for_selector('#board .tile')
    check('the daily link reopens the daily puzzle', pg2.url.endswith(daily_key))
    pg2.close()

    # dragging paints several cells
    pz = next(x for x in book if x['level'] == 2 and f"b{x['id']}" not in state(pg)['progress'])
    pg.goto(URL + f"#b{pz['id']}")
    pg.reload()
    pg.wait_for_selector('#board .tile')
    rows = pz['puzzle'].split('/')
    run = next(((r, c) for r in range(pz['rows']) for c in range(pz['cols'] - 2) if rows[r][c:c + 3] == '...'), None)
    if run:
        before = pg.locator('#board .tok').count()
        pg.click('#pad [data-brush="2"]')
        pg.mouse.move(*cell_xy(pg, run[0], run[1]))
        pg.mouse.down()
        pg.mouse.move(*cell_xy(pg, run[0], run[1] + 1), steps=4)
        pg.mouse.move(*cell_xy(pg, run[0], run[1] + 2), steps=4)
        pg.mouse.up()
        check('dragging places a run of numbers', pg.locator('#board .tok').count() == before + 3)
        pg.click('#undo')
        check('and one undo takes the whole run back', pg.locator('#board .tok').count() == before)

    check('no errors in the console', not errors, '; '.join(errors[:3]))
    ctx.close()

    # ---- regressions found by a hostile review ----
    ctx = browser.new_context(viewport={'width': 1200, 'height': 900}, locale='en-GB')
    pg = ctx.new_page()
    errors = []
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.wait_for_selector('#board .tile')
    pg.click('[data-lang="id"]')
    check('switching language on a first visit translates the greeting instead of closing it', 'dari 0 sampai 4' in pg.inner_text('#say') or '0 sampai 4' in pg.inner_text('#say'))
    pg.click('[data-lang="en"]')
    pg.click('#say [data-do="close"]')

    sol = first['solution'].replace('/', '')
    giv = first['puzzle'].replace('/', '')
    cols = first['cols']
    blanks = [i for i, ch in enumerate(giv) if ch == '.']

    def put(i, v):
        pg.click(f'#pad [data-brush="{v}"]')
        pg.mouse.click(*cell_xy(pg, i // cols, i % cols))

    # notes: a wrong one is pointed out; notes that leave one number get written in
    target = blanks[0]
    truth = sol[target]
    others = [v for v in '012' if v != truth]
    pg.click('#notes')
    put(target, truth)
    pg.click('#notes')
    pg.click('#hint')
    check('a note that strikes out the right number is pointed out', 'strikes out the right number' in pg.inner_text('#say'))
    pg.click('#say [data-do="apply"]')
    check('and clearing it removes the strike', pg.locator('#board .note').count() == 0)
    pg.click('#notes')
    for v in others:
        put(target, v)
    pg.click('#notes')
    pg.click('#hint')
    check('when notes leave one number the hint says so', 'Your notes leave only ' + truth in pg.inner_text('#say'))
    pg.click('#say [data-do="apply"]')
    check('and writes it in', grid(pg, 'b1').replace('/', '')[target] == truth)
    pg.click('#restart')

    # undo history
    put(blanks[0], sol[blanks[0]])
    pg.click('#undo')
    pg.click('#pad [data-brush="erase"]')
    pg.mouse.click(*cell_xy(pg, blanks[1] // cols, blanks[1] % cols))
    check('a tap that changes nothing does not throw away redo', pg.locator('#redo').is_enabled())
    pg.click('#redo')

    # keys
    pg.keyboard.press('1' if sol[blanks[0]] != '1' else '0')
    check('a digit key with no cursor showing only picks the number', grid(pg, 'b1').replace('/', '')[blanks[0]] == sol[blanks[0]])
    pg.focus('#notes')
    pg.keyboard.press('Space')
    check('Space on a focused button presses it and erases nothing', pg.get_attribute('#notes', 'aria-pressed') == 'true' and grid(pg, 'b1').replace('/', '')[blanks[0]] == sol[blanks[0]])
    pg.keyboard.press('Space')

    # a finishing stroke that slides onto the next cell
    for i in blanks[1:-1]:
        put(i, sol[i])
    last = blanks[-1]
    r, c = last // cols, last % cols
    nbr = next(j for j in (last - 1, last + 1, last - cols, last + cols)
               if 0 <= j < len(sol) and (j // cols == r or j % cols == c) and giv[j] == '.' and sol[j] != sol[last])
    pg.click(f'#pad [data-brush="{sol[last]}"]')
    pg.mouse.move(*cell_xy(pg, r, c))
    pg.mouse.down()
    pg.mouse.move(*cell_xy(pg, nbr // cols, nbr % cols), steps=5)
    pg.mouse.up()
    check('a finishing stroke that slides on leaves the solved grid alone',
          pg.locator('#board.won').count() == 1 and grid(pg, 'b1') == first['solution'] and pg.locator('#board .s-liar').count() == 0)

    # history
    pg.click('#say [data-do="next"]')
    pg.wait_for_function("location.hash === '#b2'")
    pg.go_back()
    pg.wait_for_function("location.hash === '#b1'")
    check('Back returns to the puzzle before', pg.locator('#board.won').count() == 0 and pg.locator('#board .tok').count() == len(sol))

    # two tabs
    other = ctx.new_page()
    other.goto(URL + '#b3')
    other.wait_for_selector('#board .tile')
    b3 = book[2]
    k = b3['puzzle'].replace('/', '').index('.')
    other.mouse.click(*cell_xy(other, k // b3['cols'], k % b3['cols']))
    pg.goto(URL + '#b2')
    pg.reload()
    pg.wait_for_selector('#board .tile')
    b2 = book[1]
    k = b2['puzzle'].replace('/', '').index('.')
    pg.mouse.click(*cell_xy(pg, k // b2['cols'], k % b2['cols']))
    prog = state(pg)['progress']
    check('two tabs do not overwrite each other', all(key in prog for key in ('b1', 'b2', 'b3')), ','.join(prog))
    other.close()

    # odd addresses and damaged storage
    for h in ('#b9999', '#m9-99x99-1', '#zzz', '#d20261340', '#m3-8x8-99999999999999999999999', '#m4-4x4-1'):
        pg.goto(URL + h)
        pg.reload()
        pg.wait_for_selector('#board .tile')
    check('odd addresses fall back to a puzzle', pg.locator('#board .tile').count() > 0 and '1e+' not in pg.url)
    stamp = pg.evaluate("document.documentElement.dataset.build")
    for junk in ('{"build":"%s","progress":{"b1":{"v":"aaaaaaaaaaaaaaaaaaa","h":"x"}}}' % stamp,
                 '{"build":"%s","progress":[]}' % stamp,
                 '{"build":"%s","progress":{"b1":{"v":"%s","ms":1e300}}}' % (stamp, first['puzzle']),
                 '[1,2,3]', 'not json', 'null'):
        pg.goto(URL + '#b1')
        pg.evaluate("v => localStorage.setItem('sama.v1', v)", junk)
        pg.reload()
        pg.wait_for_selector('#board .tile')
        pg.mouse.click(*cell_xy(pg, blanks[0] // cols, blanks[0] % cols))
    check('damaged storage never stops the page', pg.locator('#board .tile').count() == len(sol) and 'e+' not in pg.inner_text('#clock'))
    check('and a move is still saved afterwards', 'b1' in state(pg).get('progress', {}))
    check('no errors in the console during the regression checks', not errors, '; '.join(errors[:3]))
    ctx.close()

    # phone: touch input, and what a first-time player found confusing
    phone = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True, locale='en-GB')
    pg = phone.new_page()
    pg.goto(URL)
    pg.wait_for_selector('#board .tile')
    in_view = "sel => { const r = document.querySelector(sel).getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight; }"
    check('on a phone the greeting leaves the board and the number pad on screen', pg.evaluate(in_view, '#board') and pg.evaluate(in_view, '#pad') and pg.evaluate(in_view, '#say [data-do="close"]'))
    r, c = first_blank(pg)
    tokens = pg.locator('#board .tok').count()
    pg.touchscreen.tap(*cell_xy(pg, r, c))
    check('a tap on the board while the greeting is up only puts the greeting away', pg.locator('#board .tok').count() == tokens and pg.locator('#say').is_hidden())
    pg.touchscreen.tap(*cell_xy(pg, r, c))
    check('a tap on a phone places a number', pg.locator('#board .tok').count() == tokens + 1)
    pg.tap('#undo')
    fits = pg.evaluate("document.querySelector('.tools').getBoundingClientRect().bottom <= innerHeight")
    check('board, numbers and tools fit on a phone screen without scrolling', fits)
    check('nothing overflows sideways on a phone', pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))

    pg.tap('#hint')
    check('a hint names its cells on the board', pg.locator('#board .badge').count() >= 1 and pg.locator('#board .dim').count() > 0)
    pg.touchscreen.tap(*cell_xy(pg, r, c))
    check('a tap on the board while a hint is up places nothing and keeps the letters', pg.locator('#board .tok').count() == tokens and pg.locator('#say').is_hidden() and pg.locator('#board .badge').count() >= 1 and pg.locator('#board .dim').count() == 0)
    solved = solve_by_hints(pg)
    check('the way on is on screen after a first solve on a phone', solved and pg.evaluate(in_view, '#say [data-do="next"]'))
    pg.tap('#say [data-do="keep"]')

    pg.locator('#chips .chip').nth(3).scroll_into_view_if_needed()
    pg.locator('#chips .chip').nth(3).tap()
    pg.wait_for_function("location.hash === '#b4'")
    pg.wait_for_timeout(150)
    check('picking a puzzle from the list brings its board into view', pg.evaluate(in_view, '#board'))
    pg.tap('#daily')
    pg.wait_for_function("location.hash.startsWith('#d')")
    pg.wait_for_timeout(150)
    fits_title = "() => { const w = document.querySelector('.where'); return w.scrollWidth <= w.clientWidth; }"
    check('the title of the daily puzzle is not cut off', pg.evaluate(fits_title) and pg.evaluate(in_view, '#board'))
    pg.select_option('#make-level', '5')
    pg.select_option('#make-size', '12x12')
    pg.tap('#make-go')
    pg.wait_for_function("location.hash.startsWith('#m5-12x12-')", timeout=60000)
    pg.wait_for_timeout(150)
    check('nor is the title of a made puzzle', pg.evaluate(fits_title))
    phone.close()

    # keyboard: Enter accepts a hint
    desk = browser.new_context(viewport={'width': 1200, 'height': 900}, locale='en-GB')
    pg = desk.new_page()
    pg.goto(URL)
    pg.wait_for_selector('#board .tile')
    pg.keyboard.press('Escape')
    tokens = pg.locator('#board .tok').count()
    pg.keyboard.press('h')
    pg.keyboard.press('Enter')
    check('H asks for a hint and Enter accepts it', pg.locator('#board .tok').count() == tokens + 1)
    desk.close()
    browser.close()

print(f"\n{len(failures)} failed" if failures else '\nall passed')
sys.exit(1 if failures else 0)
