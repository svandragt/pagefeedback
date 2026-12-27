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

{#snippet leaders(kind, title, label)}
  <section class="leaders {kind}" aria-label={title}>
    <h2>{title}</h2>
    <p>{ranking.complete ? 'Biggest increases in' : 'Most'} {label.toLowerCase()}</p>
    {#if ranking[kind].length}
      <table>
        <thead>
          <tr>
            <th>Page</th><th>Now</th>
            {#if ranking.complete}<th>Previous</th><th>Change</th>{/if}
            <th>Helpful</th>
          </tr>
        </thead>
        <tbody>
          {#each ranking[kind] as row}
            <tr>
              <td><button onclick={() => show(row.path)}>{row.path}</button></td>
              <td>{row.current}</td>
              {#if ranking.complete}
                <td>{row.previous}</td><td><strong>+{row.delta}</strong></td>
              {/if}
              <td>{row.percent}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {:else}
      <p>No pages {ranking.complete ? 'received more' : 'received'} {label.toLowerCase()} this period.</p>
    {/if}
  </section>
{/snippet}

{#if path}
  <button onclick={() => show('')}>← All pages</button>
{/if}
<h1>{path || 'Page feedback'}</h1>
{#if !path}
  <p class="period">
    <span>{ranking.mid} to {ranking.end}</span>
    {#if ranking.complete}
      compared with <span>{ranking.start} to {ranking.mid}</span>
    {/if}
    <small> · UTC, end dates excluded</small>
  </p>
  {#if !ranking.complete}
    <p>There isn’t enough history to compare both periods yet. The rankings show current counts.</p>
  {/if}
  <div class="rankings">
    {@render leaders('up', 'What’s working', 'Upvotes')}
    {@render leaders('down', 'What needs attention', 'Downvotes')}
  </div>
  {#if ranking.rows.length}
    <details class="all-pages">
      <summary>All pages</summary>
      <table>
        <thead><tr><th>Page</th><th>Up</th><th>Down</th><th>Helpful</th></tr></thead>
        <tbody>
          {#each ranking.rows as row}
            <tr>
              <td><button onclick={() => show(row.path)}>{row.path}</button></td>
              <td>{row.up}</td><td>{row.down}</td><td>{row.percent}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </details>
  {:else}
    <p>No votes yet.</p>
  {/if}
{/if}

<section>
  <h2>{path ? 'Feedback · last 90 days' : 'Recent feedback'}</h2>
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
