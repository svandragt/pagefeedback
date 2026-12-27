export function rank(votes, months, installed, now = new Date()) {
  const date = (months, days) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()+months, days)).toISOString().slice(0,10)
  const day = now.getUTCDate()
  const recent = votes.filter(v => v.created >= date(0,day-30) && v.created < date(0,day))
  const sparse = recent.length < 30
  const [start, mid, end] = sparse
    ? [-6,-3,0].map(offset => date(offset,1))
    : [-60,-30,0].map(offset => date(0,day+offset))
  const complete = installed.slice(0,10) < start || installed === start+' 00:00:00'
  const pages = new Map()
  for (const {path} of [...months,...votes]) {
    if (!pages.has(path)) pages.set(path,{path,up:0,down:0,previous:0})
  }
  for (const item of sparse ? months : votes) {
    const when = sparse ? item.month+'-01' : item.created
    if (when < start || when >= end) continue
    const row = pages.get(item.path)
    const down = sparse ? item.down : 1-item.helpful
    if (when < mid) row.previous += down
    else {
      row.up += sparse ? item.up : item.helpful
      row.down += down
    }
  }
  const rows = [...pages.values()]
  for (const row of rows) {
    row.delta = complete ? row.down-row.previous : null
    const total = row.up+row.down
    row.percent = total ? Math.round(100*row.up/total)+'%' : '—'
  }
  rows.sort((a,b)=> b.delta-a.delta || b.down-a.down || a.path.localeCompare(b.path))
  return {rows, start, mid, end, complete}
}
