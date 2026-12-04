/* Мережевий плеєр — UI (E2: папки як на диску + три категорії за типом файлу: відео / зображення / аудіо).
   Усі рядки інтерфейсу — через t() з i18n.js (uk/en). Назви папок/файлів НЕ перекладаються. */
"use strict";
const $ = s => document.querySelector(s);
const el = (t, cls, html) => { const e = document.createElement(t); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

let STATE = {}, POS = {};
const S = { path: null, q: "", sort: "size", dir: -1 };
const isTouch = matchMedia("(pointer: coarse)").matches;
const isAndroid = /android/i.test(navigator.userAgent);

/* ---------- helpers ---------- */
const fmtDur = s => { if (!s && s !== 0) return ""; s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const fmtSize = b => b > 1e9 ? (b / 1e9).toFixed(1).replace(".", ",") + " " + t("unit.gb")
  : b > 1e6 ? Math.round(b / 1e6) + " " + t("unit.mb") : Math.round(b / 1e3) + " " + t("unit.kb");
const fmtDate = ts => ts ? new Date(ts * 1000).toLocaleDateString(dateLocale()) : "";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const baseName = p => p.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || p;
const hostOf = p => { const m = p.match(/^\\\\([^\\]+)/);
  if (!m) return STATE.machine || t("host.server");
  return (STATE.hostnames || {})[m[1]] || m[1]; };
function toast(msg) { const tEl = $("#toast"); tEl.textContent = msg; tEl.classList.remove("hidden");
  clearTimeout(toast._h); toast._h = setTimeout(() => tEl.classList.add("hidden"), 2500); }
function metaVideo(e) {
  const wo = e.web_ok || {};
  return `<span class="fmt">${esc(e.container || "")}</span>` + (e.vcodec ? `<span class="fmt">${esc(e.vcodec)}</span>` : "") +
    (e.duration ? `<span class="fmt">${fmtDur(e.duration)}</span>` : "") + fmtSize(e.size) +
    (POS[e.id] > 30 && e.duration ? ` <span class="fmt">▶ ${fmtDur(POS[e.id])}</span>` : "") +
    (wo.direct === false && isAndroid ? ` <span class="fmt fix">${t("meta.live")}</span>` : "");
}
const countsBadge = n => { const p = [];
  if (n.v) p.push("🎬 " + n.v); if (n.i) p.push("🖼 " + n.i); if (n.a) p.push("♪ " + n.a);
  return (p.join(" · ") || t("badge.empty")) + (n.size ? " · " + fmtSize(n.size) : ""); };
function sortArr(a) {
  const k = S.sort, d = S.dir;
  return a.sort((x, y) => {
    let r = 0;
    if (k === "name") r = String(x.title || x.name).localeCompare(String(y.title || y.name), "uk");
    else if (k === "date") r = (x.mtime || 0) - (y.mtime || 0);
    else if (k === "size") r = (x.size || 0) - (y.size || 0);
    return r * d; });
}

/* ---------- data ---------- */
async function loadState() { STATE = await (await fetch("/api/state")).json(); }
async function loadPos() { try { POS = await (await fetch("/api/positions")).json(); } catch { POS = {}; } }
async function getFolder(path) {
  try { return await (await fetch("/api/folder?path=" + encodeURIComponent(path))).json(); } catch { return null; }
}
async function getFile(id) {
  try { const r = await fetch("/api/file/" + id); return r.ok ? await r.json() : null; } catch { return null; }
}
async function getFolders() {
  try { return (await (await fetch("/api/folders")).json()).folders || []; } catch { return []; }
}

/* ---------- status & menu ---------- */
function renderStatus() {
  const c = STATE.counts || {};
  const age = STATE.last_scan ? Math.round((Date.now() / 1000 - STATE.last_scan) / 60) : null;
  const scan = STATE.scan_status === "running" ? t("status.scanning") + (STATE.scan_stage || "") :
    (String(STATE.scan_status).startsWith("error") ? " · " + STATE.scan_status : "");
  const on = (STATE.roots || []).filter(r => r.online).length;
  $("#statusline").textContent =
    `${t("status.roots")} ${on} · 🎬 ${c.video ?? "—"} · 🖼 ${c.image ?? "—"} · ♪ ${c.audio ?? "—"}` +
    (age != null ? ` · ${t("status.updated")} ${age < 1 ? t("status.now") : t("status.minago", { n: age })}` : "") + scan;
  $("#refresh").classList.toggle("active", STATE.scan_status === "running");
  renderRescan();
  applyAppTitle();
  $("#about").innerHTML = t("menu.about", { host: esc(location.host), ver: esc(STATE.version || "") });
}
function applyAppTitle() {
  // назва з settings.json — це дані користувача; типову назву перекладаємо за мовою UI
  const custom = STATE.app_name && STATE.app_name !== I18N.uk["app.title"];
  const name = custom ? STATE.app_name : t("app.title");
  $("#apptitle").textContent = name;
  document.title = name;
}
function renderMenu() {
  const sug = $("#suggested"); sug.innerHTML = "";
  (STATE.suggested || []).forEach(p => {
    const row = el("div", "r"); row.append(el("span", null, esc(p)));
    const b = el("button", "btn", t("menu.add"));
    b.onclick = async () => { await fetch("/api/sources", { method: "POST", body: JSON.stringify({ add: p }) }); pollScan(); };
    const x = el("button", "btn", "×");
    x.onclick = async () => { await fetch("/api/sources", { method: "POST", body: JSON.stringify({ remove: p }) }); pollScan(); };
    row.append(b, x); sug.appendChild(row);
  });
  const rl = $("#rootslist"); rl.innerHTML = "";
  (STATE.roots || []).forEach(r => {
    const row = el("div", "r" + (r.online ? "" : " off"));
    row.append(el("span", null, (r.online ? "🟢 " : t("menu.offline")) + esc(r.path)));
    if (!r.manual) { const x = el("button", "btn", "×");
      x.onclick = async () => { await fetch("/api/sources", { method: "POST", body: JSON.stringify({ remove: r.path }) }); pollScan(); };
      row.append(x); }
    rl.appendChild(row);
  });
}
/* ---------- блок «Оновлення реєстру» у меню ---------- */
function fmtScanDur(s) {
  const m = Math.floor(s / 60), r = s % 60;
  return (m ? t("rescan.min", { n: m }) : "") + (m && r ? " " : "") + (r || !m ? t("rescan.sec", { n: r }) : "");
}
function renderRescan() {
  const btn = $("#rescanbtn"); if (!btn) return;
  const run = STATE.scan_status === "running";
  btn.disabled = run;
  btn.textContent = run ? t("rescan.running") : t("menu.rescan");
  $("#rescanprog").textContent = run ? (STATE.scan_stage || t("rescan.starting")) : "";
  const rep = $("#rescanrep"); rep.innerHTML = "";
  const r = STATE.scan_result;
  if (run || !r || !r.ts) return;
  const cap = a => a.slice(0, 12);
  const lines = [];
  const gb = n => Math.round(n / (1024 ** 3));
  cap(r.added).forEach(a => lines.push("＋ " + esc(a.path) +
    ` · 🎬 ${a.v} · 🖼 ${a.i} · ♪ ${a.a} · ${gb(a.size)} ${t("unit.gb")}`));
  cap(r.moved).forEach(m => lines.push("⇄ " + esc(m.from) + " → " + esc(m.to)));
  cap(r.removed).forEach(p => lines.push("－ " + esc(p)));
  cap(r.offline).forEach(p => lines.push("⚪ " + esc(p)));
  cap(r.back).forEach(p => lines.push("🟢 " + esc(p)));
  if (!lines.length) { rep.append(el("div", "rep-line", t("rescan.nochange"))); return; }
  rep.append(el("div", "rep-head", t("rescan.done", { d: fmtScanDur(r.elapsed) })));
  lines.forEach(h => rep.append(el("div", "rep-line", h)));
}

/* ---------- поділ і збереження (↗ / ⤓) ----------
   APK (WebView) не має Web Share API — там рідний місток window.NetPlayer.
   Фото ділиться файлом, відео — посиланням /p/<id> (файли по ГБ не в пам'ять). */
async function doShare(e) {
  const link = location.origin + "/p/" + e.id;
  const NP = window.NetPlayer;
  if (NP && NP.shareText) {
    try {
      const MAXF = 1600 * 1024 * 1024; /* межі месенджерів (~2 ГБ) + місце в кеші телефона */
      const big = e.kind === "v" && (e.size || 0) > MAXF;
      if (!big && NP.shareFile) {
        NP.shareFile(e.name || e.title, location.origin + "/file/" + e.id, link);
        toast(t("toast.preparing"));
        return;
      }
      if (big) toast(t("toast.bigfile", { gb: Math.round((e.size || 0) / 1073741824) }));
      NP.shareText(e.title, link);
      return;
    } catch (err) {}
  }
  /* Windows на тому ж ПК, що й сервер: клацаємо рідний буфер —
     файл у буфері, у месенджері Ctrl+V. (Web Share у браузері на http недоступний.) */
  if (/Windows/i.test(navigator.userAgent) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    try {
      const j = await (await fetch("/api/share", { method: "POST", body: JSON.stringify({ id: e.id }) })).json();
      if (j.ok) { toast(t("toast.clip")); return; }
    } catch (err) {}
  }
  if (e.kind === "i" && navigator.canShare) {
    try {
      const blob = await (await fetch("/file/" + e.id)).blob();
      const file = new File([blob], e.name || (e.title + ".jpg"), { type: blob.type || "image/jpeg" });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: e.title }); return; }
    } catch (err) { if (err && err.name === "AbortError") return; }
  }
  if (e.kind === "i" && !navigator.share) {
    /* браузер телефону на http:// блокує Web Share — відкриваємо фото окремо:
       там довге натискання / меню браузера дадуть «Поділитися» */
    window.open(location.origin + "/file/" + e.id, "_blank");
    toast(t("toast.opened"));
    return;
  }
  if (navigator.share) {
    try { await navigator.share({ title: e.title, url: link }); return; }
    catch (err) { if (err && err.name === "AbortError") return; }
  }
  copyFallback(link);
}
function copyFallback(link) {
  let ok = false;
  try {
    const ta = document.createElement("textarea");
    ta.value = link; ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.append(ta); ta.focus(); ta.select();
    ok = document.execCommand("copy");
    ta.remove();
  } catch (err) {}
  if (!ok && navigator.clipboard) { try { navigator.clipboard.writeText(link); ok = true; } catch (err) {} }
  toast(t(ok ? "toast.copied" : "toast.link", { link }));
}
function doSave(e) {
  const NP = window.NetPlayer;
  if (NP && NP.saveFile) {
    try { NP.saveFile(e.name || e.title, location.origin + "/file/" + e.id); toast(t("toast.saving")); return; }
    catch (err) {}
  }
  const a = document.createElement("a");
  a.href = "/file/" + e.id; a.download = e.name || e.title;
  document.body.append(a); a.click(); a.remove();
}

/* ---------- навігація ---------- */
let FMAP = new Map();
async function rebuildFMAP() { FMAP = new Map((await getFolders()).map(n => [n.path, n])); }
function go(path) {
  S.path = path;
  history.replaceState(null, "", path == null ? "/" : "/#f/" + encodeURIComponent(path));
  renderContent(); window.scrollTo(0, 0);
}

/* ---------- home: кореневі папки ---------- */
async function renderHome(main) {
  const roots = STATE.roots || [];
  if (!roots.filter(r => r.online).length) {
    main.append(el("div", "empty", esc(t("home.noroots"))));
    return;
  }
  const grid = el("div", "fgrid");
  const empty = n => !n || (n.v + n.i + n.a) === 0;
  const shown = roots.filter(r => !r.online || !empty(FMAP.get(r.path)));
  const sz = n => (n && n.size) || 0, mt = n => (n && n.mtime) || 0, nm = (r, n) => (n && n.name) || baseName(r.path);
  const rs = [...shown].sort((a, b) => {
    const na = FMAP.get(a.path), nb = FMAP.get(b.path);
    let v = 0;
    if (S.sort === "date") v = mt(na) - mt(nb);
    else if (S.sort === "name") v = nm(a, na).localeCompare(nm(b, nb), "uk");
    else v = sz(na) - sz(nb);
    return v * S.dir || nm(a, na).localeCompare(nm(b, nb), "uk");
  });
  for (const r of rs) { const nd = FMAP.get(r.path);
    const card = el("div", "fcard" + (r.online ? "" : " off"));
    card.append(el("div", "ficon", r.online ? "📁" : "⚠"));
    const meta = el("div", "fmeta");
    meta.append(el("div", "fname", esc(nd ? nd.name : baseName(r.path))));
    const sub = el("div", "fsub");
    sub.textContent = hostOf(r.path) + " · " + (r.online ? countsBadge(nd || { v: 0, i: 0, a: 0, size: 0 }) : t("badge.offline"));
    meta.append(sub);
    card.append(meta);
    if (r.online) card.onclick = () => go(r.path);
    grid.append(card);
  }
  main.append(grid);
}

/* ---------- folder view ---------- */
async function renderFolder(main, path) {
  const data = await getFolder(path);
  if (!data || data.error || !data.node) { main.append(el("div", "empty", esc(t("folder.notfound")))); return; }
  const { node, sub, files } = data;
  const crumb = el("div", "crumb");
  const chain = []; let cur = node;
  while (cur) { chain.unshift(cur); cur = cur.parent ? (FMAP.get(cur.parent) || null) : null; }
  if (chain.length < 2) crumb.append(el("span", "here", esc(node.name)));
  else chain.forEach(n => { const b = el("button", "cb", esc(n.name));
    b.onclick = () => go(n.path); crumb.append(b, el("span", "sep", "/")); });
  main.append(crumb);
  const hsub = el("div", "fhead-sub");
  hsub.textContent = hostOf(node.path) + " · " + countsBadge(node);
  main.append(hsub);
  if (sub.length) {
    const subf = sub.filter(n => (n.v + n.i + n.a) > 0);
    main.append(el("div", "sect-h", `${t("sect.folders")}<span class="badge">${subf.length}</span>`));
    sortArr(subf.map(n => ({ title: n.name, mtime: n.mtime, size: n.size, _n: n }))).forEach(r => {
      const row = el("div", "brow folder");
      row.append(el("span", "go", "📁"));
      const nm = el("span", "nm");
      nm.append(el("div", "bname", esc(r._n.name)), el("div", "bmt", countsBadge(r._n)));
      row.append(nm); row.onclick = () => go(r._n.path);
      main.append(row);
    });
  }
  const vids = files.filter(f => f.kind === "v");
  const imgs = files.filter(f => f.kind === "i");
  const auds = files.filter(f => f.kind === "a");
  if (vids.length) {
    main.append(el("div", "sect-h", `${t("sect.video")}<span class="badge">${vids.length}</span>`));
    sortArr([...vids]).forEach(e => main.append(videoRow(e)));
  }
  if (imgs.length) {
    const sorted = sortArr([...imgs]);
    const h = el("div", "sect-h", `${t("sect.images")}<span class="badge">${imgs.length}</span>`);
    const play = el("button", "btn", t("pv.slideshow"));
    play.onclick = () => pvOpen(sorted, 0, true);
    const sel = el("select", "btn");
    ["3", "5", "10"].forEach(v => { const o = el("option", null, esc(t("pv.s" + v))); o.value = v; sel.append(o); });
    sel.value = String(PV.ms / 1000);
    sel.onchange = e => { PV.ms = (+e.target.value) * 1000; };
    h.append(play, sel);
    main.append(h);
    const grid = el("div", "pgrid");
    sorted.forEach((e, i) => {
      const th = el("div", "pth");
      const im = el("img"); im.loading = "lazy"; im.src = "/file/" + e.id; im.alt = e.title;
      th.append(im);
      th.onclick = () => pvOpen(sorted, i);
      grid.append(th);
    });
    main.append(grid);
  }
  if (auds.length) {
    main.append(el("div", "sect-h", `${t("sect.audio")}<span class="badge">${auds.length}</span>`));
    sortArr([...auds]).forEach(e => main.append(audioRow(e)));
  }
  if (!sub.length && !files.length) main.append(el("div", "empty", esc(t("folder.empty"))));
}
function videoRow(e) {
  const row = el("div", "brow");
  row.append(el("span", "go", "▶"));
  const nm = el("span", "nm");
  nm.append(el("div", "bname", esc(e.title)));
  nm.append(el("div", "bmt", metaVideo(e) + (e.mtime ? " · " + fmtDate(e.mtime) : "")));
  row.append(nm);
  const sb = el("button", "btn ico rowbtn", "\u2197"); sb.title = t("btn.share");
  sb.onclick = ev => { ev.stopPropagation(); doShare(e); };
  row.append(sb);
  row.onclick = () => openPlayer(e.id, e);
  row.oncontextmenu = ev => { ev.preventDefault();
    navigator.clipboard?.writeText(location.origin + "/p/" + e.id).then(() => toast(t("toast.copied"))); };
  return row;
}
function audioRow(e) {
  const row = el("div", "brow");
  row.append(el("span", "go", "♪"));
  const nm = el("span", "nm");
  nm.append(el("div", "bname", esc(e.title)),
    el("div", "bmt", `<span class="fmt">${esc((e.name.split(".").pop() || "").toUpperCase())}</span>` + fmtSize(e.size)));
  row.append(nm);
  row.onclick = () => abOpen(e);
  return row;
}

/* ---------- search ---------- */
async function renderSearch(main, q) {
  const d = await (await fetch("/api/search?q=" + encodeURIComponent(q))).json();
  if (d.folders && d.folders.length) {
    const dfs = d.folders.filter(n => (n.v + n.i + n.a) > 0);
    main.append(el("div", "sect-h", `${t("sect.folders")}<span class="badge">${dfs.length}</span>`));
    dfs.forEach(n => { const row = el("div", "brow folder");
      row.append(el("span", "go", "📁"));
      const nm = el("span", "nm");
      nm.append(el("div", "bname", esc(n.name)), el("div", "bmt", countsBadge(n)));
      row.append(nm);
      row.onclick = () => go(n.path); main.append(row); });
  }
  for (const [k, label] of [["v", "sect.video"], ["i", "sect.images"], ["a", "sect.audio"]]) {
    const fs = d.files.filter(f => f.kind === k);
    if (!fs.length) continue;
    main.append(el("div", "sect-h", `${t(label)}<span class="badge">${fs.length}</span>`));
    fs.forEach(e => {
      if (k === "v") main.append(videoRow(e));
      else if (k === "a") main.append(audioRow(e));
      else { const row = el("div", "brow");
        row.append(el("span", "go", "🖼"), el("span", "nm", el("div", "bname", esc(e.title))));
        row.onclick = () => pvOpen(fs, fs.findIndex(x => x.id === e.id));
        const sb = el("button", "btn ico rowbtn", "\u2197"); sb.title = t("btn.share");
        sb.onclick = ev => { ev.stopPropagation(); doShare(e); };
        const db = el("button", "btn ico rowbtn", "\u2913"); db.title = t("btn.save");
        db.onclick = ev => { ev.stopPropagation(); doSave(e); };
        row.append(sb, db);
        main.append(row); }
    });
  }
  if (!d.files.length && !(d.folders || []).length) main.append(el("div", "empty", esc(t("search.noresults"))));
}

async function renderContent() {
  const main = $("#content"); main.innerHTML = ""; main.className = "";
  const q = S.q.trim().toLowerCase();
  if (q) return renderSearch(main, q);
  if (S.path == null) return renderHome(main);
  return renderFolder(main, S.path);
}

/* ---------- photo viewer + slideshow ---------- */
let PV = { list: [], i: 0, timer: null, ms: 5000 };
function pvOpen(list, i, slideshow) {
  if (!list.length) return;
  PV.list = list; PV.i = Math.max(0, i || 0);
  $("#pv").classList.remove("hidden");
  $("#pvint").value = String(PV.ms / 1000);
  pvShow();
  if (slideshow) pvPlay(true);
}
function pvShow() {
  const e = PV.list[PV.i]; if (!e) return pvClose();
  $("#pvimg").src = "/file/" + e.id;
  // інше фото — без старого зуму
  pvZoom = 1; pvPanX = 0; pvPanY = 0; pvPts.clear(); pvPinching = false; pvDrag = false;
  $("#pvimg").style.transition = "none"; $("#pvimg").style.transform = "";
  $("#pvpos").textContent = (PV.i + 1) + " / " + PV.list.length;
  $("#pvcap").textContent = e.title;
}
/* межі галереї: ручне гортання не «загортається», а показує підказку під зображенням */
function pvEdgeHint(kind) { const e = $("#pvedge"); e.textContent = t("pv." + kind); e.classList.add("show");
  clearTimeout(pvEdgeHint._h); pvEdgeHint._h = setTimeout(() => e.classList.remove("show"), 1600); }
function pvStep(d, wrap) {
  let ni = PV.i + d;
  if (wrap) ni = (ni + PV.list.length) % PV.list.length;
  else if (ni < 0 || ni >= PV.list.length) { pvEdgeHint(ni < 0 ? "first" : "last"); return; }
  PV.i = ni; pvShow();
}
function pvPlay(on) {
  clearInterval(PV.timer); PV.timer = null;
  $("#pvplay").textContent = on ? t("pv.pause") : t("pv.slideshow");
  $("#pvplay").classList.toggle("active", on);
  if (on) PV.timer = setInterval(() => pvStep(1, true), PV.ms); // слайд-шоу йде по колу
}
function pvClose() { clearInterval(PV.timer); PV.timer = null;
  $("#pv").classList.add("hidden"); $("#pv").classList.remove("full"); $("#pvfs").classList.remove("active");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $("#pvimg").removeAttribute("src"); }
$("#pvclose").onclick = pvClose;
$("#pvplay").onclick = () => pvPlay(!PV.timer);
$("#pvint").onchange = e => { PV.ms = (+e.target.value) * 1000; if (PV.timer) pvPlay(true); };
$("#pvfit").onclick = () => $("#pvimg").classList.toggle("cover");
/* повноекранний режим фото: панелька — накладкою, картиня на весь екран;
   у браузерній вкладці — ще й Fullscreen API (як #fsbtn у відео) */
function pvFS(on) {
  const pv = $("#pv");
  if (on) {
    pv.classList.add("full"); $("#pvfs").classList.add("active");
    const embedded = new URLSearchParams(location.search).has("embedded") || /NetPlayerApp/i.test(navigator.userAgent);
    const standalone = embedded || matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if (!standalone && pv.requestFullscreen) pv.requestFullscreen().catch(() => {});
  } else {
    pv.classList.remove("full"); $("#pvfs").classList.remove("active");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
}
$("#pvfs").onclick = () => pvFS(!$("#pv").classList.contains("full"));
$("#pvshare").onclick = () => { const e = PV.list[PV.i]; if (e) doShare(e); };
$("#pvsave").onclick = () => { const e = PV.list[PV.i]; if (e) doSave(e); };
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && !$("#pv").classList.contains("hidden")) {
    $("#pv").classList.remove("full"); $("#pvfs").classList.remove("active");
  }
});
$("#pvimg").onclick = () => { if (pvSwiped) return; $("#pvimg").classList.toggle("cover"); };
/* жести: 1 палець — гортання (або 2D-панорама, якщо вже зумлено), 2 пальці — pinch-зум 1–4× */
const pvPts = new Map();
let pvX0 = 0, pvY0 = 0, pvSwiped = false, pvDx = 0, pvDrag = false;
let pvZoom = 1, pvPanX = 0, pvPanY = 0, pvPanXb = 0, pvPanYb = 0, pvPinching = false, pvPinchD0 = 0, pvZoom0 = 1, pvPinchCx = 0, pvPinchCy = 0;
const PVI = () => $("#pvimg");
/* межі панорами: край картини не можна тягнути далі половини переповнення кадру */
function pvLimits() {
  const img = PVI(), box = $("#pv");
  return { x: Math.max(0, img.offsetWidth * pvZoom - box.clientWidth) / 2,
           y: Math.max(0, img.offsetHeight * pvZoom - box.clientHeight) / 2 };
}
function pvClampPan() {
  if (pvZoom <= 1.02) { pvPanX = pvPanY = 0; return; }
  const L = pvLimits();
  pvPanX = Math.max(-L.x, Math.min(L.x, pvPanX));
  pvPanY = Math.max(-L.y, Math.min(L.y, pvPanY));
}
function pvSetXf() { PVI().style.transform = "translate(" + pvPanX + "px," + pvPanY + "px) scale(" + pvZoom + ")"; }
$("#pv").addEventListener("pointerdown", e => {
  if (e.target.closest(".pvbar")) return;
  pvPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  PVI().style.transition = "none";
  if (pvPts.size >= 2) { // другий палець — pinch замість гортання
    pvPinching = true; pvDrag = false;
    const a = [...pvPts.values()];
    pvPinchD0 = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); pvZoom0 = pvZoom;
    pvPinchCx = (a[0].x + a[1].x) / 2; pvPinchCy = (a[0].y + a[1].y) / 2;
    pvPanXb = pvPanX; pvPanYb = pvPanY;
  } else if (!pvPinching) {
    pvX0 = e.clientX; pvY0 = e.clientY; pvDx = 0; pvDrag = true;
    pvPanXb = pvPanX; pvPanYb = pvPanY;
  }
});
$("#pv").addEventListener("pointermove", e => {
  if (pvPts.has(e.pointerId)) pvPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pvPinching && pvPts.size >= 2) {
    const a = [...pvPts.values()], d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
    if (pvPinchD0 > 0 && d > 0) pvZoom = Math.min(4, Math.max(1, pvZoom0 * d / pvPinchD0));
    // центр щипка теж рухається — панорама одночасно із зумом
    const cx = (a[0].x + a[1].x) / 2, cy = (a[0].y + a[1].y) / 2;
    pvPanX = pvPanXb + (cx - pvPinchCx); pvPanY = pvPanYb + (cy - pvPinchCy);
    pvClampPan(); pvSetXf();
    return;
  }
  if (!pvDrag) return;
  pvDx = e.clientX - pvX0;
  if (pvZoom > 1.02) { // у зумі будь-який рух — панорама в обидва боки, не гортання
    pvPanX = pvPanXb + (e.clientX - pvX0);
    pvPanY = pvPanYb + (e.clientY - pvY0);
    pvClampPan(); pvSetXf();
  } else {
    const atEdge = (pvDx < 0 && PV.i >= PV.list.length - 1) || (pvDx > 0 && PV.i === 0);
    PVI().style.transform = "translateX(" + (atEdge ? pvDx * 0.22 : pvDx * 0.7) + "px)";
  }
});
function pvEnd(e, cancel) {
  pvPts.delete(e.pointerId);
  if (pvPts.size < 2 && pvPinching) { // магніт: близько до 1× — притягує назад
    pvPinching = false;
    pvSwiped = true; setTimeout(() => pvSwiped = false, 350); // pinch не має «тапнути» cover
    if (pvZoom < 1.1) { pvZoom = 1; }
    pvClampPan();
    PVI().style.transition = "transform .2s ease"; pvSetXf();
  }
  if (!pvDrag) return;
  pvDrag = false;
  const img = PVI(), w = innerWidth;
  if (pvZoom > 1.02) { // панорама у зумі — без переходу на інше фото; рух не має «тапнути» cover
    if (Math.abs(e.clientX - pvX0) > 12 || Math.abs((e.clientY || pvY0) - pvY0) > 12) {
      pvSwiped = true; setTimeout(() => pvSwiped = false, 350);
    }
    return;
  }
  const moved = Math.abs(pvDx) > Math.max(50, w * 0.12) && Math.abs(pvDx) > Math.abs((e.clientY || pvY0) - pvY0);
  const dir = cancel || !moved ? 0 : (pvDx < 0 ? 1 : -1);
  if (dir === 0) { // кид назад до місця
    img.style.transition = "transform .25s cubic-bezier(.2,.8,.3,1)";
    img.style.transform = "translateX(0)";
    return;
  }
  pvSwiped = true; setTimeout(() => pvSwiped = false, 350); // свайп не має «тапнути» зум
  const nxt = PV.i + dir;
  if (nxt < 0 || nxt >= PV.list.length) { // межа: «гума» назад + підказка
    pvEdgeHint(nxt < 0 ? "first" : "last");
    img.style.transition = "transform .3s cubic-bezier(.2,.8,.3,1)";
    img.style.transform = "translateX(0)";
    return;
  }
  // виїзд — ПО ПРОДОВЖЕНню руху пальця (не в протилежний бік!), наступна входить з протилежного краю
  const mag = Math.max(w * 0.35, Math.abs(pvDx) * 0.9);
  const exitX = dir > 0 ? -mag : mag;
  img.style.transition = "transform .12s ease-in, opacity .12s ease-in";
  img.style.opacity = "0.4";
  img.style.transform = "translateX(" + exitX + "px)";
  setTimeout(() => {
    PV.i = nxt; pvShow();
    img.style.transition = "none";
    img.style.opacity = "0";
    img.style.transform = "translateX(" + (-exitX) + "px)"; // заходити — з протилежного боку
    void img.offsetWidth; // примусовий reflow, щоб перехід точно стартував з нової позиції
    img.style.transition = "transform .24s cubic-bezier(.2,.7,.3,1), opacity .24s ease-out";
    img.style.opacity = "1";
    img.style.transform = "translateX(0)";
  }, 120);
}
$("#pv").addEventListener("pointerup", e => pvEnd(e, false));
$("#pv").addEventListener("pointercancel", e => pvEnd(e, true));

/* ---------- audio bar ---------- */
const AU = $("#abaudio");
function abOpen(e) {
  $("#ab").classList.remove("hidden");
  $("#abtitle").textContent = e.title;
  AU.src = "/file/" + e.id; AU.play().catch(() => {});
}
$("#abplay").onclick = () => { AU.paused ? AU.play() : AU.pause(); };
AU.addEventListener("play", () => $("#abplay").innerHTML = "&#10074;&#10074;");
AU.addEventListener("pause", () => $("#abplay").innerHTML = "&#9654;");
AU.addEventListener("timeupdate", () => {
  if (AU.duration) { $("#abseek").value = Math.round(AU.currentTime / AU.duration * 1000);
    $("#abtime").textContent = fmtDur(AU.currentTime) + " / " + fmtDur(AU.duration); }
});
$("#abseek").oninput = e => { if (AU.duration) AU.currentTime = e.target.value / 1000 * AU.duration; };
$("#abclose").onclick = () => { AU.pause(); AU.removeAttribute("src"); AU.load(); $("#ab").classList.add("hidden"); };

/* ---------- player ---------- */
const V = $("#video");
let curId = null, curEntry = null, pendingResume = 0, triedStream = false,
    liveMode = false, liveStart = 0, lastSeekAt = 0, dragF = null;

function totalDur() {
  const e = (curEntry && curEntry.duration) || 0;
  if (liveMode) return e || (V.duration && isFinite(V.duration) ? V.duration : 0);
  return (V.duration && isFinite(V.duration)) ? V.duration : e;
}
function globalT() { return liveMode ? liveStart + V.currentTime : V.currentTime; }
function playUrl(id, from) {
  const wo = (curEntry && curEntry.web_ok) || { direct: true };
  liveMode = wo.direct === false && isAndroid; // Windows грає оригінал прямо; live — лише де браузер не тягне
  liveStart = liveMode ? (from || 0) : 0;
  return liveMode ? "/live/" + id + "?t=" + Math.floor(liveStart) : "/video/" + id;
}
async function openPlayer(id, ent) {
  const e = ent || await getFile(id); if (!e) return;
  curId = id; curEntry = e; triedStream = false;
  zoom = 1; imm = false; $("#player").classList.remove("imm");
  V.style.transform = ""; V.classList.remove("cover");
  $("#player").classList.remove("hidden");
  $("#ptitle").textContent = e.title;
  history.replaceState(null, "", "/p/" + id);
  clearTracks(); buildCC(e);
  pendingResume = POS[id] > 30 ? POS[id] : 0;
  startSrc(playUrl(id, pendingResume));
  wake();
}
function liveSeek(sec) {
  if (!curId) return;
  if (Date.now() - lastSeekAt < 800) return;
  lastSeekAt = Date.now();
  sec = Math.max(0, Math.min(sec, totalDur() || 1e9));
  liveStart = sec;
  V.pause();
  V.src = "/live/" + curId + "?t=" + Math.floor(sec);
  V.currentTime = 0;
  V.play().catch(() => {});
}
function startSrc(url) {
  V.src = url; V.load();
  if (pendingResume && !liveMode) { // авто-продовження без банерів
    V.addEventListener("loadedmetadata", () => { try { V.currentTime = pendingResume; } catch {} }, { once: true });
  }
  V.play().catch(() => {});
}
function closePlayer() {
  savePos();
  setImm(false); PL().classList.remove("rot"); zoom = 1; V.style.transform = "";
  $("#player").classList.add("hidden", "idle");
  V.pause(); V.removeAttribute("src"); V.load();
  if (document.fullscreenElement) document.exitFullscreen();
  history.replaceState(null, "", S.path == null ? "/" : "/#f/" + encodeURIComponent(S.path));
  curId = null; curEntry = null; liveMode = false;
  renderContent();
}
function savePos() { if (curId && V.currentTime > 5 && !V.ended)
  fetch("/api/positions", { method: "POST", body: JSON.stringify({ id: curId, pos: V.currentTime }) }); }
function clearTracks() { V.querySelectorAll("track").forEach(tr => tr.remove()); }
function buildCC(e) {
  const menu = $("#ccmenu"); menu.innerHTML = "";
  const off = el("button", "on", esc(t("cc.off"))); off.onclick = () => { clearTracks(); setCC("off"); };
  menu.append(off);
  (e.subs || []).forEach((f, k) => {
    const b = el("button", null, esc(f.split("\\").pop().split(".").slice(0, -1).join(".")));
    b.onclick = () => { clearTracks();
      const tr = el("track"); tr.kind = "subtitles"; tr.srclang = "und"; tr.label = "sub" + k;
      tr.src = `/sub/${e.id}/${k}`; tr.default = true; V.append(tr); setCC(String(k)); };
    menu.append(b);
  });
  $("#ccbtn").style.display = (e.subs || []).length ? "" : "none";
}
function setCC(k) { $("#ccbtn").classList.toggle("active", k !== "off"); $("#ccmenu").classList.add("hidden"); }
$("#pclose").onclick = closePlayer;

/* ---------- масштаб жестами: магніт 1 = верх/низ, магніт 2 = ліво/право ---------- */
let zoom = 1, imm = false, pinched = false, prevDist = 0, immRatio = 1;
const PL = () => $("#player");
const pts = new Map();
function stageBox() { const b = $("#stage").getBoundingClientRect(); return { w: b.width, h: b.height }; }
function vAspect() { return (V.videoWidth && V.videoHeight) ? V.videoWidth / V.videoHeight : 16 / 9; }
function applyZoom() { V.style.transform = (imm || Math.abs(zoom - 1) > 0.01) ? "scale(" + zoom + ")" : ""; }
function setImm(on) {
  if (imm === on) return;
  const before = stageBox().h;
  PL().classList.toggle("imm", on); imm = on;
  const after = stageBox().h;
  if (on && before && after) immRatio = before / after;
  if (before && after) zoom = zoom * (before / after); // той самий візуальний розмір кадру до і після переходу
  if (!isFinite(zoom)) zoom = 1;
  applyZoom();
}
function stageFillZoom() { const s = stageBox(); return s.h * vAspect() / s.w; }
function widthFillZoom() { const s = stageBox(); return s.w / (s.h * vAspect()); }
function pDist() { const a = [...pts.values()];
  return a.length < 2 ? 0 : Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); }
$("#stage").addEventListener("pointerdown", e => {
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pts.size > 2) { const keep = [...pts.keys()].slice(-2);
    for (const k of [...pts.keys()]) if (!keep.includes(k)) pts.delete(k); }
  prevDist = pts.size >= 2 ? pDist() : 0;
});
$("#stage").addEventListener("pointermove", e => {
  if (!pts.has(e.pointerId)) return;
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pts.size >= 2) {
    const d = pDist();
    if (prevDist > 0 && d > 0) {
      pinched = true;
      let z = zoom * d / prevDist;
      if (!isFinite(z)) z = 1;
      z = Math.min(4, Math.max(imm ? 0.45 : 1, z));
      if (!imm && z > 1.03 && stageFillZoom() <= 1.05) setImm(true);
      zoom = z; applyZoom();
    }
    prevDist = d;
  }
});
function ptUp(e) {
  pts.delete(e.pointerId);
  if (pts.size < 2) prevDist = 0;
  if (pinched) setTimeout(() => pinched = false, 250);
  if (pts.size !== 0) return;
  if (imm) {
    const zw = widthFillZoom();
    if (zw > 1.05 && Math.abs(zoom - zw) < 0.09 * zw) zoom = zw;
    else if (zoom / immRatio >= 0.85) zoom = 1;
    else { setImm(false); if (zoom < 1.07) zoom = 1; }
  } else {
    const zf = stageFillZoom();
    if (zf > 1.05 && Math.abs(zoom - zf) < 0.09 * zf) zoom = zf;
    else if (zoom < 1.07) zoom = 1;
  }
  applyZoom();
}
$("#stage").addEventListener("pointerup", ptUp);
$("#stage").addEventListener("pointercancel", ptUp);
$("#fitbtn").onclick = () => {
  if (stageFillZoom() <= 1.05) { setImm(!imm); if (imm) { zoom = 1; applyZoom(); } }
  else V.classList.toggle("cover");
  wake();
};

/* авто-сейз панелі */
let idleT = null;
function wake() {
  $("#player").classList.remove("idle");
  clearTimeout(idleT);
  idleT = setTimeout(() => { if (!V.paused) $("#player").classList.add("idle"); }, 3000);
}
["pointermove", "pointerdown", "keydown"].forEach(ev =>
  $("#player").addEventListener(ev, () => wake()));
$("#stage").addEventListener("click", e => {
  if (pinched || e.target.id === "bigplay") return;
  if (isTouch && $("#player").classList.contains("idle")) { wake(); return; }
  V.paused ? V.play() : V.pause();
});

$("#playpause").onclick = () => V.paused ? V.play() : V.pause();
document.querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
  const a = b.dataset.a;
  if (a === "back10") { const t2 = globalT() - 10; liveMode ? liveSeek(t2) : V.currentTime = Math.max(0, t2); }
  if (a === "fwd10") { const t2 = globalT() + 10; liveMode ? liveSeek(t2) : V.currentTime = Math.min(totalDur() || 1e9, t2); }
  if (a === "play") { V.paused ? V.play() : V.pause(); }
  wake();
});
V.addEventListener("play", () => { $("#bigplay").classList.add("off"); $("#playpause").innerHTML = "&#10074;&#10074;"; wake(); });
V.addEventListener("pause", () => { $("#bigplay").classList.remove("off"); $("#playpause").innerHTML = "&#9654;"; wake(); });
$("#bigplay").onclick = () => V.play();

let lastSave = 0;
V.addEventListener("timeupdate", () => {
  const d = totalDur(), ts = dragF != null ? dragF * d : globalT();
  $("#tcur").textContent = fmtDur(ts);
  $("#tdur").textContent = fmtDur(d);
  if (d && dragF == null) $("#fill").style.width = (globalT() / d * 100) + "%",
    $("#knob").style.left = (globalT() / d * 100) + "%";
  if (Date.now() - lastSave > 5000) { lastSave = Date.now(); savePos(); }
});
V.addEventListener("loadedmetadata", () => { $("#tdur").textContent = fmtDur(totalDur()); });
V.addEventListener("progress", () => {
  const b = $("#bufs"); b.innerHTML = ""; const d = totalDur(); if (!d) return;
  const off = liveMode ? liveStart : 0;
  for (let i = 0; i < V.buffered.length; i++) {
    const seg = el("i"); seg.style.left = ((off + V.buffered.start(i)) / d * 100) + "%";
    seg.style.width = ((V.buffered.end(i) - V.buffered.start(i)) / d * 100) + "%";
    b.append(seg);
  }
});
V.addEventListener("ended", () => { fetch("/api/positions", { method: "POST", body: JSON.stringify({ id: curId, pos: 0 }) }); });
V.addEventListener("error", () => {
  if (!curId || triedStream || liveMode) return;
  triedStream = true;
  liveStart = globalT(); liveMode = true;
  V.src = "/live/" + curId + "?t=" + Math.floor(liveStart); V.play().catch(() => {});
});

/* timeline seek: кулька йде за пальцем миттєво, перемотка — при відпусканні */
const tl = $("#tl");
function tlFrac(clientX, clientY) {
  const r = tl.getBoundingClientRect();
  if (PL().classList.contains("rot")) return Math.min(1, Math.max(0, (clientY - r.top) / r.height));
  return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
}
function paintDrag() {
  $("#fill").style.width = (dragF * 100) + "%";
  $("#knob").style.left = (dragF * 100) + "%";
  $("#tcur").textContent = fmtDur(dragF * totalDur());
}
let dragging = false;
tl.addEventListener("pointerdown", e => {
  dragging = true; dragF = tlFrac(e.clientX, e.clientY); paintDrag();
  if (tl.setPointerCapture) { try { tl.setPointerCapture(e.pointerId); } catch {} }
});
tl.addEventListener("pointermove", e => {
  const f = tlFrac(e.clientX, e.clientY);
  if (dragging) { dragF = f; paintDrag(); }
  const tip = $("#tip"); tip.classList.remove("hidden");
  tip.style.left = (f * 100) + "%"; tip.textContent = fmtDur(f * (totalDur() || 0));
});
tl.addEventListener("pointerleave", () => $("#tip").classList.add("hidden"));
function commitSeek() {
  if (!dragging) return;
  dragging = false;
  const d = totalDur(), target = (dragF != null ? dragF : 0) * d;
  dragF = null;
  if (!d) return;
  if (liveMode) liveSeek(target); else V.currentTime = target;
}
tl.addEventListener("pointerup", commitSeek);
tl.addEventListener("pointercancel", () => { dragging = false; dragF = null; });
window.addEventListener("pointerup", commitSeek);

/* volume */
$("#vol").oninput = e => { V.volume = +e.target.value; V.muted = false; };
$("#mute").onclick = () => { V.muted = !V.muted; };
V.addEventListener("volumechange", () => {
  $("#mute").innerHTML = (V.muted || V.volume === 0) ? "&#128263;" : V.volume < .5 ? "&#128265;" : "&#128266;";
});

/* speed */
const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
speeds.forEach(s => { const b = el("button", s === 1 ? "on" : "", s + "x");
  b.onclick = () => { V.playbackRate = s; $("#speedlbl").textContent = s + "x";
    $("#speedmenu").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    $("#speedmenu").classList.add("hidden"); };
  $("#speedmenu").append(b); });
$("#speedbtn").onclick = () => $("#speedmenu").classList.toggle("hidden");

/* pip + fullscreen */
$("#pipbtn").onclick = () => { try { V.requestPictureInPicture(); } catch { } };
$("#sharebtn").onclick = () => { if (curEntry) doShare(curEntry); };
function exitExpand() {
  setImm(false);
  PL().classList.remove("rot");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (screen.orientation && screen.orientation.unlock) { try { screen.orientation.unlock(); } catch {} }
  zoom = 1; applyZoom();
}
function expand() {
  const P = PL();
  const embedded = new URLSearchParams(location.search).has("embedded") ||
                   /NetPlayerApp/i.test(navigator.userAgent);
  const standalone = embedded || matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  // У браузерній вкладці (навіть на Android) — справжній Fullscreen API: тільки він
  // прибирає адресний рядок. У встановленому PWA/додатку рядка немає — вистачає CSS-режиму,
  // і системний підказковий банер не з'являється взагалі.
  if (!(isAndroid && standalone) && P.requestFullscreen) P.requestFullscreen().catch(() => {});
  setTimeout(() => {
    if (screen.orientation && screen.orientation.lock) { try { screen.orientation.lock("landscape").catch(() => {}); } catch {} }
    setTimeout(() => {
      if (window.innerHeight > window.innerWidth) P.classList.add("rot");
      setImm(true); if (imm) { zoom = 1; applyZoom(); }
    }, 350);
  }, 250);
}
$("#fsbtn").onclick = () => {
  const P = PL();
  (P.classList.contains("imm") || P.classList.contains("rot") || document.fullscreenElement) ? exitExpand() : expand();
};
window.addEventListener("resize", () => {
  const P = PL();
  if (P.classList.contains("rot") && window.innerWidth > window.innerHeight) P.classList.remove("rot");
});
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) { zoom = 1; imm = false; PL().classList.remove("imm", "rot"); V.style.transform = ""; }
});

/* keyboard */
document.addEventListener("keydown", e => {
  if (!$("#help").classList.contains("hidden")) {
    if (e.key === "Escape") $("#help").classList.add("hidden");
    return;
  }
  if (!$("#pv").classList.contains("hidden")) {
    if (e.key === "ArrowLeft") pvStep(-1);
    else if (e.key === "ArrowRight") pvStep(1);
    else if (e.key === " ") { e.preventDefault(); pvPlay(!PV.timer); }
    else if (e.key === "Escape") { $("#pv").classList.contains("full") ? pvFS(false) : pvClose(); }
    return;
  }
  if (!$("#player").classList.contains("hidden")) {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    const k = e.key;
    if (k === " ") { e.preventDefault(); V.paused ? V.play() : V.pause(); }
    else if (k === "ArrowLeft") { const t2 = globalT() - (e.shiftKey ? 60 : 10); liveMode ? liveSeek(t2) : V.currentTime = Math.max(0, t2); }
    else if (k === "ArrowRight") { const t2 = globalT() + (e.shiftKey ? 60 : 10); liveMode ? liveSeek(t2) : V.currentTime = Math.min(totalDur() || 1e9, t2); }
    else if (k === "ArrowUp") { V.volume = Math.min(1, V.volume + .1); $("#vol").value = V.volume; }
    else if (k === "ArrowDown") { V.volume = Math.max(0, V.volume - .1); $("#vol").value = V.volume; }
    else if (k === "f" || k === "F" || k === "ф") $("#fsbtn").click();
    else if (k === "m" || k === "M") V.muted = !V.muted;
    else if (k === "Escape") closePlayer();
    wake();
    return;
  }
  if (e.key === "Escape" && S.path != null) {
    getFolder(S.path).then(d => go(d && d.node && d.node.parent ? d.node.parent : null));
  }
});
window.addEventListener("beforeunload", savePos);

/* ---------- top-level controls ---------- */
let qh = null;
$("#search").oninput = e => { clearTimeout(qh); qh = setTimeout(() => { S.q = e.target.value; renderContent(); }, 200); };
$("#search").onkeydown = e => { if (e.key === "Escape") { e.target.value = ""; S.q = ""; renderContent(); } };
$("#sort").onchange = e => { S.sort = e.target.value; renderContent(); };
$("#dir").onclick = () => { S.dir *= -1; $("#dir").innerHTML = S.dir === 1 ? "&#9650;" : "&#9660;"; renderContent(); };
$("#brand").onclick = () => { S.q = ""; $("#search").value = ""; go(null); };
$("#menubtn").onclick = e => { e.stopPropagation(); $("#menu").classList.toggle("hidden"); };
document.addEventListener("click", e => {
  if (!e.target.closest(".menuwrap")) $("#menu").classList.add("hidden");
  if (!e.target.closest(".popwrap")) document.querySelectorAll(".pop").forEach(p => p.classList.add("hidden"));
});
$("#themechk").onchange = e => document.body.classList.toggle("light", e.target.checked);
$("#helpbtn").onclick = () => $("#help").classList.remove("hidden");
$("#helpclose").onclick = () => $("#help").classList.add("hidden");
$("#help").addEventListener("click", e => { if (e.target.id === "help") $("#help").classList.add("hidden"); });
$("#refresh").onclick = startScan;
$("#rescanbtn").onclick = startScan;
async function startScan() {
  await fetch("/api/refresh", { method: "POST" });
  renderStatus(); pollScan();
}

/* зміна мови: статичні рядки оновлює applyLang(), тут — динамічні блоки */
function onLangChange() {
  renderStatus(); renderMenu(); renderContent();
  if (curId) buildCC(curEntry);
  if (PV.list.length) { $("#pvplay").textContent = PV.timer ? t("pv.pause") : t("pv.slideshow"); pvShow(); }
}
async function pollScan() {
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) {
    await new Promise(r => setTimeout(r, 2500));
    await loadState(); renderStatus(); renderMenu();
    await rebuildFMAP(); renderContent();
    if (STATE.scan_status === "idle") return;
  }
}

/* ---------- boot ---------- */
(async function () {
  await loadState(); await loadPos(); await rebuildFMAP();
  renderStatus(); renderMenu();
  const m = location.pathname.match(/^\/p\/([0-9a-f]{6,40})$/);
  const hm = location.hash.match(/^#f\/(.+)$/);
  if (hm) S.path = decodeURIComponent(hm[1]);
  renderContent();
  if (m) { for (let i = 0; i < 10 && !(await getFile(m[1])); i++) {
      await new Promise(r => setTimeout(r, 1500)); await rebuildFMAP(); }
    openPlayer(m[1]); }
  setInterval(async () => { await loadState(); renderStatus(); }, 30000);
})();
