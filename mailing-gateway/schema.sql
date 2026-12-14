CREATE TABLE images (
    token TEXT PRIMARY KEY,
    mime TEXT NOT NULL,
    digest TEXT NOT NULL,
    content BLOB NOT NULL
);
CREATE TABLE recipients (token TEXT PRIMARY KEY);
CREATE TABLE links (
    token TEXT NOT NULL REFERENCES recipients(token),
    link_id INTEGER NOT NULL,
    url TEXT NOT NULL,
    PRIMARY KEY (token, link_id)
);
CREATE TABLE events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token TEXT NOT NULL REFERENCES recipients(token),
    type TEXT NOT NULL CHECK (type IN ('open', 'click', 'unsubscribe')),
    link_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX one_unsubscribe ON events(token) WHERE type='unsubscribe';
PRAGMA user_version=1;
