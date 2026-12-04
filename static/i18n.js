/* Мережевий плеєр — i18n: словники UK/EN, детект мови, перемикач у меню ☰.
   Приоритет: 1) вибір користувача (localStorage np_lang), 2) navigator.language (uk → uk, інакше en).
   Дані (назви папок/файлів) НЕ перекладаються. */
"use strict";

const I18N = {
  uk: {
    "app.title": "Мережевий плеєр",
    "status.loading": "завантаження…",
    "status.roots": "джерел",
    "status.scanning": " · скануємо: ",
    "status.updated": "оновлено",
    "status.now": "щойно",
    "status.minago": "{n} хв тому",
    "search.ph": "Пошук по назві…",
    "btn.help": "Як користуватися",
    "btn.refresh": "Оновити скан",
    "btn.menu": "Меню",
    "btn.dir": "Напрямок сортування",
    "btn.sort": "Сортування",
    "sort.name": "За назвою",
    "sort.date": "За датою",
    "sort.size": "За розміром",
    "lang.label": "Мова:",
    "menu.settings": "Налаштування",
    "menu.theme": "Тема:",
    "menu.light": "світла",
    "menu.roots": "Джерела (медіапапки)",
    "menu.suggested": "Знайдено, але не додано",
    "menu.about": "Сервер: <b>{host}</b> · версія {ver}",
    "menu.add": "+ Додати",
    "menu.offline": "⚠ офлайн: ",
    "menu.rescan_h": "Оновлення реєстру",
    "menu.rescan": "⟳ Пересканувати систему та мережу",
    "rescan.running": "⟳ Сканування…",
    "rescan.starting": "підготовка",
    "rescan.done": "Готово за {d}:",
    "rescan.nochange": "Без змін — реєстр актуальний.",
    "rescan.sec": "{n} с",
    "rescan.min": "{n} хв",
    "badge.offline": "офлайн",
    "badge.empty": "порожня",
    "home.noroots": "Немає доступних джерел. Перевір шари в мережі та натисни ⟳.",
    "folder.notfound": "Папку не знайдено — натисни ⟳.",
    "folder.empty": "Порожня папка.",
    "sect.folders": "📁 Папки ",
    "sect.video": "🎬 Відео ",
    "sect.images": "🖼 Зображення ",
    "sect.audio": "♪ Аудіо ",
    "search.noresults": "Нічого не знайдено.",
    "toast.copied": "Посилання скопійовано",
    "toast.preparing": "Завантажуємо файл для пересилання…",
    "toast.opened": "Фото відкрилось в новій вкладці — там «Поділитися» в меню браузера або довгим натисканням",
    "toast.link": "Посилання: {link}",
    "toast.bigfile": "Файл завеликий ({gb} ГБ) — месенджери такий не примуть, надсилаємо посилання: відкриється прямо в плеєрі",
    "toast.clip": "Файл у буфері обміну — відкрийте чат у Telegram/Viber і натисніть Ctrl+V",
    "meta.live": "🔊 живий потік",
    "host.server": "сервер",
    "unit.gb": "ГБ",
    "unit.mb": "МБ",
    "unit.kb": "КБ",
    "cc.off": "Вимк",
    "pv.slideshow": "▶ Слайд-шоу",
    "pv.pause": "⏸ Пауза",
    "pv.space": "Пробіл",
    "pv.int": "Інтервал слайд-шоу",
    "pv.s3": "3 с", "pv.s5": "5 с", "pv.s10": "10 с",
    "pv.fs": "На весь екран без рамок",
    "pv.cover": "Заповнити екран обрізанням",
    "btn.share": "Поділитися",
    "btn.save": "Зберегти на телефон",
    "toast.saving": "Зберігаємо у «Завантаження»…",
    "pv.close": "Закрити (Esc)",
    "pv.first": "Це перше зображення",
    "pv.last": "Це останнє зображення",
    "ab.close": "Закрити",
    "pl.close": "Закрити (Esc)",
    "pl.back10": "Назад 10с (←)",
    "pl.play": "Плей/Пауза (Space)",
    "pl.fwd10": "Вперед 10с (→)",
    "pl.mute": "Вимкнути звук (M)",
    "pl.speed": "Швидкість",
    "pl.cc": "Субтитри (CC)",
    "pl.pip": "Picture-in-Picture",
    "pl.fit": "Заповнити екран (обрізаючи краї)",
    "pl.fs": "На весь екран (F)",
    "help.title": "Як працює «Мережевий плеєр»",
    "help.what_h": "Що це",
    "help.what": "Домашній медіасервер для вашої локальної мережі: читає фільми, фото й музику "
      + "<b>просто з папок і мережевих дисків</b> — нічого не копіює, нікуди не завантажує, "
      + "не потребує акаунтів чи інтернету. Додаток з відкритим кодом (ліцензія MIT), "
      + "працює на будь-якому ПК з Python 3 (Windows / Linux / macOS). Дивіться з телефону, "
      + "планшета чи комп'ютера через браузер у тій самій мережі.",
    "help.folders_h": "Головна сторінка — це папки",
    "help.folders": "Першою — найбільша папка. Відкрийте папку — всередині все розкладено за <b>типом файлу</b>: "
      + "📁 підпапки, 🎬 відео, 🖼 зображення, ♪ аудіо. Позначки «фільм/серіал» не ставляться — "
      + "що є в папці, те й видно, як на диску.",
    "help.video_h": "Відео",
    "help.video": "Натисніть на рядок — почнеться з того місця, де зупинились. Перемотка — тягніть кульку "
      + "(відпускаєте — стрибок). Панелі: ⏯ плей, ↺↻ ±10 с, CC субтитри, ≡ швидкість, "
      + "⤢ заповнити екран, ⛛ на весь екран (на телефоні ще й довертає горизонтально). "
      + "Щипок двома пальцями — зум із «магнітами»: спершу прилипання по висоті, далі по боках. "
      + "З клавіатури: Space, ← → (з Shift — хвилина), ↑ ↓ гучність, M — тихий режим, F — фулскрін, Esc — назад.",
    "help.photos_h": "Фото та слайд-шоу",
    "help.photos": "Тап по фото — на весь екран; свайп або ‹ › — гортати; «▶ Слайд-шоу» — автоматичний "
      + "показ кожні 3 / 5 / 10 секунд. Щипок двома пальцями — зум, у зумі картина тягнеться "
      + "пальцем у будь-який бік. ⛶ — фото на весь екран без рамок (як відео), ⤢ — заповнити "
      + "екран обрізанням. ↗ — надіслати фото у Telegram/Viber/WhatsApp/пошту чи зберегти, "
      + "⤓ — зберегти копію на цей пристрій.",
    "help.audio_h": "Аудіо",
    "help.audio": "Натиск на ♪ відкриває панель знизу: грати/пауза і перемотка.",
    "help.sources_h": "Джерела та оновлення",
    "help.sources": "Сервер шукає папки з словом <i>відео / video / кіно</i> на всіх комп'ютерах "
      + "мережі та на своїх локальних дисках. Оновлення — по кнопці: «Пересканувати систему та "
      + "мережу» в меню (☰) або ⟳ угорі. Під час сканування видно етапи, після — звіт: що "
      + "додалося, зникло або переїхало (диск переставили на інший ПК). Авто-скан вимкнено — "
      + "реєстр змінюється лише коли ти натиснув.",
    "help.mobile_h": "Телефон / планшет",
    "help.mobile": "Відкрийте адресу сервера в Chrome і «Додати на головний екран» — буде окрема програма "
      + "без адресного рядка.",
    "help.privacy_h": "Приватність",
    "help.privacy": "Каталог і відеопотік залишаються у вашій мережі. Жодних зовнішніх серверів, акаунтів "
      + "чи стеження. Файли ніколи не копіюються і не змінюються."
  },
  en: {
    "app.title": "Network Player",
    "status.loading": "loading…",
    "status.roots": "sources",
    "status.scanning": " · scanning: ",
    "status.updated": "updated",
    "status.now": "just now",
    "status.minago": "{n} min ago",
    "search.ph": "Search by name…",
    "btn.help": "How to use",
    "btn.refresh": "Rescan",
    "btn.menu": "Menu",
    "btn.dir": "Sort direction",
    "btn.sort": "Sorting",
    "sort.name": "By name",
    "sort.date": "By date",
    "sort.size": "By size",
    "lang.label": "Language:",
    "menu.settings": "Settings",
    "menu.theme": "Theme:",
    "menu.light": "light",
    "menu.roots": "Sources (media folders)",
    "menu.suggested": "Found but not added",
    "menu.about": "Server: <b>{host}</b> · version {ver}",
    "menu.add": "+ Add",
    "menu.offline": "⚠ offline: ",
    "menu.rescan_h": "Refresh library",
    "menu.rescan": "⟳ Rescan system and network",
    "rescan.running": "⟳ Scanning…",
    "rescan.starting": "starting",
    "rescan.done": "Done in {d}:",
    "rescan.nochange": "No changes — library is up to date.",
    "rescan.sec": "{n} s",
    "rescan.min": "{n} min",
    "badge.offline": "offline",
    "badge.empty": "empty",
    "home.noroots": "No sources available. Check network shares and press ⟳.",
    "folder.notfound": "Folder not found — press ⟳.",
    "folder.empty": "Empty folder.",
    "sect.folders": "📁 Folders ",
    "sect.video": "🎬 Video ",
    "sect.images": "🖼 Images ",
    "sect.audio": "♪ Audio ",
    "search.noresults": "Nothing found.",
    "toast.copied": "Link copied",
    "toast.preparing": "Downloading file to share…",
    "toast.opened": "Photo opened in a new tab — use the browser menu or long-press to share it",
    "toast.link": "Link: {link}",
    "toast.bigfile": "File is too big ({gb} GB) for messengers — sharing a link that opens right in the player",
    "toast.clip": "File is on the clipboard — open the Telegram/Viber chat and press Ctrl+V",
    "meta.live": "🔊 live stream",
    "host.server": "server",
    "unit.gb": "GB",
    "unit.mb": "MB",
    "unit.kb": "KB",
    "cc.off": "Off",
    "pv.slideshow": "▶ Slideshow",
    "pv.pause": "⏸ Pause",
    "pv.space": "Space",
    "pv.int": "Slideshow interval",
    "pv.s3": "3 s", "pv.s5": "5 s", "pv.s10": "10 s",
    "pv.fs": "Fullscreen, no frames",
    "pv.cover": "Fill screen (crop edges)",
    "btn.share": "Share",
    "btn.save": "Save to phone",
    "toast.saving": "Saving to Downloads…",
    "pv.close": "Close (Esc)",
    "pv.first": "This is the first image",
    "pv.last": "This is the last image",
    "ab.close": "Close",
    "pl.close": "Close (Esc)",
    "pl.back10": "Back 10s (←)",
    "pl.play": "Play/Pause (Space)",
    "pl.fwd10": "Forward 10s (→)",
    "pl.mute": "Mute (M)",
    "pl.speed": "Speed",
    "pl.cc": "Subtitles (CC)",
    "pl.pip": "Picture-in-Picture",
    "pl.fit": "Fill screen (crop edges)",
    "pl.fs": "Fullscreen (F)",
    "help.title": "How “Network Player” works",
    "help.what_h": "What it is",
    "help.what": "A home media server for your local network: it plays movies, photos and music "
      + "<b>straight from folders and network drives</b> — it copies nothing, uploads nothing, "
      + "and needs no accounts or internet. Open source (MIT license), runs on any PC with "
      + "Python 3 (Windows / Linux / macOS). Watch from your phone, tablet or computer via a "
      + "browser on the same network.",
    "help.folders_h": "The home page is folders",
    "help.folders": "The biggest folder comes first. Open a folder — everything inside is grouped "
      + "by <b>file type</b>: 📁 subfolders, 🎬 video, 🖼 images, ♪ audio. No “movie/series” tags — "
      + "you see exactly what is on disk.",
    "help.video_h": "Video",
    "help.video": "Click a row — playback resumes where you left off. Seeking — drag the knob "
      + "(it jumps when you release). Panels: ⏯ play, ↺↻ ±10 s, CC subtitles, ≡ speed, "
      + "⤢ fill screen, ⛛ fullscreen (on phones it also rotates to landscape). "
      + "Pinch with two fingers — zoom with “magnets”: first height snap, then sides. "
      + "Keyboard: Space, ← → (with Shift — a minute), ↑ ↓ volume, M — mute, F — fullscreen, Esc — back.",
    "help.photos_h": "Photos & slideshow",
    "help.photos": "Tap a photo — fullscreen; swipe or ‹ › to page through; “▶ Slideshow” — automatic "
      + "show every 3 / 5 / 10 seconds. Pinch with two fingers — zoom; while zoomed the image "
      + "drags freely with one finger. ⛶ — the photo on the whole screen, no frames (like video), "
      + "⤢ — fill the screen by cropping. ↗ — send the photo to Telegram/Viber/WhatsApp/mail or "
      + "save it, ⤓ — keep a copy on this device.",
    "help.audio_h": "Audio",
    "help.audio": "Tapping ♪ opens a bottom bar: play/pause and seeking.",
    "help.sources_h": "Sources & refresh",
    "help.sources": "The server looks for folders named <i>video / films / movies</i> on every computer "
      + "in the network and on its own local drives. Refresh is button-driven: “Rescan system and "
      + "network” in the menu (☰) or the ⟳ icon on top. While scanning you see the stages; after — "
      + "a report of what was added, lost or moved (a drive relocated to another PC). Auto-scan is "
      + "off — the library changes only when you press the button.",
    "help.mobile_h": "Phone / tablet",
    "help.mobile": "Open the server address in Chrome and choose “Add to home screen” — you get a "
      + "standalone app without an address bar.",
    "help.privacy_h": "Privacy",
    "help.privacy": "The catalogue and the video stream stay inside your network. No external servers, "
      + "accounts or tracking. Files are never copied or modified."
  }
};

let LANG = "uk";
(function detectLang() {
  try { const s = localStorage.getItem("np_lang"); if (s === "uk" || s === "en") { LANG = s; return; } } catch (e) {}
  LANG = (navigator.language || "uk").toLowerCase().startsWith("uk") ? "uk" : "en";
})();

function t(key, params) {
  let s = (I18N[LANG] && I18N[LANG][key] != null) ? I18N[LANG][key] : I18N.uk[key];
  if (s == null) return key;
  if (params) for (const k in params) s = s.replaceAll("{" + k + "}", String(params[k]));
  return s;
}
const dateLocale = () => LANG === "uk" ? "uk-UA" : "en-GB";

function applyLang() {
  document.documentElement.lang = LANG;
  document.title = t("app.title");
  document.querySelectorAll("[data-i18n]").forEach(e => { e.innerHTML = t(e.dataset.i18n); });
  document.querySelectorAll("[data-i18n-title]").forEach(e => { e.title = t(e.dataset.i18nTitle); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(e => { e.placeholder = t(e.dataset.i18nPlaceholder); });
  document.querySelectorAll("#langrow .lang").forEach(b => b.classList.toggle("active", b.dataset.lang === LANG));
}

function setLang(l) {
  if (l !== "uk" && l !== "en") return;
  LANG = l;
  try { localStorage.setItem("np_lang", l); } catch (e) {}
  applyLang();
  if (typeof onLangChange === "function") onLangChange();
}

document.querySelectorAll("#langrow .lang").forEach(b => { b.onclick = () => setLang(b.dataset.lang); });
applyLang();
