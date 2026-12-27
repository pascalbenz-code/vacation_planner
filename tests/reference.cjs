const assert = require('node:assert/strict')
const { chromium, webkit } = require('playwright')
const { existsSync } = require('node:fs')

const sizes = [[320,568],[375,812],[390,844],[393,852],[402,874],[430,932],[768,1024],[1440,900],[844,390],[568,320],[576,768],[1024,768]]
const url = process.env.GUIDE_URL || 'http://127.0.0.1:4182'
async function check(engine, executablePath) {
  const browser = await engine.launch({executablePath})
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.setDefaultTimeout(4000)
    await page.goto(url)
    assert.deepEqual(await page.locator('#base code').allTextContents(), ['#020306','#7CE6FC','#FC36BE'])
    assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#020306')
    assert.equal(await page.locator('.brand img, .assets img').evaluateAll(imgs =>
      imgs.length === 4 && imgs.every(img => img.complete && img.naturalWidth > 0)), true)
    assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(2, 3, 6)')
    assert.equal(await page.locator('nav [aria-current]').evaluate(el => getComputedStyle(el).color), 'rgb(124, 230, 252)')
    assert.equal(await page.locator('nav [aria-current]').evaluate(el => getComputedStyle(el).borderBottomColor), 'rgb(252, 54, 190)')
    for (const [width, height] of sizes) {
      await page.setViewportSize({width,height})
      for (const link of await page.locator('nav a').all()) {
        const hash = await link.getAttribute('href')
        await link.click()
        await page.locator(hash).waitFor({state:'visible'})
        assert.equal(await link.getAttribute('aria-current'),'location')
        const issues = await page.evaluate(() => {
          const result = []
          if (document.documentElement.scrollWidth > innerWidth) result.push('Horizontal overflow')
          for (const element of document.querySelectorAll('button,a,input:not([type=checkbox]),select,label.check')) {
            if (!element.getClientRects().length) continue
            const rect = element.getBoundingClientRect()
            if (rect.height < 44 || rect.width < 44 || element.scrollWidth > element.clientWidth + 1)
              result.push(element.outerHTML.slice(0,100))
          }
          return result
        })
        assert.deepEqual(issues, [], [width,height,hash, ...issues].join(' '))
      }
    }
    await page.setViewportSize({width:320,height:568})
    await page.click('[href="#farben"]')
    await page.click('text=RGB')
    assert.equal(await page.locator('#base code').first().textContent(), 'rgb(2, 3, 6)')
    await page.click('text=CSS')
    assert.equal(await page.locator('#base code').first().textContent(), 'var(--primary)')
    await page.locator('#base button').first().click()
    await page.locator('#notice').waitFor()
    await page.click('[href="#komponenten"]')
    await page.fill('#plan',' ')
    await page.click('#save')
    assert.ok(await page.locator('#hint').textContent())
    await page.fill('#plan','Reise nach Bangkok')
    await page.selectOption('#visibility',{index:0})
    await page.check('#done')
    await page.focus('#preview')
    await page.keyboard.press('Enter')
    assert.equal(await page.textContent('#subject'),'Reise nach Bangkok')
    assert.equal(await page.textContent('#details'),'Nur ich · Erledigt')
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({state:'hidden'})
    assert.ok(await page.locator('#preview').evaluate(el => el === document.activeElement))
    await page.click('#delete')
    await page.click('dialog .danger')
    await page.waitForFunction(() => document.querySelector('#plan').value === '')
    assert.equal(await page.inputValue('#visibility'),'Mitreisende')
    await page.click('[href="#farben"]')
    for (const path of ['tokens.css','UI_UX_DESIGN_GUIDELINES.md','mark.svg','wordmark.svg']) {
      const [download] = await Promise.all([page.waitForEvent('download'),page.click(`a[href="${path}"]`)])
      assert.equal(download.suggestedFilename(),path)
      assert.equal(await download.failure(),null)
    }
    assert.deepEqual(errors, [])
    console.log(engine.name(), browser.version(), sizes.length, 'viewports, 5 chapters, interactive checks passed')
  } finally { await browser.close() }
}
async function run() {
  await check(chromium, process.env.CHROMIUM || undefined)
  if (existsSync(webkit.executablePath())) await check(webkit)
  else console.log('WebKit unavailable')
}
run().catch(error => { console.error(error); process.exitCode = 1 })
