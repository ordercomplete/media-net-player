# Мережевий плеєр — роадмап до публікації (узгоджено 2026-12-03)

Мета: публічний реліз v1.0 на GitHub: дві мови, інсталятор в один клік,
один реліз = два артефакти (Windows-сервер + Android APK).

## Черга (затверджена користувач)

### 1. Двомовність UK/EN  ✅ ВИКОНАНО 2026-12-03
- `static/i18n.js` — словники uk/en (ключ→рядок, значення з HTML), `t(key, params)`,
  `data-i18n`/`-title`/`-placeholder`, `applyLang()`, `onLangChange()` у app.js.
- Детект: localStorage `np_lang` > `navigator.language` (uk → uk, інакше en).
- Перемикач «Мова:» у меню ☰ (#langrow, не в топбарі).
- Довідка ⓘ — повністю перекладена; APK: `res/values/strings.xml` (uk) + `values-en/`,
  маніфест і MainActivity через R.string; зібрано `netplayer-0.2-E2.2-debug.apk`
  (versionCode 3; aapt2: label en = "Network Player").
- README — один файл, два блоки `## Українською` + `## English`.
- Статика: v21. Перевірено в браузері: uk за замовч., перемикання в ☰, persistence
  після reload, папки/секції EN, 412px без переповнення.
- Залишилось на вибір: `app_name` у settings.json — дані, не перекладається (за планом).

### 2. Структура репо + README  ← ПОЧАТОК ТУТ
- Вирішити перед заливкою: сервер у корені чи в `server/` (рекомендація: `server/`),
  `mobile-android/` → `android/`. Назва репо (merezevyy-pleyer чи англомовна), public.
- Усе робиться ЛОКАЛЬНО (git already at D:\GEN\MediaNetPlayer, кожен крок = коміт).
  Посилання на GitHub знадобиться ТІЛЬКИ на кроці 4.

### 3. Інсталятор Windows (Inno Setup) — рішення ухвалені
- ОДИН `network-player-server-setup.exe`, два режими: «Сервер (+клієнт)» або
  «Лише клієнт» (ярлик Edge `--app=<адреса сервера>`, без Python).
- Портативний Python (embeddable) загортається — жодних «встановіть Python».
- ffmpeg-portable ЗАГОРТУЄМО (затверджено; +~100 МБ; без нього AVI/AC-3 не грають).
- Папка за замовчуванням: C:\Program Files\Мережевий плеєр (для чужих ПК).
- Автозапуск (Startup) + відкриття порту 8090 у фаєрволі (одне UAC-питання).
- Після встановлення показати обидві адреси великим шрифтом:
  `http://<IP>:8090` (копіювати) і `http://<ім'я ПК>:8090` (не змінюється) —
  ярлики вміють адресу самі, людина нічого не вводить.
- Збірка Inno — на цьому ПК.

### 4. Публікація
- користувач створює репо на GitHub → дає посилання → push звідси (gh CLI auth —
  одноразова процедура).
- Release `v1.0`: `network-player-server-setup.exe` + `netplayer.apk`
  (+опційно server-src.zip). README веде за руку: server → client → apk.

### 5. Опційно потім
GitHub Actions (автозбірка APK), пакет для Linux, нативна Windows-оболонка (Tauri).

## Контакти стану
- Зараз: E2.2, статика v26 (UK/EN i18n + світла тема: теплувато-сірий фон, контрастні значки,
  світлий відеоплеєр у світлій темі), сервер :8090 (автозапуск run_hidden.vbs),
  git-коміти до `6e05f03` (APK mobile-android, зібраний і перевірений в емуляторі).
- APK: `netplayer-0.2-E2.2-debug.apk` (versionCode 3, UK/EN рядки), WebView ?embedded=1.
- Інструменти Android на цьому ПК: D:\Android (jdk-17.0.21.1+2, sdk, gradle-8.7,
  AVD npg_api34), GRADLE_USER_HOME=D:\gradle-home.
- Скил: media-net-player (всі PITFALL-и, мобільний QA-рецепт, CDP-тести WebView).
