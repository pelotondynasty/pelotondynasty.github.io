-- Baza panelu (Cloudflare D1). Tylko CREATE ... IF NOT EXISTS - można uruchamiać wielokrotnie.
CREATE TABLE IF NOT EXISTS uzytkownicy (
  discord_id TEXT PRIMARY KEY,
  nazwa TEXT NOT NULL,
  avatar TEXT,
  utworzono TEXT NOT NULL,
  ostatnio TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS zgloszenia_druzyn (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_id TEXT NOT NULL,
  menadzer TEXT NOT NULL,
  nazwa TEXT NOT NULL,
  skrot TEXT NOT NULL,
  kraj TEXT NOT NULL,
  kolor1 TEXT NOT NULL,
  kolor2 TEXT NOT NULL,
  wzor TEXT NOT NULL,
  miasto TEXT,
  sponsor1 TEXT,
  sponsor2 TEXT,
  status TEXT NOT NULL DEFAULT 'oczekuje',
  powod TEXT,
  utworzono TEXT NOT NULL,
  decyzja TEXT
);
CREATE INDEX IF NOT EXISTS zgl_discord ON zgloszenia_druzyn(discord_id);
