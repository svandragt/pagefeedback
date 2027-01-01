;(async () => {
  const script = document.currentScript
  const site = script.dataset.site
  const override = script.dataset.path
  if (override !== undefined &&
      (!override.startsWith('/') || /[?#\0]/.test(override) || [...override].length > 4096)) return
  const path = override ?? location.pathname
  const question = script.dataset.question?.trim()
  const key = JSON.stringify(['pagefeedback', script.src, site, path])
  const post = async (route, body) => {
    const url = new URL('/v1/' + route, script.src)
    url.searchParams.set('site', site)
    const response = await fetch(url, {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer'
    })
    if (!response.ok) throw Error('Request failed')
    return response.json()
  }
  const host = document.createElement('div')
  if (script.parentNode === document.head) document.body.append(host)
  else script.before(host)
  const root = host.attachShadow({mode: 'open'})
  root.innerHTML = `
    <style>
      :host{display:block;font:16px/1.5 system-ui;color:inherit}
      button,textarea{font:inherit;border:1px solid #829394;border-radius:8px;padding:.45em .85em}
      button{cursor:pointer;background:white;color:#164347;margin:.4em .4em .4em 0}
      button[aria-pressed=true],form button{background:#105e58;color:white}
      textarea{display:block;width:min(100%,28em);box-sizing:border-box}
    </style>
    <strong></strong><br>
    <button aria-label="Yes">👍 Yes</button><button aria-label="No">👎 No</button>
    <form hidden><label>Why? (optional)<textarea maxlength="1000" rows="3"></textarea></label>
    <button>Send reason</button></form><span role="status"></span>`
  const status = root.querySelector('span')
  const form = root.querySelector('form')
  const reason = root.querySelector('textarea')
  const buttons = [...root.querySelectorAll('button')]
  const thumbs = buttons.slice(0, 2)
  let state
  try {
    state = JSON.parse(sessionStorage.getItem(key))
  } catch {}
  state ||= {receipt: crypto.randomUUID()}
  function remember() {
    try { sessionStorage.setItem(key, JSON.stringify(state)) } catch {}
  }
  function render() {
    thumbs.forEach((button, index) => button.setAttribute('aria-pressed', state.helpful === (index === 0)))
  }
  async function save(helpful, attaching) {
    buttons.forEach(button => button.disabled = true)
    reason.disabled = true
    status.textContent = 'Saving…'
    remember()
    try {
      await post('vote', {path, receipt: state.receipt, helpful, reason: attaching ? reason.value : ''})
      state.helpful = helpful
      remember()
      render()
      reason.value = ''
      form.hidden = attaching
      status.textContent = attaching ? 'Reason saved.' : 'Vote saved.'
    } catch {
      status.textContent = 'Could not save. Please try again.'
    } finally {
      buttons.forEach(button => button.disabled = false)
      reason.disabled = false
    }
  }
  host.hidden = true
  try {
    const config = await post('config', {})
    root.querySelector('strong').textContent = question && [...question].length <= 200
      ? question : config.question
  } catch { return }
  thumbs.forEach((button, index) => button.onclick = () => {
    if (state.helpful === (index === 0)) form.hidden = false
    else save(index === 0, false)
  })
  form.onsubmit = event => {
    event.preventDefault()
    save(state.helpful, true)
  }
  render()
  host.hidden = false
})()
