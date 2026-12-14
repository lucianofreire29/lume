BEGIN;

ALTER TABLE files ADD COLUMN content bytea
    CHECK (octet_length(content) <= 5000000);
ALTER TABLE dashboards ADD COLUMN stored_bytes integer
    CHECK (stored_bytes BETWEEN 1 AND 20000000);

CREATE UNIQUE INDEX projects_by_workspace_and_name ON projects (workspace_id, name);

COMMIT;
