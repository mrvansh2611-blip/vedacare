CREATE TABLE media (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE article_opens (event_id TEXT PRIMARY KEY, article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE, day TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX opens_day ON article_opens(day, article_id);
