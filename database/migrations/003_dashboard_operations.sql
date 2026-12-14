BEGIN;

CREATE FUNCTION lirio_list_dashboards(uid text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS $$
    SELECT coalesce(jsonb_agg(
        jsonb_build_object('id', d.id, 'board', jsonb_build_object(
            'title', d.title, 'name', f.original_name, 'project', p.name,
            'sheet', d.config->'sheet', 'layout', d.config->'layout',
            'source', d.config->'source', 'file', encode(f.content, 'base64')
        )) ORDER BY d.updated_at, d.id
    ), '[]'::jsonb)
    FROM dashboards d
    JOIN files f ON f.id = d.file_id AND f.project_id = d.project_id
    JOIN projects p ON p.id = d.project_id
    JOIN workspaces w ON w.id = p.workspace_id
    JOIN users u ON u.id = w.owner_id
    WHERE u.firebase_uid = uid AND w.kind = 'personal' AND d.stored_bytes IS NOT NULL;
$$;

CREATE FUNCTION lirio_save_dashboard(uid text, board_id uuid, board jsonb, payload_size integer)
RETURNS uuid LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
    owner uuid;
    space uuid;
    project uuid;
    original uuid;
    existing_size integer := 0;
    used bigint;
    content_bytes bytea := decode(board->>'file', 'base64');
    layout_config jsonb := jsonb_build_object(
        'version', 1, 'sheet', board->'sheet', 'source', board->'source', 'layout', board->'layout'
    );
BEGIN
    -- Bloqueia a conta e serializa a reserva de espaço com alterações concorrentes.
    INSERT INTO users (firebase_uid) VALUES (uid)
    ON CONFLICT (firebase_uid) DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid
    RETURNING id INTO owner;

    IF board_id IS NOT NULL THEN
        SELECT d.file_id, d.stored_bytes INTO STRICT original, existing_size
        FROM dashboards d
        JOIN projects p ON p.id = d.project_id
        JOIN workspaces w ON w.id = p.workspace_id
        WHERE w.owner_id = owner AND w.kind = 'personal'
            AND d.id = board_id AND d.stored_bytes IS NOT NULL;
    END IF;

    SELECT coalesce(sum(d.stored_bytes), 0) INTO used
    FROM dashboards d
    JOIN projects p ON p.id = d.project_id
    JOIN workspaces w ON w.id = p.workspace_id
    WHERE w.owner_id = owner AND w.kind = 'personal';
    IF used - existing_size + payload_size > 40000000 THEN
        RAISE EXCEPTION USING ERRCODE = 'P2001', MESSAGE = 'Storage limit';
    END IF;

    IF board_id IS NOT NULL THEN
        UPDATE files SET original_name = board->>'name',
            size_bytes = coalesce(octet_length(content_bytes), 0), content = content_bytes
        WHERE id = original;
        UPDATE dashboards SET title = board->>'title', config = layout_config,
            stored_bytes = payload_size, updated_at = now()
        WHERE id = board_id;
        RETURN board_id;
    END IF;

    INSERT INTO workspaces (name, kind, owner_id) VALUES ('Pessoal', 'personal', owner)
    ON CONFLICT (owner_id) WHERE kind = 'personal' DO UPDATE SET owner_id = EXCLUDED.owner_id
    RETURNING id INTO space;

    INSERT INTO workspace_members (workspace_id, user_id, owner_id, kind, role)
    VALUES (space, owner, owner, 'personal', 'owner')
    ON CONFLICT (workspace_id, user_id) DO NOTHING;

    INSERT INTO projects (workspace_id, name) VALUES (space, board->>'project')
    ON CONFLICT (workspace_id, name) DO UPDATE SET name = EXCLUDED.name
    RETURNING id INTO project;

    original := gen_random_uuid();
    INSERT INTO files (id, project_id, object_key, original_name, size_bytes, status, content)
    VALUES (original, project, 'postgres/' || original::text, board->>'name',
        coalesce(octet_length(content_bytes), 0), 'ready', content_bytes);

    INSERT INTO dashboards (project_id, file_id, title, config, stored_bytes)
    VALUES (project, original, board->>'title', layout_config, payload_size)
    RETURNING id INTO board_id;
    RETURN board_id;
END;
$$;

CREATE FUNCTION lirio_delete_dashboard(uid text, board_id uuid) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
    owner uuid;
    original uuid;
BEGIN
    SELECT id INTO STRICT owner FROM users WHERE firebase_uid = uid FOR UPDATE;
    DELETE FROM dashboards d USING projects p, workspaces w
    WHERE p.id = d.project_id AND w.id = p.workspace_id AND d.id = board_id
        AND w.owner_id = owner AND w.kind = 'personal' AND d.stored_bytes IS NOT NULL
    RETURNING d.file_id INTO STRICT original;

    DELETE FROM files WHERE id = original
        AND NOT EXISTS (SELECT 1 FROM dashboards WHERE file_id = original);
END;
$$;

REVOKE EXECUTE ON FUNCTION lirio_list_dashboards(text),
    lirio_save_dashboard(text, uuid, jsonb, integer), lirio_delete_dashboard(text, uuid) FROM PUBLIC;

COMMIT;
