BEGIN;
DO $$
DECLARE
    owner_uid uuid;
    other_uid uuid;
    personal uuid;
    project_a uuid;
    project_b uuid;
    file_a uuid;
BEGIN
    INSERT INTO users (firebase_uid) VALUES ('demo-1') RETURNING id INTO owner_uid;
    INSERT INTO users (firebase_uid) VALUES ('demo-2') RETURNING id INTO other_uid;
    INSERT INTO workspaces (name, kind, owner_id) VALUES ('Pessoal','personal',owner_uid)
        RETURNING id INTO personal;
    INSERT INTO workspace_members (workspace_id, user_id, role, owner_id, kind)
        VALUES (personal, owner_uid, 'owner', owner_uid, 'personal');
    SET CONSTRAINTS ALL IMMEDIATE;
    BEGIN
        INSERT INTO workspace_members (workspace_id, user_id, role, owner_id, kind)
            VALUES (personal, other_uid, 'editor', owner_uid, 'personal');
        RAISE EXCEPTION 'Espaço pessoal aceitou outro usuário';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    INSERT INTO projects (name, workspace_id) VALUES ('A',personal) RETURNING id INTO project_a;
    INSERT INTO projects (name, workspace_id) VALUES ('B',personal) RETURNING id INTO project_b;
    INSERT INTO files (project_id, object_key, original_name, size_bytes, status)
        VALUES (project_a,'test-key','teste.csv',100,'ready') RETURNING id INTO file_a;
    INSERT INTO dashboards (project_id, file_id, title, config)
        VALUES (project_a,file_a,'Painel A','{"version":1}');
    BEGIN
        INSERT INTO dashboards (project_id, file_id, title, config)
            VALUES (project_b,file_a,'Painel B','{"version":1}');
        RAISE EXCEPTION 'Painel aceitou arquivo de outro projeto';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
END $$;
ROLLBACK;
