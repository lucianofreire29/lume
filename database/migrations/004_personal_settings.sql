BEGIN;

CREATE FUNCTION lirio_read_account(uid text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS $$
    SELECT jsonb_build_object(
        'projects', coalesce((
            SELECT jsonb_agg(p.name ORDER BY p.name)
            FROM users u
            JOIN workspaces w ON w.owner_id = u.id AND w.kind = 'personal'
            JOIN projects p ON p.workspace_id = w.id
            WHERE u.firebase_uid = uid
        ), '[]'::jsonb),
        'preferences', (
            SELECT jsonb_build_object(
                'theme', CASE WHEN p.theme = 'corporate_blue' THEN 'blue' ELSE 'emerald' END,
                'mode', p.color_mode,
                'collapsed', p.sidebar_collapsed
            )
            FROM users u
            JOIN user_preferences p ON p.user_id = u.id
            WHERE u.firebase_uid = uid
        )
    );
$$;

CREATE FUNCTION lirio_create_project(uid text, project_name text) RETURNS text
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
    owner uuid;
    space uuid;
BEGIN
    INSERT INTO users (firebase_uid) VALUES (uid)
    ON CONFLICT (firebase_uid) DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid
    RETURNING id INTO owner;

    INSERT INTO workspaces (name, kind, owner_id) VALUES ('Pessoal', 'personal', owner)
    ON CONFLICT (owner_id) WHERE kind = 'personal' DO UPDATE SET owner_id = EXCLUDED.owner_id
    RETURNING id INTO space;

    INSERT INTO workspace_members (workspace_id, user_id, owner_id, kind, role)
    VALUES (space, owner, owner, 'personal', 'owner')
    ON CONFLICT (workspace_id, user_id) DO NOTHING;

    INSERT INTO projects (workspace_id, name) VALUES (space, project_name)
    ON CONFLICT (workspace_id, name) DO NOTHING;
    RETURN project_name;
END;
$$;

CREATE FUNCTION lirio_update_preferences(uid text, changes jsonb) RETURNS jsonb
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
    owner uuid;
    theme_choice text := CASE changes->>'theme'
        WHEN 'blue' THEN 'corporate_blue'
        ELSE changes->>'theme'
    END;
    selected user_preferences;
BEGIN
    INSERT INTO users (firebase_uid) VALUES (uid)
    ON CONFLICT (firebase_uid) DO UPDATE SET firebase_uid = EXCLUDED.firebase_uid
    RETURNING id INTO owner;

    INSERT INTO user_preferences (user_id, theme, color_mode, sidebar_collapsed)
    VALUES (owner, coalesce(theme_choice, 'emerald'), coalesce(changes->>'mode', 'system'),
        coalesce((changes->>'collapsed')::boolean, false))
    ON CONFLICT (user_id) DO UPDATE SET
        theme = coalesce(theme_choice, user_preferences.theme),
        color_mode = coalesce(changes->>'mode', user_preferences.color_mode),
        sidebar_collapsed = coalesce((changes->>'collapsed')::boolean, user_preferences.sidebar_collapsed),
        updated_at = now()
    RETURNING * INTO selected;

    RETURN jsonb_build_object(
        'theme', CASE WHEN selected.theme = 'corporate_blue' THEN 'blue' ELSE 'emerald' END,
        'mode', selected.color_mode,
        'collapsed', selected.sidebar_collapsed
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION lirio_read_account(text),
    lirio_create_project(text, text), lirio_update_preferences(text, jsonb) FROM PUBLIC;

COMMIT;
