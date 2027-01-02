const assert = require('node:assert/strict')
const {randomUUID} = require('node:crypto')
const {execFileSync} = require('node:child_process')
const sql = statement => execFileSync('sqlite3',['.local/votes.sqlite3',statement],{encoding:'utf8'}).trim()
const base = 'http://127.0.0.1:18733'
const origin = 'http://127.0.0.1:18734'
const vote = {receipt:randomUUID(), helpful:false, reason:'', path:'/api-test'}
async function send(body, expected, site='1') {
  const res = await fetch(base+'/v1/vote?site='+site,{
    method:'POST', headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)
  })
  assert.equal(res.status,expected,JSON.stringify(body))
}
async function checkSiteQuery() {
  for (const [query, expected] of [
    ['',403], ['other=1',403], ['site',403], ['site=',403], ['site=unknown',403],
    ['site=1&site=1',403], ['site=1&%73ite=1',403],
    ['site=1',200], ['%73ite=%31',200], ['site=1&other=ignored',200]
  ]) {
    for (const [endpoint, method] of [
      ['config','POST'], ['config','OPTIONS'], ['vote','OPTIONS']
    ]) {
      const res = await fetch(base+'/v1/'+endpoint+'?'+query,{
        method, headers:{Origin:origin,'Content-Type':'application/json'},
        body: method === 'POST' ? '{}' : undefined
      })
      assert.equal(res.status,expected,`${method} ${endpoint}?${query}`)
    }
  }
}
async function run() {
  const auth = 'Basic '+Buffer.from('owner:local-test').toString('base64')
  const denied = await fetch(base+'/dashboard/api/site',{method:'POST',
    headers:{Authorization:auth,Origin:origin,'Content-Type':'application/json'},body:'{}'})
  assert.equal(denied.status,403)
  assert.equal(sql("SELECT origin FROM sites WHERE id='1'"),origin)
  await checkSiteQuery()
  await send({...vote,receipt:randomUUID()+String.fromCharCode(0)+'suffix'},400)
  await send(vote,403,'1&site=1')
  await send({...vote,reason:'orphan'},400)
  await send(vote,200)
  await send(vote,200)
  await send({...vote,reason:'fine'},200)
  await send(vote,200)
  assert.equal(sql("SELECT reason FROM votes WHERE receipt='"+vote.receipt+"'"),'fine')
  await send({...vote,path:'/different'},400)
  await send({...vote,reason:'x'.repeat(1001)},400)
  await send({...vote,helpful:true},200)
  await send({...vote,reason:'stale'},400)
  await send({...vote,path:'/'+ 'x'.repeat(4096),receipt:randomUUID()},400)
  assert.equal(sql("SELECT count(*)||':'||helpful||reason FROM votes WHERE receipt='"+vote.receipt+"'"),'1:1')
  sql("UPDATE sites SET origin='https://disabled.example' WHERE id='1'")
  try {
    await send(vote,403)
    const res = await fetch(base+'/v1/vote?site=1',{method:'OPTIONS',headers:{Origin:origin}})
    assert.equal(res.status,403)
  } finally {
    sql("UPDATE sites SET origin='"+origin+"' WHERE id='1'")
  }
}
run()
