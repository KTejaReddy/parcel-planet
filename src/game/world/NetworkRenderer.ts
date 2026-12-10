import * as THREE from 'three';
import { FACILITY_SPECS } from '../facilities/catalog';
import { greatCircleArc, LAND_RADIUS, latLonToVector3 } from '../geography/projection';
import { cloneModel, type ModelKey } from '../rendering/AssetLoader';
import type { FacilityInstance, LogisticsRoute, VehicleInstance } from '../simulation/types';
import { VEHICLE_SPECS, type TransportMode } from '../vehicles/catalog';

const UP = new THREE.Vector3(0, 1, 0);

const MODE_COLORS: Record<TransportMode, string> = {
  road: '#f59e0b',
  rail: '#14b8a6',
  air: '#38bdf8',
  sea: '#3b82f6',
  drone: '#c084fc',
};

const MODE_ARC_LIFT: Record<TransportMode, number> = {
  road: 0.05,
  rail: 0.08,
  air: 0.95,
  sea: 0.06,
  drone: 0.35,
};

export class NetworkRenderer {
  public readonly root = new THREE.Group();
  private facilitiesGroup = new THREE.Group();
  private routesGroup = new THREE.Group();
  private vehiclesGroup = new THREE.Group();
  private cityMarkersGroup = new THREE.Group();

  private facilityMeshes = new Map<string, { group: THREE.Group; ring: THREE.Mesh }>();
  private routeLines = new Map<string, { line: THREE.Line; points: THREE.Vector3[]; key: string }>();
  private vehicleMeshes = new Map<
    string,
    { group: THREE.Group; modelKey: ModelKey; cargoBadge: THREE.Mesh; wheels: THREE.Object3D[] }
  >();
  private loadingModels = new Set<string>();

  public pickableFacilityMeshes: THREE.Mesh[] = [];
  public cityInstancedMesh: THREE.InstancedMesh | null = null;
  private instancedCityIds: string[] = [];
  private isCityScale = false;
  private lodMode: 'planet' | 'country' | 'city' = 'planet';

  constructor() {
    this.root.name = 'NetworkLayer';
    this.root.add(this.cityMarkersGroup);
    this.root.add(this.routesGroup);
    this.root.add(this.facilitiesGroup);
    this.root.add(this.vehiclesGroup);
  }

  public initCityMarkers(
    cities: Array<{ id: string; name: string; lat: number; lon: number; isCapital: boolean; population: number }>
  ): void {
    const subset = cities.slice(0, 200);
    const geom = new THREE.CylinderGeometry(0.055, 0.055, 0.03, 10);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const inst = new THREE.InstancedMesh(geom, mat, subset.length);
    const dummy = new THREE.Object3D();
    const capColor = new THREE.Color('#fde047');
    const cityColor = new THREE.Color('#f8fafc');

    this.instancedCityIds = [];
    for (let i = 0; i < subset.length; i++) {
      const city = subset[i];
      const pos = latLonToVector3(city.lat, city.lon, LAND_RADIUS + 0.02);
      dummy.position.copy(pos);
      dummy.quaternion.setFromUnitVectors(UP, pos.clone().normalize());
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, city.isCapital ? capColor : cityColor);
      this.instancedCityIds.push(city.id);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();

    this.cityInstancedMesh = inst;
    this.cityMarkersGroup.add(inst);
  }

  public getCityIdByInstance(instanceId: number): string | null {
    return this.instancedCityIds[instanceId] ?? null;
  }

  public setLodMode(lod: 'planet' | 'country' | 'city'): void {
    this.lodMode = lod;
    this.isCityScale = lod === 'city';
    this.cityMarkersGroup.visible = lod !== 'city';
  }

  public setCityScaleMode(isCityView: boolean): void {
    this.setLodMode(isCityView ? 'city' : 'planet');
  }

  public sync(
    facilities: FacilityInstance[],
    routes: LogisticsRoute[],
    vehicles: VehicleInstance[]
  ): void {
    this.syncFacilities(facilities);
    this.syncRoutes(facilities, routes);
    this.syncVehicles(routes, vehicles);
  }

  private syncFacilities(facilities: FacilityInstance[]): void {
    const activeIds = new Set(facilities.map((f) => f.id));

    for (const [id, entry] of this.facilityMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.facilitiesGroup.remove(entry.group);
        this.facilityMeshes.delete(id);
      }
    }

    for (const fac of facilities) {
      const existing = this.facilityMeshes.get(fac.id);
      const baseFacScale =
        this.lodMode === 'city' ? 0.025 : this.lodMode === 'country' ? 0.044 : 0.075;
      if (existing) {
        // Visibly scale up warehouses/facilities as they are upgraded
        existing.group.scale.setScalar(baseFacScale * (1 + (fac.level - 1) * 0.14));
        // Pulse ring brighter when actively sorting/queuing packages
        const rMat = existing.ring.material as THREE.MeshBasicMaterial;
        rMat.opacity = fac.queue.length > 0 ? 0.95 : 0.45;
        continue;
      }
      if (this.loadingModels.has(fac.id)) continue;
      this.loadingModels.add(fac.id);
      const spec = FACILITY_SPECS[fac.type];
      const placeholder = new THREE.Group();
      const pos = latLonToVector3(fac.lat, fac.lon, LAND_RADIUS);
      placeholder.position.copy(pos);
      placeholder.quaternion.setFromUnitVectors(UP, pos.clone().normalize());
      placeholder.scale.setScalar(baseFacScale * (1 + (fac.level - 1) * 0.14));

      // Invisible hit sphere for easy clicking
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData = { facilityId: fac.id };
      placeholder.add(hitMesh);
      this.pickableFacilityMeshes.push(hitMesh);

      // Base ring indicator
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.62, 16),
        new THREE.MeshBasicMaterial({ color: spec.color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      placeholder.add(ring);

      this.facilitiesGroup.add(placeholder);
      this.facilityMeshes.set(fac.id, { group: placeholder, ring });

      cloneModel(spec.modelKey).then((model) => {
        if (!this.facilityMeshes.has(fac.id)) return;
        placeholder.add(model);
        this.loadingModels.delete(fac.id);
      });
    }
  }

  private syncRoutes(facilities: FacilityInstance[], routes: LogisticsRoute[]): void {
    const facMap = new Map(facilities.map((f) => [f.id, f]));
    const activeIds = new Set(routes.map((r) => r.id));

    for (const [id, entry] of this.routeLines.entries()) {
      if (!activeIds.has(id)) {
        this.routesGroup.remove(entry.line);
        entry.line.geometry.dispose();
        (entry.line.material as THREE.Material).dispose();
        this.routeLines.delete(id);
      }
    }

    for (const route of routes) {
      const from = facMap.get(route.fromFacilityId);
      const to = facMap.get(route.toFacilityId);
      if (!from || !to) continue;

      const key = `${route.fromFacilityId}_${route.toFacilityId}_${route.mode}_${route.paused}`;
      const existing = this.routeLines.get(route.id);
      if (existing && existing.key === key) continue;

      if (existing) {
        this.routesGroup.remove(existing.line);
        existing.line.geometry.dispose();
        (existing.line.material as THREE.Material).dispose();
      }

      const points = greatCircleArc(
        { lat: from.lat, lon: from.lon },
        { lat: to.lat, lon: to.lon },
        36,
        LAND_RADIUS + 0.06,
        MODE_ARC_LIFT[route.mode]
      );
      const geom = new THREE.BufferGeometry().setFromPoints(points);
      const mat = new THREE.LineBasicMaterial({
        color: route.paused ? '#64748b' : MODE_COLORS[route.mode],
        transparent: true,
        opacity: route.paused ? 0.4 : 0.9,
      });
      const line = new THREE.Line(geom, mat);
      this.routesGroup.add(line);
      this.routeLines.set(route.id, { line, points, key });
    }
  }

  private syncVehicles(routes: LogisticsRoute[], vehicles: VehicleInstance[]): void {
    const activeIds = new Set(vehicles.filter((v) => v.assignedRouteId).map((v) => v.id));

    for (const [id, entry] of this.vehicleMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.vehiclesGroup.remove(entry.group);
        this.vehicleMeshes.delete(id);
      }
    }

    for (const veh of vehicles) {
      if (!veh.assignedRouteId) continue;
      const routeEntry = this.routeLines.get(veh.assignedRouteId);
      if (!routeEntry || routeEntry.points.length < 2) continue;

      let entry = this.vehicleMeshes.get(veh.id);
      const spec = VEHICLE_SPECS[veh.type];
      if (!entry && !this.loadingModels.has(veh.id)) {
        this.loadingModels.add(veh.id);
        const grp = new THREE.Group();
        grp.scale.setScalar(0.19);
        const cargoBadge = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.18, 0.22),
          new THREE.MeshStandardMaterial({ color: '#d99b52', roughness: 0.75 })
        );
        cargoBadge.position.set(0, 0.52, 0);
        cargoBadge.visible = veh.cargo.length > 0;
        grp.add(cargoBadge);

        this.vehiclesGroup.add(grp);
        const wheels: THREE.Object3D[] = [];
        entry = { group: grp, modelKey: spec.modelKey, cargoBadge, wheels };
        this.vehicleMeshes.set(veh.id, entry);

        cloneModel(spec.modelKey).then((model) => {
          if (!this.vehicleMeshes.has(veh.id)) return;
          model.traverse((child) => {
            if (child.name.toLowerCase().includes('wheel')) {
              wheels.push(child);
            }
          });
          grp.add(model);
          this.loadingModels.delete(veh.id);
        });
      }

      if (entry) {
        entry.group.scale.setScalar(
          this.lodMode === 'city' ? 0.032 : this.lodMode === 'country' ? 0.13 : 0.17
        );
        entry.cargoBadge.visible = veh.cargo.length > 0;
        const pts = routeEntry.points;
        const t = Math.max(0, Math.min(1, veh.progress));
        const fIdx = t * (pts.length - 1);
        const i0 = Math.min(pts.length - 2, Math.floor(fIdx));
        const alpha = fIdx - i0;
        const pos = pts[i0].clone().lerp(pts[i0 + 1], alpha);
        const nextPos = veh.direction >= 0 ? pts[Math.min(pts.length - 1, i0 + 1)] : pts[Math.max(0, i0)];

        entry.group.position.copy(pos);
        const normal = pos.clone().normalize();
        const tangent = nextPos.clone().sub(pos);
        if (tangent.lengthSq() > 1e-8) {
          tangent.normalize();
          const right = new THREE.Vector3().crossVectors(normal, tangent).normalize();
          const forward = new THREE.Vector3().crossVectors(right, normal).normalize();
          const rotMat = new THREE.Matrix4().makeBasis(right, normal, forward);
          entry.group.quaternion.setFromRotationMatrix(rotMat);
          for (let w = 0; w < entry.wheels.length; w++) {
            entry.wheels[w].rotation.x += 0.16;
          }
        } else {
          entry.group.quaternion.setFromUnitVectors(UP, normal);
        }
      }
    }
  }

  public dispose(): void {
    for (const entry of this.routeLines.values()) {
      entry.line.geometry.dispose();
      (entry.line.material as THREE.Material).dispose();
    }
  }
}
