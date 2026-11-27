"""Print build/book.html to docs/sama-book.pdf with headless Chrome.

    node tools/make-print.js && python3 tools/make-pdf.py     # needs playwright and Chrome
"""
import pathlib

from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
docs = root / 'docs'
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page()
    page.goto((root / 'build' / 'book.html').as_uri())
    page.wait_for_timeout(400)
    page.pdf(path=str(docs / 'sama-book.pdf'), format='A4', print_background=True, prefer_css_page_size=True)
    browser.close()
print('docs/sama-book.pdf', round((docs / 'sama-book.pdf').stat().st_size / 1024), 'KB')
