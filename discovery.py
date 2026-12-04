"""discovery.py — знаходить медіапапки в локальній мережі (SPEC §4).

Шари: ARP+ping /24 -> net view шари -> обхід до max_scan_depth,
збіг назви папки з патернами = медіакорінь; папка з >=3 відео =suggested.
"""
import os, re, subprocess, threading
from concurrent.futures import ThreadPoolExecutor

def _run(cmd, timeout=15):
    try:
        p = subprocess.run(cmd, capture_output=True, timeout=timeout, shell=False)
        out = p.stdout.decode("mbcs", errors="replace") if p.stdout else ""
        return p.returncode, out
    except Exception:
        return 1, ""

def local_ips():
    _, out = _run(["ipconfig"])
    return {m for m in re.findall(r"\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b", out)
            if not m.startswith("127.")}

def arp_hosts():
    _, out = _run(["arp", "-a"])
    ips = set()
    for m in re.findall(r"(\d+\.\d+\.\d+\.\d+)\s+[0-9a-fA-F-]{12,17}", out):
        ips.add(m)
    return ips

def ping_sweep(subnet, timeout=254):
    hosts = set()
    def one(i):
        rc, _ = _run(["ping", "-n", "1", "-w", "200", f"{subnet}.{i}"], timeout=3)
        return f"{subnet}.{i}" if rc == 0 else None
    with ThreadPoolExecutor(max_workers=48) as ex:
        for r in ex.map(one, range(1, 255)):
            if r:
                hosts.add(r)
    return hosts

def discover_hosts(cfg):
    sub = cfg.get("network", {}).get("subnet", "")
    if not cfg.get("network", {}).get("enabled", True) or not sub:
        return set(), set()
    hosts = arp_hosts()
    hosts |= ping_sweep(sub)
    mine = local_ips()
    hosts = {h for h in hosts if h.startswith(sub + ".")
             and not h.endswith(".255") and not h.endswith(".0")}
    return hosts, mine

def local_shares():
    """map share_name -> local path з `net share` (для нормалізації власних UNC)."""
    rc, out = _run(["net", "share"])
    m = {}
    pending = None
    for line in out.splitlines():
        if not line.strip():
            continue
        tok = line.split()
        pth = next((t for t in tok if re.match(r"^[A-Za-z]:\\", t)), None)
        head = line[:1].strip()
        if pth and head:
            m[tok[0].lower()] = pth.rstrip("\\")
            pending = None
        elif pth and not head:
            if pending:
                m[pending] = pth.rstrip("\\")
            pending = None
        elif head and len(tok) == 1 and not tok[0].lower().endswith("$"):
            pending = tok[0].lower()
    return m

def discover(cfg, extra_roots=(), progress=None):
    """manual+extra корені; медіапапки на локальних дисках і в мережі."""
    def stage(txt):
        if progress:
            try:
                progress(txt)
            except Exception:
                pass
    manual = list(cfg.get("manual_roots", [])) + list(extra_roots)
    media, suggested, hosts_info = [], [], []
    dmax = int(cfg.get("max_scan_depth", 3))
    stage("system: local drives")
    for droot, dlabel in local_drives(cfg):
        stage(f"system: {droot} ({dlabel or 'no label'})")
        f, s = walk_root(droot, dlabel, cfg, dmax)
        media += f
        suggested += s
    hosts, mine = discover_hosts(cfg)
    hs = sorted(hosts)
    stage(f"network: {len(hs)} hosts")
    for i, host in enumerate(hs, 1):
        stage(f"network {i}/{len(hs)}: {host}")
        shs = shares_of(host)
        hosts_info.append({"host": host, "shares": shs, "online": bool(shs),
                           "self": host in mine})
        for sh in shs:
            try:
                f, s = walk_share(host, sh, cfg, dmax)
                media += f
                suggested += s
            except OSError:
                pass
    def norm(p):
        m = re.match(r"^\\\\(\d+\.\d+\.\d+\.\d+)\\([^\\]+)\\?(.*)$", p)
        if m and m.group(1) in mine:
            loc = local_shares().get(m.group(2).lower())
            if loc:
                rest = m.group(3)
                return f"{loc}\\{rest}" if rest else loc
        return p
    media = [norm(p) for p in media]
    suggested = [norm(p) for p in suggested]
    mset = {x.lower().rstrip("\\") for x in manual}
    media = [p for p in media if p.lower().rstrip("\\") not in mset]
    def dedupe(seq):
        seen, out = set(), []
        for x in seq:
            k = x.lower().rstrip("\\")
            if k not in seen:
                seen.add(k)
                out.append(x)
        return out
    return dedupe(manual), dedupe(media), dedupe(suggested), hosts_info

def shares_of(host):
    rc, out = _run(["net", "view", f"\\\\{host}"], timeout=20)
    if rc != 0:
        return []
    shares = []
    for line in out.splitlines():
        m = re.match(r"^(\S+)\s+Disk", line.strip())
        if m and not m.group(1).endswith("$"):
            shares.append(m.group(1))
    return shares

def _is_excluded(name, cfg):
    n = name.lower()
    return n in [e.lower() for e in cfg.get("exclude_dirs", [])] or n.startswith(".")

def _match_pattern(name, cfg):
    n = name.lower().strip()
    toks = re.split(r"[\s_+\-.]+", n)
    for p in cfg.get("media_folder_patterns", []):
        if n == p or p in toks:
            return True
    return False

def _count_videos(path, exts):
    try:
        return sum(1 for f in os.listdir(path)
                   if os.path.splitext(f)[1].lower() in exts and os.path.isfile(os.path.join(path, f)))
    except OSError:
        return 0

def walk_root(root, rname, cfg, max_depth):
    r"""Повертає (media_roots, suggested) під root. root — \\host\share або
    локальний диск X:\\; rname — ім'я шари чи мітка тома (для патерну на глибині 0)."""
    exts = set(cfg.get("video_ext", []))
    found, suggested = [], []
    stack = [(root, 0)]
    while stack:
        path, depth = stack.pop()
        try:
            entries = list(os.scandir(path))
        except OSError:
            continue
        dirs = [e for e in entries if e.is_dir() and not _is_excluded(e.name, cfg)]
        nvid = _count_videos(path, exts)
        if depth == 0 and _match_pattern(rname, cfg):
            found.append(root)
            continue
        if depth > 0 and _match_pattern(os.path.basename(path), cfg):
            found.append(path)
            continue
        if nvid >= 3 and depth > 0:
            suggested.append(path)
        if depth < max_depth:
            for d in dirs:
                stack.append((d.path, depth + 1))
    return found, suggested

def walk_share(host, share, cfg, max_depth):
    return walk_root(f"\\\\{host}\\{share}", share, cfg, max_depth)

def local_drives(cfg=None):
    """[(root, label)] — локальні фіксовані/знімні диски сервера, крім системного.
    Мережеві (w:\\) і CD пропускаємо: перші й так видно через шари, другі — не медіа.
    cfg.exclude_local_drive_labels — ярлики-стопери (напр. «google» для монтованого
    Google Drive: його вміст уже індексується через локальні шляхи, а ffprobe по
    хмарних плейсхолдерах качав би файли з інтернету)."""
    out = []
    if os.name != "nt":
        return out
    stop = [s.lower() for s in (cfg or {}).get("exclude_local_drive_labels", [])]
    try:
        import ctypes
        k32 = ctypes.windll.kernel32
        mask = k32.GetLogicalDrives()
        sysdrv = (os.environ.get("SystemDrive", "C:") + "\\").upper()
        for i in range(26):
            if not (mask & (1 << i)):
                continue
            root = chr(ord("A") + i) + ":\\"
            if root.upper() == sysdrv:
                continue
            try:
                if k32.GetDriveTypeW(ctypes.c_wchar_p(root)) not in (2, 3):
                    continue
                buf = ctypes.create_unicode_buffer(262)
                ok = k32.GetVolumeInformationW(ctypes.c_wchar_p(root), buf, 261,
                                               None, None, None, None, 0)
                label = (buf.value or "") if ok else ""
                if any(s in label.lower() for s in stop):
                    continue
                out.append((root, label))
            except Exception:
                continue
    except Exception:
        pass
    return out
