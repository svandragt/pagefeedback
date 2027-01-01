const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const {randomUUID} = require('node:crypto')
const {execFileSync} = require('node:child_process')

const home = 'http://127.0.0.1:18733'
const origin = 'http://127.0.0.1:18734'
const label = '/digest/:token-' + randomUUID()
const question = 'Is this <b>service</b> useful to you?'

async function check(browser) {
  const page = await browser.newPage({httpCredentials:{username:'owner',password:'local-test',origin:home}})
  const requests = []
  page.on('request', request => {
    if (request.url().startsWith(home+'/widget.js') || request.url().startsWith(home+'/v1/')) requests.push(request)
  })
  const open = (token, attributes) => page.goto(origin+'/private/'+token+'?'+new URLSearchParams(attributes))
  const storage = () => page.evaluate(() => Object.entries(sessionStorage))
  const vote = async name => {
    const response = page.waitForResponse(res => res.url() === home+'/v1/vote?site=1' && res.request().method() === 'POST')
    await page.getByRole('button',{name,exact:true}).click()
    const saved = await response
    assert.equal(saved.status(), 200)
    await page.getByText('Vote saved.').waitFor()
    return saved.request().postDataJSON()
  }

  await open('synthetic-first-token', {path:label, question})
  await page.getByRole('button',{name:'Yes',exact:true}).waitFor()
  const first = await vote('Yes')
  assert.equal(first.path,label)
  assert.equal(await page.locator('strong').innerText(),question)
  assert.equal(await page.locator('strong b').count(),0)
  await open('synthetic-second-token', {path:label, question})
  await page.locator('[aria-label="Yes"][aria-pressed="true"]').waitFor()
  assert.deepEqual(await vote('No'),{path:label,receipt:first.receipt,helpful:false,reason:''})
  const [entry] = await storage()
  assert.equal(JSON.parse(entry[0]).at(-1),label)
  assert.doesNotMatch(JSON.stringify(await storage()),/synthetic-.*-token/)
  assert.equal(execFileSync('sqlite3',['.local/votes.sqlite3',
    `SELECT path || '|' || helpful FROM votes WHERE receipt='${first.receipt}'`],{encoding:'utf8'}).trim(),label+'|0')

  for (const fallback of ['', '   ', 'a'.repeat(201)]) {
    const config = page.waitForResponse(res =>
      res.url() === home+'/v1/config?site=1' && res.request().method() === 'POST')
    await open('synthetic-third-token', {path:label+'/other', question:fallback})
    await page.locator('[aria-label="No"][aria-pressed="false"]').waitFor()
    assert.equal(await page.locator('strong').innerText(), (await (await config).json()).question)
  }
  assert.notEqual((await vote('No')).receipt,first.receipt)
  for (const invalid of ['', 'digest', '/digest?q=1', '/digest#part', '/digest\0', '/'+ 'a'.repeat(4096)]) {
    const before = requests.filter(r => r.url().includes('/v1/')).length
    const entries = await storage()
    await open('synthetic-invalid-token', {path:invalid, question})
    assert.equal(await page.getByRole('button',{name:'Yes',exact:true}).count(),0)
    assert.deepEqual(await storage(),entries)
    assert.equal(requests.filter(r => r.url().includes('/v1/')).length,before)
  }
  for (const request of requests) {
    assert.equal((await request.allHeaders()).referer,undefined)
    assert.doesNotMatch(request.postData() ?? '',/synthetic-.*-token/)
  }
  await page.goto(home+'/dashboard/')
  await page.getByText('All pages',{exact:true}).click()
  await page.getByRole('button',{name:label,exact:true}).click()
  await page.getByRole('heading',{name:label,exact:true}).waitFor()
}

chromium.launch({executablePath:process.env.CHROME}).then(async browser => {
  try { await check(browser) } finally { await browser.close() }
})
