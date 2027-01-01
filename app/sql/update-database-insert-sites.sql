INSERT INTO sites(id,origin,question)
SELECT CAST(coalesce(max(rowid),0)+1 AS TEXT),:origin,coalesce(nullif(:question,''),:fallback)
FROM sites
WHERE true
ON CONFLICT(origin) DO UPDATE
SET question=coalesce(nullif(:question,''),sites.question)
