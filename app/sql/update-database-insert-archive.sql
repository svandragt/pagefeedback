INSERT INTO archive
SELECT site,path,substr(created,1,7),sum(helpful),sum(1-helpful)
FROM votes
WHERE created <= :boundary
GROUP BY site,path,substr(created,1,7)
ON CONFLICT DO UPDATE
SET up=up+excluded.up,down=down+excluded.down
