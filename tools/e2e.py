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

PAGE = pathlib.Path(__file__).resolve().parent.parent / 'docs' / 'index.html'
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

    # phone: touch input
    phone = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = phone.new_page()
    pg.goto(URL)
    pg.wait_for_selector('#board .tile')
    pg.tap('#say [data-do="close"]')
    r, c = first_blank(pg)
    tokens = pg.locator('#board .tok').count()
    pg.touchscreen.tap(*cell_xy(pg, r, c))
    check('a tap on a phone places a number', pg.locator('#board .tok').count() == tokens + 1)
    fits = pg.evaluate("document.querySelector('.tools').getBoundingClientRect().bottom <= innerHeight")
    check('board, numbers and tools fit on a phone screen without scrolling', fits)
    check('nothing overflows sideways on a phone', pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    phone.close()
    browser.close()

print(f"\n{len(failures)} failed" if failures else '\nall passed')
sys.exit(1 if failures else 0)
