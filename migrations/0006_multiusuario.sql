-- PoM · varias personas, cada una con sus datos (PER-81, PER-165).
-- Todo lo existente pasa a ser del usuario 'owner' (el dueño/administrador).
-- Su mail no se escribe acá: lo toma la primera identidad que entra después de
-- esta actualización, mientras Cloudflare Access sigue restringido al dueño.
-- Nada se borra: las personas se dan de baja con disabled_at.

CREATE TABLE users (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  email        TEXT UNIQUE CHECK (email IS NULL OR (email = lower(trim(email)) AND email LIKE '%_@_%')),
  role         TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  invited_by   TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  first_seen_at TEXT,
  last_seen_at TEXT,
  disabled_at  TEXT
);

CREATE TRIGGER users_no_delete BEFORE DELETE ON users
BEGIN SELECT RAISE(ABORT, 'Nada se borra: dar de baja con disabled_at'); END;

INSERT INTO users (id, email, role) VALUES ('owner', NULL, 'admin');

-- ---------------------------------------------------------------------------
-- Dueño de cada fila. (SQLite no permite REFERENCES con un default no nulo en
-- ADD COLUMN; la app siempre escribe el user_id de la sesión.)
-- ---------------------------------------------------------------------------
ALTER TABLE focos ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner';
ALTER TABLE pom_sessions ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner';
ALTER TABLE sleep_sessions ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner';
ALTER TABLE push_subscriptions ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner';

CREATE INDEX focos_user_idx ON focos (user_id, sort);
CREATE INDEX pom_sessions_user_day_idx ON pom_sessions (user_id, pom_day);
CREATE INDEX pom_sessions_user_started_idx ON pom_sessions (user_id, started_at);
CREATE INDEX sleep_sessions_user_day_idx ON sleep_sessions (user_id, pom_day);
CREATE INDEX push_subscriptions_user_idx ON push_subscriptions (user_id);

-- Un PoM en curso a la vez, ahora por persona.
DROP TRIGGER pom_sessions_no_overlap;
CREATE TRIGGER pom_sessions_no_overlap
BEFORE INSERT ON pom_sessions
WHEN EXISTS (
  SELECT 1 FROM pom_sessions p
  WHERE p.user_id = NEW.user_id
    AND p.started_at < NEW.ends_at
    AND coalesce(p.discarded_at, p.interrupted_at, p.ends_at) > NEW.started_at
)
BEGIN
  SELECT RAISE(ABORT, 'Ya hay un PoM en curso en ese horario');
END;

-- Una sesión de sueño abierta a la vez, por persona.
DROP INDEX sleep_sessions_one_open_idx;
CREATE UNIQUE INDEX sleep_sessions_one_open_idx ON sleep_sessions (user_id) WHERE ended_at IS NULL;

-- ---------------------------------------------------------------------------
-- phone_usage: el valor único pasa a ser (persona, día, app). Hay que
-- reconstruir la tabla para cambiar el UNIQUE.
-- ---------------------------------------------------------------------------
CREATE TABLE phone_usage_new (
  id         TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id    TEXT NOT NULL DEFAULT 'owner',
  pom_day    TEXT NOT NULL CHECK (date(pom_day) IS pom_day),
  app        TEXT NOT NULL CHECK (length(trim(app)) > 0),
  minutes    INTEGER NOT NULL CHECK (minutes BETWEEN 0 AND 1440),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  UNIQUE (user_id, pom_day, app)
);
INSERT INTO phone_usage_new (id, user_id, pom_day, app, minutes, updated_at)
SELECT id, 'owner', pom_day, app, minutes, updated_at FROM phone_usage;
DROP TABLE phone_usage;
ALTER TABLE phone_usage_new RENAME TO phone_usage;

CREATE TRIGGER phone_usage_touch
AFTER UPDATE OF minutes ON phone_usage
BEGIN
  UPDATE phone_usage SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
CREATE TRIGGER phone_usage_no_delete BEFORE DELETE ON phone_usage
BEGIN SELECT RAISE(ABORT, 'Nada se borra'); END;

-- ---------------------------------------------------------------------------
-- Ajustes por persona. app_settings (fila única) queda como registro histórico.
-- ---------------------------------------------------------------------------
CREATE TABLE user_settings (
  user_id          TEXT PRIMARY KEY,
  day_start_hour   INTEGER NOT NULL DEFAULT 9 CHECK (day_start_hour BETWEEN 0 AND 23),
  pom_minutes      INTEGER NOT NULL DEFAULT 40 CHECK (pom_minutes > 0),
  rest_minutes     INTEGER NOT NULL DEFAULT 10 CHECK (rest_minutes >= 0),
  schedule         TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(schedule)),
  phone_apps       TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(phone_apps)),
  show_focus_hints INTEGER NOT NULL DEFAULT 1 CHECK (show_focus_hints IN (0, 1)),
  updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO user_settings (user_id, day_start_hour, pom_minutes, rest_minutes, schedule, phone_apps, show_focus_hints)
SELECT 'owner', day_start_hour, pom_minutes, rest_minutes, schedule, phone_apps, show_focus_hints FROM app_settings WHERE id = 1;

CREATE TRIGGER user_settings_touch
AFTER UPDATE OF day_start_hour, pom_minutes, rest_minutes, schedule, phone_apps, show_focus_hints ON user_settings
BEGIN
  UPDATE user_settings SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE user_id = NEW.user_id;
END;
CREATE TRIGGER user_settings_no_delete BEFORE DELETE ON user_settings
BEGIN SELECT RAISE(ABORT, 'Nada se borra'); END;
