-- What the counter keeps. `marks` and `secret` are emptied on the first of each month: only `days` stays.
CREATE TABLE IF NOT EXISTS secret (month TEXT PRIMARY KEY, key TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS marks (mark TEXT PRIMARY KEY) WITHOUT ROWID;
-- An address counts once a month under version 'all', and once a month under each version it downloads.
CREATE TABLE IF NOT EXISTS days (day TEXT NOT NULL, version TEXT NOT NULL, addresses INTEGER NOT NULL, PRIMARY KEY (day, version)) WITHOUT ROWID;
