-- Isolated integration test only. No patient information or device endpoint in diagnostics.
CREATE TABLE IF NOT EXISTS queue_test_results (kind TEXT NOT NULL, phase INTEGER NOT NULL, last_status INTEGER NOT NULL, PRIMARY KEY(kind,phase));
