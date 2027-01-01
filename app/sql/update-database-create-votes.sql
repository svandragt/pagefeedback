CREATE TABLE IF NOT EXISTS votes (
    site TEXT,
    path TEXT,
    receipt TEXT UNIQUE,
    helpful INTEGER,
    reason TEXT,
    created TEXT DEFAULT CURRENT_TIMESTAMP
) STRICT
