"""
Phase 18/19: Blender 5.1 integration & normalization pipeline for CC0 Kenney 3D assets.
Imports raw Kenney GLB files from assets/external/raw/kenney/, normalizes origin/pivot
(centered X/Y, base at Z=0), enhances materials (varied suburban roofs, lush foliage,
vibrant vehicle paint), builds a 3-car freight train consist, saves source .blend files
in assets/source/blender/, and exports optimized GLBs to public/assets/models/.
"""

import math
import pathlib
import bpy
import mathutils

ROOT = pathlib.Path(__file__).resolve().parents[2]
KENNEY = ROOT / "assets" / "external" / "raw" / "kenney"
BLEND_DIR = ROOT / "assets" / "source" / "blender"
OUT_DIR = ROOT / "public" / "assets" / "models"

BLEND_DIR.mkdir(parents=True, exist_ok=True)
OUT_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_glb(rel_path: str) -> list[bpy.types.Object]:
    pack, filename = rel_path.split("/", 1)
    filename = pathlib.Path(filename).name
    matches = list((KENNEY / pack).rglob(filename))
    if not matches:
        raise FileNotFoundError(f"Missing Kenney asset: {pack}/{filename}")
    full = matches[0]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(full))
    return [o for o in bpy.data.objects if o not in before]


def mesh_bounds(objs: list[bpy.types.Object]):
    bpy.context.view_layer.update()
    pts = []
    for o in objs:
        if o.type == "MESH":
            for c in o.bound_box:
                pts.append(o.matrix_world @ mathutils.Vector(c))
    mn = mathutils.Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = mathutils.Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx, mx - mn


def normalize_group(
    objs: list[bpy.types.Object],
    target_footprint: float | None = None,
    target_length_y: float | None = None,
    target_height: float | None = None,
    rot_z_deg: float = 0.0,
) -> bpy.types.Object:
    root = bpy.data.objects.new("Root", None)
    bpy.context.collection.objects.link(root)

    top_objs = [o for o in objs if o.parent is None]
    for o in top_objs:
        o.parent = root

    if abs(rot_z_deg) > 1e-4:
        root.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
        bpy.context.view_layer.update()

    mn, mx, size = mesh_bounds(objs)
    scale = 1.0
    if target_length_y is not None and size.y > 1e-5:
        scale = target_length_y / size.y
    elif target_footprint is not None and max(size.x, size.y) > 1e-5:
        scale = target_footprint / max(size.x, size.y)
    elif target_height is not None and size.z > 1e-5:
        scale = target_height / size.z

    root.scale = (scale, scale, scale)
    bpy.context.view_layer.update()

    mn2, mx2, _ = mesh_bounds(objs)
    cx = (mn2.x + mx2.x) * 0.5
    cy = (mn2.y + mx2.y) * 0.5
    root.location = (-cx, -cy, -mn2.z)
    bpy.context.view_layer.update()
    return root


def export_glb(objs_to_select: list[bpy.types.Object], out_name: str):
    bpy.ops.object.select_all(action="DESELECT")
    vl_objs = set(bpy.context.view_layer.objects)
    valid = [o for o in objs_to_select if o in vl_objs]
    for o in valid:
        o.select_set(True)
    bpy.context.view_layer.objects.active = valid[0]
    out_path = OUT_DIR / out_name
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_materials="EXPORT",
        export_yup=True,
    )
    print(f"[EXPORT] {out_name}")


def style_materials(objs: list[bpy.types.Object], color_map: dict[str, tuple[float, float, float, float]], roughness: float = 0.85):
    """Applies clean low-poly PBR colors/roughness matching material name substrings."""
    seen = set()
    for o in objs:
        if o.type != "MESH" or not o.data or not o.data.materials:
            continue
        for mat in o.data.materials:
            if not mat or mat.name in seen:
                continue
            seen.add(mat.name)
            mat.use_nodes = True
            bsdf = mat.node_tree.nodes.get("Principled BSDF")
            if not bsdf:
                continue
            bsdf.inputs["Roughness"].default_value = roughness
            bsdf.inputs["Metallic"].default_value = 0.0
            lname = mat.name.lower()
            for key, rgba in color_map.items():
                if key in lname:
                    # Disconnect image texture if replacing flat/roof/foliage color
                    for link in list(mat.node_tree.links):
                        if link.to_node == bsdf and link.to_socket.name == "Base Color":
                            mat.node_tree.links.remove(link)
                    bsdf.inputs["Base Color"].default_value = rgba
                    break


def process_single(rel_path: str, out_name: str, color_map: dict | None = None, **norm_kwargs):
    clear_scene()
    objs = import_glb(rel_path)
    if color_map:
        style_materials(objs, color_map)
    root = normalize_group(objs, **norm_kwargs)
    export_glb([root] + objs, out_name)


def build_freight_train_consist():
    """Assembles a 3-car freight train (diesel locomotive + 2 container wagons) for vehicle_train.glb."""
    clear_scene()
    all_objs = []
    parts = [
        ("train-kit/Models/GLB format/train-diesel-a.glb", 0.0),
        ("train-kit/Models/GLB format/train-carriage-container-blue.glb", -1.02),
        ("train-kit/Models/GLB format/train-carriage-container-red.glb", -2.02),
    ]
    for rel, y_off in parts:
        objs = import_glb(rel)
        mn, mx, size = mesh_bounds(objs)
        # Place each car sequentially along -Y
        holder = bpy.data.objects.new(f"Car_{y_off}", None)
        bpy.context.collection.objects.link(holder)
        for o in objs:
            if o.parent is None:
                o.parent = holder
        holder.location = (0.0, y_off * (size.y if size.y > 0.1 else 1.0), -mn.z)
        all_objs.extend([holder] + objs)

    root = normalize_group(all_objs, target_length_y=1.68)
    export_glb([root] + all_objs, "vehicle_train.glb")


def main():
    # 1. Nature (bright, vibrant low-poly foliage & stone instead of dark vertex colors)
    nature_specs = [
        ("nature-kit/Models/GLB format/tree_cone_dark.glb", "tree_pine.glb", {"leaf": (0.15, 0.44, 0.22, 1.0), "foliage": (0.15, 0.44, 0.22, 1.0), "wood": (0.36, 0.22, 0.14, 1.0), "bark": (0.36, 0.22, 0.14, 1.0)}, dict(target_height=0.92)),
        ("nature-kit/Models/GLB format/tree_oak.glb", "tree_round.glb", {"leaf": (0.24, 0.58, 0.22, 1.0), "foliage": (0.24, 0.58, 0.22, 1.0), "wood": (0.38, 0.24, 0.14, 1.0), "bark": (0.38, 0.24, 0.14, 1.0)}, dict(target_height=0.86)),
        ("nature-kit/Models/GLB format/tree_palm.glb", "tree_palm.glb", {"leaf": (0.28, 0.62, 0.24, 1.0), "wood": (0.44, 0.30, 0.18, 1.0), "bark": (0.44, 0.30, 0.18, 1.0)}, dict(target_height=0.90)),
        ("nature-kit/Models/GLB format/rock_largeA.glb", "rock_cluster.glb", {"rock": (0.50, 0.47, 0.42, 1.0), "stone": (0.50, 0.47, 0.42, 1.0)}, dict(target_footprint=0.65)),
    ]
    for src, dst, cmap, kw in nature_specs:
        process_single(src, dst, color_map=cmap, **kw)

    clear_scene()
    for i, (src, _, cmap, kw) in enumerate(nature_specs):
        objs = import_glb(src)
        style_materials(objs, cmap)
        r = normalize_group(objs, **kw)
        r.location.x += i * 1.5
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "kenney_nature.blend"))

    # 2. Buildings & Facilities (varied architectural roofs so neighborhoods aren't monochrome green!)
    building_specs = [
        ("city-kit-suburban/Models/GLB format/building-type-a.glb", "building_house.glb", {"roof": (0.76, 0.34, 0.22, 1.0)}, dict(target_footprint=0.84)),
        ("city-kit-suburban/Models/GLB format/building-type-j.glb", "building_house_modern.glb", {"roof": (0.82, 0.72, 0.54, 1.0)}, dict(target_footprint=0.84)),
        ("city-kit-suburban/Models/GLB format/building-type-e.glb", "building_suburban_b.glb", {"roof": (0.30, 0.39, 0.50, 1.0)}, dict(target_footprint=0.84)),
        ("city-kit-suburban/Models/GLB format/building-type-n.glb", "building_suburban_c.glb", {"roof": (0.70, 0.44, 0.24, 1.0)}, dict(target_footprint=0.84)),
        ("city-kit-commercial/Models/GLB format/building-c.glb", "building_apartment.glb", None, dict(target_footprint=0.72)),
        ("city-kit-commercial/Models/GLB format/building-skyscraper-a.glb", "building_office.glb", None, dict(target_footprint=0.66)),
        ("city-kit-commercial/Models/GLB format/building-b.glb", "building_shop.glb", None, dict(target_footprint=0.76)),
        ("city-kit-commercial/Models/GLB format/building-skyscraper-c.glb", "building_commercial.glb", None, dict(target_footprint=0.68)),
        ("city-kit-commercial/Models/GLB format/building-skyscraper-b.glb", "building_skyscraper_b.glb", None, dict(target_footprint=0.66)),
        ("city-kit-commercial/Models/GLB format/building-skyscraper-d.glb", "building_skyscraper_d.glb", None, dict(target_footprint=0.70)),
        ("city-kit-industrial/Models/GLB format/building-a.glb", "building_factory.glb", None, dict(target_footprint=0.92)),
        ("city-kit-industrial/Models/GLB format/building-f.glb", "building_warehouse_small.glb", None, dict(target_footprint=0.86)),
        # Facilities
        ("city-kit-industrial/Models/GLB format/building-c.glb", "facility_local_depot.glb", None, dict(target_footprint=0.95)),
        ("city-kit-industrial/Models/GLB format/building-h.glb", "facility_regional_warehouse.glb", None, dict(target_footprint=1.15)),
        ("city-kit-industrial/Models/GLB format/building-l.glb", "facility_sorting_centre.glb", None, dict(target_footprint=1.20)),
        ("city-kit-industrial/Models/GLB format/building-n.glb", "facility_distribution_hub.glb", None, dict(target_footprint=1.30)),
        ("city-kit-industrial/Models/GLB format/building-p.glb", "facility_rail_terminal.glb", None, dict(target_footprint=1.25)),
        ("city-kit-industrial/Models/GLB format/building-k.glb", "facility_seaport_terminal.glb", None, dict(target_footprint=1.35)),
        ("city-kit-industrial/Models/GLB format/shipping-container-a.glb", "container.glb", None, dict(target_length_y=0.70)),
    ]
    for src, dst, cmap, kw in building_specs:
        process_single(src, dst, color_map=cmap, **kw)

    clear_scene()
    for i, (src, _, cmap, kw) in enumerate(building_specs[:10]):
        objs = import_glb(src)
        if cmap:
            style_materials(objs, cmap)
        r = normalize_group(objs, **kw)
        r.location.x += (i % 5) * 1.8
        r.location.y += (i // 5) * 1.8
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "kenney_buildings.blend"))

    # 3. Modular Roads & Street Furniture (exact 1.0 x 1.0 tile footprint)
    road_specs = [
        ("city-kit-roads/Models/GLB format/road-straight.glb", "infra_road_segment.glb", dict(target_footprint=1.0)),
        ("city-kit-roads/Models/GLB format/road-straight.glb", "road_straight.glb", dict(target_footprint=1.0)),
        ("city-kit-roads/Models/GLB format/road-intersection-line.glb", "road_intersection.glb", dict(target_footprint=1.0)),
        ("city-kit-roads/Models/GLB format/road-crossroad-line.glb", "road_crossroad.glb", dict(target_footprint=1.0)),
        ("city-kit-roads/Models/GLB format/road-bend.glb", "road_bend.glb", dict(target_footprint=1.0)),
        ("city-kit-roads/Models/GLB format/road-roundabout.glb", "road_roundabout.glb", dict(target_footprint=1.0)),
        ("city-kit-roads/Models/GLB format/road-bridge.glb", "city_bridge.glb", dict(target_footprint=1.0)),
        ("city-kit-roads/Models/GLB format/light-curved.glb", "city_streetlight.glb", dict(target_height=0.50)),
        ("train-kit/Models/GLB format/railroad-straight.glb", "infra_rail_track.glb", dict(target_footprint=1.0)),
    ]
    for src, dst, kw in road_specs:
        process_single(src, dst, **kw)

    clear_scene()
    for i, (src, _, kw) in enumerate(road_specs):
        objs = import_glb(src)
        r = normalize_group(objs, **kw)
        r.location.x += i * 1.4
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "kenney_roads.blend"))

    # 4. Vehicles (preserving wheel_* node names + 3-car freight train consist!)
    vehicle_specs = [
        ("car-kit/Models/GLB format/delivery.glb", "vehicle_van.glb", dict(target_length_y=0.68), None),
        ("car-kit/Models/GLB format/van.glb", "vehicle_ev_van.glb", dict(target_length_y=0.68), {"paint": (0.12, 0.76, 0.92, 1.0)}),
        ("car-kit/Models/GLB format/truck.glb", "vehicle_truck.glb", dict(target_length_y=1.04), {"paint": (0.90, 0.45, 0.12, 1.0)}),
        ("watercraft-kit/Models/GLB format/ship-cargo-a.glb", "vehicle_ship.glb", dict(target_length_y=1.22), None),
    ]
    for src, dst, kw, cmap in vehicle_specs:
        process_single(src, dst, color_map=cmap, **kw)

    build_freight_train_consist()

    clear_scene()
    for i, (src, _, kw, cmap) in enumerate(vehicle_specs):
        objs = import_glb(src)
        if cmap:
            style_materials(objs, cmap)
        r = normalize_group(objs, **kw)
        r.location.x += i * 1.5
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_DIR / "kenney_vehicles.blend"))

    print("Phase 19 Blender integration complete!")


if __name__ == "__main__":
    main()
