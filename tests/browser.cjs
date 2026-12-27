const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const sql = query => execFileSync('sqlite3', ['.local/votes.sqlite3', query], {encoding:'utf8'}).trim()
const home = 'http://127.0.0.1:18733'
const origin = 'http://127.0.0.1:18734'
async function run(browser) {
  const page = await browser.newPage({httpCredentials:{username:'owner', password:'local-test', origin:home}})
  for (const path of ['/dashboard/', '/dashboard/api/data']) {
    assert.equal((await fetch(home+path)).status,401)
  }
  for (const value of [null,'null','https://wrong.example',origin+', '+origin]) {
    const headers = value ? {Origin:value} : {}
    const response = await fetch(home+'/v1/config?site=1&origin='+origin,{method:'OPTIONS',headers})
    assert.equal(response.status,403)
  }
  await page.goto(home+'/dashboard/')
  await page.waitForSelector('textarea')
  await page.click('summary')
  const report = await page.evaluate(async () => (await fetch('./api/data')).json())
  assert.deepEqual(await page.locator('form option').allTextContents(), report.questions)
  await page.fill('input[type=url]', origin)
  const saved = page.waitForResponse(home+'/dashboard/api/site')
  await page.click('button:has-text("Save site")')
  assert.equal((await saved).status(),200)
  await page.waitForSelector('details:not([open])')
  await page.waitForSelector('textarea')
  assert.match(await page.inputValue('textarea'),/data-site="1"/)
  sql("DELETE FROM votes WHERE path='/page.html'")
  await page.goto(origin+'/page.html?campaign=a#section')
  const thumb = name => page.getByRole('button',{name,exact:true})
  await page.locator('button[aria-label="No"][aria-pressed="false"]').waitFor()
  await page.route('**/v1/vote?*', route => route.abort(), {times:1})
  await thumb('No').press('Enter')
  await page.getByText('Could not save. Please try again.').waitFor()
  await thumb('No').press('Enter')
  await page.waitForSelector('textarea')
  assert.equal(sql("SELECT helpful FROM votes WHERE path='/page.html'"),'0')
  await page.fill('textarea','<b>Missing detail</b>')
  await thumb('Send reason').click()
  await page.getByText('Reason saved.').waitFor()
  await page.reload()
  await page.locator('button[aria-label="No"][aria-pressed="true"]').waitFor()
  await thumb('Yes').click()
  await page.waitForSelector('textarea')
  assert.equal(await page.inputValue('textarea'),'')
  assert.equal(sql("SELECT helpful||reason FROM votes WHERE path='/page.html'"),'1')
  await page.goto(home+'/dashboard/')
  await page.getByText('All pages',{exact:true}).click()
  await page.locator('details').getByRole('button',{name:'/page.html'}).click()
  await page.getByText('Helpful',{exact:true}).first().waitFor()
  await page.getByText('← All pages').click()
  await page.getByRole('heading',{name:'Page feedback'}).waitFor()

  await page.route('**/dashboard/api/data', async route => {
    const current = await (await route.fetch()).json()
    const second = {...report.sites[0], id:'second', origin:'https://second.example'}
    await route.fulfill({json:{...current, sites:[current.sites[0],second]}})
  })
  await page.reload()
  await page.getByText('All pages',{exact:true}).click()
  await page.locator('details').getByRole('button',{name:'/page.html'}).click()
  await page.locator('nav select').selectOption('second')
  await page.getByText('No votes yet.').waitFor()
  assert.match(await page.inputValue('textarea'),/data-site="second"/)
  await page.locator('nav select').selectOption('1')
  await page.getByText('All pages',{exact:true}).click()
  await page.locator('details').getByRole('button',{name:'/page.html'}).waitFor()
}
chromium.launch({executablePath:process.env.CHROME}).then(async browser=>{
  try { await run(browser) } finally { await browser.close() }
})
