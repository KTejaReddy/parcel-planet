import pathlib
import fitz

ROOT = pathlib.Path(__file__).resolve().parents[2]
pdf = fitz.open(ROOT / "PARCEL_PLANET_Game_Showcase_and_Documentation.pdf")
print("PDF_PAGE_COUNT:", len(pdf))

out = ROOT / "PARCEL_PLANET_Documentation_Assets"
out.mkdir(exist_ok=True)
for idx in range(len(pdf)):
    txt_len = len(pdf[idx].get_text().strip())
    print(f"Page {idx + 1}: {txt_len} chars")
    pix = pdf[idx].get_pixmap(dpi=100)
    p = out / f"page_{idx + 1:02d}.png"
    pix.save(str(p))

