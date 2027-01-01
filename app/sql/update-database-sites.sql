SELECT origin
FROM sites
ORDER BY (origin=:origin) DESC,rowid
