"""server.py — «Мережевий плеєр»: HTTP-сервер (stdlib). SPEC v1.0, E1.
Запуск:  python server.py    (порт — settings.json)
"""
import os, sys, json, time, re, threading, socket
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

BASE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE)
import discovery, indexer, streamer

VERSION = "0.3-E5"
SETTINGS = json.load(open(os.path.join(BASE, "settings.json"), encoding="utf-8"))
LOCK = threading.RLock()
STATE = {"scan_status": "idle", "scan_stage": "", "scan_result": None,
         "last_scan": 0, "hosts": [], "roots": [],
         "suggested": [], "counts": {"video": 0, "image": 0, "audio": 0},
         "hostnames": {}, "machine": socket.gethostname(),
         "version": VERSION, "app_name": SETTINGS.get("app_name", "Мережевий плеєр")}
FOLDERS = {}   # path -> node
FILES = {}     # id -> entry
CACHE = indexer.load_cache(BASE)

def _load_sidecars():
    global FILES
    p = os.path.join(BASE, "index.json")
    try:
        with open(p, encoding="utf-8") as f:
            data = json.load(f)
        if "folders" not in data:
            return  # старий формат — чекаємо нового скану
        for n in data.get("folders", []):
            FOLDERS[n["path"]] = n
        FILES.update(data.get("files", {}))
        STATE["roots"] = data.get("roots", [])
        STATE["suggested"] = data.get("suggested", [])
        STATE["hostnames"] = data.get("hostnames", {}) or STATE["hostnames"]
        STATE["scan_result"] = data.get("scan_result")
        STATE["last_scan"] = data.get("ts", 0)
        _recalc_counts()
    except Exception:
        pass

def _recalc_counts():
    c = {"video": 0, "image": 0, "audio": 0}
    for f in FILES.values():
        c[{"v": "video", "i": "image", "a": "audio"}[f["kind"]]] += 1
    STATE["counts"] = c

def resolve_hostnames(ip_list):
    hn = dict(STATE.get("hostnames", {}))
    for ip in set(ip_list):
        if ip and ip not in hn:
            try:
                hn[ip] = socket.gethostbyaddr(ip)[0]
            except Exception:
                pass
    STATE["hostnames"] = hn

def extra_roots_path():
    return os.path.join(BASE, "extra_roots.json")

def load_extra():
    try:
        return json.load(open(extra_roots_path(), encoding="utf-8"))
    except Exception:
        return []

def _root_stats(path):
    n = FOLDERS.get(path) or {}
    return {"path": path, "v": n.get("v", 0), "i": n.get("i", 0),
            "a": n.get("a", 0), "size": n.get("size", 0)}

def scan_worker():
    global FOLDERS, FILES, CACHE, STATE
    t0 = time.time()
    with LOCK:
        if STATE["scan_status"] == "running":
            return
        STATE["scan_status"] = "running"
        STATE["scan_stage"] = "start"
        # знімок реєстра ДО перезапису — для звіту «що змінилось»
        old_roots = {r["path"].lower(): dict(r) for r in STATE["roots"]}
        old_stats = {}
        for r in STATE["roots"]:
            n = FOLDERS.get(r["path"]) or {}
            old_stats[r["path"].lower()] = (n.get("v", 0), n.get("i", 0),
                                            n.get("a", 0), n.get("size", 0))
    try:
        extra = load_extra()
        def stage(txt):
            with LOCK:
                STATE["scan_stage"] = txt
        manual, netroots, suggested, hosts = discovery.discover(SETTINGS, extra, progress=stage)
        excl = [s.lower() for s in SETTINGS.get("exclude_root_parts", [])]
        def bad(p):
            pl = p.lower()
            return any(s in pl for s in excl)
        manual = [r for r in manual if not bad(r)]
        netroots = [r for r in netroots if not bad(r)]
        suggested = [r for r in suggested if not bad(r)]
        roots = [(r, True) for r in manual] + [(r, False) for r in netroots]
        labels = {d.lower().rstrip("\\/"): lbl for d, lbl in discovery.local_drives(SETTINGS) if lbl}
        tree, files = indexer.build(roots, SETTINGS, CACHE, progress=stage, labels=labels)
        with LOCK:
            FOLDERS.clear()
            for n in tree["folders"]:
                FOLDERS[n["path"]] = n
            FILES.clear()
            FILES.update(files)
            STATE["roots"] = [{"path": r, "manual": man,
                               "online": os.path.isdir(r)} for (r, man) in roots]
            # дублі: та сама папка через різні шари/дзеркала (той самий хост + ім'я +
            # ідентичні лічильники та байти) — показуємо один раз
            def _fp(p):
                n = FOLDERS.get(p)
                m = re.match(r"^\\\\([^\\]+)", p)
                host = m.group(1).lower() if m else "local"
                if not n:
                    return (host, p.lower())
                return (host, n["name"].lower(), n["v"], n["i"], n["a"], n["size"])
            seen = set()
            rs2 = []
            for rr in STATE["roots"]:
                fp = _fp(rr["path"])
                if fp in seen:
                    continue
                seen.add(fp)
                rs2.append(rr)
            STATE["roots"] = rs2
            STATE["suggested"] = suggested
            STATE["hosts"] = hosts
            resolve_hostnames([h["host"] if isinstance(h, dict) else h for h in hosts])
            _recalc_counts()
            # ---------- звіт: що змінилось у реєстрі ----------
            new_keys = {r["path"].lower() for r in STATE["roots"]}
            added = [r for r in STATE["roots"] if r["path"].lower() not in old_roots]
            removed_keys = [k for k in old_roots if k not in new_keys]
            moved = []
            for ar in added:  # той самий вміст за новим шляхом = переміщення диска
                st = FOLDERS.get(ar["path"]) or {}
                fp = (st.get("v", 0), st.get("i", 0), st.get("a", 0), st.get("size", 0))
                if sum(fp[:3]) == 0:
                    continue
                for k in list(removed_keys):
                    if old_stats.get(k) == fp:
                        moved.append({"from": old_roots[k]["path"], "to": ar["path"]})
                        removed_keys.remove(k)
                        break
            mto = {m["to"] for m in moved}
            def flip(was, now):
                return [r["path"] for r in STATE["roots"]
                        if r["path"].lower() in old_roots
                        and bool(old_roots[r["path"].lower()].get("online")) == was
                        and bool(r["online"]) == now]
            STATE["scan_result"] = {
                "ts": time.time(), "elapsed": round(time.time() - t0),
                "added": [_root_stats(r["path"]) for r in added if r["path"] not in mto],
                "removed": [old_roots[k]["path"] for k in removed_keys],
                "moved": moved, "offline": flip(True, False), "back": flip(False, True),
            }
            STATE["last_scan"] = time.time()
            STATE["scan_status"] = "idle"
            STATE["scan_stage"] = ""
            indexer.save_cache(BASE, CACHE)
            json.dump({"ts": STATE["last_scan"], "roots": STATE["roots"],
                       "suggested": suggested, "hostnames": STATE["hostnames"],
                       "scan_result": STATE["scan_result"],
                       "folders": tree["folders"],
                       "files": files},
                      open(os.path.join(BASE, "index.json"), "w", encoding="utf-8"),
                      ensure_ascii=False)
    except Exception as e:
        with LOCK:
            STATE["scan_status"] = f"error: {e}"
            STATE["scan_stage"] = ""

# ---------- позиції перегляду ----------
import subprocess

def positions_path():
    return os.path.join(BASE, "positions.json")

def load_pos():
    try:
        return json.load(open(positions_path(), encoding="utf-8"))
    except Exception:
        return {}

def save_pos(pos):
    tmp = positions_path() + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(pos, f)
    os.replace(tmp, positions_path())

def clip_files(path):
    """Файл у буфер обміну Windows — еквівалент Ctrl+C у провіднику:
    у Telegram/Viber/WhatsApp далі просто Ctrl+V. Тільки той самий ПК,
    де сервер (буфер — локальний для сесії Windows)."""
    if os.name != "nt":
        return False
    ps = ("Add-Type -AssemblyName System.Windows.Forms;"
          "$s=[System.Collections.Specialized.StringCollection]::new();"
          "$s.Add('" + path.replace("'", "''") + "');"
          "[System.Windows.Forms.Clipboard]::SetFileDropList($s)")
    try:
        r = subprocess.run(["powershell", "-NoProfile", "-STA", "-Command", ps],
                           capture_output=True, timeout=15)
        return r.returncode == 0
    except Exception:
        return False


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _live(self, ent, t0):
        """Живий MSE-потік: ffmpeg у RAM, фальшивий mp4 у pipe — на диск НІЧОГО не пише."""
        ff = SETTINGS.get("ffmpeg")
        if not ff or not os.path.isfile(ff):
            return self._send(500, "ffmpeg not found", "text/plain")
        kind = (ent.get("web_ok") or {}).get("fix") or "remux"
        args = [ff, "-nostdin", "-loglevel", "error", "-ss", str(max(0, int(t0))),
                "-i", ent["path"], "-map", "0:v:0", "-map", "0:a:0?"]
        if kind == "remux":
            args += ["-c:v", "copy", "-c:a", "aac", "-b:a", "192k"]
        else:
            vc = SETTINGS.get("transcode_vcodec", "h264_nvenc")
            args += ["-c:v", vc, "-preset", ("p6" if vc.endswith("nvenc") else "veryfast"),
                     "-b:v", SETTINGS.get("transcode_vbitrate", "4M"), "-c:a", "aac", "-b:a", "160k",
                     "-force_key_frames", "expr:gte(t,n_forced*3)"]
        args += ["-movflags", "+frag_keyframe+empty_moov+default_base_moof", "-f", "mp4", "pipe:1"]
        self.send_response(200)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "none")
        self.send_header("Transfer-Encoding", "chunked")
        self.end_headers()
        proc = subprocess.Popen(args, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        try:
            while True:
                chunk = proc.stdout.read(64 * 1024)
                if not chunk:
                    break
                self.wfile.write(b"%x\r\n" % len(chunk) + chunk + b"\r\n")
            self.wfile.write(b"0\r\n\r\n")
        except (BrokenPipeError, ConnectionError, OSError):
            pass
        finally:
            try:
                proc.kill()
            except Exception:
                pass

    def _send(self, code, body, ctype="application/json; charset=utf-8"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        elif isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionError):
            pass

    def _static(self, rel):
        p = os.path.join(BASE, "static", rel)
        if not os.path.isfile(p):
            return self._send(404, "not found", "text/plain")
        ctype = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
                 ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml",
                 ".json": "application/manifest+json", ".png": "image/png"}.get(
            os.path.splitext(p)[1], "application/octet-stream")
        # HTML/JS/CSS — без кешу: інакше пристрої тримають стару сторінку зі старими ?v=
        return streamer.serve_file(self, p, ctype, cache="no-store")

    def do_GET(self):
        u = urlparse(self.path)
        path, q = u.path, parse_qs(u.query)
        if path in ("/", "/index.html") or path.startswith("/p/"):
            return self._static("index.html")
        if path.startswith("/static/"):
            return self._static(path[len("/static/"):])
        if path == "/api/state":
            with LOCK:
                return self._send(200, STATE)
        if path == "/api/folders":
            with LOCK:
                return self._send(200, {"folders": list(FOLDERS.values())})
        if path == "/api/folder":
            fp = q.get("path", [""])[0]
            with LOCK:
                n = FOLDERS.get(fp)
                if not n:
                    return self._send(404, {"error": "no folder"})
                subs = sorted((f for f in FOLDERS.values() if f["parent"] == fp),
                              key=lambda x: x["name"].lower())
                fs = [e for e in FILES.values() if e["dir"] == fp]
            return self._send(200, {"node": n, "sub": subs, "files": fs})
        if path == "/api/search":
            s = (q.get("q", [""])[0] or "").lower()
            with LOCK:
                hits = [e for e in FILES.values() if s in e["title"].lower()][:200]
                fhits = [n for n in FOLDERS.values() if s in n["name"].lower()][:30]
            return self._send(200, {"files": hits, "folders": fhits})
        if path == "/api/positions":
            return self._send(200, load_pos())
        m = re.match(r"^/api/file/([0-9a-f]{6,40})$", path)
        if m:
            with LOCK:
                ent = FILES.get(m.group(1))
            if not ent:
                return self._send(404, {"error": "no such id"})
            return self._send(200, ent)
        m = re.match(r"^/file/([0-9a-f]{6,40})$", path)
        if m:
            with LOCK:
                ent = FILES.get(m.group(1))
            if not ent or not os.path.isfile(ent["path"]):
                return self._send(404, "no such file", "text/plain")
            return streamer.serve_file(self, ent["path"])
        m = re.match(r"^/video/([0-9a-f]{6,40})$", path)
        if m:
            with LOCK:
                ent = FILES.get(m.group(1))
            if not ent or not os.path.isfile(ent["path"]):
                return self._send(404, "no such file", "text/plain")
            return streamer.serve_file(self, ent["path"])
        m = re.match(r"^/live/([0-9a-f]{6,40})$", path)
        if m:
            with LOCK:
                ent = FILES.get(m.group(1))
            if not ent or not os.path.isfile(ent["path"]):
                return self._send(404, "no such file", "text/plain")
            try:
                t0 = float(q.get("t", ["0"])[0])
            except ValueError:
                t0 = 0.0
            return self._live(ent, t0)
        m = re.match(r"^/sub/([0-9a-f]{6,40})/(\d+)$", path)
        if m:
            with LOCK:
                ent = FILES.get(m.group(1))
            if not ent:
                return self._send(404, "no")
            subs = ent.get("subs") or []
            k = int(m.group(2))
            if k >= len(subs) or not os.path.isfile(subs[k]):
                return self._send(404, "no")
            if subs[k].lower().endswith(".srt"):
                return self._send(200, streamer.srt_to_vtt(subs[k]), "text/vtt; charset=utf-8")
            return streamer.serve_file(self, subs[k], "text/vtt")
        return self._send(404, "not found", "text/plain")

    def do_HEAD(self):
        return self.do_GET()

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        try:
            return json.loads(self.rfile.read(n).decode("utf-8")) if n else {}
        except Exception:
            return {}

    def do_POST(self):
        u = urlparse(self.path)
        if u.path == "/api/refresh":
            threading.Thread(target=scan_worker, daemon=True).start()
            return self._send(200, {"ok": True})
        if u.path == "/api/share":
            b = self._body()
            ent = FILES.get(b.get("id") or "")
            if not ent or not os.path.isfile(ent.get("path", "")):
                return self._send(404, {"ok": False, "error": "no such file"})
            return self._send(200, {"ok": clip_files(ent["path"]), "name": ent.get("name")})
        if u.path == "/api/positions":
            b = self._body()
            if not isinstance(b.get("id"), str) or not isinstance(b.get("pos"), (int, float)):
                return self._send(400, {"error": "id+pos required"})
            pos = load_pos()
            pos[b["id"]] = round(float(b["pos"]), 1)
            save_pos(pos)
            return self._send(200, {"ok": True})
        if u.path == "/api/sources":
            b = self._body()
            ex = load_extra()
            add, rm = b.get("add"), b.get("remove")
            if add and add not in ex:
                ex.append(add)
            if rm:
                ex = [r for r in ex if r != rm]
            with open(extra_roots_path(), "w", encoding="utf-8") as f:
                json.dump(ex, f, ensure_ascii=False)
            threading.Thread(target=scan_worker, daemon=True).start()
            return self._send(200, {"ok": True, "extra": ex})
        return self._send(404, "not found", "text/plain")

def main():
    _load_sidecars()
    resolve_hostnames({m.group(1) for r in STATE["roots"]
                       for m in [re.match(r"^\\\\([^\\]+)", r["path"])] if m})
    port = int(SETTINGS.get("port", 8090))
    try:
        # ВАЖЛИВО: allow_reuse_address ставиться ДО bind() — конструктор ThreadingHTTPServer
        # биндить порт одразу; на Windows із SO_REUSEADDR два екземпляри мовчки сідають
        # на один порт, і «зупинка сервіра» вбиває лише один із них.
        ThreadingHTTPServer.allow_reuse_address = False
        srv = ThreadingHTTPServer(("0.0.0.0", port), H)
    except OSError as e:
        print(f"[Мережевий плеєр] порт {port} вже зайнятий — інший екземпляр працює, вихід ({e})")
        return
    threading.Thread(target=scan_worker, daemon=True).start()
    iv = int(SETTINGS.get("rescan_minutes", 30)) * 60
    if iv > 0:
        def periodic():
            while True:
                time.sleep(iv)
                scan_worker()
        threading.Thread(target=periodic, daemon=True).start()
    else:
        print("[Мережевий плеєр] авто-скан вимкнено (rescan_minutes=0) — оновлення кнопкою")
    print(f"[Мережевий плеєр] {VERSION} слухаю 0.0.0.0:{port}")
    srv.serve_forever()

if __name__ == "__main__":
    main()
