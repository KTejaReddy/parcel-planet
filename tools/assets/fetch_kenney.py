import http.cookiejar
import json
import pathlib
import re
import urllib.request
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "assets" / "external" / "raw" / "kenney"
RAW_DIR.mkdir(parents=True, exist_ok=True)

PAGES = [
    ("city-kit-roads", "https://kenney.nl/assets/city-kit-roads"),
    ("city-kit-commercial", "https://kenney.nl/assets/city-kit-commercial"),
    ("city-kit-suburban", "https://kenney.nl/assets/city-kit-suburban"),
    ("city-kit-industrial", "https://kenney.nl/assets/city-kit-industrial"),
    ("car-kit", "https://kenney.nl/assets/car-kit"),
    ("train-kit", "https://kenney.nl/assets/train-kit"),
    ("nature-kit", "https://kenney.nl/assets/nature-kit"),
    ("watercraft-kit", "https://kenney.nl/assets/watercraft-kit"),
]

cj = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
opener.addheaders = [("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")]


def download_pack(slug: str, page_url: str) -> bool:
    pack_dir = RAW_DIR / slug
    zip_path = RAW_DIR / f"{slug}.zip"
    if pack_dir.exists() and any(pack_dir.rglob("*.glb")):
        print(f"[SKIP] {slug}: already extracted")
        return True

    print(f"[FETCH] {slug} -> {page_url}")
    try:
        html = opener.open(page_url, timeout=20).read().decode("utf-8", "ignore")
    except Exception as e:
        print(f"  [ERR] page fetch failed: {e}")
        return False

    m = re.search(r"data-download-id=['\"]([a-f0-9]+)['\"]", html)
    if not m:
        print("  [ERR] data-download-id not found")
        return False

    dl_id = m.group(1)
    link_api = f"https://kenney.nl/download-link/{dl_id}"
    req = urllib.request.Request(
        link_api,
        headers={
            "Referer": page_url,
            "Accept": "application/json",
        },
    )
    try:
        data = json.loads(opener.open(req, timeout=20).read().decode("utf-8"))
        dl_url = data.get("url")
    except Exception as e:
        print(f"  [ERR] download-link API failed: {e}")
        return False

    if not dl_url:
        print(f"  [ERR] no url in response: {data}")
        return False

    print(f"  [DL] {dl_url}")
    try:
        with opener.open(dl_url, timeout=60) as resp, open(zip_path, "wb") as f:
            while True:
                chunk = resp.read(65536)
                if not chunk:
                    break
                f.write(chunk)
    except Exception as e:
        print(f"  [ERR] zip download failed: {e}")
        return False

    pack_dir.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(pack_dir)

    glbs = list(pack_dir.rglob("*.glb"))
    fbxs = list(pack_dir.rglob("*.fbx"))
    objs = list(pack_dir.rglob("*.obj"))
    lic = list(pack_dir.rglob("*License*"))
    print(f"  [OK] {slug}: {len(glbs)} glb, {len(fbxs)} fbx, {len(objs)} obj, license={[p.name for p in lic]}")
    return True


if __name__ == "__main__":
    ok = 0
    for slug, url in PAGES:
        if download_pack(slug, url):
            ok += 1
    print(f"Done: {ok}/{len(PAGES)} packs ready in {RAW_DIR}")
