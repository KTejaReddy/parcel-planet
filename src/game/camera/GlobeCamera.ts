import * as THREE from 'three';
import { LAND_RADIUS, latLonToVector3 } from '../geography/projection';

export type CameraLodLevel = 'planet' | 'country' | 'city';

export const MIN_CAMERA_DIST = 10.60;
export const MAX_CAMERA_DIST = 34.0;
export const DEFAULT_CAMERA_DIST = 25.5;

const ORIGIN = new THREE.Vector3(0, 0, 0);
const WORLD_UP = new THREE.Vector3(0, 1, 0);

/**
 * Computes camera distance so a country's bounding box fills ~65% of the viewport.
 */
export function computeCountryFrameDistance(bbox: [number, number, number, number]): number {
  const [minLon, minLat, maxLon, maxLat] = bbox;
  const midLat = (minLat + maxLat) * 0.5;
  const dLat = Math.max(2, maxLat - minLat);
  const dLon = Math.max(2, (maxLon - minLon) * Math.cos((midLat * Math.PI) / 180));
  const spanDeg = Math.min(75, Math.max(dLat, dLon));
  // Convert angular span on R=10.24 sphere to framing distance at FOV=42 deg
  const chord = 2 * LAND_RADIUS * Math.sin(((spanDeg * 0.5) * Math.PI) / 180);
  const distFromSurface = Math.max(2.6, Math.min(9.5, chord * 1.48));
  return Number((LAND_RADIUS + distFromSurface).toFixed(2));
}

export class GlobeCamera {
  public readonly camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;

  private targetLat = 20;
  private targetLon = 78;
  private targetDist = DEFAULT_CAMERA_DIST;

  private currentLat = 20;
  private currentLon = 78;
  private currentDist = DEFAULT_CAMERA_DIST;

  private isDragging = false;
  private dragMoved = false;
  private lastX = 0;
  private lastY = 0;
  private pinchDist = 0;

  private onSelectClick?: (clientX: number, clientY: number) => void;
  private onDoubleClickSelect?: (clientX: number, clientY: number) => void;
  private onHoverMove?: (clientX: number, clientY: number) => void;
  private onLodChange?: (lod: CameraLodLevel) => void;
  private lastLod: CameraLodLevel = 'planet';
  public sensitivity = 1.0;
  public reducedMotion = false;

  constructor(
    aspect: number,
    domElement: HTMLElement,
    callbacks?: {
      onSelectClick?: (x: number, y: number) => void;
      onDoubleClickSelect?: (x: number, y: number) => void;
      onHoverMove?: (x: number, y: number) => void;
      onLodChange?: (lod: CameraLodLevel) => void;
    }
  ) {
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.04, 200);
    this.domElement = domElement;
    this.onSelectClick = callbacks?.onSelectClick;
    this.onDoubleClickSelect = callbacks?.onDoubleClickSelect;
    this.onHoverMove = callbacks?.onHoverMove;
    this.onLodChange = callbacks?.onLodChange;

    this.bindEvents();
    this.applyTransform();
  }

  public getLodLevel(): CameraLodLevel {
    if (this.currentDist >= 20.5) return 'planet';
    if (this.currentDist >= 12.0) return 'country';
    return 'city';
  }

  public getDistance(): number {
    return this.currentDist;
  }

  public getTargetLatLon(): { lat: number; lon: number } {
    return { lat: this.currentLat, lon: this.currentLon };
  }

  public flyTo(lat: number, lon: number, distance = 16.5): void {
    this.targetLat = Math.max(-82, Math.min(82, lat));
    this.targetLon = lon;
    this.targetDist = Math.max(MIN_CAMERA_DIST, Math.min(MAX_CAMERA_DIST, distance));
  }

  public resetToGlobe(): void {
    this.targetDist = DEFAULT_CAMERA_DIST;
    this.targetLat = Math.max(-65, Math.min(65, this.targetLat));
  }

  public zoomBy(delta: number): void {
    this.targetDist = Math.max(MIN_CAMERA_DIST, Math.min(MAX_CAMERA_DIST, this.targetDist + delta));
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public rotateBy(dLat: number, dLon: number): void {
    this.targetLat = Math.max(-82, Math.min(82, this.targetLat + dLat));
    this.targetLon += dLon;
  }

  public update(dt: number): void {
    const k = this.reducedMotion ? 1 : 1 - Math.exp(-8.5 * Math.min(dt, 0.1));
    this.currentLat += (this.targetLat - this.currentLat) * k;

    let dLon = this.targetLon - this.currentLon;
    while (dLon > 180) dLon -= 360;
    while (dLon < -180) dLon += 360;
    this.currentLon += dLon * k;
    if (this.currentLon > 180) this.currentLon -= 360;
    if (this.currentLon < -180) this.currentLon += 360;

    this.currentDist += (this.targetDist - this.currentDist) * k;
    this.applyTransform();

    const lod = this.getLodLevel();
    if (lod !== this.lastLod) {
      this.lastLod = lod;
      this.onLodChange?.(lod);
    }
  }

  private applyTransform(): void {
    const surfacePt = latLonToVector3(this.currentLat, this.currentLon, LAND_RADIUS);
    const normal = surfacePt.clone().normalize();
    const altitude = Math.max(0.28, this.currentDist - LAND_RADIUS);

    // Smoothly pitch into 3/4 diorama perspective as camera enters City View (< 12.0)
    const tiltRaw = Math.max(0, Math.min(1, (12.0 - this.currentDist) / (12.0 - MIN_CAMERA_DIST)));
    const tilt = tiltRaw * tiltRaw * (3 - 2 * tiltRaw); // smoothstep

    const east = new THREE.Vector3().crossVectors(WORLD_UP, normal);
    if (east.lengthSq() < 1e-6) east.set(1, 0, 0);
    east.normalize();
    const north = new THREE.Vector3().crossVectors(normal, east).normalize();

    const radialPos = normal.clone().multiplyScalar(this.currentDist);
    // Offset slightly south in city view so city stands in 3/4 isometric perspective
    const camPos = radialPos.addScaledVector(north, -altitude * 0.72 * tilt);
    const lookTarget = ORIGIN.clone().lerp(surfacePt, tilt);

    this.camera.position.copy(camPos);
    this.camera.up.copy(tilt > 0.5 ? normal : WORLD_UP);
    this.camera.lookAt(lookTarget);
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.button !== 2) return;
    this.isDragging = true;
    this.dragMoved = false;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.isDragging) {
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      if (Math.hypot(dx, dy) > 3) {
        this.dragMoved = true;
      }
      this.lastX = e.clientX;
      this.lastY = e.clientY;

      const altitude = Math.max(0.3, this.currentDist - LAND_RADIUS);
      const speed = Math.max(0.015, altitude * 0.02) * this.sensitivity;
      this.targetLon -= dx * speed;
      this.targetLat = Math.max(-82, Math.min(82, this.targetLat + dy * speed));
    } else {
      this.onHoverMove?.(e.clientX, e.clientY);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.isDragging && !this.dragMoved && e.button === 0) {
      this.onSelectClick?.(e.clientX, e.clientY);
    }
    this.isDragging = false;
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const altitude = Math.max(0.25, this.currentDist - LAND_RADIUS);
    const step = (e.deltaY > 0 ? 1 : -1) * Math.max(0.18, altitude * 0.16);
    this.zoomBy(step);
  };

  private onTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      this.pinchDist = Math.hypot(dx, dy);
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const diff = this.pinchDist - dist;
      this.pinchDist = dist;
      this.zoomBy(diff * 0.025);
    }
  };

  private onDblClick = (e: MouseEvent) => {
    this.onDoubleClickSelect?.(e.clientX, e.clientY);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private bindEvents(): void {
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.domElement.addEventListener('dblclick', this.onDblClick);
    this.domElement.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    this.domElement.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.domElement.addEventListener('touchmove', this.onTouchMove, { passive: false });
  }

  public dispose(): void {
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.domElement.removeEventListener('dblclick', this.onDblClick);
    this.domElement.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.domElement.removeEventListener('wheel', this.onWheel);
    this.domElement.removeEventListener('touchstart', this.onTouchStart);
    this.domElement.removeEventListener('touchmove', this.onTouchMove);
  }
}
