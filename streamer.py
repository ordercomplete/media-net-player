"""streamer.py — HTTP Range-дача файлу (SPEC §1: потоковий принцип через 206 Partial Content)."""
import os, re, mimetypes

TYPES = {
    ".mkv": "video/x-matroska", ".mp4": "video/mp4", ".mov": "video/quicktime",
    ".webm": "video/webm", ".avi": "video/x-msvideo", ".ts": "video/mp2t",
    ".m2ts": "video/mp2t", ".wmv": "video/x-ms-wmv", ".flv": "video/x-flv",
    ".m4v": "video/mp4", ".mpg": "video/mpeg", ".mpeg": "video/mpeg",
    ".srt": "text/plain", ".vtt": "text/vtt",
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif",
    ".webp": "image/webp", ".bmp": "image/bmp", ".tif": "image/tiff", ".tiff": "image/tiff",
    ".mp3": "audio/mpeg", ".wav": "audio/wav", ".flac": "audio/flac", ".m4a": "audio/mp4",
    ".aac": "audio/aac", ".ogg": "audio/ogg", ".opus": "audio/ogg", ".wma": "audio/x-ms-wma",
}

def serve_file(h, path, ctype=None, download=False, cache=None):
    try:
        size = os.path.getsize(path)
    except OSError:
        h.send_error(404)
        return
    ctype = ctype or TYPES.get(os.path.splitext(path)[1].lower()) or "application/octet-stream"
    rng = h.headers.get("Range")
    start, end = 0, size - 1
    status = 200
    if rng:
        m = re.match(r"bytes=(\d*)-(\d*)", rng)
        if not m:
            h.send_error(416)
            return
        a, b = m.group(1), m.group(2)
        if a:
            start = int(a)
            end = int(b) if b else size - 1
        elif b:
            start = max(0, size - int(b))
        if start >= size or end >= size or start > end:
            h.send_response(416)
            h.send_header("Content-Range", f"bytes */{size}")
            h.end_headers()
            return
        status = 206
    h.send_response(status)
    h.send_header("Content-Type", ctype)
    h.send_header("Content-Length", str(end - start + 1))
    h.send_header("Accept-Ranges", "bytes")
    if cache:
        h.send_header("Cache-Control", cache)
    h.send_header("Last-Modified", h.date_time_string(int(os.path.getmtime(path))))
    if status == 206:
        h.send_header("Content-Range", f"bytes {start}-{end}/{size}")
    if download:
        h.send_header("Content-Disposition", f'attachment; filename="{os.path.basename(path)}"')
    h.end_headers()
    if h.command == "HEAD":
        return
    try:
        with open(path, "rb") as f:
            f.seek(start)
            remaining = end - start + 1
            while remaining > 0:
                chunk = f.read(min(256 * 1024, remaining))
                if not chunk:
                    break
                try:
                    h.wfile.write(chunk)
                except (BrokenPipeError, ConnectionError):
                    break
                remaining -= len(chunk)
    except OSError:
        pass

def srt_to_vtt(path):
    with open(path, "rb") as f:
        raw = f.read()
    for enc in ("utf-8-sig", "utf-8", "cp1251", "cp1252"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        text = raw.decode("utf-8", "replace")
    text = re.sub(r"(\d{2}:\d{2}:\d{2}),(\d{3})", r"\1.\2", text)
    if not text.lstrip().startswith("WEBVTT"):
        text = "WEBVTT\n\n" + text.lstrip("\ufeff\n")
    return text.encode("utf-8")
