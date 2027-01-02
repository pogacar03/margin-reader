"""Exercise appearance and page layout against the built-in six-page book."""
import io
import os
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from reportlab.pdfgen import canvas

BASE = os.environ.get('MARGIN_URL', 'http://127.0.0.1:4179')
SCREENS = Path(os.environ.get('SCREENSHOT_DIR', tempfile.gettempdir()))


def open_reader(browser, width):
    page = browser.new_page(viewport={'width': width, 'height': 844}, reduced_motion='reduce')
    page.goto(BASE)
    page.locator('#left .textLayer span').first.wait_for()
    return page


def appearance(page):
    page.locator('#appearance-toggle').click()
    expect(page.locator('#appearance')).to_be_visible()


def check_tone(page, tone, brightness):
    expect(page.locator('[data-theme][aria-pressed=true]')).to_have_attribute('data-theme', tone)
    expect(page.locator('#night')).to_have_attribute('aria-pressed', str(tone == 'night').lower())
    expect(page.locator('#light-value')).to_have_text(f'{brightness}%')
    style = page.locator('#left canvas').evaluate('c => getComputedStyle(c).filter')
    assert f'brightness({brightness / 100:g})' in style, style
    assert ('invert(' in style) == (tone == 'night'), style


def check_layout(page, left, right=None):
    expect(page.locator('#left')).to_have_attribute('data-page', str(left))
    page.locator('#left .textLayer span').first.wait_for()
    if right is None:
        expect(page.locator('#right')).to_be_hidden()
        expect(page.locator('#cover')).to_be_hidden()
        expect(page.locator('#next')).to_have_accessible_name('下一页')
        assert page.locator('#spread').evaluate('s => s.clientWidth === s.querySelector("#left").clientWidth')
    else:
        expect(page.locator('#right')).to_have_attribute('data-page', str(right))
        page.locator('#right .textLayer span').first.wait_for()
        expect(page.locator('#cover')).to_be_visible()
        expect(page.locator('#next')).to_have_accessible_name('下一跨页')
    label = f'{left}–{right}' if right else str(left)
    expect(page.locator('#num')).to_have_text(f'{label} / 6')


def desktop(browser):
    page = open_reader(browser, 1440)
    check_layout(page, 2, 3)
    expect(page.locator('#percent')).to_have_text('33%')
    page.locator('#progress').press('ArrowRight')
    expect(page.locator('#percent')).to_have_text('50%')
    page.locator('#library-toggle').click()
    expect(page.locator('.book-progress')).to_have_attribute('aria-valuenow', '50')
    page.locator('#library-close').click()
    page.locator('#progress').press('ArrowLeft')
    expect(page.locator('#percent')).to_have_text('33%')
    appearance(page)
    check_tone(page, 'soft', 96)
    page.screenshot(path=SCREENS / 'reader-appearance.png')
    light = page.locator('#paper-light')
    light.press('ArrowLeft')
    check_tone(page, 'soft', 95)
    page.locator('[data-theme=paper]').click()
    check_tone(page, 'paper', 100)
    page.locator('[data-theme=night]').click()
    check_tone(page, 'night', 92)
    light.press('ArrowRight')
    page.reload()
    check_layout(page, 2, 3)
    check_tone(page, 'night', 93)
    page.locator('#night').click()
    check_tone(page, 'paper', 100)
    appearance(page)
    page.locator('[data-theme=soft]').click()
    check_tone(page, 'soft', 95)
    page.locator('#reset-appearance').click()
    check_tone(page, 'soft', 96)
    page.locator('#show-single').click()
    check_layout(page, 2)
    page.keyboard.press('Escape')
    expect(page.locator('#appearance')).to_be_hidden()
    page.locator('#next').click()
    check_layout(page, 3)
    page.reload()
    check_layout(page, 3)
    appearance(page)
    page.locator('#show-spread').click()
    check_layout(page, 2, 3)
    page.keyboard.press('Escape')
    page.set_viewport_size({'width': 390, 'height': 844})
    check_layout(page, 3)
    page.set_viewport_size({'width': 1440, 'height': 844})
    check_layout(page, 2, 3)
    appearance(page)
    page.locator('#show-single').click()
    check_layout(page, 3)
    page.close()


def mobile(browser, width):
    page = open_reader(browser, width)
    check_layout(page, 2)
    expect(page.locator('#workspace')).to_be_hidden()
    assert page.locator('#left').bounding_box()['width'] >= width * .85
    page.screenshot(path=SCREENS / f'reader-mobile-{width}.png')
    for selector in ['html', '#scroll', '.topbar', '.reading-toolbar', '#mode']:
        assert page.locator(selector).evaluate('el => el.scrollWidth <= el.clientWidth'), (width, selector)
    for row in ['.topbar', '.reading-toolbar']:
        edge = 0
        for button in page.locator(row + ' button:visible').all():
            box = button.bounding_box()
            assert edge <= box['x'] + 1, (width, row, box)
            edge = box['x'] + box['width']
        assert edge <= width, (width, row, edge)
    appearance(page)
    box = page.locator('#appearance').bounding_box()
    assert 0 <= box['x'] and box['x'] + box['width'] <= width, (width, box)
    page.locator('#show-spread').click()
    check_layout(page, 2, 3)
    page.keyboard.press('Escape')
    assert page.locator('.reading-toolbar').evaluate('el=>el.scrollWidth<=el.clientWidth')
    page.reload()
    check_layout(page, 2, 3)
    page.close()


def long_book(browser):
    data = io.BytesIO()
    pdf = canvas.Canvas(data, pagesize=(300, 500))
    for n in range(1200):
        pdf.drawString(32, 430, f'Page {n + 1}')
        pdf.showPage()
    pdf.save()
    page = open_reader(browser, 320)
    page.locator('#library-toggle').click()
    page.locator('#file').set_input_files({'name': 'long.pdf', 'mimeType': 'application/pdf', 'buffer': data.getvalue()})
    expect(page.locator('#library')).to_be_hidden()
    page.locator('#num').click()
    page.locator('#nav-input').fill('1198')
    page.locator('#nav-form button').click()
    expect(page.locator('#left')).to_have_attribute('data-page', '1198')
    appearance(page)
    page.locator('#show-spread').click()
    page.keyboard.press('Escape')
    expect(page.locator('#right')).to_have_attribute('data-page', '1199')
    for width in [320, 371, 390]:
        page.set_viewport_size({'width': width, 'height': 740})
        page.wait_for_function('() => Math.abs(document.querySelector("#spread").clientWidth - (document.querySelector("#scroll").clientWidth - 20)) < 2')
        expect(page.locator('#progress-label')).to_have_text('第 1198–1199 页')
        groups = [el.bounding_box() for el in page.locator('.reading-toolbar .group').all()]
        for first, second in zip(groups, groups[1:]):
            assert first['x'] + first['width'] <= second['x'], (width, groups)
    page.close()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    desktop(browser)
    for width in [390, 320]:
        mobile(browser, width)
    long_book(browser)
    browser.close()
    print('PASS: paper presets, brightness and layout persistence, page alignment, 390/320 mobile reading')
