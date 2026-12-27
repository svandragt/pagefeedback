const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const home = 'http://127.0.0.1:18733'
const site = {id:'1',origin:'https://example.com',question:'Was this page helpful?',installed:'2026-01-01 00:00:00'}
const votes = []
function pageVotes(path, up, down, oldUp, oldDown, reason='', positive=true) {
  for (const [count, helpful, day] of [[up,1,24],[down,0,24],[oldUp,1,1],[oldDown,0,1]]) {
    for (let i=0; i<count; i++) {
      const comment = i===0 && day===24 && Boolean(helpful)===positive
      const created = day===24 ? `2026-11-24 ${16-Math.floor(votes.length/40)}:30:00` : '2026-10-01 09:00:00'
      votes.push({site:'1',path,helpful,created,reason:comment ? reason : ''})
    }
  }
}
pageVotes('/getting-started',32,4,14,1,'The checklist helped me publish my first page.')
pageVotes('/pricing',18,11,13,3,'Does the monthly price include support?',false)
pageVotes('/examples',23,2,12,2,'The examples made the settings clear.')
pageVotes('/installation',9,8,10,3)
pageVotes('/contact',8,2,8,2)
const data = {sites:[site],questions:[site.question],votes,months:[]}
async function run(browser) {
  const page = await browser.newPage({viewport:{width:1240,height:1140},
    httpCredentials:{username:'owner',password:'local-test',origin:home}})
  await page.clock.setFixedTime(new Date('2026-11-27T12:00:00Z'))
  await page.route('**/dashboard/api/data',route=>route.fulfill({json:data}))
  await page.goto(home+'/dashboard/')
  const panel = name => page.getByRole('region',{name})
  const up = panel('What’s working')
  const down = panel('What needs attention')
  await page.getByRole('heading',{name:'Page feedback'}).waitFor()
  assert.deepEqual(await up.getByRole('button').allTextContents(),['/getting-started','/examples','/pricing'])
  assert.deepEqual(await down.getByRole('button').allTextContents(),['/pricing','/installation','/getting-started'])
  assert.deepEqual(await page.locator('article strong').allTextContents(),['Helpful','Not helpful','Helpful'])
  const a = await up.boundingBox(), b = await down.boundingBox()
  assert.equal(a.y,b.y)
  assert.equal(a.width,b.width)
  assert.ok(a.x < b.x)
  if (process.env.CAPTURE) await page.screenshot({path:'docs/screenshots/dashboard.png'})
  await page.setViewportSize({width:390,height:962})
  assert.ok((await up.boundingBox()).y < (await down.boundingBox()).y)
  for (const region of [up, down]) {
    assert.ok(await region.evaluate(el=>el.scrollWidth <= el.clientWidth))
  }
  if (process.env.CAPTURE) await page.screenshot({path:'.local/dashboard-phone.png'})
  for (const region of [up,down]) {
    await region.getByRole('button',{name:'/pricing'}).press('Enter')
    await page.getByRole('heading',{name:'/pricing'}).waitFor()
    await page.getByText('← All pages').click()
  }
  await page.getByText('All pages',{exact:true}).press('Enter')
  await page.getByRole('button',{name:'/contact'}).click()
  await page.getByRole('heading',{name:'/contact'}).waitFor()
  data.votes = [...Array(11)].map((_,i)=>({...votes[0],reason:'<b>'+i+'</b>',helpful:i%2}))
  await page.reload()
  await page.getByText('<b>0</b>',{exact:true}).waitFor()
  assert.equal(await page.locator('article').count(),10)
  assert.equal(await page.locator('article b').count(),0)
  assert.equal(await page.locator('article p').last().textContent(),'<b>9</b>')
  await up.getByText(/No pages/).waitFor()
  await down.getByText(/No pages/).waitFor()
  site.installed = '2026-11-20 10:00:00'
  await page.reload()
  await page.getByText(/enough history/).waitFor()
  assert.doesNotMatch(await page.locator('.period').innerText(), /compared with/)
  assert.match(await up.innerText(), /this period/)
  assert.equal(await page.getByText('Change',{exact:true}).count(),0)
}
chromium.launch({executablePath:process.env.CHROME}).then(async browser=>{
  try { await run(browser) } finally { await browser.close() }
})
