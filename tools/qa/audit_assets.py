import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[2]
models_dir = ROOT / "public" / "assets" / "models"
glb_files = sorted(p.name for p in models_dir.glob("*.glb"))
print(f"Actual GLB files ({len(glb_files)})")

blend_files = sorted(p.name for p in (ROOT / "assets" / "source" / "blender").glob("*.blend"))
print(f"Actual .blend files ({len(blend_files)}): {blend_files}")

loader_ts = (ROOT / "src" / "game" / "rendering" / "AssetLoader.ts").read_text(encoding="utf-8")
block = loader_ts.split("export type ModelKey")[1].split(";")[0]
keys = re.findall(r"[a-z][a-z0-9_]+", block)
missing_glbs = [f"{k}.glb" for k in keys if f"{k}.glb" not in glb_files]
extra_glbs = [g for g in glb_files if g.replace(".glb", "") not in keys]
print("Missing GLBs for ModelKey:", missing_glbs)
print("Unreferenced GLBs:", extra_glbs)

manifest = json.loads((ROOT / "assets" / "manifests" / "asset-manifest.json").read_text(encoding="utf-8"))
manifest_exports = [pathlib.Path(x).name for x in manifest["models"]["exports"]]
missing_in_manifest = [g for g in glb_files if g not in manifest_exports]
print("Missing in asset-manifest.json:", missing_in_manifest)

bad_paths = []
for p in (ROOT / "src").rglob("*"):
    if p.is_file():
        txt = p.read_text(encoding="utf-8", errors="ignore")
        if "C:\\" in txt or "T:\\" in txt or "tejar" in txt:
            bad_paths.append(str(p))
print("User-specific paths in src/:", bad_paths)
