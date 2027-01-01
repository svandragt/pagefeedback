CREATE TABLE IF NOT EXISTS archive (
    site TEXT,
    path TEXT,
    month TEXT,
    up INTEGER,
    down INTEGER,
    PRIMARY KEY(site,path,month)
) STRICT
