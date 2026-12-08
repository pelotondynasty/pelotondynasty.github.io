-- Baza panelu (Cloudflare D1). Tylko CREATE ... IF NOT EXISTS - można uruchamiać wielokrotnie.
CREATE TABLE IF NOT EXISTS uzytkownicy (
  discord_id TEXT PRIMARY KEY,
  nazwa TEXT NOT NULL,
  avatar TEXT,
  login TEXT,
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
  stroj TEXT,
  stroj_sezon INTEGER,
  status TEXT NOT NULL DEFAULT 'oczekuje',
  powod TEXT,
  utworzono TEXT NOT NULL,
  decyzja TEXT
);
CREATE INDEX IF NOT EXISTS zgl_discord ON zgloszenia_druzyn(discord_id);
CREATE TABLE IF NOT EXISTS rundy (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nazwa TEXT NOT NULL,
  termin TEXT NOT NULL,          -- UTC ISO
  drand INTEGER NOT NULL,        -- runda drand quicknet otwierająca koperty (termin + ok. 1 min)
  status TEXT NOT NULL DEFAULT 'otwarta',   -- otwarta / rozstrzygnieta
  wynik TEXT,
  utworzono TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS oferty (
  runda_id INTEGER NOT NULL,
  discord_id TEXT NOT NULL,
  druzyna TEXT NOT NULL,
  koperta TEXT NOT NULL,
  wyslano TEXT NOT NULL,
  PRIMARY KEY (runda_id, discord_id)
);
CREATE TABLE IF NOT EXISTS przebicia (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  klucz TEXT NOT NULL,           -- slug|start licytacji
  slug TEXT NOT NULL,
  discord_id TEXT NOT NULL,
  druzyna TEXT NOT NULL,
  tresc TEXT NOT NULL,           -- kwota albo 'pas'
  czas TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS przebicia_klucz ON przebicia(klucz);
CREATE TABLE IF NOT EXISTS zadania (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  typ TEXT NOT NULL,             -- rozlicz
  opis TEXT,
  pliki INTEGER,
  status TEXT NOT NULL DEFAULT 'czeka',   -- czeka / ok / blad
  wynik TEXT,
  utworzono TEXT NOT NULL,
  zakonczono TEXT
);
CREATE TABLE IF NOT EXISTS zgloszenia_skladu (
  wyscig TEXT NOT NULL,
  discord_id TEXT NOT NULL,
  druzyna TEXT NOT NULL,
  sklad TEXT NOT NULL,           -- JSON lista identyfikatorów kolarzy
  rezerwa TEXT NOT NULL,
  priorytet INTEGER NOT NULL DEFAULT 0,
  czas TEXT NOT NULL,
  PRIMARY KEY (wyscig, discord_id)
);
CREATE TABLE IF NOT EXISTS kolarze_spoza (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  runda_id INTEGER NOT NULL,
  discord_id TEXT NOT NULL,
  druzyna TEXT NOT NULL,
  slug TEXT NOT NULL,
  imie TEXT NOT NULL,
  data_ur TEXT NOT NULL,
  kraj TEXT NOT NULL,
  link TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'oczekuje',   -- oczekuje / przyjety / odrzucony
  powod TEXT,
  utworzono TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS spoza_runda ON kolarze_spoza(runda_id);
-- logowania: do wykrywania wielu kont jednej osoby (pkt 1.x). IP tylko jako skrót HMAC, kasowane po 90 dniach.
CREATE TABLE IF NOT EXISTS logowania (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_id TEXT NOT NULL,
  ip TEXT NOT NULL,
  ua TEXT,
  kraj TEXT,
  czas TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS log_ip ON logowania(ip);
CREATE INDEX IF NOT EXISTS log_discord ON logowania(discord_id);
