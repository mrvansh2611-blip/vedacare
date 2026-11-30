CREATE TABLE articles (
 id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('blogs','diseases')),
 slug TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('draft','published')),
 title TEXT NOT NULL, category TEXT NOT NULL, search_text TEXT NOT NULL,
 data TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 published_at TEXT, revision INTEGER NOT NULL DEFAULT 1,
 UNIQUE(type,slug)
);
--> statement-breakpoint
CREATE INDEX articles_public ON articles(status,type,published_at);
--> statement-breakpoint
CREATE TABLE admins (email TEXT PRIMARY KEY, password_hash TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE login_attempts (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
