<script>
  import { onMount } from 'svelte'
  import Report from './Report.svelte'

  let data = $state()
  let site = $state()
  let origin = $state('')
  let question = $state('')
  let editing = $state(false)
  let saving = $state(false)
  let error = $state('')

  function select(selected) {
    site = selected
    origin = selected?.origin ?? ''
    question = selected?.question ?? data.questions[0]
    editing = !selected
  }

  function matchesOrigin(site, address) {
    try {
      return new URL(site.origin).origin === address
    } catch {
      return false
    }
  }

  async function load(selectedOrigin) {
    const response = await fetch('./api/data')
    if (!response.ok) throw Error('Could not load feedback.')
    data = await response.json()
    let selected = data.sites.find(item => item.origin === selectedOrigin)
    if (!selected && selectedOrigin) {
      selected = data.sites.find(item => matchesOrigin(item, selectedOrigin))
    }
    select(selected ?? data.sites[0])
  }

  onMount(() => {
    load().catch(problem => error = problem.message)
  })

  async function save(event) {
    event.preventDefault()
    error = ''
    saving = true
    try {
      const address = new URL(origin).origin
      const response = await fetch('./api/site', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({origin: address, question})
      })
      if (!response.ok) throw Error('Could not save this site. Check the website origin.')
      await load(address)
    } catch (problem) {
      error = problem.message
    } finally {
      saving = false
    }
  }
</script>

<header>Pagefeedback</header>
<main>
  {#if error}<p role="alert">{error}</p>{/if}
  {#if data}
    <details bind:open={editing}>
      <summary>Register a site or change its question</summary>
      <form onsubmit={save}>
        <label>Website origin
          <input type="url" placeholder="https://example.com" required bind:value={origin} />
        </label>
        <label>Question
          <select bind:value={question}>
            {#each data.questions as preset}<option>{preset}</option>{/each}
          </select>
        </label>
        <button disabled={saving}>Save site</button>
      </form>
    </details>
    {#if site}
      <nav>
        <label>Site
          <select value={site.id} onchange={event => select(data.sites[event.currentTarget.selectedIndex])}>
            {#each data.sites as item}<option value={item.id}>{item.origin}</option>{/each}
          </select>
        </label>
      </nav>
      {#key site.id}
        <Report {site} votes={data.votes.filter(v => v.site === site.id)}
          months={data.months.filter(m => m.site === site.id)} />
      {/key}
    {/if}
  {:else if !error}
    <p>Loading feedback…</p>
  {/if}
</main>
