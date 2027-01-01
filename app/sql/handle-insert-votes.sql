INSERT INTO votes(site,path,receipt,helpful,reason)
SELECT :site,:path,:receipt,:helpful,:reason
WHERE
    (:reason='' OR EXISTS (SELECT 1 FROM votes WHERE receipt=:receipt))
    AND length(:path)<=4096
    AND :path LIKE '/%'
    AND instr(:path,'?')=0
    AND instr(:path,'#')=0
    AND length(:receipt)=36
    AND length(CAST(:receipt AS BLOB))=36
    AND instr(:receipt,char(0))=0
    AND length(:reason)<=1000
    AND instr(:reason,char(0))=0
    AND instr(:path,char(0))=0
ON CONFLICT(receipt) DO UPDATE
SET helpful=:helpful,reason=CASE WHEN helpful=:helpful AND :reason='' THEN reason ELSE :reason END
WHERE
    site=:site
    AND path=:path
    AND (helpful=:helpful OR :reason='')
    AND created>datetime('now','-90 days')
