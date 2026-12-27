CREATE TABLE IF NOT EXISTS content_sync (
  id INTEGER PRIMARY KEY CHECK(id=1),
  applied TEXT, attempted TEXT, state TEXT, updated TEXT,
  work_order TEXT, case_order TEXT
);
INSERT OR IGNORE INTO content_sync(id) VALUES(1);
