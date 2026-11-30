-- PoM · focos configurables (PER-154).
-- Los sectores fijos (estudio, personal, dbp) pasan a ser filas de `focos`, que
-- el usuario crea, renombra y archiva. La columna `pom_sessions.sector` se
-- conserva con su nombre histórico, pero ahora guarda el id del foco.
-- Nada se borra: un foco se archiva (archived_at) y su historial sigue visible.

CREATE TABLE focos (
  id                 TEXT PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 40),
  name               TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 40),
  color              TEXT NOT NULL CHECK (color IN ('violeta', 'turquesa', 'noche', 'indigo', 'petroleo', 'gris')),
  sort               INTEGER NOT NULL DEFAULT 0,
  -- Meta diaria opcional, en minutos (anillos del día).
  daily_goal_minutes INTEGER CHECK (daily_goal_minutes IS NULL OR daily_goal_minutes BETWEEN 5 AND 1440),
  archived_at        TEXT,
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TRIGGER focos_no_delete BEFORE DELETE ON focos
BEGIN SELECT RAISE(ABORT, 'Nada se borra: archivar el foco'); END;

-- Los tres focos de siempre, con los mismos ids que usaba el historial.
INSERT INTO focos (id, name, color, sort) VALUES
  ('estudio', 'Estudio / lectura', 'noche', 0),
  ('personal', 'Tareas personales', 'turquesa', 1),
  ('dbp', 'Driven By People', 'violeta', 2);

-- Meta diaria inicial: lo planificado en el horario actual (PoM × duración).
UPDATE focos SET daily_goal_minutes = (
  SELECT CASE WHEN t.total > 0 THEN min(1440, t.total * s.pom_minutes) END
  FROM (
    SELECT sum(coalesce(json_extract(j.value, '$.pom_count'), 0)) AS total
    FROM app_settings a, json_each(a.schedule) j
    WHERE a.id = 1 AND json_extract(j.value, '$.sector') = focos.id
  ) t, app_settings s
  WHERE s.id = 1
);

-- Reconstruir pom_sessions sin la lista fija de sectores (SQLite no permite
-- quitar un CHECK). Se copia todo tal cual; DROP TABLE no dispara los triggers
-- de "nada se borra" porque no borra filas una por una.
CREATE TABLE pom_sessions_new (
  id                TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  sector            TEXT NOT NULL REFERENCES focos (id),
  sector_suggested  TEXT REFERENCES focos (id),
  objective         TEXT NOT NULL CHECK (length(trim(objective)) > 0),
  started_at        TEXT NOT NULL CHECK (length(started_at) = 24 AND strftime('%Y-%m-%dT%H:%M:%fZ', started_at) = started_at),
  ends_at           TEXT NOT NULL CHECK (length(ends_at) = 24 AND strftime('%Y-%m-%dT%H:%M:%fZ', ends_at) = ends_at),
  discarded_at      TEXT,
  rating            INTEGER CHECK (rating BETWEEN 1 AND 5),
  rating_note       TEXT,
  rated_at          TEXT,
  pom_day           TEXT NOT NULL CHECK (date(pom_day) IS pom_day),
  interrupted_at    TEXT,
  interruption_note TEXT,
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  notified_at       TEXT,

  CHECK (ends_at > started_at),
  CHECK (discarded_at IS NULL OR (
    discarded_at >= started_at
    AND julianday(discarded_at) <= julianday(started_at) + 2.0 / 1440
  )),
  CHECK (interrupted_at IS NULL OR (interrupted_at >= started_at AND interrupted_at < ends_at)),
  CHECK (interrupted_at IS NULL OR length(trim(coalesce(interruption_note, ''))) > 0),
  CHECK (discarded_at IS NULL OR interrupted_at IS NULL),
  CHECK (rating IS NULL OR (discarded_at IS NULL AND interrupted_at IS NULL)),
  CHECK ((rating IS NULL) = (rated_at IS NULL))
);

INSERT INTO pom_sessions_new (
  id, sector, sector_suggested, objective, started_at, ends_at, discarded_at, rating, rating_note,
  rated_at, pom_day, interrupted_at, interruption_note, created_at, notified_at
)
SELECT
  id, sector, sector_suggested, objective, started_at, ends_at, discarded_at, rating, rating_note,
  rated_at, pom_day, interrupted_at, interruption_note, created_at, notified_at
FROM pom_sessions;

DROP TABLE pom_sessions;
ALTER TABLE pom_sessions_new RENAME TO pom_sessions;

CREATE INDEX pom_sessions_pom_day_idx ON pom_sessions (pom_day);
CREATE INDEX pom_sessions_started_at_idx ON pom_sessions (started_at);

CREATE TRIGGER pom_sessions_no_overlap
BEFORE INSERT ON pom_sessions
WHEN EXISTS (
  SELECT 1 FROM pom_sessions p
  WHERE p.started_at < NEW.ends_at
    AND coalesce(p.discarded_at, p.interrupted_at, p.ends_at) > NEW.started_at
)
BEGIN
  SELECT RAISE(ABORT, 'Ya hay un PoM en curso en ese horario');
END;

CREATE TRIGGER pom_sessions_no_delete BEFORE DELETE ON pom_sessions
BEGIN SELECT RAISE(ABORT, 'Nada se borra: marcar como descartado'); END;
