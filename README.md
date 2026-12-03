# Мережевий плеєр (Network Player)

Домашній медіа-сервер «на коліні»: сканує всі папки з **відео, зображеннями й аудіо** на
локальних дисках і в локальній мережі (SMB-шари), показує каталог у браузері й **стрімитить
файли без копіювання** на будь-який пристрій мережі — телефон, планшет, інший комп'ютер.

> **EN.** A self-hosted home media server (pure Python stdlib, zero dependencies): auto-discovers
> media folders on every LAN host, presents folders-as-on-disk with three file-type blocks
> (video / images / audio), streams originals over HTTP Range, live-remuxes incompatible codecs
> in RAM. No accounts, no cloud, **no copies of your files**.

**Незворушні принципи програми:**
1. **Жодних копій вихідних медіафайлів.** Ніколи. Несумісні кодеки обробляються «на льоту»
   в оперативній пам'яті (ffmpeg → pipe), на диск не пишеться нічого, крім службових кешів індексу.
2. **Ніякої хмари й акаунтів** — усе залишається у вашій мережі.
3. **Навігація = папки як на диску**, внутрішня розбивка — за **типом файлу**, а не за
   «жанрами», витягнутими з назв алгоритмом.

---

## Можливості

| | |
|---|---|
| Автопошук джерел | ping/ARP по підмережі → `net view` шарів → папки, у назві яких є окреме слово `відео / видео / video / кіно / movies…`; + ручні корені |
| Каталог | головна — картки кореневих папок (за розміром, найбільша перша); далі — підпапки й три блоки: 🎬 відео, 🖼 зображення, ♪ аудіо; порожні папки приховані, дублі (той самий вміст через різні шари) зливаються |
| Відео | HTTP Range (206) для оригіналів; авто-продовження з позиції; зовнішні srt/vtt субтитри; швидкість 0.5–2x; PiP; перемотка перетягуванням кульки; на тач — пінч-зум із «магнітами» (спершу висота, потім боки) і кнопка розвороту для телефонів, заблокованих у портреті |
| Несумісні кодеки | AC-3/DTS/PCM/AVI тощо: на Android — живий remux/транскод у RAM (`/live/<id>?t=`), на десктопах грає оригінал, фолбек на live при MediaError |
| Фото | сітка, перегляд на весь екран, свайпи й ←/→, **слайд-шоу 3/5/10 с**, вписати/заповнити |
| Аудіо | панель знизу: play/pause, перемотка |
| Пошук | по всьому індексу (файли + папки) |
| PWA | `manifest.json` — «Додати на головний екран» на телефоні, `msedge --app=` вікно на ПК |
| Актуальність | автоскан кожні `rescan_minutes` (30) + кнопка ⟳ + скан при старті |
| Довідка | кнопка ⓘ прямо в інтерфейсі — як користуватися і що це за додаток |

## Архітектура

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
| `static/index.html`, `app.js`, `style.css`, `style_e2.css` | інтерфейс |
| `static/manifest.json`, `icon-192.png`, `icon-512.png` | PWA |
| `settings.json` | конфігурація (порт, патерни, фільтри, ffmpeg) |
| `run_hidden.vbs` | прихований запуск на Windows (автозавантаження) |
| `index.json`, `probe_cache.json`, `positions.json`, `extra_roots.json` | локальний кеш/стан — **не для репозиторію** (.gitignore) |

## HTTP API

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

## Запуск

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

## Підтримувані формати

- **Індексується:** відео `mkv mp4 avi mov webm ts m2ts wmv flv m4v mpg`,
  фото `jpg jpeg png gif webp bmp tif`, аудіо `mp3 wav flac m4a aac ogg opus wma`
  (списки налаштовні: `video_ext` / `image_ext` / `audio_ext`).
- **Грає прямо у браузері:** H.264/HEVC/VP9/AV1 + AAC/MP3 у mp4/webm/mkv.
- **Решта** (AC-3, DTS, PCM, AVI/DivX…): десктопи часто варять самі; для Android —
  `live`-режим (remux або апаратний транскод у пам'яті, без запису на диск).

## Безпека й приватність

Автентифікації немає — розраховано на **довірену домашню підмережу**, порт у інтернет
не виводиться. Медіафайли лише читаються: жодного копіювання, перекодування на диск,
жодних зовнішніх запитів.

## Ліцензія

MIT — див. `LICENSE`.
