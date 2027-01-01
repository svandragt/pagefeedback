SELECT site,path,helpful,reason,created
FROM votes
WHERE created>datetime('now','-90 days')
ORDER BY created DESC,rowid DESC
