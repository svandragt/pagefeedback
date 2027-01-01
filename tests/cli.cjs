const assert = require('node:assert/strict')
const {spawn, spawnSync} = require('node:child_process')
const {once} = require('node:events')
const {createInterface} = require('node:readline')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const net = require('node:net')

const revision = fs.readFileSync(path.join(__dirname, '../.cip-version'), 'utf8').trim()
const project = fs.readFileSync(path.join(__dirname, '../app/cip.toml'), 'utf8')
assert.equal(project.match(/^revision\s*=\s*"([a-f0-9]+)"/m)?.[1], revision)

const [command, ...prefix] = process.argv.slice(2)
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'pagefeedback-'))
function check(args, status, message) {
  const result = spawnSync(command, [...prefix, ...args], {cwd, encoding:'utf8', timeout:10000})
  const output = result.stdout + result.stderr
  assert.equal(result.status, status, output)
  assert.match(output, message)
  return output
}

async function serve(args, port, test) {
  const child = spawn(command, [...prefix, ...args], {cwd, timeout:15000})
  const closed = once(child, 'close')
  const base = 'http://127.0.0.1:' + port
  try {
    const lines = createInterface({input: child.stderr})
    let ready = false
    for await (const line of lines) {
      if (line === 'Listening on ' + base) {
        ready = true
        break
      }
    }
    assert.ok(ready, 'Expected listener on ' + base)
    await test(base)
  } finally {
    child.kill()
    await closed
  }
}

async function run() {
  const help = check(['--help'],0,/Usage: pagefeedback/)
  for (const term of ['--help','--port','--database','8733','votes.sqlite3','dashboard-origin','Example']) {
    assert.ok(help.includes(term), term)
  }
  for (const value of [':memory:', 'file:example.db', '--verbose', '--port=9000', '--']) {
    check(['--database', value], 2, /--database/)
  }
  for (const args of [['--unknown'],['--help','--port','9000'],['--port'],['--database'],
    ['--','extra'], ['--help=false'], ['--help=true'], ['--help','--'], ['--port=9000','--help'],
    ['--port=000'], ['--port=65536'], ['--database='], ['--port=90','--port','91'],
    ['--database',''],['--database','--port'],['--port','9000','--port','9001'],
    ['--database','a','--database','b'], ...['','0','-1','65536','1.5','1e3','abc'].map(value=>['--port',value])]) {
    check(args,2,/--/)
  }
  assert.deepEqual(fs.readdirSync(cwd),[])
  check(['--database','missing/votes.db'],1,/database|sqlite|open/i)
  const socket = net.createServer()
  socket.listen(0,'127.0.0.1')
  await once(socket,'listening')
  const port = socket.address().port
  const database = path.join(cwd,'site votes.db')
  try {
    check(['--port',String(port),'--database','busy.db'],1,/listen|bind|server/i)
  } finally {
    socket.close()
    await once(socket,'close')
  }
  const options = ['--port',String(port)]
  const origin = 'https://dailyfeed.vandragt.com'
  const register = ['register-site','--origin',origin,'--database',database]
  const defaultQuestion = 'Was this page helpful?'
  const updatedQuestion = 'Was this clear?'
  const siteId = check(register,0,/^\d+\r?\n$/).trim()
  assert.equal(check(register,0,/^\d+\r?\n$/).trim(),siteId)
  const equivalentOrigin = ['register-site','--origin','https://DAILYFEED.VANDRAGT.COM:443','--database',database]
  assert.equal(check(equivalentOrigin,0,/^\d+\r?\n$/).trim(),siteId)
  const filesAfterRegister = fs.readdirSync(cwd)
  const registrationBefore = fs.readFileSync(database)
  for (const args of [
    ['register-site','--database',database],
    [...register,'--question',''],
    [...register,'--question='],
    [...register,'--question','Unsupported question'],
    [...register,'--port',String(port)],
    ['register-site','--origin','https://example.com/path','--database','invalid.db'],
  ]) {
    check(args,2,/origin|question|usage/i)
    assert.deepEqual(fs.readdirSync(cwd),filesAfterRegister)
    assert.ok(registrationBefore.equals(fs.readFileSync(database)))
  }
  check(['register-site','--origin',origin,'--database','missing/votes.db'],1,/database|sqlite|open/i)
  check(['register-site','--origin','https://default.example'],0,/^\d+\r?\n$/)
  assert.ok(fs.existsSync(path.join(cwd,'votes.sqlite3')))
  fs.rmSync(path.join(cwd,'votes.sqlite3'))
  assert.ok(help.includes('register-site'))
  const registerHelp = check(['register-site','--help'],0,/Usage: pagefeedback register-site/)
  for (const term of ['--origin','--question','--database']) assert.ok(registerHelp.includes(term), term)
  fs.writeFileSync(path.join(cwd,'dashboard-origin'),origin)
  const post = (url,body) => fetch(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)})
  await serve([...options,'--database',database],port,async base=>{
    const config = await post(base+'/v1/config?site='+siteId,{})
    assert.equal(config.status,200)
    assert.equal((await config.json()).question,defaultQuestion)
    assert.equal((await post(base+'/v1/vote?site='+siteId,{path:'/test',receipt:crypto.randomUUID(),helpful:true,reason:''})).status,200)
    assert.equal((await post(base+'/dashboard/api/site',{origin,question:defaultQuestion})).status,200)
  })
  assert.equal(check([...register,'--question',updatedQuestion],0,/^\d+\r?\n$/).trim(),siteId)
  assert.equal(check(register,0,/^\d+\r?\n$/).trim(),siteId)
  assert.ok(fs.existsSync(database))
  assert.ok(!fs.existsSync(path.join(cwd,'votes.sqlite3')))
  const before = fs.readFileSync(database)
  const files = fs.readdirSync(cwd)
  for (const invalid of [['--port','0'], ['--port','-1'], ['--port','65536'],
    ['--port','abc'], ['--port'], ['--unknown'], ['--help'], ['--database','other.db']]) {
    check(['--database',database,...invalid], 2, /--/)
    assert.deepEqual(fs.readdirSync(cwd),files)
    assert.ok(before.equals(fs.readFileSync(database)), 'Invalid arguments changed the vote database')
  }
  await serve(['--database','site votes.db',...options],port,async base=>{
    const report = await (await fetch(base+'/dashboard/api/data')).json()
    assert.deepEqual(report.sites.map(({id,question})=>({id,question})),[{id:siteId,question:updatedQuestion}])
    assert.equal(report.votes[0].site,siteId)
    assert.equal(report.votes[0].path,'/test')
  })
  await serve(['--port=0'+port,'--database=site votes.db','--'],port,async base=>{
    const report = await (await fetch(base+'/dashboard/api/data')).json()
    assert.equal(report.votes[0].path,'/test')
  })
  await serve(['--port','0'+port,'--database=--file'],port,async()=>{
    assert.ok(fs.existsSync(path.join(cwd,'--file')))
  })
  await serve(options,port,async()=>assert.ok(fs.existsSync(path.join(cwd,'votes.sqlite3'))))
  await serve(['--database','./--verbose'],8733,async()=>assert.ok(fs.existsSync(path.join(cwd,'--verbose'))))
  await serve(['--'],8733,async()=>assert.ok(fs.existsSync(path.join(cwd,'votes.sqlite3'))))
  await serve([],8733,async base=>assert.equal((await fetch(base+'/dashboard/api/data')).status,200))
}
run().finally(()=>fs.rmSync(cwd,{recursive:true,force:true}))
