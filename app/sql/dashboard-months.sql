SELECT site,path,month,up,down
FROM archive
UNION ALL SELECT site,path,substr(created,1,7) AS month,sum(helpful) AS up,sum(1-helpful) AS down
FROM votes
GROUP BY site,path,substr(created,1,7)
