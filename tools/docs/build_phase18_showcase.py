"""
Generates PARCEL_PLANET_Visual_Overhaul_Showcase.docx (A4, image-rich Phase 18 showcase)
and exports PARCEL_PLANET_Visual_Overhaul_Showcase.pdf via Microsoft Word COM.
"""

import pathlib
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Cm, Inches, Mm, Pt, RGBColor
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = ROOT / "PARCEL_PLANET_Visual_Overhaul_Screenshots"
ASSETS = ROOT / "PARCEL_PLANET_Visual_Overhaul_Assets"
DOCX_OUT = ROOT / "PARCEL_PLANET_Visual_Overhaul_Showcase.docx"

# Brand Palette
NAVY = RGBColor(15, 23, 42)        # #0F172A
SLATE = RGBColor(51, 65, 85)       # #334155
MUTED = RGBColor(100, 116, 139)    # #64748B
AMBER = RGBColor(217, 119, 6)      # #D97706
CYAN = RGBColor(2, 132, 199)       # #0284C7
WHITE = RGBColor(255, 255, 255)

HEX_NAVY = "0F172A"
HEX_ALT_ROW = "F8FAFC"
HEX_BORDER = "CBD5E1"
HEX_CALLOUT_BG = "F1F5F9"
HEX_AMBER = "F59E0B"


def set_cell_shading(cell, hex_color: str):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_cell_margins(cell, top=80, bottom=80, left=120, right=120):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for side, val in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def set_row_cant_split(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:cantSplit"))


def set_row_header(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:tblHeader"))


def set_table_borders(table, color=HEX_BORDER):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="4" w:space="0" w:color="{color}"/>'
        f'<w:bottom w:val="single" w:sz="6" w:space="0" w:color="{HEX_NAVY}"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="{color}"/>'
        f'<w:left w:val="none"/><w:right w:val="none"/><w:insideV w:val="none"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)


def add_page_number_footer(section):
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r1 = p.add_run("PARCEL PLANET  |  Phase 18 Visual Overhaul Showcase    •    Page ")
    r1.font.name = "Segoe UI"
    r1.font.size = Pt(8.5)
    r1.font.color.rgb = MUTED

    fld = parse_xml(r'<w:fldSimple %s w:instr="PAGE"/>' % nsdecls("w"))
    p._p.append(fld)


def add_chapter_heading(doc: Document, num: str, title: str, subtitle: str = ""):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True

    r_num = p.add_run(f"{num}  ")
    r_num.font.name = "Segoe UI"
    r_num.font.size = Pt(16)
    r_num.font.bold = True
    r_num.font.color.rgb = AMBER

    r_tit = p.add_run(title)
    r_tit.font.name = "Segoe UI"
    r_tit.font.size = Pt(16)
    r_tit.font.bold = True
    r_tit.font.color.rgb = NAVY

    # Bottom accent border under heading
    pBdr = parse_xml(
        f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="10" w:space="4" w:color="{HEX_AMBER}"/></w:pBdr>'
    )
    p._p.get_or_add_pPr().append(pBdr)

    if subtitle:
        sp = doc.add_paragraph()
        sp.paragraph_format.space_before = Pt(2)
        sp.paragraph_format.space_after = Pt(6)
        sp.paragraph_format.keep_with_next = True
        sr = sp.add_run(subtitle)
        sr.font.name = "Segoe UI"
        sr.font.size = Pt(9.5)
        sr.font.italic = True
        sr.font.color.rgb = CYAN


def add_body(doc: Document, text: str, space_after: float = 6.0):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.15
    r = p.add_run(text)
    r.font.name = "Segoe UI"
    r.font.size = Pt(10)
    r.font.color.rgb = SLATE
    return p


def add_callout(doc: Document, title: str, body: str):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    tbl.columns[0].width = Mm(180)
    cell = tbl.cell(0, 0)
    cell.width = Mm(180)
    set_cell_shading(cell, HEX_CALLOUT_BG)
    set_cell_margins(cell, top=100, bottom=100, left=160, right=140)
    tcPr = cell._tc.get_or_add_tcPr()
    tcPr.append(
        parse_xml(
            f'<w:tcBorders {nsdecls("w")}><w:left w:val="single" w:sz="24" w:space="0" w:color="{HEX_AMBER}"/></w:tcBorders>'
        )
    )
    set_row_cant_split(tbl.rows[0])

    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(2)
    rt = p.add_run(title + "\n")
    rt.font.name = "Segoe UI"
    rt.font.size = Pt(10)
    rt.font.bold = True
    rt.font.color.rgb = NAVY

    rb = p.add_run(body)
    rb.font.name = "Segoe UI"
    rb.font.size = Pt(9.5)
    rb.font.color.rgb = SLATE

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.space_after = Pt(4)


def add_figure(doc: Document, img_path: pathlib.Path, caption: str, width_mm: float = 178.0):
    assert img_path.exists(), f"Missing image: {img_path}"
    with Image.open(img_path) as im:
        w, h = im.size
    height_mm = width_mm * (h / w)

    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(4)
    p_img.paragraph_format.space_after = Pt(2)
    p_img.paragraph_format.keep_with_next = True
    run = p_img.add_run()
    run.add_picture(str(img_path), width=Mm(width_mm), height=Mm(height_mm))

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(0)
    p_cap.paragraph_format.space_after = Pt(7)
    rc = p_cap.add_run(caption)
    rc.font.name = "Segoe UI"
    rc.font.size = Pt(8.5)
    rc.font.italic = True
    rc.font.color.rgb = MUTED


def add_two_up_figures(
    doc: Document,
    left_path: pathlib.Path,
    left_cap: str,
    right_path: pathlib.Path,
    right_cap: str,
    col_mm: float = 87.5,
):
    tbl = doc.add_table(rows=2, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    for r in tbl.rows:
        set_row_cant_split(r)

    for c_idx, (img_path, cap) in enumerate([(left_path, left_cap), (right_path, right_cap)]):
        assert img_path.exists(), f"Missing image: {img_path}"
        with Image.open(img_path) as im:
            w, h = im.size
        h_mm = col_mm * (h / w)

        c_img = tbl.cell(0, c_idx)
        c_img.width = Mm(col_mm + 2.5)
        set_cell_margins(c_img, top=20, bottom=20, left=30, right=30)
        p = c_img.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.add_run().add_picture(str(img_path), width=Mm(col_mm), height=Mm(h_mm))

        c_cap = tbl.cell(1, c_idx)
        c_cap.width = Mm(col_mm + 2.5)
        set_cell_margins(c_cap, top=20, bottom=60, left=40, right=40)
        pc = c_cap.paragraphs[0]
        pc.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pc.paragraph_format.space_before = Pt(0)
        pc.paragraph_format.space_after = Pt(0)
        rc = pc.add_run(cap)
        rc.font.name = "Segoe UI"
        rc.font.size = Pt(8.0)
        rc.font.italic = True
        rc.font.color.rgb = MUTED


def add_styled_table(doc: Document, headers: list[str], rows: list[list[str]], col_widths_mm: list[float], font_pt: float = 8.5):
    tbl = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borders(tbl)

    # Header row
    hdr_row = tbl.rows[0]
    set_row_header(hdr_row)
    set_row_cant_split(hdr_row)
    for j, h_text in enumerate(headers):
        cell = hdr_row.cells[j]
        cell.width = Mm(col_widths_mm[j])
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_shading(cell, HEX_NAVY)
        set_cell_margins(cell, top=70, bottom=70, left=90, right=90)
        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(h_text)
        r.font.name = "Segoe UI"
        r.font.size = Pt(font_pt)
        r.font.bold = True
        r.font.color.rgb = WHITE

    for i, row_vals in enumerate(rows):
        row = tbl.rows[i + 1]
        set_row_cant_split(row)
        for j, val in enumerate(row_vals):
            cell = row.cells[j]
            cell.width = Mm(col_widths_mm[j])
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            if i % 2 == 1:
                set_cell_shading(cell, HEX_ALT_ROW)
            set_cell_margins(cell, top=55, bottom=55, left=90, right=90)
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(val)
            r.font.name = "Segoe UI"
            r.font.size = Pt(font_pt)
            r.font.bold = (j == 0)
            r.font.color.rgb = NAVY if j == 0 else SLATE

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(4)


def build_document():
    doc = Document()

    # Configure A4 Page Setup (210 x 297 mm, 15 mm margins -> 180 mm printable width)
    sec = doc.sections[0]
    sec.page_width = Mm(210)
    sec.page_height = Mm(297)
    sec.top_margin = Mm(15)
    sec.bottom_margin = Mm(15)
    sec.left_margin = Mm(15)
    sec.right_margin = Mm(15)
    sec.different_first_page_header_footer = True
    add_page_number_footer(sec)

    # =========================================================================
    # 1. COVER PAGE
    # =========================================================================
    p_badge = doc.add_paragraph()
    p_badge.paragraph_format.space_before = Pt(6)
    p_badge.paragraph_format.space_after = Pt(4)
    rb = p_badge.add_run("PHASE 18 VISUAL OVERHAUL  •  OFFICIAL 3D SHOWCASE")
    rb.font.name = "Segoe UI"
    rb.font.size = Pt(10)
    rb.font.bold = True
    rb.font.color.rgb = AMBER

    p_title = doc.add_paragraph()
    p_title.paragraph_format.space_before = Pt(0)
    p_title.paragraph_format.space_after = Pt(4)
    rt = p_title.add_run("PARCEL PLANET")
    rt.font.name = "Segoe UI"
    rt.font.size = Pt(34)
    rt.font.bold = True
    rt.font.color.rgb = NAVY

    p_sub = doc.add_paragraph()
    p_sub.paragraph_format.space_before = Pt(0)
    p_sub.paragraph_format.space_after = Pt(12)
    rs = p_sub.add_run("The Living Miniature Earth — Open-Source 3D Asset Integration & World Overhaul")
    rs.font.name = "Segoe UI"
    rs.font.size = Pt(14)
    rs.font.color.rgb = CYAN

    add_figure(
        doc,
        SHOTS / "01_planet_asia_europe.png",
        "PARCEL PLANET v1.0.0 (Post-Phase 18) — Live 3D miniature Earth with global air, sea, rail, and road logistics corridors.",
        width_mm=178.0,
    )

    add_callout(
        doc,
        "What Changed in Phase 18",
        "Eight CC0 1.0 open-source 3D asset packs from Kenney (kenney.nl) were downloaded, normalized in Blender 5.1.2, "
        "and integrated across Planet, Country, and City Views. Primitive city blocks and flat line grids were replaced by "
        "real architectural buildings, modular 3D roads and intersections, terrain-hugging 3D highways and railways, and "
        "multi-part animated fleet vehicles—while preserving 52–60 FPS hardware WebGL performance.",
    )

    add_styled_table(
        doc,
        ["Release", "3D Runtime Assets", "Source .blend Projects", "Geodata Scope", "Verified QA"],
        [["v1.0.0 + Phase 18", "46 optimized .glb files", "9 Blender 5.1.2 scenes", "242 countries, 450 cities", "18/18 Vitest • 6/6 E2E"]],
        [34, 36, 38, 38, 34],
        font_pt=8.5,
    )

    doc.add_page_break()

    # =========================================================================
    # 2. INTRODUCTION – UPDATED GAME VISION
    # =========================================================================
    add_chapter_heading(doc, "02", "Introduction — Updated Game Vision", "From procedural primitives to a handcrafted miniature logistics world")
    add_body(
        doc,
        "PARCEL PLANET is a browser-based 3D idle logistics tycoon running on a geographically accurate, low-poly diorama Earth. "
        "Players build depots, warehouses, rail terminals, airports, and seaports across real cities, connect them with multi-modal "
        "routes, and manage fleets ranging from delivery motorcycles and EV vans to freight trains, cargo aircraft, and container ships."
    )
    add_body(
        doc,
        "Phase 18 transforms the visual fidelity of every camera tier without altering the underlying simulation, save format, or "
        "geographical accuracy. Every building, road tile, roundabout, bridge, tree grove, and vehicle shown in this showcase was "
        "captured directly from the live production build at 1920×1080 on hardware-accelerated Chromium ANGLE D3D11."
    )
    add_two_up_figures(
        doc,
        SHOTS / "03_country_india.png",
        "Country View: India with 3D terrain, Himalayas, and active routes.",
        SHOTS / "07_city_london.png",
        "City View: London with modular 3D roads, Thames bridges, and skyline.",
    )

    doc.add_page_break()

    # =========================================================================
    # 3. GLOBAL EARTH – PLANET VIEW
    # =========================================================================
    add_chapter_heading(doc, "03", "Global Earth — Planet View", "Spherical Natural Earth 1:50m continents, oceans, and global trade")
    add_body(
        doc,
        "At Planet View, all 242 countries and territories across all seven continents sit on a faceted low-poly globe with "
        "extruded coastal cliffs, biome-tinted terrain, 19 elevation peaks, 13 major river systems, and batched country borders. "
        "Great-circle air, sea, rail, and road routes link hubs across Europe, Asia, the Americas, Africa, and Oceania."
    )
    add_two_up_figures(
        doc,
        SHOTS / "02_planet_americas.png",
        "Americas & Atlantic: Transatlantic and North–South American corridors.",
        SHOTS / "17_planet_asia_pacific.png",
        "Asia–Pacific: Maritime and air freight linking Mumbai, Singapore, Tokyo, and Sydney.",
    )
    add_figure(
        doc,
        SHOTS / "01_planet_asia_europe.png",
        "Eurasia & Indian Ocean: Multi-modal hub network spanning London, Delhi, Mumbai, and Singapore.",
        width_mm=166.0,
    )

    doc.add_page_break()

    # =========================================================================
    # 4. COUNTRY ENVIRONMENTS – GEOGRAPHIC LANDSCAPES
    # =========================================================================
    add_chapter_heading(doc, "04", "Country Environments — Geographic Landscapes", "Physical 3D highway & railway corridors, forests, and regional towns")
    add_body(
        doc,
        "Zooming into any nation activates CountryDetailLayer.ts: regional cities are linked by terrain-hugging 3D asphalt "
        "highways with amber centerlines and parallel railway ballast tracks. Biome-matched groves of Kenney oak, pine, and "
        "palm trees cluster across playable terrain alongside mini-settlements and transit beacons."
    )
    add_figure(
        doc,
        SHOTS / "03_country_india.png",
        "India Country View: Himalayan relief, forest groves, regional highways, and active rail/road/sea corridors.",
        width_mm=174.0,
    )
    add_two_up_figures(
        doc,
        SHOTS / "04_country_uk.png",
        "United Kingdom: Coastal cliffs, British Isles topography, and hub links.",
        SHOTS / "05_country_usa.png",
        "United States: Coast-to-coast logistics network across North America.",
    )

    doc.add_page_break()

    # =========================================================================
    # 5. CITY ENVIRONMENTS – MUMBAI, LONDON, DELHI & HYDERABAD
    # =========================================================================
    add_chapter_heading(doc, "05", "City Environments — Miniature Urban Dioramas", "Distinct city layouts anchored to real latitude, longitude, and coastlines")
    add_body(
        doc,
        "City View renders each metropolis on a local East-North-Up tangent frame anchored to Earth's terrain radius. "
        "Major cities feature distinct urban geography—from Mumbai's coastal peninsula and London's River Thames bridges "
        "to Delhi's arterial roundabout core and Hyderabad's Hussain Sagar Lake."
    )
    add_two_up_figures(
        doc,
        SHOTS / "06_city_mumbai.png",
        "Mumbai: Coastal peninsula, skyscraper corridor, palm parks, and industrial port.",
        SHOTS / "07_city_london.png",
        "London: River Thames crossings, central roundabout, and suburban rings.",
    )
    add_two_up_figures(
        doc,
        SHOTS / "08_city_delhi.png",
        "Delhi: Octagonal urban footprint, central roundabout, and high-rise commercial core.",
        SHOTS / "09_city_hyderabad.png",
        "Hyderabad: Hussain Sagar Lake waterfront, tech skyline, and container yards.",
    )

    doc.add_page_break()

    # =========================================================================
    # 6. ROAD INFRASTRUCTURE – ACTUAL ROADS, JUNCTIONS & HIGHWAYS
    # =========================================================================
    add_chapter_heading(doc, "06", "Road Infrastructure — Modular 3D Streets & Bridges", "Real asphalt tiles, crosswalks, roundabouts, and 3D bridges")
    add_body(
        doc,
        "Flat line outlines and bare rectangles were completely replaced in Phase 18 with normalized 1×1 modular road tiles "
        "from Kenney's City Kit Roads: straight asphalt avenues (road_straight), four-way crosswalk intersections (road_crossroad), "
        "central roundabouts (road_roundabout), curved bends (road_bend), curved streetlights (city_streetlight), and 3D river "
        "bridges (city_bridge). Every city block connects cleanly without gaps or Z-fighting."
    )
    add_figure(
        doc,
        ASSETS / "01_city_roads_architecture_detail.png",
        "Close-up comparison of London (left) and Delhi (right) showing aligned crosswalks, roundabouts, Thames bridges, and streetlights.",
        width_mm=178.0,
    )
    add_figure(
        doc,
        SHOTS / "18_city_tokyo.png",
        "Tokyo City View: Dense East Asian metropolis with modular 3D streets, skyscrapers, and suburban districts.",
        width_mm=164.0,
    )

    doc.add_page_break()

    # =========================================================================
    # 7. BUILDINGS & ARCHITECTURE
    # =========================================================================
    add_chapter_heading(doc, "07", "Buildings & Architecture — Zoning & Skyline Variety", "14 architectural building styles across commercial, suburban, and industrial zones")
    add_body(
        doc,
        "Downtown cores feature multi-tier glass skyscrapers (building_office, building_skyscraper_b, building_skyscraper_d, "
        "building_commercial) and corner shops; outer neighborhoods blend four suburban home designs (building_house, "
        "building_house_modern, building_suburban_b, building_suburban_c) directly into the surrounding terrain; industrial "
        "districts host factories, small warehouses, and shipping containers."
    )
    add_figure(
        doc,
        ASSETS / "03_blender_kenney_buildings_sheet.png",
        "Blender 5.1.2 source scene (kenney_buildings.blend) showing normalized suburban homes, apartments, and skyscrapers.",
        width_mm=172.0,
    )
    add_callout(
        doc,
        "Instanced Rendering Budget",
        "All city buildings, modular road tiles, streetlights, and trees are grouped by ModelKey and rendered via "
        "THREE.InstancedMesh, keeping full 3D City View at 106 draw calls and 52 FPS on Balanced hardware WebGL.",
    )

    doc.add_page_break()

    # =========================================================================
    # 8. TRANSPORTATION FLEET – ALL VEHICLE CATEGORIES
    # =========================================================================
    add_chapter_heading(doc, "08", "Transportation Fleet — Multi-Modal Vehicles", "8 vehicle classes operating across road, rail, sea, air, and drone corridors")
    add_body(
        doc,
        "Phase 18 integrates Kenney Car Kit, Train Kit, and Watercraft Kit models alongside custom Blender air/drone/bike "
        "models. Ground vehicles preserve separate wheel_* child meshes in GLB exports so NetworkRenderer.ts rotates wheels "
        "in real time as vehicles traverse routes, while CityGenerator.ts drives instanced delivery vans along city streets."
    )
    add_figure(
        doc,
        ASSETS / "04_blender_kenney_vehicles_sheet.png",
        "Blender 5.1.2 normalized fleet lineup (kenney_vehicles.blend): Delivery Van, EV Van, Cargo Truck, Diesel Train, and Cargo Ship.",
        width_mm=142.0,
    )
    add_two_up_figures(
        doc,
        SHOTS / "11_fleet_air_sea_corridors.png",
        "Live Air, Sea & Rail Fleet: Cargo aircraft, container ships, and trains en route.",
        ASSETS / "02_fleet_corridors_detail.png",
        "Zoomed corridor detail: Active freight trains, ships, trucks, and planes.",
        col_mm=78.0,
    )
    add_styled_table(
        doc,
        ["Vehicle Class", "ModelKey", "Source Pack / Origin", "Mode", "Key Visual Feature"],
        [
            ["Motorcycle", "vehicle_motorcycle", "Blender 5.1 Original (MIT)", "Road", "Compact high-speed courier bike"],
            ["Delivery Van", "vehicle_van", "Kenney Car Kit — delivery (CC0)", "Road", "Box van + 4 animated wheels"],
            ["Electric Van", "vehicle_ev_van", "Kenney Car Kit — van EV-tinted (CC0)", "Road", "Cyan EV trim + 4 animated wheels"],
            ["Cargo Truck", "vehicle_truck", "Kenney Car Kit — truck (CC0)", "Road", "Heavy flatbed hauler + 4 wheels"],
            ["Freight Train", "vehicle_train", "Kenney Train Kit — train-diesel-a (CC0)", "Rail", "Diesel locomotive + bogie wheels"],
            ["Cargo Aircraft", "vehicle_aircraft", "Blender 5.1 Original (MIT)", "Air", "Twin-engine widebody freighter"],
            ["Container Ship", "vehicle_ship", "Kenney Watercraft Kit — ship-cargo-a (CC0)", "Sea", "Ocean hull loaded with containers"],
            ["Delivery Drone", "vehicle_drone", "Blender 5.1 Original (MIT)", "Drone", "Quad-rotor autonomous parcel lifter"],
        ],
        [30, 34, 48, 16, 52],
        font_pt=7.5,
    )

    doc.add_page_break()

    # =========================================================================
    # 9. LOGISTICS INFRASTRUCTURE – WAREHOUSES, AIRPORTS & SEAPORTS
    # =========================================================================
    add_chapter_heading(doc, "09", "Logistics Infrastructure — 8 Facility Tiers", "From starter local depots to coastal seaports and mega hubs")
    add_body(
        doc,
        "Every logistics network begins with a Local Depot and scales into Regional Warehouses, Sorting Centres, Distribution "
        "Hubs, Rail Terminals, Airport Cargo Terminals, Seaport Terminals (coastal-validated), and Mega Logistics Centres. "
        "Industrial facility models from Kenney's City Kit Industrial anchor each node with distinct silhouettes."
    )
    add_figure(
        doc,
        SHOTS / "13_infra_build_panel.png",
        "Build Panel & Global Network: 13 active facilities across 7 countries with upgrade controls and coastal port indicators.",
        width_mm=174.0,
    )
    add_styled_table(
        doc,
        ["Facility", "ModelKey", "Cost", "Supported Modes", "Role in Network"],
        [
            ["Local Depot", "facility_local_depot", "$450", "Road, Drone", "Entry-level city pickup & dispatch"],
            ["Regional Warehouse", "facility_regional_warehouse", "$1,400", "Road, Rail, Drone", "Expanded regional parcel storage"],
            ["Sorting Centre", "facility_sorting_centre", "$2,200", "Road, Rail, Drone", "High-speed automated parcel sorting"],
            ["Distribution Hub", "facility_distribution_hub", "$3,600", "Road, Rail, Air, Drone", "Multi-city trunk transfer hub"],
            ["Rail Terminal", "facility_rail_terminal", "$3,200", "Road, Rail", "Inter-city freight rail siding"],
            ["Airport Cargo Terminal", "facility_airport_terminal", "$6,800", "Road, Air, Drone", "Long-haul intercontinental airfreight"],
            ["Seaport Terminal", "facility_seaport_terminal", "$5,800", "Road, Rail, Sea", "Coastal container ship gateway"],
            ["Mega Logistics Centre", "facility_mega_centre", "$16,000", "All 5 Modes", "Endgame global intermodal anchor"],
        ],
        [38, 42, 18, 34, 48],
        font_pt=8.0,
    )

    doc.add_page_break()

    # =========================================================================
    # 10. LIVING WORLD – CITY GROWTH & GEOGRAPHICAL INTEGRATION
    # =========================================================================
    add_chapter_heading(doc, "10", "Living World — City Growth & Geographical Anchoring", "Cities expand vertically and economically as deliveries accumulate")
    add_body(
        doc,
        "As players complete deliveries into a city, its City Growth Tier increases, expanding downtown skyscraper heights, "
        "spawning denser local street delivery van traffic, and unlocking higher parcel demand. Because every city is checked "
        "against Natural Earth country polygons (findCountryAtLatLon), coastal cities like Mumbai and Tokyo hug their real "
        "shorelines instead of spilling into the ocean."
    )
    add_two_up_figures(
        doc,
        SHOTS / "10_city_growth_closeup.png",
        "Hyderabad Tier 2 Growth: Waterfront skyline, palm parks, and active street traffic.",
        SHOTS / "12_fleet_land_corridors.png",
        "Regional Corridor Integration: Multi-city land & rail routes across India.",
    )

    doc.add_page_break()

    # =========================================================================
    # 11. ASSET PIPELINE – KENNEY ASSETS, BLENDER & GLB EXPORTS
    # =========================================================================
    add_chapter_heading(doc, "11", "Asset Pipeline — CC0 Kenney + Blender 5.1.2 + GLB", "Reproducible open-source pipeline with verified provenance and licensing")
    add_body(
        doc,
        "Raw third-party packs are kept isolated in assets/external/raw/kenney/, normalized and pivot-aligned by "
        "tools/blender/integrate_external_assets.py into editable .blend scenes under assets/source/blender/, and exported "
        "as 46 GLB files under public/assets/models/. Every ModelKey in AssetLoader.ts is audited by tools/qa/audit_assets.py."
    )
    add_styled_table(
        doc,
        ["Asset Pack / Source", "License", "Models Used in Game", "Blend Source / Export Target"],
        [
            ["Kenney City Kit Roads", "CC0 1.0", "road-straight, road-crossroad-line, road-intersection-line, road-bend, road-roundabout, road-bridge, light-curved", "kenney_roads.blend → road_*.glb, city_bridge.glb, city_streetlight.glb"],
            ["Kenney City Kit Commercial", "CC0 1.0", "building-b, building-c, building-skyscraper-a/b/c/d", "kenney_buildings.blend → building_office.glb, building_skyscraper_*.glb"],
            ["Kenney City Kit Suburban", "CC0 1.0", "building-type-a, building-type-e, building-type-j, building-type-n", "kenney_buildings.blend → building_house*.glb, building_suburban_*.glb"],
            ["Kenney City Kit Industrial", "CC0 1.0", "building-a/c/f/h/k/l/n/p, shipping-container-a", "kenney_buildings.blend → building_factory.glb, facility_*.glb, container.glb"],
            ["Kenney Car Kit", "CC0 1.0", "delivery, van (EV-tinted), truck (with wheel-* nodes)", "kenney_vehicles.blend → vehicle_van.glb, vehicle_ev_van.glb, vehicle_truck.glb"],
            ["Kenney Train Kit", "CC0 1.0", "train-diesel-a, railroad-straight", "kenney_vehicles.blend / kenney_roads.blend → vehicle_train.glb, infra_rail_track.glb"],
            ["Kenney Nature Kit", "CC0 1.0", "tree_cone_dark, tree_oak, tree_palm, rock_largeA", "kenney_nature.blend → tree_pine.glb, tree_round.glb, tree_palm.glb, rock_cluster.glb"],
            ["Kenney Watercraft Kit", "CC0 1.0", "ship-cargo-a", "kenney_vehicles.blend → vehicle_ship.glb"],
            ["Project Original (Blender 5.1)", "MIT", "mountain_peak, city_park, facility_airport_terminal, facility_mega_centre, motorcycle, aircraft, drone, parcel_box, locker", "nature/buildings/vehicles/infrastructure/packages.blend"],
            ["Natural Earth (1:50m / 1:110m)", "Public Domain", "countries, populated places, elevation points, rivers", "public/assets/geo/*.json"],
        ],
        [40, 20, 62, 58],
        font_pt=7.8,
    )

    doc.add_page_break()

    # =========================================================================
    # 12. GAMEPLAY SHOWCASE – REAL LOGISTICS OPERATIONS
    # =========================================================================
    add_chapter_heading(doc, "12", "Gameplay Showcase — Live Global Logistics Operations", "5-section HUD: Overview, World, Build, Logistics, and Progress")
    add_body(
        doc,
        "All gameplay management systems remain intact and streamlined inside a 5-section navigation rail. Players monitor "
        "live revenue, expenses, parcel lifecycle states (waiting, sorting, in-transit, delivered), fleet utilization, "
        "research upgrades, contracts, and IndexedDB save backups while watching their 3D network operate below."
    )
    add_figure(
        doc,
        SHOTS / "14_gameplay_logistics_routes.png",
        "Logistics Panel: 12 active multi-modal routes with distance, utilization, and net profit telemetry.",
        width_mm=168.0,
    )
    add_two_up_figures(
        doc,
        SHOTS / "15_gameplay_overview_dashboard.png",
        "Overview Dashboard: Revenue/cost breakdown, parcel lifecycle, and save export.",
        SHOTS / "16_gameplay_progress_research.png",
        "Progress & Research: Fleet engineering, warehouse conveyors, and SLA contracts.",
    )

    doc.add_page_break()

    # =========================================================================
    # 13. TECHNICAL & PERFORMANCE SUMMARY
    # =========================================================================
    add_chapter_heading(doc, "13", "Technical & Performance Summary", "Measured production build, unit tests, asset audit, and hardware WebGL FPS")
    add_body(
        doc,
        "Every Phase 18 change was verified after the final edit using automated asset hygiene checks, Vitest unit/simulation "
        "tests, TypeScript + Vite production bundling, and hardware-accelerated Playwright E2E scenarios."
    )
    add_styled_table(
        doc,
        ["Verification Suite / Metric", "Result", "Measured Details"],
        [
            ["Asset Hygiene (tools/qa/audit_assets.py)", "PASSED", "46 GLBs, 9 .blend projects, 0 missing GLBs, 0 unreferenced GLBs, 0 manifest gaps"],
            ["Unit & Stress Tests (npm test)", "18 / 18 PASSED", "geography.test.ts (7/7) + simulation.test.ts (11/11, incl. 3,600s multi-modal stress)"],
            ["Production Build (npm run build)", "PASSED", "tsc -b && vite build — zero TypeScript or bundler errors"],
            ["Playwright E2E Suite (npm run test:e2e)", "6 / 6 PASSED", "Hardware ANGLE D3D11: 7 continents, 3-mode views, delivery loop, reload save, 10-step tutorial"],
            ["City View Performance (Balanced)", "52 FPS (19.2 ms)", "106 draw calls, 320,852 tris, 28.6 ms city generation, 2.3 ms render call, 40 MB JS heap"],
            ["Country View Performance (Low / High)", "60 FPS / 56 FPS", "216 draw calls, 1,479,532 tris, 16.7–17.9 ms frame time, 43 MB JS heap"],
        ],
        [56, 32, 92],
        font_pt=8.5,
    )

    # =========================================================================
    # 14. FINAL VISUAL GALLERY
    # =========================================================================
    add_chapter_heading(doc, "14", "Final Visual Gallery", "Highlights of PARCEL PLANET after Phase 18")
    add_two_up_figures(
        doc,
        SHOTS / "01_planet_asia_europe.png",
        "Global Earth — Intercontinental Air & Sea Routes",
        SHOTS / "03_country_india.png",
        "India — 3D Highways, Railways & Himalayan Relief",
    )
    add_two_up_figures(
        doc,
        SHOTS / "06_city_mumbai.png",
        "Mumbai — Coastal Peninsula & Palm Promenade",
        SHOTS / "07_city_london.png",
        "London — River Thames Bridges & Roundabout Core",
    )

    doc.save(str(DOCX_OUT))
    print(f"[OK] Saved {DOCX_OUT}")


if __name__ == "__main__":
    build_document()
