import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ModelKey =
  | 'tree_pine'
  | 'tree_round'
  | 'tree_palm'
  | 'mountain_peak'
  | 'rock_cluster'
  | 'building_house'
  | 'building_house_modern'
  | 'building_suburban_b'
  | 'building_suburban_c'
  | 'building_apartment'
  | 'building_office'
  | 'building_shop'
  | 'building_commercial'
  | 'building_skyscraper_b'
  | 'building_skyscraper_d'
  | 'building_factory'
  | 'building_warehouse_small'
  | 'city_park'
  | 'city_streetlight'
  | 'city_bridge'
  | 'road_straight'
  | 'road_intersection'
  | 'road_crossroad'
  | 'road_bend'
  | 'road_roundabout'
  | 'facility_local_depot'
  | 'facility_regional_warehouse'
  | 'facility_sorting_centre'
  | 'facility_distribution_hub'
  | 'facility_airport_terminal'
  | 'facility_seaport_terminal'
  | 'facility_rail_terminal'
  | 'facility_mega_centre'
  | 'vehicle_motorcycle'
  | 'vehicle_van'
  | 'vehicle_ev_van'
  | 'vehicle_truck'
  | 'vehicle_train'
  | 'vehicle_aircraft'
  | 'vehicle_ship'
  | 'vehicle_drone'
  | 'infra_road_segment'
  | 'infra_rail_track'
  | 'infra_parcel_locker'
  | 'parcel_box'
  | 'container';

const loader = new GLTFLoader();
const cache = new Map<ModelKey, Promise<THREE.Group>>();

export function loadModelTemplate(key: ModelKey): Promise<THREE.Group> {
  const existing = cache.get(key);
  if (existing) return existing;

  const promise = new Promise<THREE.Group>((resolve, reject) => {
    loader.load(
      `${import.meta.env.BASE_URL}assets/models/${key}.glb`,
      (gltf) => {
        const group = gltf.scene;
        group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material instanceof THREE.MeshStandardMaterial) {
              obj.material.flatShading = true;
              obj.material.needsUpdate = true;
            }
          }
        });
        resolve(group);
      },
      undefined,
      (err) => reject(err)
    );
  });

  cache.set(key, promise);
  return promise;
}

export async function cloneModel(key: ModelKey): Promise<THREE.Group> {
  const template = await loadModelTemplate(key);
  return template.clone(true);
}

/**
 * Extracts merged mesh parts (geometry + material) from a loaded GLB group
 * so we can render hundreds of trees, mountains, and city buildings via InstancedMesh!
 */
export async function getModelParts(
  key: ModelKey
): Promise<Array<{ geometry: THREE.BufferGeometry; material: THREE.Material }>> {
  const template = await loadModelTemplate(key);
  template.updateMatrixWorld(true);
  const parts: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material }> = [];
  template.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const geom = obj.geometry.clone();
      geom.applyMatrix4(obj.matrixWorld);
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      parts.push({ geometry: geom, material: mat });
    }
  });
  return parts;
}
