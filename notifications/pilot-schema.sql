-- Staging device-test attempts only; no push endpoint or patient data retained.
CREATE TABLE IF NOT EXISTS pilot_attempts (id TEXT PRIMARY KEY, attempts INTEGER NOT NULL, last_status INTEGER NOT NULL DEFAULT 0);
