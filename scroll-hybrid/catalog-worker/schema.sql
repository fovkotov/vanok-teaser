CREATE TABLE IF NOT EXISTS cases (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS works (
  id TEXT PRIMARY KEY,
  case_id TEXT REFERENCES cases(id),
  status TEXT NOT NULL CHECK (status IN ('draft','published')),
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS media (
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  object_key TEXT,
  preview_key TEXT,
  data TEXT NOT NULL,
  PRIMARY KEY (work_id, position)
);
CREATE INDEX IF NOT EXISTS media_source ON media(object_key);
CREATE INDEX IF NOT EXISTS media_preview ON media(preview_key);
CREATE TABLE IF NOT EXISTS media_web_variants (
  source_key TEXT PRIMARY KEY,
  preview_key TEXT UNIQUE,
  web_key TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admin_login_limit (
  id INTEGER PRIMARY KEY CHECK(id=1),
  window INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS works_by_case ON works(case_id, status);

CREATE INDEX IF NOT EXISTS media_small ON media(json_extract(data,'$.small'));
CREATE INDEX IF NOT EXISTS media_clip ON media(json_extract(data,'$.clip'));
CREATE INDEX IF NOT EXISTS media_display ON media(json_extract(data,'$.display'));
CREATE TABLE IF NOT EXISTS catalog_revision (
  id INTEGER PRIMARY KEY CHECK(id=1), revision TEXT NOT NULL
);
INSERT OR IGNORE INTO catalog_revision VALUES (1, lower(hex(randomblob(16))));
CREATE TRIGGER IF NOT EXISTS revision_works_insert AFTER INSERT ON works
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_works_update AFTER UPDATE ON works
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_works_delete AFTER DELETE ON works
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_cases_insert AFTER INSERT ON cases
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_cases_update AFTER UPDATE ON cases
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_cases_delete AFTER DELETE ON cases
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_media_insert AFTER INSERT ON media
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_media_update AFTER UPDATE ON media
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_media_delete AFTER DELETE ON media
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_media_web_variants_insert AFTER INSERT ON media_web_variants
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_media_web_variants_update AFTER UPDATE ON media_web_variants
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_media_web_variants_delete AFTER DELETE ON media_web_variants
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_settings_insert AFTER INSERT ON settings
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_settings_update AFTER UPDATE ON settings
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS revision_settings_delete AFTER DELETE ON settings
BEGIN
  UPDATE catalog_revision SET revision=lower(hex(randomblob(16))) WHERE id=1;
END;
