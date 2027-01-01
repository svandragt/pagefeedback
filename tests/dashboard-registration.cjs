const assert = require('node:assert/strict')
const path = require('node:path')
const { chromium } = require('playwright-core')

const dashboard = 'http://pagefeedback.test/dashboard/'
const assets = path.join(__dirname, '../public/dashboard')
const canonicalOrigin = 'https://second.example'
const storedOrigin = 'https://SECOND.example:443'
const question = 'Was this clear?'
const installed = '2026-10-01 00:00:00'

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    await page.route(dashboard + '**', async route => {
      const resource = new URL(route.request().url()).pathname.slice('/dashboard/'.length)
      if (resource === 'api/data') {
        await route.fulfill({ json: {
          sites: [
            { id: '1', origin: 'https://first.example', question, installed },
            { id: '2', origin: storedOrigin, question, installed },
          ],
          questions: [question],
          votes: [],
          months: [],
        } })
      } else if (resource === 'api/site') {
        await route.fulfill({ body: 'Saved' })
      } else {
        await route.fulfill({ path: path.join(assets, resource || 'index.html') })
      }
    })

    await page.goto(dashboard)
    const site = page.locator('nav select')
    await site.selectOption('2')
    const registration = page.locator('details:has(form)')
    await registration.locator('summary').click()
    const saved = page.waitForRequest(dashboard + 'api/site')
    await page.getByRole('button', { name: 'Save site' }).click()
    assert.equal((await saved).postDataJSON().origin, canonicalOrigin)
    await registration.locator('form').waitFor({ state: 'hidden' })
    assert.equal(await site.inputValue(), '2')
  } finally {
    await browser.close()
  }
}

run()
