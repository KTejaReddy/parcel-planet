"""
Blender 5.1 Procedural Low-Poly Asset Generator for PARCEL PLANET.
Generates editable .blend source files in assets/source/blender/
and optimized .glb exports in public/assets/models/.

Run via:
  "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --python tools/blender/generate_all_assets.py
"""

import math
import pathlib
import bpy
import bmesh
from mathutils import Vector

ROOT = pathlib.Path(__file__).resolve().parents[2]
BLEND_DIR = ROOT / "assets" / "source" / "blender"
EXPORT_DIR = ROOT / "public" / "assets" / "models"

BLEND_DIR.mkdir(parents=True, exist_ok=True)
EXPORT_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name: str, rgba: tuple[float, float, float, float], roughness: float = 0.78, metallic: float = 0.05):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def add_box(bm: bmesh.types.BMesh, size: tuple[float, float, float], offset: tuple[float, float, float], mat_idx: int = 0):
    sx, sy, sz = size
    ox, oy, oz = offset
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    for v in verts:
        v.co.x = v.co.x * sx + ox
        v.co.y = v.co.y * sy + oy
        v.co.z = v.co.z * sz + oz
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx
    return verts


def add_cone(bm: bmesh.types.BMesh, r1: float, r2: float, depth: float, segs: int, offset: tuple[float, float, float], mat_idx: int = 0):
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=depth,
    )
    verts = ret["verts"]
    ox, oy, oz = offset
    for v in verts:
        v.co.x += ox
        v.co.y += oy
        v.co.z += oz
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx
    return verts


def add_ico(bm: bmesh.types.BMesh, radius: float, subdiv: int, offset: tuple[float, float, float], mat_idx: int = 0, scale=(1.0, 1.0, 1.0)):
    ret = bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    verts = ret["verts"]
    ox, oy, oz = offset
    for v in verts:
        v.co.x = v.co.x * scale[0] + ox
        v.co.y = v.co.y * scale[1] + oy
        v.co.z = v.co.z * scale[2] + oz
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx
    return verts


def finalize_obj(name: str, bm: bmesh.types.BMesh, materials: list):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in materials:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def export_obj(obj, filename: str):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    out_path = str(EXPORT_DIR / filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"Exported {filename}")


def build_nature_assets():
    clear_scene()
    m_leaf_dark = make_mat("LeafDark", (0.14, 0.42, 0.14, 1.0), 0.85)
    m_leaf_mid = make_mat("LeafMid", (0.20, 0.54, 0.18, 1.0), 0.82)
    m_trunk = make_mat("Trunk", (0.36, 0.22, 0.12, 1.0), 0.90)
    m_rock_brown = make_mat("RockBrown", (0.58, 0.42, 0.28, 1.0), 0.88)
    m_rock_tan = make_mat("RockTan", (0.72, 0.57, 0.40, 1.0), 0.86)
    m_snow = make_mat("SnowCap", (0.93, 0.95, 0.98, 1.0), 0.72)

    # 1. Pine tree (origin at base Z=0, Y-up in Three.js -> Z-up in Blender glTF exporter auto-converts!)
    bm = bmesh.new()
    add_cone(bm, 0.10, 0.08, 0.30, 6, (0, 0, 0.15), 0)
    add_cone(bm, 0.34, 0.04, 0.48, 6, (0, 0, 0.48), 1)
    add_cone(bm, 0.25, 0.02, 0.42, 6, (0, 0, 0.76), 2)
    pine = finalize_obj("TreePine", bm, [m_trunk, m_leaf_dark, m_leaf_mid])
    export_obj(pine, "tree_pine.glb")

    # 2. Round tree
    bm = bmesh.new()
    add_cone(bm, 0.09, 0.07, 0.35, 6, (0, 0, 0.175), 0)
    add_ico(bm, 0.30, 1, (0, 0, 0.52), 1, (1.0, 1.0, 1.15))
    round_t = finalize_obj("TreeRound", bm, [m_trunk, m_leaf_mid])
    export_obj(round_t, "tree_round.glb")

    # 3. Mountain peak
    bm = bmesh.new()
    add_cone(bm, 0.75, 0.08, 0.95, 6, (0, 0, 0.475), 0)
    add_cone(bm, 0.52, 0.05, 0.65, 5, (0.42, 0.25, 0.325), 1)
    add_cone(bm, 0.22, 0.02, 0.26, 6, (0, 0, 0.85), 2)
    mtn = finalize_obj("MountainPeak", bm, [m_rock_brown, m_rock_tan, m_snow])
    export_obj(mtn, "mountain_peak.glb")

    # 4. Rock cluster
    bm = bmesh.new()
    add_ico(bm, 0.28, 1, (0, 0, 0.16), 0, (1.2, 0.9, 0.8))
    add_ico(bm, 0.18, 1, (0.22, 0.12, 0.11), 1, (1.0, 1.1, 0.75))
    rocks = finalize_obj("RockCluster", bm, [m_rock_brown, m_rock_tan])
    export_obj(rocks, "rock_cluster.glb")

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "nature.blend"))


def build_building_and_facility_assets():
    clear_scene()
    m_wall_pale = make_mat("WallPale", (0.91, 0.90, 0.86, 1.0), 0.75)
    m_wall_warm = make_mat("WallWarm", (0.85, 0.82, 0.76, 1.0), 0.78)
    m_roof_orange = make_mat("RoofOrange", (0.92, 0.44, 0.20, 1.0), 0.65)
    m_roof_blue = make_mat("RoofBlue", (0.20, 0.52, 0.84, 1.0), 0.62)
    m_roof_teal = make_mat("RoofTeal", (0.14, 0.68, 0.65, 1.0), 0.62)
    m_roof_dark = make_mat("RoofDark", (0.26, 0.30, 0.38, 1.0), 0.72)
    m_accent_gold = make_mat("AccentGold", (0.96, 0.72, 0.18, 1.0), 0.50, 0.2)
    m_glass = make_mat("Glass", (0.45, 0.76, 0.92, 1.0), 0.25, 0.3)

    # City House
    bm = bmesh.new()
    add_box(bm, (0.55, 0.45, 0.38), (0, 0, 0.19), 0)
    add_cone(bm, 0.42, 0.02, 0.26, 4, (0, 0, 0.51), 1)
    export_obj(finalize_obj("BuildingHouse", bm, [m_wall_pale, m_roof_orange]), "building_house.glb")

    # City Apartment
    bm = bmesh.new()
    add_box(bm, (0.52, 0.52, 0.95), (0, 0, 0.475), 0)
    add_box(bm, (0.56, 0.56, 0.06), (0, 0, 0.97), 1)
    export_obj(finalize_obj("BuildingApartment", bm, [m_wall_warm, m_roof_dark]), "building_apartment.glb")

    # City Office
    bm = bmesh.new()
    add_box(bm, (0.48, 0.48, 1.35), (0, 0, 0.675), 0)
    add_box(bm, (0.32, 0.32, 0.28), (0, 0, 1.49), 1)
    export_obj(finalize_obj("BuildingOffice", bm, [m_wall_pale, m_glass]), "building_office.glb")

    # Modern House (townhouse with warm terracotta accent)
    bm = bmesh.new()
    add_box(bm, (0.52, 0.46, 0.46), (0, 0, 0.23), 0)
    add_box(bm, (0.56, 0.50, 0.06), (0, 0, 0.49), 2)
    add_box(bm, (0.24, 0.10, 0.22), (0, -0.22, 0.28), 3)
    export_obj(finalize_obj("BuildingHouseModern", bm, [m_wall_warm, m_roof_orange, m_roof_dark, m_glass]), "building_house_modern.glb")

    # Street Shop
    bm = bmesh.new()
    add_box(bm, (0.56, 0.48, 0.42), (0, 0, 0.21), 0)
    add_box(bm, (0.58, 0.16, 0.08), (0, -0.26, 0.28), 1)
    add_box(bm, (0.40, 0.06, 0.18), (0, -0.24, 0.11), 2)
    export_obj(finalize_obj("BuildingShop", bm, [m_wall_pale, m_roof_teal, m_glass]), "building_shop.glb")

    # Commercial Tower
    bm = bmesh.new()
    add_box(bm, (0.56, 0.56, 1.05), (0, 0, 0.525), 0)
    add_box(bm, (0.50, 0.50, 0.35), (0, 0, 1.225), 1)
    add_box(bm, (0.58, 0.58, 0.06), (0, 0, 1.06), 2)
    export_obj(finalize_obj("BuildingCommercial", bm, [m_wall_pale, m_glass, m_roof_blue]), "building_commercial.glb")

    # Industrial Factory
    bm = bmesh.new()
    add_box(bm, (0.85, 0.62, 0.38), (0, 0, 0.19), 0)
    add_box(bm, (0.88, 0.28, 0.14), (0, -0.14, 0.45), 1)
    add_box(bm, (0.88, 0.28, 0.14), (0, 0.16, 0.45), 1)
    add_cone(bm, 0.08, 0.06, 0.55, 8, (0.30, 0.18, 0.65), 2)
    export_obj(finalize_obj("BuildingFactory", bm, [m_wall_warm, m_roof_dark, m_roof_orange]), "building_factory.glb")

    # Small Urban Warehouse
    bm = bmesh.new()
    add_box(bm, (0.78, 0.56, 0.34), (0, 0, 0.17), 0)
    add_box(bm, (0.82, 0.60, 0.07), (0, 0, 0.375), 1)
    add_box(bm, (0.26, 0.06, 0.20), (0, -0.29, 0.10), 2)
    export_obj(finalize_obj("BuildingWarehouseSmall", bm, [m_wall_pale, m_roof_blue, m_accent_gold]), "building_warehouse_small.glb")

    # 1. Local Depot
    bm = bmesh.new()
    add_box(bm, (0.80, 0.60, 0.38), (0, 0, 0.19), 0)
    add_box(bm, (0.86, 0.66, 0.08), (0, 0, 0.42), 1)
    add_box(bm, (0.28, 0.08, 0.22), (0, -0.32, 0.11), 2)
    export_obj(finalize_obj("FacilityLocalDepot", bm, [m_wall_pale, m_roof_orange, m_roof_dark]), "facility_local_depot.glb")

    # 2. Regional Warehouse
    bm = bmesh.new()
    add_box(bm, (1.15, 0.78, 0.44), (0, 0, 0.22), 0)
    add_box(bm, (1.20, 0.82, 0.09), (0, 0, 0.48), 1)
    add_box(bm, (0.45, 0.14, 0.24), (0.2, -0.40, 0.12), 2)
    export_obj(finalize_obj("FacilityRegionalWarehouse", bm, [m_wall_pale, m_roof_blue, m_accent_gold]), "facility_regional_warehouse.glb")

    # 3. Sorting Centre
    bm = bmesh.new()
    add_box(bm, (1.25, 0.90, 0.48), (0, 0, 0.24), 0)
    add_box(bm, (0.50, 0.38, 0.34), (-0.35, 0.48, 0.17), 0)
    add_box(bm, (1.30, 0.94, 0.08), (0, 0, 0.52), 1)
    add_box(bm, (0.80, 0.18, 0.10), (0, 0, 0.60), 2)
    export_obj(finalize_obj("FacilitySortingCentre", bm, [m_wall_warm, m_roof_teal, m_glass]), "facility_sorting_centre.glb")

    # 4. Distribution Hub
    bm = bmesh.new()
    add_box(bm, (1.35, 0.95, 0.52), (0, 0, 0.26), 0)
    add_box(bm, (1.40, 1.00, 0.10), (0, 0, 0.56), 1)
    add_box(bm, (0.50, 0.50, 0.22), (0, 0, 0.71), 2)
    export_obj(finalize_obj("FacilityDistributionHub", bm, [m_wall_pale, m_roof_blue, m_roof_orange]), "facility_distribution_hub.glb")

    # 5. Airport Cargo Terminal
    bm = bmesh.new()
    add_box(bm, (1.50, 0.32, 0.04), (0, -0.45, 0.02), 2)  # Runway strip
    add_box(bm, (0.95, 0.55, 0.36), (-0.15, 0.18, 0.18), 0)  # Hangar
    add_box(bm, (0.20, 0.20, 0.85), (0.52, 0.22, 0.425), 0)  # Tower
    add_box(bm, (0.28, 0.28, 0.16), (0.52, 0.22, 0.92), 1)  # Tower glass
    export_obj(finalize_obj("FacilityAirportTerminal", bm, [m_wall_pale, m_glass, m_roof_dark]), "facility_airport_terminal.glb")

    # 6. Seaport Terminal
    bm = bmesh.new()
    add_box(bm, (1.30, 0.75, 0.12), (0, 0, 0.06), 2)  # Concrete dock
    add_box(bm, (0.22, 0.55, 0.65), (-0.30, 0, 0.38), 1)  # Crane tower
    add_box(bm, (0.75, 0.16, 0.12), (-0.05, 0, 0.72), 1)  # Crane boom
    add_box(bm, (0.35, 0.20, 0.18), (0.32, 0.15, 0.21), 3)  # Container
    export_obj(finalize_obj("FacilitySeaportTerminal", bm, [m_wall_pale, m_roof_orange, m_roof_dark, m_roof_blue]), "facility_seaport_terminal.glb")

    # 7. Rail Terminal
    bm = bmesh.new()
    add_box(bm, (1.40, 0.38, 0.06), (0, -0.28, 0.03), 2)
    add_box(bm, (1.10, 0.48, 0.38), (0, 0.18, 0.19), 0)
    add_box(bm, (1.16, 0.52, 0.08), (0, 0.18, 0.42), 1)
    export_obj(finalize_obj("FacilityRailTerminal", bm, [m_wall_warm, m_roof_teal, m_roof_dark]), "facility_rail_terminal.glb")

    # 8. Mega Logistics Centre
    bm = bmesh.new()
    add_box(bm, (1.60, 1.20, 0.58), (0, 0, 0.29), 0)
    add_box(bm, (1.66, 1.26, 0.10), (0, 0, 0.62), 1)
    add_box(bm, (0.70, 0.70, 0.35), (0, 0, 0.84), 2)
    add_box(bm, (0.45, 0.45, 0.25), (0, 0, 1.12), 3)
    export_obj(finalize_obj("FacilityMegaCentre", bm, [m_wall_pale, m_roof_blue, m_roof_teal, m_accent_gold]), "facility_mega_centre.glb")

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "buildings.blend"))


def build_vehicle_assets():
    clear_scene()
    m_white = make_mat("VehWhite", (0.95, 0.96, 0.98, 1.0), 0.45)
    m_orange = make_mat("VehOrange", (0.96, 0.48, 0.14, 1.0), 0.42)
    m_cyan = make_mat("VehCyan", (0.12, 0.76, 0.86, 1.0), 0.38)
    m_red = make_mat("VehRed", (0.86, 0.22, 0.22, 1.0), 0.45)
    m_dark = make_mat("VehDark", (0.18, 0.20, 0.24, 1.0), 0.65)
    m_glass = make_mat("VehGlass", (0.35, 0.65, 0.85, 1.0), 0.20, 0.2)

    # 1. Motorcycle
    bm = bmesh.new()
    add_box(bm, (0.16, 0.48, 0.18), (0, 0, 0.16), 1)
    add_box(bm, (0.18, 0.18, 0.16), (0, -0.14, 0.28), 0)
    export_obj(finalize_obj("VehicleMotorcycle", bm, [m_orange, m_dark]), "vehicle_motorcycle.glb")

    # 2. Delivery Van
    bm = bmesh.new()
    add_box(bm, (0.34, 0.68, 0.30), (0, 0, 0.20), 0)
    add_box(bm, (0.32, 0.24, 0.16), (0, 0.20, 0.30), 2)
    add_box(bm, (0.36, 0.40, 0.10), (0, -0.10, 0.36), 1)
    export_obj(finalize_obj("VehicleVan", bm, [m_white, m_orange, m_glass]), "vehicle_van.glb")

    # 3. Electric Van
    bm = bmesh.new()
    add_box(bm, (0.34, 0.68, 0.28), (0, 0, 0.19), 0)
    add_box(bm, (0.32, 0.26, 0.15), (0, 0.19, 0.29), 2)
    add_box(bm, (0.36, 0.42, 0.09), (0, -0.10, 0.34), 1)
    export_obj(finalize_obj("VehicleEvVan", bm, [m_white, m_cyan, m_glass]), "vehicle_ev_van.glb")

    # 4. Heavy Truck
    bm = bmesh.new()
    add_box(bm, (0.38, 0.28, 0.36), (0, 0.36, 0.24), 1)
    add_box(bm, (0.40, 0.72, 0.42), (0, -0.18, 0.28), 0)
    export_obj(finalize_obj("VehicleTruck", bm, [m_white, m_orange]), "vehicle_truck.glb")

    # 5. Train
    bm = bmesh.new()
    add_box(bm, (0.34, 0.62, 0.36), (0, 0.36, 0.22), 1)
    add_box(bm, (0.34, 0.62, 0.34), (0, -0.34, 0.21), 0)
    export_obj(finalize_obj("VehicleTrain", bm, [m_cyan, m_dark]), "vehicle_train.glb")

    # 6. Cargo Aircraft
    bm = bmesh.new()
    add_box(bm, (0.24, 0.96, 0.22), (0, 0, 0.16), 0)  # Fuselage
    add_box(bm, (1.05, 0.24, 0.05), (0, 0.04, 0.18), 1)  # Main wings
    add_box(bm, (0.42, 0.14, 0.04), (0, -0.40, 0.24), 1)  # Tailplane
    add_box(bm, (0.05, 0.18, 0.22), (0, -0.38, 0.32), 1)  # Vertical fin
    export_obj(finalize_obj("VehicleAircraft", bm, [m_white, m_orange]), "vehicle_aircraft.glb")

    # 7. Cargo Ship
    bm = bmesh.new()
    add_box(bm, (0.44, 1.15, 0.22), (0, 0, 0.11), 0)  # Hull
    add_box(bm, (0.36, 0.22, 0.26), (0, -0.40, 0.32), 1)  # Bridge
    add_box(bm, (0.32, 0.26, 0.16), (0, 0.04, 0.30), 2)  # Container 1
    add_box(bm, (0.32, 0.26, 0.16), (0, 0.34, 0.30), 3)  # Container 2
    export_obj(finalize_obj("VehicleShip", bm, [m_dark, m_white, m_orange, m_cyan]), "vehicle_ship.glb")

    # 8. Delivery Drone
    bm = bmesh.new()
    add_box(bm, (0.22, 0.22, 0.08), (0, 0, 0.14), 1)
    add_box(bm, (0.46, 0.05, 0.03), (0, 0, 0.18), 0)
    add_box(bm, (0.05, 0.46, 0.03), (0, 0, 0.18), 0)
    add_box(bm, (0.14, 0.14, 0.10), (0, 0, 0.05), 2)
    export_obj(finalize_obj("VehicleDrone", bm, [m_dark, m_cyan, m_orange]), "vehicle_drone.glb")

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "vehicles.blend"))


def build_package_assets():
    clear_scene()
    m_cardboard = make_mat("Cardboard", (0.76, 0.56, 0.34, 1.0), 0.85)
    m_tape = make_mat("Tape", (0.92, 0.86, 0.68, 1.0), 0.55)
    m_container = make_mat("ContainerBlue", (0.18, 0.50, 0.82, 1.0), 0.60, 0.2)

    bm = bmesh.new()
    add_box(bm, (0.28, 0.28, 0.24), (0, 0, 0.12), 0)
    add_box(bm, (0.29, 0.06, 0.25), (0, 0, 0.125), 1)
    export_obj(finalize_obj("ParcelBox", bm, [m_cardboard, m_tape]), "parcel_box.glb")

    bm = bmesh.new()
    add_box(bm, (0.36, 0.72, 0.34), (0, 0, 0.17), 0)
    export_obj(finalize_obj("ShippingContainer", bm, [m_container]), "container.glb")

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "packages.blend"))


def build_infrastructure_assets():
    clear_scene()
    m_asphalt = make_mat("Asphalt", (0.24, 0.27, 0.32, 1.0), 0.85)
    m_stripe = make_mat("RoadStripe", (0.95, 0.88, 0.35, 1.0), 0.65)
    m_wood = make_mat("RailTie", (0.42, 0.28, 0.16, 1.0), 0.88)
    m_steel = make_mat("RailSteel", (0.62, 0.66, 0.72, 1.0), 0.35, 0.6)
    m_locker = make_mat("LockerAmber", (0.94, 0.56, 0.16, 1.0), 0.50)

    # Road segment
    bm = bmesh.new()
    add_box(bm, (0.40, 1.0, 0.04), (0, 0, 0.02), 0)
    add_box(bm, (0.04, 0.32, 0.05), (0, -0.25, 0.025), 1)
    add_box(bm, (0.04, 0.32, 0.05), (0, 0.25, 0.025), 1)
    export_obj(finalize_obj("InfraRoadSegment", bm, [m_asphalt, m_stripe]), "infra_road_segment.glb")

    # Rail track segment
    bm = bmesh.new()
    for y in (-0.36, -0.12, 0.12, 0.36):
        add_box(bm, (0.44, 0.08, 0.04), (0, y, 0.02), 0)
    add_box(bm, (0.04, 1.0, 0.04), (-0.14, 0, 0.05), 1)
    add_box(bm, (0.04, 1.0, 0.04), (0.14, 0, 0.05), 1)
    export_obj(finalize_obj("InfraRailTrack", bm, [m_wood, m_steel]), "infra_rail_track.glb")

    # Parcel locker
    bm = bmesh.new()
    add_box(bm, (0.46, 0.24, 0.42), (0, 0, 0.21), 0)
    add_box(bm, (0.50, 0.28, 0.05), (0, 0, 0.44), 1)
    export_obj(finalize_obj("InfraParcelLocker", bm, [m_locker, m_asphalt]), "infra_parcel_locker.glb")

    # City Park Plaza
    m_grass = make_mat("ParkGrass", (0.28, 0.68, 0.24, 1.0), 0.85)
    m_bench = make_mat("ParkBench", (0.55, 0.36, 0.18, 1.0), 0.82)
    bm = bmesh.new()
    add_box(bm, (0.92, 0.92, 0.05), (0, 0, 0.025), 0)
    add_cone(bm, 0.20, 0.03, 0.38, 6, (-0.22, 0.20, 0.24), 0)
    add_cone(bm, 0.18, 0.03, 0.34, 6, (0.24, -0.18, 0.22), 0)
    add_box(bm, (0.26, 0.10, 0.08), (0, 0, 0.08), 1)
    export_obj(finalize_obj("CityPark", bm, [m_grass, m_bench]), "city_park.glb")

    # City Streetlight
    bm = bmesh.new()
    add_box(bm, (0.05, 0.05, 0.48), (0, 0, 0.24), 1)
    add_box(bm, (0.14, 0.05, 0.04), (0.05, 0, 0.48), 1)
    add_box(bm, (0.08, 0.06, 0.04), (0.10, 0, 0.45), 0)
    export_obj(finalize_obj("CityStreetlight", bm, [m_stripe, m_steel]), "city_streetlight.glb")

    # Low-poly Bridge
    bm = bmesh.new()
    add_box(bm, (0.48, 1.25, 0.06), (0, 0, 0.16), 0)
    add_box(bm, (0.44, 0.14, 0.16), (0, -0.46, 0.08), 1)
    add_box(bm, (0.44, 0.14, 0.16), (0, 0.46, 0.08), 1)
    export_obj(finalize_obj("CityBridge", bm, [m_asphalt, m_steel]), "city_bridge.glb")

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "infrastructure.blend"))


def main():
    build_nature_assets()
    build_building_and_facility_assets()
    build_vehicle_assets()
    build_infrastructure_assets()
    build_package_assets()
    print("All Blender .blend sources and .glb exports generated successfully!")


if __name__ == "__main__":
    main()
