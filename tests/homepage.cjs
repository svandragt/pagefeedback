const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const home = 'http://127.0.0.1:18733'

async function check(browser) {
  const page = await browser.newPage({javaScriptEnabled:false})
  const response = await page.goto(home)
  assert.equal(response.status(), 200)
  assert.equal(await page.locator('header').innerText(), 'Pagefeedback')
  assert.match(await page.locator('main').innerText(), /Ask Sander.*for an account/)
  assert.equal(await page.getByRole('link',{name:'Ask Sander for an account'}).getAttribute('href'), 'https://micro.blog/sander')
  assert.equal(await page.getByRole('link',{name:'Built with Cip'}).getAttribute('href'), 'https://vandragt.com/tag/ciplang')
  assert.equal(await page.getByRole('link',{name:'Sign in'}).getAttribute('href'), '/dashboard/')
  for (const width of [320, 1280]) {
    await page.setViewportSize({width,height:800})
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  for (const [path,status] of [['/dashboard/',401],['/dashboard/api/data',401],['/index.html',404],['/preflight',404]]) {
    assert.equal((await page.request.get(home+path)).status(),status,path)
  }
}

chromium.launch({executablePath:process.env.CHROME}).then(async browser => {
  try { await check(browser) } finally { await browser.close() }
})
