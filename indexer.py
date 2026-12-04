"""indexer.py — скан медіакоренів, ffprobe-метадані, групування серіалів (SPEC §5.2)."""
import os, re, json, hashlib, subprocess, time

RE_SE = re.compile(r"[sS](\d{1,2})[\s._\-Ee]*[eE](\d{1,3})")
RE_X  = re.compile(r"(\d{1,2})\s*[хxХ]\s*(\d{1,3})")
RE_SEASON = re.compile(r"(?:сезон|season|staffel)\s*(\d+)", re.I)
RE_EP = re.compile(r"(?:сер[ія]|episode|ep\.?)\s*(\d{1,3})", re.I)
RE_YEAR = re.compile(r"[\(\[\.\s]((?:19|20)\d{2})[\)\]\.\s]|\b((?:19|20)\d{2})\b")

def fid(path):
    return hashlib.sha1(os.path.normpath(path).lower().encode("utf-8", "ignore")).hexdigest()[:16]

def load_cache(base):
    p = os.path.join(base, "probe_cache.json")
    try:
        with open(p, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}

def save_cache(base, cache):
    try:
        with open(os.path.join(base, "probe_cache.json"), "w", encoding="utf-8") as f:
            json.dump(cache, f)
    except OSError:
        pass

def probe(path, cfg, cache, budget):
    """Тривалість і кодеки через ffprobe; кеш за (path,size,mtime)."""
    ff = cfg.get("ffprobe")
    if not ff or not os.path.isfile(ff):
        return None
    try:
        st = os.stat(path)
        key = f"{path}|{st.st_size}|{int(st.st_mtime)}"
    except OSError:
        return None
    if key in cache:
        return cache[key]
    if budget <= 0:
        return None
    try:
        p = subprocess.run(
            [ff, "-v", "error", "-show_entries",
             "format=duration:stream=codec_type,codec_name",
             "-of", "json", path],
            capture_output=True, timeout=20)
        d = json.loads(p.stdout.decode("utf-8", "ignore") or "{}")
    except Exception:
        return None
    info = {"duration": None, "vcodec": None, "acodec": None}
    try:
        info["duration"] = round(float(d.get("format", {}).get("duration", 0)), 1) or None
    except (TypeError, ValueError):
        pass
    for s in d.get("streams", []):
        if s.get("codec_type") == "video" and not info["vcodec"]:
            info["vcodec"] = (s.get("codec_name") or "").upper()
        elif s.get("codec_type") == "audio" and not info["acodec"]:
            info["acodec"] = (s.get("codec_name") or "").upper()
    cache[key] = info
    return info

def _excl(name, cfg):
    n = name.lower()
    return n in [e.lower() for e in cfg.get("exclude_dirs", [])] or n.startswith(".")

def scan_root(root, cfg, cache, budget_holder, min_size):
    """Відеофайли в корені: [(dir, name, path, size, mtime)]."""
    exts = set(cfg.get("video_ext", []))
    out = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if not _excl(d, cfg)]
        for fn in filenames:
            ext = os.path.splitext(fn)[1].lower()
            if ext not in exts:
                continue
            p = os.path.join(dirpath, fn)
            try:
                st = os.stat(p)
            except OSError:
                continue
            if st.st_size < min_size:
                continue
            out.append((dirpath, fn, p, st.st_size, st.st_mtime))
            budget_holder[0] += 1
    return out

def _subs_for(path, cfg):
    stem = os.path.splitext(path)[0]
    subs = []
    for ext in cfg.get("subs_ext", []):
        cand = stem + ext
        if os.path.isfile(cand):
            subs.append(cand)
    return subs

OK_V = {"H264", "HEVC", "VP9", "AV1", "VP8"}
OK_A = {"AAC", "MP3", "OPUS", "VORBIS"}
OK_C = {".mp4", ".m4v", ".mov", ".webm", ".mkv"}

def webok(container, vc, ac):
    """Чи з'їсть це браузер напряму; інакше — тип лікування: remux чи transcode."""
    c = container.lower()
    if c not in [x.lstrip(".") for x in OK_C]:
        return {"direct": False, "fix": "remux" if vc in OK_V else "transcode"}
    if vc and vc not in OK_V:
        return {"direct": False, "fix": "transcode"}
    if ac and ac not in OK_A:
        return {"direct": False, "fix": "remux" if vc in OK_V else "transcode"}
    return {"direct": True, "fix": None}

def _file_entry(path, name, size, mtime, cfg, cache, budget, root):
    info = probe(path, cfg, cache, budget()) or {}
    ent = {
        "id": fid(path), "title": os.path.splitext(name)[0], "path": path, "size": size, "mtime": mtime,
        "container": os.path.splitext(name)[1].lstrip(".").upper(),
        "duration": info.get("duration"), "vcodec": info.get("vcodec"),
        "acodec": info.get("acodec"), "subs": _subs_for(path, cfg),
        "root": root,
    }
    ent["web_ok"] = webok(ent["container"], ent["vcodec"], ent["acodec"])
    m = RE_SE.search(name) or RE_X.search(name)
    ep = None
    if m:
        g = m.groups()
        ep = {"s": int(g[0]), "e": int(g[1])}
    else:
        m2 = RE_EP.search(name)
        if m2:
            ep = {"s": None, "e": int(m2.group(1))}
    ent["ep"] = ep
    return ent

def build(roots, cfg, cache, progress=None, labels=None):
    """roots: [(path, manual)]. E2 «папки+типи»: повертає (folders, files_by_id).
    folders — кожен каталог від кореня вниз (з підсумковими count);
    files — відео/зображення/аудіо, категорія суто за розширенням файлу."""
    vext = set(cfg.get("video_ext", []))
    iext = {e.lower() for e in cfg.get("image_ext", [])}
    aext = {e.lower() for e in cfg.get("audio_ext", [])}
    maxd = int(cfg.get("max_walk_depth", 4))
    folders, files = {}, {}
    budget_holder = [0]
    limit = int(cfg.get("probe_limit_per_scan", 250))
    def budget():
        left = limit - budget_holder[0]
        budget_holder[0] = min(budget_holder[0] + 1, limit)
        return left
    def node(path, parent, root):
        n = folders.get(path)
        if n is None:
            base = os.path.basename(path.rstrip("\\/"))
            # для кореня-диска (E:\) показуємо мітку тома замість «E:»
            shown = (labels or {}).get(path.lower().rstrip("\\/")) or base or path
            n = {"path": path, "name": shown, "parent": parent, "root": root,
                 "v": 0, "i": 0, "a": 0, "size": 0, "mtime": 0}
            folders[path] = n
        return n
    for root, manual in roots:
        node(root, None, root)
        min_size = 0 if manual else int(cfg.get("min_video_size_mb_discovered", 50)) * 1024 * 1024
        try:
            for dirpath, dirnames, filenames in os.walk(root):
                dirnames[:] = [d for d in dirnames if not _excl(d, cfg)]
                depth = dirpath[len(root):].count(os.sep)
                if depth >= maxd:
                    dirnames[:] = []
                cur = node(dirpath, (os.path.dirname(dirpath) if dirpath != root else None), root)
                for fn in filenames:
                    ext = os.path.splitext(fn)[1].lower()
                    kind = "v" if ext in vext else "i" if ext in iext else "a" if ext in aext else None
                    if kind is None:
                        continue
                    p = os.path.join(dirpath, fn)
                    try:
                        st = os.stat(p)
                    except OSError:
                        continue
                    if kind != "i" and st.st_size < min_size:
                        continue
                    ent = {"id": fid(p), "kind": kind, "name": fn, "title": os.path.splitext(fn)[0],
                           "path": p, "size": st.st_size, "mtime": st.st_mtime,
                           "dir": dirpath, "root": root}
                    cur[kind] += 1
                    cur["size"] += st.st_size
                    cur["mtime"] = max(cur["mtime"], st.st_mtime)
                    if kind == "v":
                        info = probe(p, cfg, cache, budget()) or {}
                        ent["container"] = ext.lstrip(".").upper()
                        ent["duration"] = info.get("duration")
                        ent["vcodec"] = info.get("vcodec")
                        ent["acodec"] = info.get("acodec")
                        ent["subs"] = _subs_for(p, cfg)
                        ent["web_ok"] = webok(ent["container"], ent["vcodec"], ent["acodec"])
                        m = RE_SE.search(fn) or RE_X.search(fn)
                        ent["ep"] = {"s": int(m.group(1)), "e": int(m.group(2))} if m else None
                    files[ent["id"]] = ent
                    if progress and len(files) % 250 == 0:
                        progress(f"index: {len(files)} files")
        except OSError:
            continue
    # підсумкові лічильники «всередині» (для карток папок)
    for n in sorted(folders.values(), key=lambda x: -len(x["path"])):
        if n["parent"] and n["parent"] in folders:
            pn = folders[n["parent"]]
            pn["v"] += n["v"]; pn["i"] += n["i"]; pn["a"] += n["a"]; pn["size"] += n["size"]
            pn["mtime"] = max(pn["mtime"], n["mtime"])
    return {"folders": list(folders.values())}, files
