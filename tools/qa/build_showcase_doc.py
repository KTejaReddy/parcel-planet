"""
Builds PARCEL_PLANET_Game_Showcase_and_Documentation.docx and exports
PARCEL_PLANET_Game_Showcase_and_Documentation.pdf via Word COM automation.
"""

import pathlib
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Cm, Inches, Pt, RGBColor

ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = ROOT / "PARCEL_PLANET_Screenshots"
DOCX_PATH = ROOT / "PARCEL_PLANET_Game_Showcase_and_Documentation.docx"
PDF_PATH = ROOT / "PARCEL_PLANET_Game_Showcase_and_Documentation.pdf"

NAVY = RGBColor(0x16, 0x20, 0x32)
CYAN = RGBColor(0x02, 0x84, 0xC7)
EMERALD = RGBColor(0x15, 0x80, 0x3D)
AMBER = RGBColor(0xD9, 0x77, 0x06)
SLATE = RGBColor(0x33, 0x41, 0x55)
MUTED = RGBColor(0x64, 0x74, 0x8B)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)


def set_cell_bg(cell, hex_color: str):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_cell_margins(cell, top=100, bottom=100, left=140, right=140):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for m, val in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        node = OxmlElement(f"w:{m}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def add_page_number_field(run):
    fld1 = parse_xml(r'<w:fldChar %s w:fldCharType="begin"/>' % nsdecls("w"))
    instr = parse_xml(r'<w:instrText %s xml:space="preserve"> PAGE </w:instrText>' % nsdecls("w"))
    fld2 = parse_xml(r'<w:fldChar %s w:fldCharType="separate"/>' % nsdecls("w"))
    fld3 = parse_xml(r'<w:fldChar %s w:fldCharType="end"/>' % nsdecls("w"))
    run._r.append(fld1)
    run._r.append(instr)
    run._r.append(fld2)
    run._r.append(fld3)


def add_chapter_heading(doc: Document, num: int, title: str, subtitle: str = ""):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True
    r_num = p.add_run(f"CHAPTER {num:02d}  |  ")
    r_num.bold = True
    r_num.font.size = Pt(10)
    r_num.font.color.rgb = CYAN

    r_title = p.add_run(title)
    r_title.bold = True
    r_title.font.size = Pt(18)
    r_title.font.color.rgb = NAVY

    # Bottom accent border under chapter heading
    pBdr = parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="12" w:space="4" w:color="0284C7"/></w:pBdr>')
    p._p.get_or_add_pPr().append(pBdr)

    if subtitle:
        sp = doc.add_paragraph()
        sp.paragraph_format.space_before = Pt(2)
        sp.paragraph_format.space_after = Pt(8)
        sp.paragraph_format.keep_with_next = True
        sr = sp.add_run(subtitle)
        sr.italic = True
        sr.font.size = Pt(10.5)
        sr.font.color.rgb = MUTED


def add_body(doc: Document, text: str, space_after: int = 6):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.18
    r = p.add_run(text)
    r.font.size = Pt(10.5)
    r.font.color.rgb = SLATE
    return p


def add_bullets(doc: Document, items: list[tuple[str, str]]):
    for lead, rest in items:
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after = Pt(3)
        r1 = p.add_run(lead + " ")
        r1.bold = True
        r1.font.size = Pt(10)
        r1.font.color.rgb = NAVY
        r2 = p.add_run(rest)
        r2.font.size = Pt(10)
        r2.font.color.rgb = SLATE


def add_full_image(doc: Document, filename: str, caption: str, width_cm: float = 17.2):
    img_path = SHOTS / filename
    if not img_path.exists():
        raise FileNotFoundError(f"Missing screenshot: {img_path}")
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(img_path), width=Cm(width_cm))

    cp = doc.add_paragraph()
    cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cp.paragraph_format.space_before = Pt(0)
    cp.paragraph_format.space_after = Pt(8)
    cr = cp.add_run(caption)
    cr.italic = True
    cr.font.size = Pt(9)
    cr.font.color.rgb = MUTED


def add_two_col_images(doc: Document, left_file: str, left_cap: str, right_file: str, right_cap: str):
    tbl = doc.add_table(rows=2, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False

    for col_idx, (fname, cap) in enumerate([(left_file, left_cap), (right_file, right_cap)]):
        img_path = SHOTS / fname
        if not img_path.exists():
            raise FileNotFoundError(f"Missing screenshot: {img_path}")
        c_img = tbl.cell(0, col_idx)
        c_img.width = Cm(8.6)
        set_cell_margins(c_img, top=40, bottom=20, left=60, right=60)
        p = c_img.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(str(img_path), width=Cm(8.2))

        c_cap = tbl.cell(1, col_idx)
        c_cap.width = Cm(8.6)
        set_cell_margins(c_cap, top=10, bottom=60, left=60, right=60)
        cp = c_cap.paragraphs[0]
        cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cr = cp.add_run(cap)
        cr.italic = True
        cr.font.size = Pt(8.5)
        cr.font.color.rgb = MUTED

    # Remove table borders cleanly
    tblPr = tbl._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        '<w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/>'
        '<w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/>'
        '</w:tblBorders>'
    )
    tblPr.append(borders)


def add_styled_table(doc: Document, headers: list[str], rows: list[list[str]], col_widths_cm: list[float] | None = None):
    tbl = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False

    # Prevent any table row from splitting across pages
    def lock_row(row, is_header=False):
        trPr = row._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
        if is_header:
            trPr.append(parse_xml(f'<w:tblHeader {nsdecls("w")}/>'))

    lock_row(tbl.rows[0], is_header=True)
    for j, h in enumerate(headers):
        cell = tbl.cell(0, j)
        if col_widths_cm:
            cell.width = Cm(col_widths_cm[j])
        set_cell_bg(cell, "162032")
        set_cell_margins(cell, 75, 75, 110, 110)
        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(h)
        r.bold = True
        r.font.size = Pt(9.2)
        r.font.color.rgb = WHITE

    for i, row in enumerate(rows):
        lock_row(tbl.rows[i + 1], is_header=False)
        bg = "F8FAFC" if i % 2 == 0 else "FFFFFF"
        for j, val in enumerate(row):
            cell = tbl.cell(i + 1, j)
            if col_widths_cm:
                cell.width = Cm(col_widths_cm[j])
            set_cell_bg(cell, bg)
            set_cell_margins(cell, 52, 52, 110, 110)
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(val)
            r.font.size = Pt(8.8)
            r.font.color.rgb = SLATE


def build_doc():
    doc = Document()

    # A4 Setup
    sec = doc.sections[0]
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.top_margin = Cm(1.7)
    sec.bottom_margin = Cm(1.7)
    sec.left_margin = Cm(1.8)
    sec.right_margin = Cm(1.8)
    sec.different_first_page_header_footer = True

    # Base Normal font
    normal = doc.styles["Normal"]
    normal.font.name = "Segoe UI"
    normal.font.size = Pt(10.5)

    # Header & Footer for pages 2+
    hdr = sec.header.paragraphs[0]
    hdr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    hr = hdr.add_run("PARCEL PLANET v1.0.0  |  Global Logistics Tycoon Showcase")
    hr.font.size = Pt(8.5)
    hr.font.color.rgb = MUTED

    ftr = sec.footer.paragraphs[0]
    ftr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    fr1 = ftr.add_run("Build. Deliver. Expand. Dominate.    |    Page ")
    fr1.font.size = Pt(8.5)
    fr1.font.color.rgb = MUTED
    fr2 = ftr.add_run()
    fr2.font.size = Pt(8.5)
    fr2.font.color.rgb = NAVY
    add_page_number_field(fr2)

    # ================= CHAPTER 1: COVER PAGE =================
    banner = doc.add_table(rows=1, cols=1)
    banner.alignment = WD_TABLE_ALIGNMENT.CENTER
    bcell = banner.cell(0, 0)
    bcell.width = Cm(17.4)
    set_cell_bg(bcell, "162032")
    set_cell_margins(bcell, 260, 260, 260, 260)

    bp1 = bcell.paragraphs[0]
    bp1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_tag = bp1.add_run("VERSION 1.0.0  ·  OFFICIAL GAME SHOWCASE & DOCUMENTATION\n")
    r_tag.bold = True
    r_tag.font.size = Pt(9.5)
    r_tag.font.color.rgb = RGBColor(0x38, 0xBD, 0xF8)

    bp2 = bcell.add_paragraph()
    bp2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    bp2.paragraph_format.space_before = Pt(6)
    bp2.paragraph_format.space_after = Pt(4)
    r_main = bp2.add_run("PARCEL PLANET")
    r_main.bold = True
    r_main.font.size = Pt(34)
    r_main.font.color.rgb = WHITE

    bp3 = bcell.add_paragraph()
    bp3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_sub = bp3.add_run("Global Logistics Tycoon – 3D Idle Simulation")
    r_sub.font.size = Pt(14)
    r_sub.font.color.rgb = RGBColor(0xFB, 0xBF, 0x24)

    bp4 = bcell.add_paragraph()
    bp4.alignment = WD_ALIGN_PARAGRAPH.CENTER
    bp4.paragraph_format.space_before = Pt(6)
    r_motto = bp4.add_run("Build. Deliver. Expand. Dominate.")
    r_motto.italic = True
    r_motto.font.size = Pt(12)
    r_motto.font.color.rgb = RGBColor(0xCB, 0xD5, 0xE1)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(12)
    add_full_image(
        doc,
        "01_cover_earth.png",
        "PARCEL PLANET v1.0.0 — Full 3D Low-Poly Diorama Earth rendered in real-time WebGL.",
        width_cm=17.4,
    )

    # ================= TABLE OF CONTENTS =================
    doc.add_page_break()
    add_chapter_heading(doc, 0, "Table of Contents", "Visual & Technical Guide to PARCEL PLANET v1.0.0")
    toc_rows = [
        ["Chapter 1", "Cover Page — PARCEL PLANET v1.0.0"],
        ["Chapter 2", "Introduction — Concept, Genre & Player Fantasy"],
        ["Chapter 3", "The Game World — Real-World 3D Earth & All 7 Continents"],
        ["Chapter 4", "Earth Exploration — Camera LODs, Search & Country Selection"],
        ["Chapter 5", "Miniature Cities & Environment — Procedural Urban Districts & Roads"],
        ["Chapter 6", "Logistics & Transportation — Routes, Fleet & Multi-Modal Delivery"],
        ["Chapter 7", "Infrastructure Management — Facilities, Coastal Ports & Upgrades"],
        ["Chapter 8", "Business & Economy — Finances, Expenses, Reputation & Contracts"],
        ["Chapter 9", "Automation & Idle Progression — Lifecycle, Auto-Dispatch & Offline Reports"],
        ["Chapter 10", "Research & Progression — Stages, Tech Trees & Global IPO Prestige"],
        ["Chapter 11", "Visual Design & 3D Assets — Blender 5.1 Procedural Asset Pipeline"],
        ["Chapter 12", "Technology & Development — Architecture, Geospatial & Persistence"],
        ["Chapter 13", "Performance & Quality Assurance — Verified Benchmarks & Test Results"],
        ["Chapter 14", "Final Game Showcase — Visual Gallery"],
        ["Chapter 15", "Conclusion — The Living Global Logistics Empire"],
    ]
    add_styled_table(doc, ["Section", "Title"], toc_rows)

    # ================= CHAPTER 2: INTRODUCTION =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        2,
        "Introduction",
        "Start with one local depot and two vans; build an autonomous global logistics empire.",
    )
    add_body(
        doc,
        "PARCEL PLANET is a browser-based 3D idle simulation, business tycoon, and logistics automation game set on a geographically accurate, low-poly miniature Earth. Rather than micromanaging individual deliveries, players design interconnected networks of depots, sorting centres, rail terminals, airports, and seaports across real countries and cities.",
    )
    add_bullets(
        doc,
        [
            ("Genre:", "3D Idle Simulation / Business Tycoon / Logistics Strategy."),
            ("Core Fantasy:", "Watch a living miniature planet transform as your vans, trucks, trains, cargo aircraft, and container ships link continents together."),
            ("Always-On Simulation:", "Packages generate, sort, transfer through hubs, and deliver automatically — even while away via bounded offline progression."),
        ],
    )
    add_full_image(
        doc,
        "19_global_empire_network.png",
        "An active intercontinental logistics network spanning Europe, India, North America, and East Asia.",
    )

    # ================= CHAPTER 3: THE GAME WORLD =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        3,
        "The Game World",
        "242 real countries, 450 populated cities, elevation belts, rivers, and biomes on a 3D sphere.",
    )
    add_body(
        doc,
        "Every continent, coastline, island, and country border in PARCEL PLANET is triangulated from Public Domain Natural Earth 1:50m vector datasets and projected onto a 3D sphere. Continents rise cleanly out of a faceted cyan-blue ocean with extruded coastal cliffs, interior terrain elevation, biome vertex coloring (desert ochre, tropical emerald, plains lime, highland tan, and polar ice), and Natural Earth river centerlines.",
    )
    add_two_col_images(
        doc,
        "02_continent_north_america.png",
        "North America — Rockies, Great Lakes, coastlines, and US/Mexican/Caribbean geography.",
        "03_continent_south_america.png",
        "South America — Andes mountain belt, Amazon forest clusters, and Brazil border geometry.",
    )
    add_two_col_images(
        doc,
        "04_continent_europe.png",
        "Europe — British Isles, Alps, Danube/Rhine rivers, and dense European country borders.",
        "05_continent_africa.png",
        "Africa — Sahara desert biome transition, Niger/Congo/Nile rivers, and highlighted Nigeria.",
    )
    doc.add_page_break()
    add_two_col_images(
        doc,
        "06_continent_asia_india.png",
        "Asia — Himalayas, Tibetan Plateau, Indian subcontinent, Southeast Asia, and East Asian islands.",
        "07_continent_oceania.png",
        "Oceania — Australia, Outback terrain variation, and New Zealand island geography.",
    )
    add_full_image(
        doc,
        "08_continent_antarctica.png",
        "Antarctica — South Polar Stereographic triangulation preserving the polar ice cap cleanly.",
        width_cm=15.0,
    )

    # ================= CHAPTER 4: EARTH EXPLORATION =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        4,
        "Earth Exploration",
        "Seamless spherical camera navigation across Planet, Country, and City levels of detail.",
    )
    add_body(
        doc,
        "The GlobeCamera controller uses damped spherical coordinates with polar clamping (±82°) so the globe never flips unpredictably. Players can orbit freely, zoom smoothly between Planet, Country, and City views, click any country or city directly via 3D raycasting, or use the live search bar to fly straight to any destination.",
    )
    add_two_col_images(
        doc,
        "06_continent_asia_india.png",
        "Country View — Selecting India highlights its curved borders and lists major cities.",
        "09_city_mumbai.png",
        "City View — Inspecting Mumbai smoothly focuses the camera and opens Mumbai's local panel.",
    )

    # ================= CHAPTER 5: MINIATURE CITIES AND ENVIRONMENT =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        5,
        "Miniature Cities and Environment",
        "Procedurally generated 3D road networks, zoned urban districts, parks, and street traffic.",
    )
    add_body(
        doc,
        "When zooming into a city, PARCEL PLANET lazily generates an organized miniature urban diorama anchored to the city's real latitude, longitude, and local terrain elevation. Connected 3D asphalt road grids with yellow centerlines link commercial towers, shops, parks, residential neighborhoods, and industrial/warehouse blocks — while coastal land checks keep streets out of the ocean.",
    )
    add_full_image(
        doc,
        "10_city_london.png",
        "London City View — Organized 3D street grid, central hub, residential/commercial blocks, and local traffic.",
        width_cm=16.2,
    )
    add_two_col_images(
        doc,
        "09_city_mumbai.png",
        "Mumbai — Coastal peninsula street grid respecting the Arabian Sea shoreline.",
        "11_city_delhi.png",
        "Delhi — Highland-aligned miniature city grid framed by the Himalayan foothills.",
    )

    # ================= CHAPTER 6: LOGISTICS AND TRANSPORTATION =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        6,
        "Logistics and Transportation",
        "8 vehicle classes, 7 parcel categories, and mode-constrained multi-hop routes.",
    )
    add_body(
        doc,
        "Routes connect compatible facilities using great-circle paths on and above the globe, enforcing real mode constraints (road distance limits, rail corridors, airport air-bridges, and coastal seaport shipping lanes). BFS multi-hop routing automatically transfers parcels through sorting centres and hubs, while vehicles visibly carry parcel indicators along active routes.",
    )
    add_full_image(
        doc,
        "13_network_active_routes.png",
        "Active Multi-Modal Network — Road, Rail, Air, and Sea routes with live utilization and net profit.",
    )
    add_full_image(
        doc,
        "14_fleet_management.png",
        "Fleet Management — Motorcycles, Vans, EVs, Trucks, Trains, Aircraft, Ships, Drones, and Auto-Assign Idle.",
    )

    # ================= CHAPTER 7: INFRASTRUCTURE MANAGEMENT =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        7,
        "Infrastructure Management",
        "8 specialized logistics facilities from Local Depots to Mega Logistics Centres.",
    )
    add_body(
        doc,
        "Players construct and upgrade 8 facility types: Local Depots, Regional Warehouses, Sorting Centres, Distribution Hubs, Rail Terminals, Airport Cargo Terminals, Seaport Terminals (coastal-validated), and Mega Logistics Centres. Construction targets automatically sync to the selected city/country, and upgraded facilities visibly grow larger in the 3D world.",
    )
    add_full_image(
        doc,
        "12_infra_build.png",
        "Infrastructure Panel — Context-synced construction targeting Delhi, India with live facility upgrade controls.",
    )

    # ================= CHAPTER 8: BUSINESS AND ECONOMY =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        8,
        "Business and Economy",
        "Transparent financial ledger, separated operating costs, reputation, and typed contracts.",
    )
    add_body(
        doc,
        "Every dollar in PARCEL PLANET originates from live simulation events. The Business dashboard tracks total revenue, net profit, and separated expenses (Fuel & Energy, Vehicle Maintenance, Facility Operating Costs, and Cross-Border Customs), alongside delivery success rate, top city revenue, and 30-second rolling financial history.",
    )
    add_full_image(
        doc,
        "18_business_finances.png",
        "Business Overview — Revenue, expenses, Fuel/Maint/Fac/Customs breakdown, and JSON save backup/restore.",
    )
    add_full_image(
        doc,
        "17_contracts.png",
        "Contracts — Typed objectives for deliveries, express parcels, facilities, and international expansion.",
    )

    # ================= CHAPTER 9: AUTOMATION AND IDLE PROGRESSION =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        9,
        "Automation and Idle Progression",
        "Complete parcel lifecycle tracking, smart auto-dispatch, and bounded offline earnings.",
    )
    add_body(
        doc,
        "Packages transition deterministically through Sorting → Waiting at Depot / Awaiting Transfer → In Transit → Delivered (or Delayed/Failed if deadlines expire). When the player closes the browser, IndexedDB persists the exact state and computes a bounded (up to 8 hours) aggregate offline report upon return.",
    )
    add_full_image(
        doc,
        "15_overview_lifecycle.png",
        "Overview Dashboard — Live Parcel Lifecycle pipeline, Next Stage Goal, and Advisor / World Event status.",
    )

    # ================= CHAPTER 10: RESEARCH AND PROGRESSION =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        10,
        "Research and Progression",
        "6 company stages, 7 research trees, and Global IPO Prestige.",
    )
    add_body(
        doc,
        "Progression evolves organically from Stage 1 (Local Courier) to Stage 6 (Global Dominance). Seven research trees unlock concrete gameplay upgrades (speed, capacity, sorting throughput, storage, cost reduction, automated customs), while Stage 5+ unlocks Global IPO Prestige for a permanent diminishing-returns multiplier.",
    )
    add_full_image(
        doc,
        "16_research_tree.png",
        "Research & Development — Unlockable technologies across Fleet, Warehouse, Network, Automation, and Global Ops.",
    )

    # ================= CHAPTER 11: VISUAL DESIGN AND 3D ASSETS =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        11,
        "Visual Design and 3D Assets",
        "Original Blender 5.1 procedural low-poly library: 5 .blend projects and 36 .glb models.",
    )
    add_body(
        doc,
        "All 3D assets were procedurally authored in Blender 5.1 via Python (tools/blender/generate_all_assets.py) using a coordinated flat-shaded PBR palette. Editable .blend source projects are preserved in assets/source/blender/, while optimized .glb exports live in public/assets/models/.",
    )
    asset_rows = [
        ["nature.blend", "4 models", "tree_pine, tree_round, mountain_peak, rock_cluster"],
        ["buildings.blend", "16 models", "house, house_modern, apartment, office, shop, commercial, factory, warehouse_small + 8 facilities"],
        ["vehicles.blend", "8 models", "motorcycle, delivery_van, ev_van, truck, train, cargo_aircraft, cargo_ship, drone"],
        ["infrastructure.blend", "6 models", "infra_road_segment, infra_rail_track, infra_parcel_locker, city_park, city_streetlight, city_bridge"],
        ["packages.blend", "2 models", "parcel_box, container"],
    ]
    add_styled_table(doc, ["Blender Source", "Export Count", "Included GLB Models"], asset_rows, [3.6, 2.8, 11.0])

    # ================= CHAPTER 12: TECHNOLOGY AND DEVELOPMENT =================
    add_chapter_heading(
        doc,
        12,
        "Technology and Development",
        "Clean separation between rendering, geospatial processing, deterministic simulation, and persistence.",
    )
    tech_rows = [
        ["Application & UI", "React 18, TypeScript 5.7, Tailwind CSS v4, Lucide Icons"],
        ["3D Rendering", "Three.js (WebGL, ACES Filmic, PCF Soft Shadows, InstancedMesh, GLTFLoader)"],
        ["Geospatial", "Natural Earth 1:50m & 1:110m GeoJSON, earcut triangulation, spherical projection"],
        ["Simulation & State", "Pure deterministic TypeScript engine, Zustand store, Web Audio API"],
        ["Persistence", "IndexedDB with versioned schema migration & JSON export/import"],
        ["Build & Testing", "Vite 6, Vitest (18 unit/integration tests), Playwright (4 E2E scenarios)"],
    ]
    add_styled_table(doc, ["Layer", "Technologies & Responsibilities"], tech_rows, [4.2, 13.2])

    # ================= CHAPTER 13: PERFORMANCE AND QUALITY ASSURANCE =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        13,
        "Performance and Quality Assurance",
        "Recorded verification results from the v1.0.0 production build.",
    )
    add_body(
        doc,
        "All automated tests, production builds, asset audits, and hardware-backed Chromium ANGLE D3D11 WebGL benchmarks were executed directly on the v1.0.0 Release Candidate:",
    )
    qa_rows = [
        ["Vitest Unit & Integration", "18 / 18 passed (geography, economy, multi-hop, 200-vehicle & prestige stress tests)"],
        ["Playwright E2E Suite", "4 / 4 passed in 44.2s with zero console or page errors"],
        ["Production Build", "Passed (tsc -b && vite build; main bundle 857.73 kB / 233.41 kB gzip)"],
        ["Asset & Path Audit", "36 GLB models, 5 .blend projects, 0 missing/unreferenced models"],
        ["Initial Load Time", "926 ms (navigation to interactive 3D Earth)"],
        ["City Generation Time", "17.8 ms (procedural 3D roads, districts & traffic)"],
        ["Planet View (Balanced)", "60 FPS | 16.7 ms frame | 269 draw calls | 163,429 tris | 33 MB heap"],
        ["City View (Balanced)", "60 FPS | 16.7 ms frame | 153 draw calls | 143,222 tris | 33 MB heap"],
        ["Country View (Low / High)", "60 FPS | 16.7 ms frame | 214 draw calls | 165,096 tris | 32 MB heap"],
    ]
    add_styled_table(doc, ["Verification Metric", "Recorded Result"], qa_rows)

    # ================= CHAPTER 14: FINAL GAME SHOWCASE =================
    doc.add_page_break()
    add_chapter_heading(doc, 14, "Final Game Showcase", "Highlights across Earth, cities, and global logistics.")
    add_two_col_images(
        doc,
        "01_cover_earth.png",
        "Full 3D Diorama Earth — Planet View",
        "19_global_empire_network.png",
        "Global Intercontinental Logistics Network",
    )
    add_two_col_images(
        doc,
        "10_city_london.png",
        "London Miniature City & Hub",
        "09_city_mumbai.png",
        "Mumbai Coastal City & Seaport Access",
    )
    add_two_col_images(
        doc,
        "13_network_active_routes.png",
        "Multi-Modal Route Operations",
        "18_business_finances.png",
        "Business Ledger & Financial Analytics",
    )

    # ================= CHAPTER 15: CONCLUSION =================
    doc.add_page_break()
    add_chapter_heading(
        doc,
        15,
        "Conclusion",
        "A living, geographically grounded miniature Earth logistics simulation.",
    )
    add_body(
        doc,
        "PARCEL PLANET v1.0.0 brings together real-world Natural Earth geography, an original Blender 5.1 low-poly diorama asset pipeline, procedural 3D cities with connected street networks, and a deterministic multi-modal logistics simulation — all running smoothly at 60 FPS in a standard web browser.",
    )
    add_body(
        doc,
        "From a single local depot and two delivery vans in the United Kingdom to an automated network of rail corridors, transoceanic container ships, and intercontinental cargo jets, every expansion is immediately visible on the planet you build.",
    )

    doc.save(str(DOCX_PATH))
    print("Saved DOCX:", DOCX_PATH)


def export_pdf():
    import win32com.client

    word = win32com.client.DispatchEx("Word.Application")
    word.Visible = False
    word.DisplayAlerts = 0
    try:
        doc = word.Documents.Open(str(DOCX_PATH))
        doc.SaveAs(str(PDF_PATH), FileFormat=17)  # 17 = wdFormatPDF
        doc.Close(False)
        print("Exported PDF:", PDF_PATH)
    finally:
        word.Quit()


if __name__ == "__main__":
    build_doc()
    export_pdf()
