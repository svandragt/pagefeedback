<script>
  import { rank, monthlyTotals } from './report.mjs'

  let { site, votes, months } = $props()
  let path = $state('')
  const ranking = $derived(rank(votes, months, site.installed))
  const entries = $derived(path
    ? votes.filter(vote => vote.path === path)
    : votes.filter(vote => vote.reason).slice(0, 10))
  const trend = $derived(monthlyTotals(
    path ? months.filter(row => row.path === path) : months, site.installed
  ))
  const snippet = $derived(`<script defer src="${location.origin}/widget.js" data-site="${site.id}"><\/script>`)

  function show(page) {
    path = page
    window.scrollTo(0, 0)
  }
</script>

{#if path}
  <button onclick={() => show('')}>← All pages</button>
{/if}
<h1>{path || 'Which pages need attention?'}</h1>
{#if !path}
  <section>
    <h2>Page ranking</h2>
    <p>From {ranking.mid} until {ranking.end}, compared with {ranking.start} until {ranking.mid}. End dates are excluded (UTC).</p>
    {#if !ranking.complete}
      <p>The site has incomplete history. Changes are hidden until both periods are available.</p>
    {/if}
    <table>
      <thead><tr><th>Page</th><th>Down</th><th>Previous down</th><th>Change</th><th>Helpful</th></tr></thead>
      <tbody>
        {#each ranking.rows as row}
          <tr>
            <td><button onclick={() => show(row.path)}>{row.path}</button></td>
            <td>{row.down}</td><td>{row.previous}</td><td>{row.delta ?? '—'}</td><td>{row.percent}</td>
          </tr>
        {:else}
          <tr><td colspan="5">No votes yet.</td></tr>
        {/each}
      </tbody>
    </table>
  </section>
{/if}

<section>
  <h2>{path ? 'Feedback · last 90 days' : 'Recent comments'}</h2>
  {#each entries as item}
    <article>
      <strong>{item.helpful ? 'Helpful' : 'Not helpful'}</strong>
      <small> · {item.created} UTC · {item.path}</small>
      {#if item.reason}<p>{item.reason}</p>{/if}
    </article>
  {:else}
    <p>No feedback to show.</p>
  {/each}
</section>

<section>
  <h2>Monthly votes</h2>
  <table>
    <thead><tr><th>Month (UTC)</th><th>Up</th><th>Down</th><th>Helpful share</th></tr></thead>
    <tbody>
      {#each trend as {month, up, down}}
        <tr>
          <td>{month}</td><td>{up}</td><td>{down}</td>
          <td>
            {#if up + down}
              {@const share = up / (up + down)}
              {Math.round(share * 100)}% <meter value={share} aria-label="Helpful share"></meter>
            {:else}
              —
            {/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</section>

{#if !path}
  <section>
    <h2>Add feedback to your template</h2>
    <p>Paste this where you want the question to appear.</p>
    <textarea readonly aria-label="Embed snippet" value={snippet}></textarea>
  </section>
{/if}
