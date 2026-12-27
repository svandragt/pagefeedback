import assert from 'node:assert/strict'
import {rank, monthlyTotals} from '../dashboard/report.mjs'
const now = new Date('2026-12-27T15:00Z')
const installed = '2026-01-01'
const month = (path, month, up, down) => ({path, month:'2026-'+month, up, down})
const mixed = rank([], [
  month('/guide','06',2,1), month('/guide','09',5,1), month('/guide','09',3,2),
  month('/contact','08',3,2), month('/contact','11',4,7),
  month('/flat','06',2,3), month('/flat','09',2,1),
  month('/flat','05',99,99), month('/flat','12',99,99)
],installed,now)
assert.deepEqual(mixed.up.map(row=>[row.path,row.delta]),[['/guide',6],['/contact',1]])
assert.deepEqual(mixed.down.map(row=>[row.path,row.delta]),[['/contact',5],['/guide',2]])
assert.equal(mixed.rows.length,3)
assert.equal(mixed.up[0].percent,'73%')
const many = Array.from({length:7},(_,i)=>month('/'+i,'11',i+1,7-i))
const limited = rank([],many,installed,now)
assert.deepEqual(limited.up.map(row=>row.current),[7,6,5,4,3])
assert.equal(limited.down.length,5)
assert.equal(limited.rows.length,7)
const incomplete = rank([],many,'2026-11-01',now)
assert.equal(incomplete.up[0].delta,null)
assert.equal(incomplete.up[0].current,7)
const daily = rank(['2026-10-27','2026-10-28','2026-11-26','2026-12-27',...Array(30).fill('2026-11-27')]
  .map(created=>({path:'/day',created,helpful:1})),[],installed,now)
assert.equal(daily.up[0].delta,28)
assert.equal(daily.down.length,0)
const tied = rank([], [month('/a','09',2,2),month('/z','09',3,3),month('/z','06',1,1)],installed,now)
assert.equal(tied.up[0].path,'/z')
assert.equal(tied.down[0].path,'/z')

const vote = {created:'2026-12-26',path:'/b',helpful:0}
const months = [{month:'2026-11',path:'/a',down:3,up:1},{month:'2026-08',path:'/a',down:1,up:0}]
const report = n => rank(Array(n).fill(vote),months,'2026-01-01',now)
assert.equal(report(29).down[0].delta,2)
assert.equal(report(29).rows[0].percent,'25%')
assert.equal(report(30).down[0].current,30)
assert.equal(report(30).rows[0].percent,'—')
assert.equal(rank([],months,'2026-11-10',now).down[0].delta,null)
const ties = rank(Array.from({length:30},(_,i)=>({...vote,path:i%2?'/a':'/b'})),[],'2026-01-01',now)
assert.equal(ties.down[0].path,'/a')

assert.deepEqual(monthlyTotals([...months,months[0]],'2026-10-15',now),[
  {month:'2026-12',up:0,down:0},
  {month:'2026-11',up:2,down:6},
  {month:'2026-10',up:0,down:0}
])
