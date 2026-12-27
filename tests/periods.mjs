import assert from 'node:assert/strict'
import {rank, monthlyTotals} from '../dashboard/report.mjs'
const now = new Date('2026-12-27T15:00Z')
const vote = {created:'2026-12-26',path:'/b',helpful:0}
const months = [{month:'2026-11',path:'/a',down:3,up:1},{month:'2026-08',path:'/a',down:1,up:0}]
const report = n => rank(Array(n).fill(vote),months,'2026-01-01',now)
assert.equal(report(29).rows[0].delta,2)
assert.equal(report(29).rows[0].percent,'25%')
assert.equal(report(30).rows[0].down,30)
assert.equal(report(30).rows[1].percent,'—')
assert.equal(rank([],months,'2026-11-10',now).rows[0].delta,null)
const ties = rank(Array.from({length:30},(_,i)=>({...vote,path:i%2?'/a':'/b'})),[],'2026-01-01',now)
assert.equal(ties.rows[0].path,'/a')

assert.deepEqual(monthlyTotals([...months,months[0]],'2026-10-15',now),[
  {month:'2026-12',up:0,down:0},
  {month:'2026-11',up:2,down:6},
  {month:'2026-10',up:0,down:0}
])
