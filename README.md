# Мережевий плеєр · Network Player

Домашній медіа-сервер для локальної мережі · A self-hosted home media server for your LAN.
[Українською](#українською) · [English](#english)

---

## Українською

Домашній медіа-сервер «на коліні»: сканує всі папки з **відео, зображеннями й аудіо** на
локальних дисках і в локальній мережі (SMB-шари), показує каталог у браузері й **стрімитить
файли без копіювання** на будь-який пристрій мережі — телефон, планшет, інший комп'ютер.

**Незворушні принципи програми:**
1. **Жодних копій вихідних медіафайлів.** Ніколи. Несумісні кодеки обробляються «на льоту»
   в оперативній пам'яті (ffmpeg → pipe), на диск не пишеться нічого, крім службових кешів індексу.
2. **Ніякої хмари й акаунтів** — усе залишається у вашій мережі.
3. **Навігація = папки як на диску**, внутрішня розбивка — за **типом файлу**, а не за
   «жанрами», витягнутими з назв алгоритмом.

### Можливості

| | |
|---|---|
| Автопошук джерел | ping/ARP по підмережі → `net view` шарів → папки, у назві яких є окреме слово `відео / видео / video / кіно / movies…`; + ручні корені |
| Каталог | головна — картки кореневих папок (за розміром, найбільша перша); далі — підпапки й три блоки: 🎬 відео, 🖼 зображення, ♪ аудіо; порожні папки приховані, дублі (той самий вміст через різні шари) зливаються |
| Відео | HTTP Range (206) для оригіналів; авто-продовження з позиції; зовнішні srt/vtt субтитри; швидкість 0.5–2x; PiP; перемотка перетягуванням кульки; на тач — пінч-зум із «магнітами» (спершу висота, потім боки) і кнопка розвороту для телефонів, заблокованих у портреті |
| Несумісні кодеки | AC-3/DTS/PCM/AVI тощо: на Android — живий remux/транскод у RAM (`/live/<id>?t=`), на десктопах грає оригінал, фолбек на live при MediaError |
| Фото | сітка, перегляд на весь екран, свайпи й ←/→, **слайд-шоу 3/5/10 с**, вписати/заповнити |
| Аудіо | панель знизу: play/pause, перемотка |
| Пошук | по всьому індексу (файли + папки) |
| Двомовність | інтерфейс UK/EN: мова браузера за замовчуванням, перемикач у меню ☰ (вибір зберігається в localStorage); APK підлаштовується під мову системи телефону |
| PWA | `manifest.json` — «Додати на головний екран» на телефоні, `msedge --app=` вікно на ПК |
| Актуальність | автоскан кожні `rescan_minutes` (30) + кнопка ⟳ + скан при старті |
| Довідка | кнопка ⓘ прямо в інтерфейсі — як користуватися і що це за додаток |

### Архітектура

```
              ┌──────────── discovery.py ────────────┐
 settings ───▶│ subnet sweep → hosts → shares →      │
 .json        │ word-match folder names (відео/video)│
              └──────────────┬───────────────────────┘
                             ▼  roots
              ┌──────────── indexer.py ──────────────┐
 ffprobe ────▶│ os.walk (max_walk_depth), kinds      │
 probe_cache  │ v/i/a by extension; duration/codecs; │
              │ агреговані лічильники папок          │
              │ → folders[] + files{} → index.json   │
              └──────────────┬───────────────────────┘
                             ▼
              ┌──────────── server.py ───────────────┐
 browser ────▶│ stdlib http.server: JSON API,        │
              │ /video Range, /live ffmpeg→pipe(RAM),│
              │ /file typed MIME, /sub srt→vtt       │
              └──────────────────────────────────────┘
 static/  — ванільний JS односторінковик (без фреймворків і збірки)
 streamer.py — Range-давач, MIME, srt→vtt
```

### Файли проєкту

| Файл | Роль |
|---|---|
| `server.py` | HTTP-сервер + API + скан-потік + автоскан (Python ≥3.9, тільки stdlib) |
| `discovery.py` | пошук хостів і медіашарів у мережі |
| `indexer.py` | обхід папок, метадані (ffprobe), типи файлів, лічильники папок |
| `streamer.py` | Range/206, MIME, srt→vtt |
| `static/index.html`, `app.js`, `i18n.js`, `style.css`, `style_e2.css` | інтерфейс (UK/EN) |
| `static/manifest.json`, `icon-192.png`, `icon-512.png` | PWA |
| `mobile-android/` | WebView-оболонка Android (APK; рядки в `res/values` + `values-en`) |
| `settings.json` | конфігурація (порт, патерни, фільтри, ffmpeg) |
| `run_hidden.vbs` | прихований запуск на Windows (автозавантаження) |
| `index.json`, `probe_cache.json`, `positions.json`, `extra_roots.json` | локальний кеш/стан — **не для репозиторію** (.gitignore) |

### HTTP API

| Ендпоінт | Опис |
|---|---|
| `GET /api/state` | статус скану, корені, лічильники (video/image/audio) |
| `GET /api/folders` | плоский список усіх папок-вузлів (агреговані v/i/a/size) |
| `GET /api/folder?path=` | `{node, sub[], files[]}` — вміст папки |
| `GET /api/search?q=` | `{files[], folders[]}` |
| `GET /api/file/<id>` · `GET /file/<id>` | метадані / віддача файлу (фото, аудіо) |
| `GET /video/<id>` | оригінал відео з Range/206 |
| `GET /live/<id>?t=SEC` | живий mp4-потік з ffmpeg **у RAM** (remux або NVENC/x264) |
| `GET /sub/<id>/<n>` | зовнішні субтитри srt→vtt |
| `GET`/`POST /api/positions` | позиції перегляду по файлу |
| `POST /api/refresh` | терміновий перескан |
| `POST /api/sources {add,remove}` | ручний корінь |

`<id>` = `sha1(повний_шлях)[:16]`, тож посилання `/p/<id>` і `/video/<id>` стабільні
до наступної зміни вмісту папки.

### Запуск

```bash
# потрібен лише Python 3.9+; ffmpeg — опційно (для live-режиму)
python server.py            # http://<ip>:8090
```

- **Windows автозапуск:** ярлик `wscript run_hidden.vbs` у папку `shell:startup`.
- **Брандмауер (один раз, від адміна):**
  `netsh advfirewall firewall add rule name="MediaNetPlayer" dir=in action=allow protocol=TCP localport=8090 remoteip=192.168.1.0/24`
- **Linux/macOS:** `python3 server.py` (або systemd-юніт); мережеві шари — змонтовані
  `smb://`/CIFS директорії або локальні папки в `manual_roots`.
- Конфіг: скопіюйте `settings.example.json` → `settings.json` і підправте під себе.

### Підтримувані формати

- **Індексується:** відео `mkv mp4 avi mov webm ts m2ts wmv flv m4v mpg`,
  фото `jpg jpeg png gif webp bmp tif`, аудіо `mp3 wav flac m4a aac ogg opus wma`
  (списки налаштовні: `video_ext` / `image_ext` / `audio_ext`).
- **Грає прямо у браузері:** H.264/HEVC/VP9/AV1 + AAC/MP3 у mp4/webm/mkv.
- **Решта** (AC-3, DTS, PCM, AVI/DivX…): десктопи часто варять самі; для Android —
  `live`-режим (remux або апаратний транскод у пам'яті, без запису на диск).

### Безпека й приватність

Автентифікації немає — розраховано на **довірену домашню підмережу**, порт у інтернет
не виводиться. Медіафайли лише читаються: жодного копіювання, перекодування на диск,
жодних зовнішніх запитів.

---

## English

A self-hosted home media server built with **pure Python stdlib (zero dependencies)**:
it indexes every folder with **video, images and audio** on local disks and network
shares (SMB), presents the catalogue in a browser and **streams originals without
copying** to any device on your network — phone, tablet, another computer.

**Untouchable principles:**
1. **Never a copy of your source media files.** Ever. Incompatible codecs are handled
   on the fly in RAM (ffmpeg → pipe); nothing is written to disk except index caches.
2. **No cloud, no accounts** — everything stays inside your network.
3. **Navigation = folders as on disk**, grouped inside a folder **by file type**, not by
   "genres" guessed from file names.

### Features

| | |
|---|---|
| Source auto-discovery | subnet ping/ARP sweep → `net view` shares → folders whose name contains a standalone word like `video / movies / films / кіно…`; plus manual roots |
| Catalogue | home page = root folder cards (biggest first); inside a folder: subfolders + three blocks — 🎬 video, 🖼 images, ♪ audio; empty folders hidden, duplicates (same content via different shares) merged |
| Video | HTTP Range (206) on originals; auto-resume at your position; external srt/vtt subtitles; 0.5–2x speed; PiP; drag-the-knob seeking; on touch — pinch zoom with edge "magnets" and a rotate button for portrait-locked phones |
| Incompatible codecs | AC-3/DTS/PCM/AVI etc.: on Android — live remux/transcode in RAM (`/live/<id>?t=`); desktops play the original; MediaError falls back to live |
| Photos | grid, fullscreen viewer, swipes and ←/→, **3/5/10 s slideshow**, fit/fill |
| Audio | bottom bar: play/pause, seek |
| Search | across the whole index (files + folders) |
| Bilingual UI | Ukrainian/English: browser language by default, switch in the ☰ menu (choice kept in localStorage); the APK follows the phone's system language |
| PWA | `manifest.json` — "Add to home screen" on phones, `msedge --app=` window on PCs |
| Freshness | auto-rescan every `rescan_minutes` (30) + ⟳ button + scan at startup |
| In-app help | ⓘ button — how to use it and what it is |

### Architecture

```
              ┌──────────── discovery.py ────────────┐
 settings ───▶│ subnet sweep → hosts → shares →      │
 .json        │ word-match folder names (video/films)│
              └──────────────┬───────────────────────┘
                             ▼  roots
              ┌──────────── indexer.py ──────────────┐
 ffprobe ────▶│ os.walk (max_walk_depth), kinds      │
 probe_cache  │ v/i/a by extension; duration/codecs; │
              │ aggregated per-folder counters       │
              │ → folders[] + files{} → index.json   │
              └──────────────┬───────────────────────┘
                             ▼
              ┌──────────── server.py ───────────────┐
 browser ────▶│ stdlib http.server: JSON API,        │
              │ /video Range, /live ffmpeg→pipe(RAM),│
              │ /file typed MIME, /sub srt→vtt       │
              └──────────────────────────────────────┘
 static/  — vanilla JS single-page app (no frameworks, no build step)
 streamer.py — Range server, MIME, srt→vtt
```

### Project files

| File | Role |
|---|---|
| `server.py` | HTTP server + API + scan thread + auto-rescan (Python ≥3.9, stdlib only) |
| `discovery.py` | LAN host and media-share discovery |
| `indexer.py` | folder walk, ffprobe metadata, file kinds, folder counters |
| `streamer.py` | Range/206, MIME, srt→vtt |
| `static/index.html`, `app.js`, `i18n.js`, `style.css`, `style_e2.css` | UI (UK/EN) |
| `static/manifest.json`, `icon-192.png`, `icon-512.png` | PWA |
| `mobile-android/` | Android WebView shell (APK; strings in `res/values` + `values-en`) |
| `settings.json` | configuration (port, patterns, filters, ffmpeg) |
| `run_hidden.vbs` | hidden start on Windows (autostart) |
| `index.json`, `probe_cache.json`, `positions.json`, `extra_roots.json` | local cache/state — **not for the repo** (.gitignore) |

### HTTP API

| Endpoint | Description |
|---|---|
| `GET /api/state` | scan status, roots, counters (video/image/audio) |
| `GET /api/folders` | flat list of all folder nodes (aggregated v/i/a/size) |
| `GET /api/folder?path=` | `{node, sub[], files[]}` — folder contents |
| `GET /api/search?q=` | `{files[], folders[]}` |
| `GET /api/file/<id>` · `GET /file/<id>` | metadata / file delivery (photos, audio) |
| `GET /video/<id>` | original video with Range/206 |
| `GET /live/<id>?t=SEC` | live mp4 stream from ffmpeg **in RAM** (remux or NVENC/x264) |
| `GET /sub/<id>/<n>` | external subtitles srt→vtt |
| `GET`/`POST /api/positions` | per-file playback positions |
| `POST /api/refresh` | immediate rescan |
| `POST /api/sources {add,remove}` | manual root |

`<id>` = `sha1(full_path)[:16]`, so `/p/<id>` and `/video/<id>` links stay stable until
the folder contents change.

### Running

```bash
# Python 3.9+ only; ffmpeg is optional (needed for the live mode)
python server.py            # http://<ip>:8090
```

- **Windows autostart:** a `wscript run_hidden.vbs` shortcut in `shell:startup`.
- **Firewall (once, admin):** allow TCP port 8090 from your LAN subnet, e.g.
  `netsh advfirewall firewall add rule name="MediaNetPlayer" dir=in action=allow protocol=TCP localport=8090 remoteip=192.168.1.0/24`
- **Linux/macOS:** `python3 server.py` (or a systemd unit); network shares work as
  mounted CIFS directories or as local folders listed in `manual_roots`.
- Config: copy `settings.example.json` → `settings.json` and adjust.

### Supported formats

- **Indexed:** video `mkv mp4 avi mov webm ts m2ts wmv flv m4v mpg`, images
  `jpg jpeg png gif webp bmp tif`, audio `mp3 wav flac m4a aac ogg opus wma`
  (configurable lists: `video_ext` / `image_ext` / `audio_ext`).
- **Plays natively in browsers:** H.264/HEVC/VP9/AV1 + AAC/MP3 in mp4/webm/mkv.
- **Everything else** (AC-3, DTS, PCM, AVI/DivX…): desktops usually handle it themselves;
  on Android — `live` mode (remux or hardware transcode in RAM, nothing written to disk).

### Security & privacy

No authentication — designed for a **trusted home subnet**; the port is not exposed to
the internet. Media files are read-only: no copying, no re-encoding to disk,
no external requests.

## Ліцензія / License

MIT — див. `LICENSE` / see `LICENSE`.
