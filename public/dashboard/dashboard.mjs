import {rank} from './report.mjs'

const form = document.querySelector('form')
const sites = document.querySelector('#sites')
const report = document.querySelector('#report')
const error = document.querySelector('[role=alert]')
let data

function add(parent, tag, text = '') {
  const element = document.createElement(tag)
  element.textContent = text
  parent.append(element)
  return element
}

function section(title) {
  const block = add(report,'section')
  add(block,'h2',title)
  return block
}

function table(block, headings) {
  const grid = add(block,'table')
  const row = add(grid,'tr')
  for (const heading of headings) add(row,'th',heading)
  return values => {
    const line = add(grid,'tr')
    return values.map(value => add(line,'td',value))
  }
}

function trend(months, installed) {
  const block = section('Monthly votes')
  const row = table(block,['Month (UTC)','Up','Down','Helpful share'])
  const totals = new Map()
  for (const {month,up,down} of months) {
    const sum = totals.get(month) || [0,0]
    totals.set(month,[sum[0]+up,sum[1]+down])
  }
  const cursor = new Date()
  cursor.setUTCDate(1)
  while (cursor.toISOString().slice(0,7) >= installed.slice(0,7)) {
    const month = cursor.toISOString().slice(0,7)
    const [up,down] = totals.get(month) || [0,0]
    const cell = row([month,up,down,'—'])[3]
    if (up+down) {
      cell.textContent = Math.round(up*100/(up+down))+'% '
      add(cell,'meter').value = up/(up+down)
    }
    cursor.setUTCMonth(cursor.getUTCMonth()-1)
  }
}

function show(path) {
  report.replaceChildren()
  const site = data.sites.find(item => item.id === sites.value)
  if (!site) return
  form.querySelector('input').value = site.origin
  form.querySelector('select').value = site.question
  const include = item => item.site === site.id && (!path || item.path === path)
  const votes = data.votes.filter(include)
  const months = data.months.filter(include)
  if (path) add(report,'button','← All pages').onclick = () => show()
  add(report,'h1',path || 'Which pages need attention?')
  if (!path) {
    const block = section('Page ranking')
    const {rows,start,mid,end,complete} = rank(votes,months,site.installed)
    add(block,'p',`From ${mid} until ${end}, compared with ${start} until ${mid}. End dates are excluded (UTC).`)
    if (!complete) add(block,'p','The site has incomplete history. Changes are hidden until both periods are available.')
    const line = table(block,['Page','Down','Previous down','Change','Helpful'])
    for (const row of rows) {
      const cell = line(['',row.down,row.previous,row.delta ?? '—',row.percent])[0]
      add(cell,'button',row.path).onclick = () => show(row.path)
    }
    if (!rows.length) add(block,'p','No votes yet.')
  }
  const feedback = section(path ? 'Feedback · last 90 days' : 'Recent comments')
  const entries = path ? votes : votes.filter(v => v.reason).slice(0,10)
  if (!entries.length) add(feedback,'p','No feedback to show.')
  for (const item of entries) {
    const entry = add(feedback,'article')
    add(entry,'strong',item.helpful ? 'Helpful' : 'Not helpful')
    add(entry,'small',` · ${item.created} UTC · ${item.path}`)
    if (item.reason) add(entry,'p',item.reason)
  }
  trend(months,site.installed)
  if (!path) {
    const embed = section('Add feedback to your template')
    add(embed,'p','Paste this where you want the question to appear.')
    const snippet = add(embed,'textarea')
    snippet.readOnly = true
    snippet.value = `<script defer src="${location.origin}/widget.js" data-site="${site.id}"></script>`
  }
  window.scrollTo(0,0)
}

async function load(selected) {
  const response = await fetch('./api/data')
  if (!response.ok) throw Error('Could not load feedback.')
  data = await response.json()
  const questions = form.querySelector('select')
  questions.replaceChildren()
  for (const question of data.questions) add(questions,'option',question)
  sites.replaceChildren()
  for (const site of data.sites) add(sites,'option',site.origin).value = site.id
  sites.closest('nav').hidden = !data.sites.length
  if (selected) sites.value = data.sites.find(site => site.origin === selected).id
  document.querySelector('#setup').open = !data.sites.length
  show()
}

sites.onchange = () => show()
form.onsubmit = async event => {
  event.preventDefault()
  error.textContent = ''
  try {
    const origin = new URL(form.querySelector('input').value).origin
    const question = form.querySelector('select').value
    const response = await fetch('./api/site',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({origin,question})})
    if (!response.ok) throw Error('Could not save this site. Check the website origin.')
    await load(origin)
  } catch (problem) { error.textContent = problem.message }
}
load().catch(problem => error.textContent = problem.message)
