const assert = require('node:assert/strict')
const {execFileSync} = require('node:child_process')
const query = "SELECT receipt FROM votes WHERE path='/expiry'; SELECT up,down FROM archive WHERE path='/expiry'"
assert.equal(execFileSync('sqlite3',['.local/votes.sqlite3',query],{encoding:'utf8'}).trim(),'recent\n0|1')
