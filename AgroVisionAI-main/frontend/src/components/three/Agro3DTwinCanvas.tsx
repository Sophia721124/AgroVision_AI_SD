import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CloudRain,
  Compass,
  Eye,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sprout,
  Thermometer,
} from 'lucide-react';
import type { Agro3DInsightsResponse, Parcel3D } from '@/types/agro';

export type ViewMode3D = 'crop_suitability' | 'weather_temp' | 'soil_moisture' | 'water_deficit';
export type CropDisplayMode3D = 'actual' | 'recommended';
export type CameraPreset3D = 'isometric' | 'soil_cutaway' | 'top_down' | 'weather_sky';

interface Agro3DTwinCanvasProps {
  data: Agro3DInsightsResponse;
  viewMode: ViewMode3D;
  cropDisplayMode: CropDisplayMode3D;
  selectedFieldId?: string;
  onSelectParcel: (parcel: Parcel3D) => void;
}

const CROP_VISUAL_STYLE: Record<
  string,
  { color: number; accent: number; heightScale: number; kind: 'paddy' | 'stalk' | 'blossom' | 'bush' }
> = {
  'Rice/Paddy': { color: 0x16a34a, accent: 0x4ade80, heightScale: 0.9, kind: 'paddy' },
  Wheat: { color: 0x65a30d, accent: 0xfacc15, heightScale: 1.0, kind: 'stalk' },
  Maize: { color: 0x22c55e, accent: 0xeab308, heightScale: 1.55, kind: 'stalk' },
  Mustard: { color: 0x15803d, accent: 0xfde047, heightScale: 1.05, kind: 'blossom' },
  Pulses: { color: 0x0d9488, accent: 0x5eead4, heightScale: 0.72, kind: 'bush' },
  Vegetables: { color: 0x10b981, accent: 0x38bdf8, heightScale: 0.68, kind: 'bush' },
};

function tempToColor(tempC: number): THREE.Color {
  // 14°C -> cool sky blue, 23°C -> mild emerald-amber, 34°C+ -> warm orange-red
  const t = THREE.MathUtils.clamp((tempC - 13.0) / 22.0, 0, 1);
  if (t < 0.5) {
    return new THREE.Color(0x38bdf8).lerp(new THREE.Color(0xfacc15), t * 2);
  }
  return new THREE.Color(0xfacc15).lerp(new THREE.Color(0xef4444), (t - 0.5) * 2);
}

function parcelPlotColor(
  parcel: Parcel3D,
  viewMode: ViewMode3D,
  cropDisplayMode: CropDisplayMode3D,
  soilTopColorHex: string
): number {
  if (viewMode === 'weather_temp') {
    return tempToColor(parcel.local_temp_c).getHex();
  }
  if (viewMode === 'soil_moisture') {
    const base = new THREE.Color(soilTopColorHex || '#5c4033');
    const wetness = THREE.MathUtils.clamp(parcel.soil_water_available_mm / 100.0, 0, 1);
    return base.lerp(new THREE.Color(0x0284c7), wetness * 0.48).getHex();
  }
  if (viewMode === 'water_deficit') {
    if (parcel.water_deficit_mm >= 24) return 0xdc2626;
    if (parcel.water_deficit_mm >= 13) return 0xf97316;
    if (parcel.water_deficit_mm >= 5) return 0xeab308;
    return 0x16a34a;
  }
  // crop_suitability
  if (cropDisplayMode === 'recommended') {
    return parcel.suitability_gain >= 8 ? 0x10b981 : 0x22c55e;
  }
  const stressHex = parcel.stress_color ? parseInt(parcel.stress_color.replace('#', ''), 16) : 0x16a34a;
  return Number.isNaN(stressHex) ? 0x16a34a : stressHex;
}

function createCropCluster(
  cropName: string,
  ndvi: number,
  sharedGeos: {
    stemGeo: THREE.CylinderGeometry;
    leafGeo: THREE.ConeGeometry;
    headGeo: THREE.SphereGeometry;
    bushGeo: THREE.DodecahedronGeometry;
  }
): THREE.Group {
  const style = CROP_VISUAL_STYLE[cropName] || CROP_VISUAL_STYLE['Rice/Paddy'];
  const group = new THREE.Group();
  const vigor = THREE.MathUtils.clamp(0.55 + ndvi * 0.8, 0.55, 1.35) * style.heightScale;

  const mainMat = new THREE.MeshStandardMaterial({
    color: style.color,
    roughness: 0.72,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: style.accent,
    roughness: 0.58,
    metalness: 0.08,
  });

  const offsets = [
    [-0.55, -0.35],
    [0.55, -0.35],
    [0.0, 0.0],
    [-0.55, 0.35],
    [0.55, 0.35],
  ];

  offsets.forEach(([ox, oz], idx) => {
    if (style.kind === 'bush') {
      const bush = new THREE.Mesh(sharedGeos.bushGeo, idx % 2 === 0 ? mainMat : accentMat);
      bush.position.set(ox * 0.85, 0.28 * vigor, oz * 0.85);
      bush.scale.set(0.52, 0.42 * vigor, 0.52);
      bush.castShadow = true;
      group.add(bush);
    } else {
      const stem = new THREE.Mesh(sharedGeos.stemGeo, mainMat);
      const h = 0.72 * vigor * (idx === 2 ? 1.12 : 0.92);
      stem.position.set(ox * 0.85, h * 0.5, oz * 0.85);
      stem.scale.set(1, h, 1);
      stem.castShadow = true;
      group.add(stem);

      if (style.kind === 'blossom' || style.kind === 'stalk') {
        const crown = new THREE.Mesh(sharedGeos.headGeo, accentMat);
        crown.position.set(ox * 0.85, h + 0.06, oz * 0.85);
        crown.scale.set(style.kind === 'blossom' ? 1.25 : 0.85, 1.1, style.kind === 'blossom' ? 1.25 : 0.85);
        group.add(crown);
      } else {
        const tuft = new THREE.Mesh(sharedGeos.leafGeo, accentMat);
        tuft.position.set(ox * 0.85, h + 0.05, oz * 0.85);
        tuft.rotation.z = idx % 2 === 0 ? 0.16 : -0.16;
        group.add(tuft);
      }
    }
  });

  return group;
}

export const Agro3DTwinCanvas: React.FC<Agro3DTwinCanvasProps> = ({
  data,
  viewMode,
  cropDisplayMode,
  selectedFieldId,
  onSelectParcel,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [hoveredParcel, setHoveredParcel] = useState<Parcel3D | null>(null);
  const [hoverCoords, setHoverCoords] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPaused, setIsPaused] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset3D>('isometric');

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const pausedByUserRef = useRef(false);
  const offscreenPausedRef = useRef(false);
  const onSelectRef = useRef(onSelectParcel);
  onSelectRef.current = onSelectParcel;

  useEffect(() => {
    pausedByUserRef.current = isPaused;
  }, [isPaused]);

  const applyCameraPreset = (preset: CameraPreset3D) => {
    setCameraPreset(preset);
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;

    if (preset === 'isometric') {
      cam.position.set(25, 19, 26);
      ctrl.target.set(0, 0.4, 0);
    } else if (preset === 'soil_cutaway') {
      cam.position.set(0, 2.8, 31);
      ctrl.target.set(0, -2.1, 0);
    } else if (preset === 'top_down') {
      cam.position.set(0, 36, 4.5);
      ctrl.target.set(0, 0, 0);
    } else if (preset === 'weather_sky') {
      cam.position.set(-24, 14, 24);
      ctrl.target.set(0, 4.5, 0);
    }
    ctrl.update();
  };

  useEffect(() => {
    const container = containerRef.current;
    const host = canvasHostRef.current;
    if (!container || !host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError('WebGL is unavailable in this browser context. Inspect the analytical panels below.');
      return;
    }
    setWebglError(null);

    const width = Math.max(320, host.clientWidth);
    const height = Math.max(420, host.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Sky atmosphere shifts gently with weather temperature & cloudiness
    const tempRatio = THREE.MathUtils.clamp((data.weather.temp_mean_c - 14) / 20, 0, 1);
    const skyColor = new THREE.Color(0xdbeafe).lerp(new THREE.Color(0xfef3c7), tempRatio * 0.55);
    if (data.weather.mean_cloud_cover_pct > 55) {
      skyColor.lerp(new THREE.Color(0xcbd5e1), 0.42);
    }
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(skyColor.getHex(), 0.0095);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 200);
    camera.position.set(25, 19, 26);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 12;
    controls.maxDistance = 62;
    controls.target.set(0, 0.4, 0);
    controls.update();
    controlsRef.current = controls;

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x3f2e21, 0.85);
    scene.add(hemiLight);

    const sunColor = new THREE.Color(0xfffbeb).lerp(new THREE.Color(0xfb923c), tempRatio * 0.7);
    const sunLight = new THREE.DirectionalLight(sunColor, 1.45);
    sunLight.position.set(18, 26, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 75;
    sunLight.shadow.camera.left = -24;
    sunLight.shadow.camera.right = 24;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    scene.add(sunLight);

    // Visible 3D Sun orb + halo representing solar heat / temperature
    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 24, 24),
      new THREE.MeshBasicMaterial({ color: sunColor })
    );
    sunOrb.position.set(18, 17, -13);
    scene.add(sunOrb);

    // Terrain base & Soil Stratigraphy Cutaway Layers
    const soilLayers = data.soil.soil_layers || [];
    const totalDepth = 4.6;
    let currentTopY = 0.0;
    soilLayers.forEach((layer) => {
      const h = Math.max(0.7, layer.thickness_ratio * totalDepth);
      const geo = new THREE.BoxGeometry(39.0, h, 26.0);
      const mat = new THREE.MeshStandardMaterial({
        color: layer.color,
        roughness: layer.moisture_retentive ? 0.65 : 0.88,
        metalness: layer.moisture_retentive ? 0.08 : 0.02,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, currentTopY - h * 0.5, 0);
      mesh.receiveShadow = true;
      scene.add(mesh);
      currentTopY -= h;
    });

    // Top Terrain Surface Plane (sloped gently Head -> Tail Reach)
    const terrainGeo = new THREE.PlaneGeometry(39.0, 26.0, 32, 22);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    const colors: number[] = [];
    const topSoilColor = new THREE.Color(soilLayers[0]?.color || '#5c4033');

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      // Higher in west (Head Reach, vx < 0) sloping down toward east (Tail Reach, vx > 0)
      const reachSlope = THREE.MathUtils.lerp(1.1, 0.18, (vx + 19.5) / 39.0);
      const ripple = 0.12 * Math.sin(vx * 0.22 + vz * 0.3);
      posAttr.setY(i, reachSlope + ripple);

      let c = topSoilColor.clone().lerp(new THREE.Color(0x3f6212), 0.35);
      if (viewMode === 'weather_temp') {
        const localT = data.weather.temp_mean_c + (vx / 19.5) * 0.55;
        c = tempToColor(localT);
      } else if (viewMode === 'soil_moisture') {
        const moistureFactor = THREE.MathUtils.clamp(1.0 - (vx + 19.5) / 48.0, 0.25, 0.95);
        c = topSoilColor.clone().lerp(new THREE.Color(0x0369a1), moistureFactor * 0.45);
      }
      colors.push(c.r, c.g, c.b);
    }
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.04,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // Flowing 3D Irrigation Canal along Z = -0.5 across the terrain
    const canalMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.25,
      roughness: 0.18,
      metalness: 0.35,
    });
    const canalGeo = new THREE.BoxGeometry(38.6, 0.24, 1.35);
    const canalMesh = new THREE.Mesh(canalGeo, canalMat);
    canalMesh.position.set(0, 0.72, 0);
    canalMesh.rotation.z = -0.023;
    scene.add(canalMesh);

    // Canal banks
    const bankGeo = new THREE.BoxGeometry(38.6, 0.32, 0.28);
    const bankMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
    [-0.78, 0.78].forEach((bz) => {
      const bank = new THREE.Mesh(bankGeo, bankMat);
      bank.position.set(0, 0.74, bz);
      bank.rotation.z = -0.023;
      scene.add(bank);
    });

    // Shared geometries for crops & parcels
    const plotGeo = new THREE.BoxGeometry(2.65, 0.24, 2.45);
    const deficitBarGeo = new THREE.BoxGeometry(0.55, 1.0, 0.55);
    const stemGeo = new THREE.CylinderGeometry(0.055, 0.08, 1.0, 6);
    const leafGeo = new THREE.ConeGeometry(0.22, 0.42, 6);
    const headGeo = new THREE.SphereGeometry(0.16, 8, 8);
    const bushGeo = new THREE.DodecahedronGeometry(0.45, 0);

    const interactivePlots: THREE.Mesh[] = [];
    const parcelByMesh = new Map<THREE.Object3D, Parcel3D>();

    data.parcels_3d.forEach((parcel) => {
      const plotColor = parcelPlotColor(
        parcel,
        viewMode,
        cropDisplayMode,
        soilLayers[0]?.color || '#5c4033'
      );
      const isSelected = parcel.field_id === selectedFieldId;

      const plotMat = new THREE.MeshStandardMaterial({
        color: plotColor,
        roughness: 0.62,
        metalness: 0.08,
        emissive: isSelected ? 0x22d3ee : 0x000000,
        emissiveIntensity: isSelected ? 0.45 : 0.0,
      });

      const plotMesh = new THREE.Mesh(plotGeo, plotMat);
      // Keep parcels slightly off the center canal line
      const adjustedZ = Math.abs(parcel.z) < 1.3 ? (parcel.z >= 0 ? 1.55 : -1.55) : parcel.z;
      const baseY = parcel.elevation_y;
      plotMesh.position.set(parcel.x, baseY, adjustedZ);
      plotMesh.castShadow = true;
      plotMesh.receiveShadow = true;
      scene.add(plotMesh);

      interactivePlots.push(plotMesh);
      parcelByMesh.set(plotMesh, parcel);

      // Selected ring halo
      if (isSelected) {
        const ringGeo = new THREE.RingGeometry(1.45, 1.75, 24);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x06b6d4,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(parcel.x, baseY + 0.18, adjustedZ);
        scene.add(ring);
      }

      if (viewMode === 'water_deficit') {
        const barH = Math.max(0.25, (parcel.water_deficit_mm / 35.0) * 3.6);
        const barMat = new THREE.MeshStandardMaterial({
          color: plotColor,
          roughness: 0.4,
        });
        const bar = new THREE.Mesh(deficitBarGeo, barMat);
        bar.position.set(parcel.x, baseY + 0.12 + barH * 0.5, adjustedZ);
        bar.scale.set(1, barH, 1);
        bar.castShadow = true;
        scene.add(bar);
      } else {
        const cropToRender =
          cropDisplayMode === 'recommended' ? parcel.best_crop : parcel.current_crop;
        const cluster = createCropCluster(cropToRender, parcel.ndvi, {
          stemGeo,
          leafGeo,
          headGeo,
          bushGeo,
        });
        cluster.position.set(parcel.x, baseY + 0.12, adjustedZ);
        scene.add(cluster);
      }
    });

    // 3D Volumetric Clouds scaled by cloud cover %
    const cloudGroup = new THREE.Group();
    const cloudCount = Math.max(1, Math.round((data.weather.mean_cloud_cover_pct / 100) * 9));
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      transparent: true,
      opacity: 0.86,
    });
    const puffGeo = new THREE.SphereGeometry(1.15, 12, 12);

    for (let c = 0; c < cloudCount; c++) {
      const singleCloud = new THREE.Group();
      for (let p = 0; p < 4; p++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set((p - 1.5) * 1.1, p % 2 === 0 ? 0.15 : 0.42, (p % 2) * 0.45);
        puff.scale.set(1.2, 0.72, 0.95);
        singleCloud.add(puff);
      }
      singleCloud.position.set(-15 + c * 4.4, 12.2 + (c % 3) * 1.1, -9 + (c % 4) * 5.2);
      cloudGroup.add(singleCloud);
    }
    scene.add(cloudGroup);

    // 3D Rain particles when rainfall > 4 mm/8-day
    let rainPoints: THREE.Points | null = null;
    const rainIntensity = Math.round(
      THREE.MathUtils.clamp((data.weather.mean_rainfall_8day_mm / 50.0) * 420, 0, 500)
    );
    if (rainIntensity > 20) {
      const rainGeo = new THREE.BufferGeometry();
      const rainPositions = new Float32Array(rainIntensity * 3);
      for (let i = 0; i < rainIntensity; i++) {
        rainPositions[i * 3] = (Math.random() - 0.5) * 36;
        rainPositions[i * 3 + 1] = Math.random() * 12 + 1.0;
        rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 24;
      }
      rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
      const rainMat = new THREE.PointsMaterial({
        color: 0x38bdf8,
        size: 0.22,
        transparent: true,
        opacity: 0.75,
      });
      rainPoints = new THREE.Points(rainGeo, rainMat);
      scene.add(rainPoints);
    }

    // Raycaster for hover + click parcel selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getPointerIntersection = (clientX: number, clientY: number): Parcel3D | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactivePlots, false);
      if (hits.length === 0) return null;
      return parcelByMesh.get(hits[0].object) || null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hit = getPointerIntersection(e.clientX, e.clientY);
      setHoveredParcel(hit);
      if (hit) {
        const rect = container.getBoundingClientRect();
        setHoverCoords({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        renderer.domElement.style.cursor = 'pointer';
      } else {
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return; // Drag orbit, not click
      const hit = getPointerIntersection(e.clientX, e.clientY);
      if (hit) {
        onSelectRef.current(hit);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver for crisp layout adaptation
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, entry.contentRect.width);
        const h = Math.max(420, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(host);

    // Animation loop paused automatically when off-screen (content-visibility + IntersectionObserver fallback)
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      if (pausedByUserRef.current || offscreenPausedRef.current) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      // Drift clouds by wind speed
      const windSpeed = (data.weather.wind_kmh || 8) * 0.06;
      cloudGroup.children.forEach((cl, idx) => {
        cl.position.x += windSpeed * dt * (1 + (idx % 2) * 0.25);
        if (cl.position.x > 20) cl.position.x = -20;
      });

      // Animate canal water shimmer
      canalMat.emissiveIntensity = 0.22 + 0.1 * Math.sin(elapsed * 2.4);

      // Animate raindrops
      if (rainPoints) {
        const arr = rainPoints.geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] -= dt * 11.5;
          if (arr[i + 1] < 0.8) {
            arr[i + 1] = 13.0;
          }
        }
        rainPoints.geometry.attributes.position.needsUpdate = true;
      }

      controls.update();
      renderer.render(scene, camera);
    };

    const resumeAnimation = () => {
      if (!rafId && !pausedByUserRef.current && !offscreenPausedRef.current) {
        clock.getDelta();
        rafId = requestAnimationFrame(animate);
      }
    };

    const handleContentVisibility = (event: Event) => {
      const cvEvent = event as Event & { skipped?: boolean };
      offscreenPausedRef.current = Boolean(cvEvent.skipped);
      if (!offscreenPausedRef.current) resumeAnimation();
    };
    container.addEventListener('contentvisibilityautostatechange', handleContentVisibility);

    let io: IntersectionObserver | null = null;
    if (!('contentVisibility' in document.documentElement.style)) {
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            offscreenPausedRef.current = !entry.isIntersecting;
            if (entry.isIntersecting) resumeAnimation();
          });
        },
        { rootMargin: '200px' }
      );
      io.observe(container);
    }

    // Also render once immediately when paused so scene never looks blank
    renderer.render(scene, camera);
    if (!pausedByUserRef.current) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      container.removeEventListener('contentvisibilityautostatechange', handleContentVisibility);
      if (io) io.disconnect();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [data, viewMode, cropDisplayMode, selectedFieldId]);

  if (webglError) {
    return (
      <div className="flex h-[540px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-6 text-center text-sm text-slate-600">
        {webglError}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="heavy-3d-viewport relative h-[560px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900 shadow-sm"
    >
      <div ref={canvasHostRef} className="h-full w-full" />

      {/* Top-Left Live Weather & Soil Pill */}
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
        <div className="flex items-center gap-1.5 rounded-lg bg-slate-950/75 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
          <Thermometer className="h-3.5 w-3.5 text-amber-400" />
          <span>{data.weather.temp_mean_c}°C avg</span>
          <span className="text-slate-400">
            ({data.weather.temp_min_c}–{data.weather.temp_max_c}°C)
          </span>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg bg-slate-950/75 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
          <CloudRain className="h-3.5 w-3.5 text-sky-400" />
          <span>{data.weather.mean_rainfall_8day_mm} mm / 8d</span>
          <span className="text-slate-400">· {data.weather.humidity_pct}% RH</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg bg-slate-950/75 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
          <Layers className="h-3.5 w-3.5 text-amber-300" />
          <span>{data.soil.soil_type}</span>
        </div>
      </div>

      {/* Top-Right Camera Presets & Pause */}
      <div className="absolute right-3 top-3 flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'isometric', label: '3D Overview', icon: Compass },
            { id: 'soil_cutaway', label: 'Soil Layers', icon: Layers },
            { id: 'top_down', label: 'Top Map', icon: Eye },
            { id: 'weather_sky', label: 'Weather Sky', icon: Sprout },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => applyCameraPreset(id)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur-sm transition ${
              cameraPreset === id
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'bg-slate-950/70 text-slate-100 hover:bg-slate-900/90'
            }`}
          >
            <Icon className="h-3 w-3" />
            {label}
          </button>
        ))}

        <button
          type="button"
          onClick={() => setIsPaused((p) => !p)}
          title={isPaused ? 'Resume 3D animation' : 'Pause 3D animation'}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 backdrop-blur-sm hover:bg-slate-900/90"
        >
          {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
        </button>

        <button
          type="button"
          onClick={() => applyCameraPreset('isometric')}
          title="Reset 3D camera"
          className="inline-flex items-center rounded-lg bg-slate-950/70 p-1.5 text-slate-100 backdrop-blur-sm hover:bg-slate-900/90"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Bottom-Left Reach & Controls Hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2 rounded-lg bg-slate-950/75 px-3 py-1.5 text-[11px] text-slate-200 backdrop-blur-sm">
        <span className="font-semibold text-sky-300">West: Head Reach</span>
        <span className="text-slate-400">→</span>
        <span className="font-semibold text-emerald-300">Center: Middle Reach</span>
        <span className="text-slate-400">→</span>
        <span className="font-semibold text-amber-300">East: Tail Reach</span>
        <span className="hidden text-slate-400 sm:inline">
          · Drag to rotate · Scroll to zoom · Click any 3D plot
        </span>
      </div>

      {/* Bottom-Right Legend */}
      <div className="pointer-events-none absolute bottom-3 right-3 hidden rounded-lg bg-slate-950/75 px-3 py-1.5 text-[11px] text-slate-200 backdrop-blur-sm md:block">
        {viewMode === 'crop_suitability' && (
          <span>
            Mode:{' '}
            <strong className="text-emerald-300">
              {cropDisplayMode === 'recommended' ? 'Best Recommended Crops' : 'Current Field Crops'}
            </strong>
          </span>
        )}
        {viewMode === 'weather_temp' && (
          <span>
            Thermal Gradient: <strong className="text-sky-300">Cool (14°C)</strong> →{' '}
            <strong className="text-amber-300">Mild</strong> →{' '}
            <strong className="text-red-400">Hot (34°C+)</strong>
          </span>
        )}
        {viewMode === 'soil_moisture' && (
          <span>
            Soil Cutaway: <strong className="text-amber-300">{data.soil.soil_type}</strong> (Topsoil →
            Subsoil → Aquifer)
          </span>
        )}
        {viewMode === 'water_deficit' && (
          <span>
            3D Bar Height: <strong className="text-red-400">8-Day Water Deficit (mm)</strong>
          </span>
        )}
      </div>

      {/* Hover Tooltip */}
      {hoveredParcel && (
        <div
          className="pointer-events-none absolute z-20 w-60 rounded-lg border border-white/15 bg-slate-950/90 p-2.5 text-xs text-white shadow-xl backdrop-blur-md"
          style={{
            left: Math.min(hoverCoords.x + 14, (containerRef.current?.clientWidth || 600) - 255),
            top: Math.max(hoverCoords.y - 10, 50),
          }}
        >
          <div className="flex items-center justify-between font-bold">
            <span>{hoveredParcel.field_id}</span>
            <span className="text-[10px] font-medium text-sky-300">{hoveredParcel.canal_reach}</span>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-1 text-[11px] text-slate-300">
            <span>Temp: {hoveredParcel.local_temp_c}°C</span>
            <span>Soil: {hoveredParcel.soil_type.split(' ')[0]}</span>
            <span>Now: {hoveredParcel.current_crop}</span>
            <span className="font-semibold text-emerald-300">
              Better: {hoveredParcel.best_crop}
            </span>
          </div>
          <div className="mt-1 text-[10px] text-slate-400">
            Click plot to inspect soil, weather & improvement plan
          </div>
        </div>
      )}
    </div>
  );
};
