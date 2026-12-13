-- Estrutura para desenvolvimento. Aplicar uma vez em um banco vazio.
BEGIN;

CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    firebase_uid text UNIQUE NOT NULL CHECK (length(firebase_uid) BETWEEN 1 AND 128),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_preferences (
    user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
    theme text NOT NULL DEFAULT 'emerald' CHECK (theme IN ('emerald', 'corporate_blue')),
    color_mode text NOT NULL DEFAULT 'system' CHECK (color_mode IN ('system', 'light', 'dark')),
    language text NOT NULL DEFAULT 'pt-BR',
    sidebar_collapsed boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE workspaces (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (btrim(name) <> ''),
    kind text NOT NULL CHECK (kind IN ('personal','business')),
    owner_id uuid NOT NULL REFERENCES users,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, owner_id, kind)
);

CREATE UNIQUE INDEX one_personal_space ON workspaces (owner_id) WHERE kind = 'personal';

-- A chave composta impede papéis divergentes para o titular e membros em espaço pessoal.
CREATE TABLE workspace_members (
    workspace_id uuid NOT NULL,
    user_id uuid NOT NULL REFERENCES users,
    owner_id uuid NOT NULL,
    kind text NOT NULL,
    role text NOT NULL CHECK (role IN ('owner','admin','editor','viewer')),
    joined_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id),
    FOREIGN KEY (workspace_id, owner_id, kind) REFERENCES workspaces (id, owner_id, kind)
        DEFERRABLE INITIALLY DEFERRED,
    CHECK ((role = 'owner') = (user_id = owner_id)),
    CHECK (kind = 'business' OR role = 'owner')
);
CREATE INDEX memberships_by_user ON workspace_members (user_id);
ALTER TABLE workspaces ADD CONSTRAINT owner_membership
    FOREIGN KEY (id, owner_id) REFERENCES workspace_members (workspace_id, user_id)
    DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL REFERENCES workspaces,
    name text NOT NULL CHECK (btrim(name) <> '')
);
CREATE INDEX projects_by_workspace ON projects (workspace_id);

CREATE TABLE files (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES projects,
    object_key text NOT NULL UNIQUE,
    original_name text NOT NULL,
    size_bytes bigint NOT NULL CHECK (size_bytes >= 0),
    status text NOT NULL CHECK (status IN ('pending','ready','failed')),
    UNIQUE (project_id, id)
);

CREATE TABLE dashboards (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES projects,
    file_id uuid NOT NULL,
    title text NOT NULL CHECK (btrim(title) <> ''),
    config jsonb NOT NULL CHECK (jsonb_typeof(config) = 'object' AND config ? 'version'),
    updated_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (project_id, file_id) REFERENCES files (project_id, id)
);
CREATE INDEX dashboards_by_file ON dashboards (project_id, file_id);

CREATE TABLE plans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text NOT NULL,
    version integer NOT NULL CHECK (version > 0),
    price_cents integer NOT NULL CHECK (price_cents >= 0),
    storage_limit_bytes bigint NOT NULL CHECK (storage_limit_bytes >= 0),
    ai_credits integer NOT NULL CHECK (ai_credits >= 0),
    included_seats integer NOT NULL CHECK (included_seats > 0),
    teams_enabled boolean NOT NULL,
    extra_seats_enabled boolean NOT NULL,
    limits jsonb NOT NULL DEFAULT '{}',
    CHECK (NOT extra_seats_enabled OR (teams_enabled AND code = 'premium')),
    UNIQUE (code, version)
);

CREATE TABLE subscriptions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL REFERENCES workspaces,
    plan_id uuid NOT NULL REFERENCES plans,
    extra_seats integer NOT NULL DEFAULT 0 CHECK (extra_seats >= 0),
    status text NOT NULL CHECK (status IN ('trial','active','expired','cancelled')),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL CHECK (ends_at > starts_at)
);

CREATE UNIQUE INDEX one_current_plan ON subscriptions (workspace_id)
    WHERE status IN ('trial','active');

CREATE TABLE usage_records (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id uuid NOT NULL REFERENCES subscriptions,
    kind text NOT NULL,
    quantity bigint NOT NULL CHECK (quantity > 0),
    occurred_at timestamptz NOT NULL DEFAULT now(),
    operation_id uuid NOT NULL UNIQUE
);
CREATE INDEX usage_by_period ON usage_records (subscription_id, occurred_at);

COMMIT;
