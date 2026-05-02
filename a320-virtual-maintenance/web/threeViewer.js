/**
 * threeViewer.js — Three.js 3D Aircraft Viewer
 * Loads GLB model, handles raycasting, zone-based interaction
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SubsystemViewer } from './subsystemViewer.js';

// Aircraft interaction zones mapped to bounding boxes (normalized coords)
// These define regions of the model that correspond to component zones
const ZONE_DEFINITIONS = {
  ENGINE_ZONE: { xMin: -0.6, xMax: 0.6, yMin: -0.35, yMax: -0.05, zMin: -0.1, zMax: 0.4 },
  WING_ZONE: { xMin: -1.0, xMax: 1.0, yMin: -0.3, yMax: 0.05, zMin: -0.2, zMax: 0.5 },
  LANDING_GEAR_ZONE: { xMin: -0.4, xMax: 0.4, yMin: -0.55, yMax: -0.25, zMin: -0.3, zMax: 0.3 },
  APU_ZONE: { xMin: -0.15, xMax: 0.15, yMin: -0.1, yMax: 0.15, zMin: -0.9, zMax: -0.5 },
  COCKPIT_ZONE: { xMin: -0.15, xMax: 0.15, yMin: -0.05, yMax: 0.2, zMin: 0.6, zMax: 1.0 },
  FUSELAGE_ZONE: { xMin: -0.25, xMax: 0.25, yMin: -0.15, yMax: 0.2, zMin: -0.5, zMax: 0.6 }
};

export class AircraftViewer {
  constructor(containerId, onComponentSelect, onSubsystemSelect) {
    this.container = document.getElementById(containerId);
    this.onComponentSelect = onComponentSelect;
    this.onSubsystemSelect = onSubsystemSelect;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.model = null;
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.modelBounds = null;
    this.wireframeMode = false;
    this.originalMaterials = new Map();
    this.highlightedMesh = null;

    this.level = 1; // 1 = Aircraft, 2 = Subsystem
    this.subsystemViewer = null;

    this._init();
  }

  _init() {
    // Scene
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a0e1a, 0.0015);

    // Camera
    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 2000);
    this.camera.position.set(30, 20, 50);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x0a0e1a, 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.container.appendChild(this.renderer.domElement);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2; // Reduced for subsystem view
    this.controls.maxDistance = 200;
    this.controls.target.set(0, 0, 0);
    this.controls.update();

    // Subsystem Viewer setup
    this.subsystemViewer = new SubsystemViewer(this.scene, this.camera, this.controls);

    // Lighting
    this._setupLights();

    // Ground grid
    this._setupGround();

    // Use click (not dblclick) with drag detection for better UX
    this._clickStart = null;
    this.container.addEventListener('pointerdown', (e) => {
      this._clickStart = { x: e.clientX, y: e.clientY, time: Date.now() };
    });
    this.container.addEventListener('pointerup', (e) => {
      if (!this._clickStart) return;
      const dx = Math.abs(e.clientX - this._clickStart.x);
      const dy = Math.abs(e.clientY - this._clickStart.y);
      const dt = Date.now() - this._clickStart.time;
      // Only trigger click if pointer didn't move much (not a drag/orbit)
      if (dx < 8 && dy < 8 && dt < 500) {
        this._onDoubleClick(e);
      }
      this._clickStart = null;
    });
    this.container.addEventListener('mousemove', (e) => this._onMouseMove(e));
    window.addEventListener('resize', () => this._onResize());

    // Create clickable aircraft SVG overlay for reliable interaction
    this._createClickableOverlay();

    // Animate
    this._animate();
  }

  _setupLights() {
    // Ambient
    const ambient = new THREE.AmbientLight(0x4488cc, 0.5);
    this.scene.add(ambient);

    // Main directional
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(50, 80, 50);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 300;
    dirLight.shadow.camera.left = -80;
    dirLight.shadow.camera.right = 80;
    dirLight.shadow.camera.top = 80;
    dirLight.shadow.camera.bottom = -80;
    this.scene.add(dirLight);

    // Fill light
    const fillLight = new THREE.DirectionalLight(0x88aaff, 0.4);
    fillLight.position.set(-30, 30, -30);
    this.scene.add(fillLight);

    // Rim light
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.3);
    rimLight.position.set(0, -20, -50);
    this.scene.add(rimLight);

    // Hemisphere
    const hemiLight = new THREE.HemisphereLight(0x88bbff, 0x334455, 0.3);
    this.scene.add(hemiLight);
  }

  _setupGround() {
    const gridHelper = new THREE.GridHelper(200, 40, 0x1a2744, 0x111827);
    gridHelper.position.y = -15;
    this.scene.add(gridHelper);
  }

  loadModel(path) {
    return new Promise((resolve, reject) => {
      const loader = new GLTFLoader();
      loader.load(
        path,
        (gltf) => {
          try {
            this.model = gltf.scene;

            // Compute bounding box for normalization
            const box = new THREE.Box3().setFromObject(this.model);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);

            // Center and scale model
            this.model.position.sub(center);
            const scale = 40 / maxDim;
            this.model.scale.setScalar(scale);

            // Recompute bounds after scaling
            this.modelBounds = new THREE.Box3().setFromObject(this.model);

            // Store original materials
            this.model.traverse((child) => {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                if (child.material) {
                  this.originalMaterials.set(child.uuid, child.material.clone());
                }
              }
            });

            this.scene.add(this.model);

            // Position camera
            const boundCenter = this.modelBounds.getCenter(new THREE.Vector3());
            const boundSize = this.modelBounds.getSize(new THREE.Vector3());
            const maxBound = Math.max(boundSize.x, boundSize.y, boundSize.z);
            this.camera.position.set(
              boundCenter.x + maxBound * 0.8,
              boundCenter.y + maxBound * 0.5,
              boundCenter.z + maxBound * 0.8
            );
            this.controls.target.copy(boundCenter);
            this.controls.update();

            resolve();
          } catch (err) {
            reject(err);
          }
        },
        (progress) => {
          if (progress.total > 0) {
            const pct = Math.round((progress.loaded / progress.total) * 100);
            const loadingText = document.querySelector('.loading-text');
            if (loadingText) loadingText.textContent = `Loading Aircraft Model... ${pct}%`;
          }
        },
        (error) => {
          console.error('Error loading model:', error);
          reject(error);
        }
      );
    });
  }

  _getZoneFromPoint(point) {
    if (!this.modelBounds) return 'FUSELAGE_ZONE';

    const bounds = this.modelBounds;
    const bCenter = bounds.getCenter(new THREE.Vector3());
    const bSize = bounds.getSize(new THREE.Vector3());

    // Normalize point to -1..1 range relative to model bounds
    const nx = (point.x - bCenter.x) / (bSize.x / 2);
    const ny = (point.y - bCenter.y) / (bSize.y / 2);
    const nz = (point.z - bCenter.z) / (bSize.z / 2);

    // Check zones in priority order
    const zoneChecks = [
      'ENGINE_ZONE', 'LANDING_GEAR_ZONE', 'APU_ZONE',
      'COCKPIT_ZONE', 'WING_ZONE', 'FUSELAGE_ZONE'
    ];

    for (const zoneName of zoneChecks) {
      const z = ZONE_DEFINITIONS[zoneName];
      if (nx >= z.xMin && nx <= z.xMax &&
        ny >= z.yMin && ny <= z.yMax &&
        nz >= z.zMin && nz <= z.zMax) {
        return zoneName;
      }
    }

    // Fallback: use position heuristics
    if (Math.abs(nx) > 0.5) return 'WING_ZONE';
    if (ny < -0.2) return 'LANDING_GEAR_ZONE';
    if (nz > 0.5) return 'COCKPIT_ZONE';
    if (nz < -0.4) return 'APU_ZONE';
    return 'FUSELAGE_ZONE';
  }

  _onDoubleClick(event) {
    if (this.level === 2) {
      // Handle subsystem level click
      const comp = this.subsystemViewer.onClick(event, this.container);
      if (comp && this.onComponentSelect) {
        this.onComponentSelect(comp);
      }
      return;
    }

    if (!this.model) return;

    const rect = this.container.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObject(this.model, true);

    if (intersects.length > 0) {
      const point = intersects[0].point;
      const zone = this._getZoneFromPoint(point);

      // Highlight
      this._highlightAtPoint(intersects[0]);

      // Trigger subsystem transition
      const subsystemMap = {
        'ENGINE_ZONE': 'engine',
        'WING_ZONE': 'wing',
        'LANDING_GEAR_ZONE': 'landing_gear',
        'FUSELAGE_ZONE': 'fuselage',
        'COCKPIT_ZONE': 'cockpit',
        'APU_ZONE': 'apu'
      };

      const subId = subsystemMap[zone];
      if (this.onSubsystemSelect && subId) {
        this.onSubsystemSelect(subId, zone);
      }
    }
  }

  _onMouseMove(event) {
    if (this.level === 2) {
      this.subsystemViewer.onMouseMove(event, this.container);
      return;
    }

    if (!this.model) return;
    const rect = this.container.getBoundingClientRect();
    const mx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const my = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(new THREE.Vector2(mx, my), this.camera);
    const intersects = this.raycaster.intersectObject(this.model, true);

    this.container.style.cursor = intersects.length > 0 ? 'pointer' : 'grab';
  }

  _highlightAtPoint(intersect) {
    // Reset previous highlight
    this._clearHighlight();

    const mesh = intersect.object;
    if (mesh.isMesh && mesh.material) {
      this.highlightedMesh = mesh;
      const hlMat = mesh.material.clone();
      hlMat.emissive = new THREE.Color(0x38bdf8);
      hlMat.emissiveIntensity = 0.3;
      if (hlMat.transparent !== undefined) {
        hlMat.transparent = true;
        hlMat.opacity = Math.max(hlMat.opacity || 1, 0.85);
      }
      mesh.material = hlMat;
    }
  }

  _clearHighlight() {
    if (this.highlightedMesh && this.originalMaterials.has(this.highlightedMesh.uuid)) {
      this.highlightedMesh.material = this.originalMaterials.get(this.highlightedMesh.uuid).clone();
      this.highlightedMesh = null;
    }
  }

  resetView() {
    if (this.level === 2) {
      this.subsystemViewer._positionCamera();
      return;
    }
    if (!this.modelBounds) return;
    const center = this.modelBounds.getCenter(new THREE.Vector3());
    const size = this.modelBounds.getSize(new THREE.Vector3());
    const max = Math.max(size.x, size.y, size.z);

    // Simple transition
    const targetPos = new THREE.Vector3(center.x + max * 0.8, center.y + max * 0.5, center.z + max * 0.8);

    let frame = 0;
    const animateCamera = () => {
      frame++;
      if (frame > 60) return; // 1 second roughly
      const t = frame / 60;
      // Ease out cubic
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerp(targetPos, ease * 0.1);
      this.controls.target.lerp(center, ease * 0.1);
      this.controls.update();
      requestAnimationFrame(animateCamera);
    };
    animateCamera();
  }

  // ---- Navigation API ----

  zoomToZone(subsystemId) {
    // Zone-specific camera positions for nice zoom views
    const zoneViews = {
      cockpit: { target: [0, 2, 18], offset: [5, 4, 8] },
      fuselage: { target: [0, 2, 0], offset: [12, 6, 12] },
      engine: { target: [-8, -2, 3], offset: [6, 4, 8] },
      wing: { target: [-12, 0, 0], offset: [8, 8, 10] },
      landing_gear: { target: [0, -6, 2], offset: [6, 2, 8] },
      apu: { target: [0, 2, -18], offset: [5, 4, 8] }
    };
    const view = zoneViews[subsystemId] || zoneViews.fuselage;
    const targetPos = new THREE.Vector3(...view.target);
    const cameraPos = new THREE.Vector3(
      view.target[0] + view.offset[0],
      view.target[1] + view.offset[1],
      view.target[2] + view.offset[2]
    );

    let frame = 0;
    const startPos = this.camera.position.clone();
    const startTarget = this.controls.target.clone();
    const animateZoom = () => {
      frame++;
      if (frame > 60) return;
      const t = 1 - Math.pow(1 - frame / 60, 3); // ease-out cubic
      this.camera.position.lerpVectors(startPos, cameraPos, t);
      this.controls.target.lerpVectors(startTarget, targetPos, t);
      this.controls.update();
      requestAnimationFrame(animateZoom);
    };
    animateZoom();
  }

  enterSubsystem(subsystemId, components, subsystemData) {
    this.level = 2;
    if (this.model) this.model.visible = false;
    const overlay = document.getElementById('aircraftClickOverlay');
    if (overlay) overlay.style.display = 'none';
    this.subsystemViewer.show(subsystemId, components, subsystemData);
  }

  exitSubsystem() {
    this.level = 1;
    this.subsystemViewer.clear();
    this._clearHighlight();
    if (this.model) {
      this.model.visible = true;
      this.resetView();
    }
    const overlay = document.getElementById('aircraftClickOverlay');
    if (overlay) overlay.style.display = 'block';
  }

  toggleWireframe() {
    this.wireframeMode = !this.wireframeMode;
    if (!this.model) return;
    this.model.traverse((child) => {
      if (child.isMesh && child.material) {
        child.material.wireframe = this.wireframeMode;
      }
    });
  }

  _createClickableOverlay() {
    this.markers = [];
    this.markerContainer = document.createElement('div');
    this.markerContainer.id = 'aircraftClickOverlay';
    this.markerContainer.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:10;overflow:hidden;';
    this.container.style.position = 'relative';
    this.container.appendChild(this.markerContainer);

    const markerDefs = [
      {
        id: 'cockpit', label: 'Cockpit & Avionics', subsystem: 'cockpit', icon: '🎛️',
        pos: new THREE.Vector3(0, 2, 18), color: '#38bdf8',
        elec: { bus: 'AC BUS 1', voltage: '115V AC', freq: '400Hz', source: 'IDG 1', current: '12.4A' }
      },
      {
        id: 'fuselage', label: 'Fuselage Systems', subsystem: 'fuselage', icon: '🏗️',
        pos: new THREE.Vector3(0, 3, 0), color: '#a78bfa',
        elec: { bus: 'DC ESS BUS', voltage: '28V DC', freq: 'DC', source: 'TR 1', current: '45.2A' }
      },
      {
        id: 'engine_l', label: 'Left Engine', subsystem: 'engine', icon: '🔥',
        pos: new THREE.Vector3(-10, -2, 3), color: '#f97316',
        elec: { bus: 'AC BUS 1', voltage: '115V AC', freq: '400Hz', source: 'IDG 1', current: '87.6A' }
      },
      {
        id: 'engine_r', label: 'Right Engine', subsystem: 'engine', icon: '🔥',
        pos: new THREE.Vector3(10, -2, 3), color: '#f97316',
        elec: { bus: 'AC BUS 2', voltage: '115V AC', freq: '400Hz', source: 'IDG 2', current: '85.3A' }
      },
      {
        id: 'wing_l', label: 'Left Wing', subsystem: 'wing', icon: '✈️',
        pos: new THREE.Vector3(-14, 0, 0), color: '#22c55e',
        elec: { bus: 'DC BUS 1', voltage: '28V DC', freq: 'DC', source: 'TR 1', current: '22.8A' }
      },
      {
        id: 'wing_r', label: 'Right Wing', subsystem: 'wing', icon: '✈️',
        pos: new THREE.Vector3(14, 0, 0), color: '#22c55e',
        elec: { bus: 'DC BUS 2', voltage: '28V DC', freq: 'DC', source: 'TR 2', current: '21.5A' }
      },
      {
        id: 'landing_gear', label: 'Landing Gear', subsystem: 'landing_gear', icon: '🛞',
        pos: new THREE.Vector3(0, -6, 2), color: '#eab308',
        elec: { bus: 'DC ESS BUS', voltage: '28V DC', freq: 'DC', source: 'BAT BUS', current: '34.1A' }
      },
      {
        id: 'apu', label: 'APU', subsystem: 'apu', icon: '⚡',
        pos: new THREE.Vector3(0, 2, -18), color: '#ef4444',
        elec: { bus: 'APU GEN', voltage: '115V AC', freq: '400Hz', source: 'APU Gen', current: '150A' }
      }
    ];

    markerDefs.forEach(def => {
      const marker = document.createElement('div');
      marker.className = 'marker-3d';
      marker.dataset.subsystem = def.subsystem;
      marker.innerHTML = `
        <div class="marker-ping" style="border-color:${def.color}"></div>
        <div class="marker-dot" style="background:${def.color};box-shadow:0 0 12px ${def.color}, 0 0 24px ${def.color}40">
          <span class="marker-icon">${def.icon}</span>
        </div>
        <div class="marker-line" style="background:linear-gradient(to bottom, ${def.color}, transparent)"></div>
        <div class="marker-card" style="border-color:${def.color}40" data-marker-card="${def.subsystem}">
          <div class="marker-card-title" style="color:${def.color}">${def.icon} ${def.label}</div>
          <div class="marker-card-stats" id="markerStats-${def.id}">
            <div class="mcs-row"><span class="mcs-label">Health</span><span class="mcs-val" style="color:var(--accent-green)">—</span></div>
            <div class="mcs-row"><span class="mcs-label">Temp</span><span class="mcs-val">—</span></div>
            <div class="mcs-row"><span class="mcs-label">Components</span><span class="mcs-val">—</span></div>
            <div class="mcs-row"><span class="mcs-label">Faults</span><span class="mcs-val">0</span></div>
            <div class="mcs-row"><span class="mcs-label">Next Check</span><span class="mcs-val" style="font-size:0.6rem">—</span></div>
          </div>
          <div class="marker-card-elec" id="markerElec-${def.id}" style="display:none">
            <div class="mce-header">⚡ ELECTRICAL</div>
            <div class="mcs-row"><span class="mcs-label">Bus</span><span class="mcs-val" style="color:#38bdf8">${def.elec.bus}</span></div>
            <div class="mcs-row"><span class="mcs-label">Voltage</span><span class="mcs-val" style="color:#22c55e">${def.elec.voltage}</span></div>
            <div class="mcs-row"><span class="mcs-label">Frequency</span><span class="mcs-val">${def.elec.freq}</span></div>
            <div class="mcs-row"><span class="mcs-label">Source</span><span class="mcs-val">${def.elec.source}</span></div>
            <div class="mcs-row"><span class="mcs-label">Current</span><span class="mcs-val" style="color:#f97316">${def.elec.current}</span></div>
          </div>
          <div class="marker-card-sub">Click to inspect →</div>
        </div>
      `;
      marker.style.cssText = 'position:absolute;pointer-events:all;cursor:pointer;transform:translate(-50%,-100%);transition:opacity 0.3s;';

      marker.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.onSubsystemSelect) {
          this.onSubsystemSelect(def.subsystem, def.id);
        }
      });

      this.markerContainer.appendChild(marker);
      this.markers.push({ el: marker, worldPos: def.pos, def });
    });

    // Inject marker CSS
    if (!document.getElementById('marker-styles')) {
      const style = document.createElement('style');
      style.id = 'marker-styles';
      style.textContent = `
        .marker-3d { z-index:10; }
        .marker-dot {
          width: 18px; height: 18px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          position: relative; z-index: 2;
          transition: transform 0.3s, box-shadow 0.3s;
        }
        .marker-icon { font-size: 10px; line-height: 1; }
        .marker-ping {
          position: absolute; top: -4px; left: 50%; transform: translateX(-50%);
          width: 26px; height: 26px; border-radius: 50%;
          border: 2px solid; opacity: 0;
          animation: markerPing 2s ease-out infinite;
        }
        @keyframes markerPing {
          0% { transform: translateX(-50%) scale(0.8); opacity: 0.8; }
          100% { transform: translateX(-50%) scale(2); opacity: 0; }
        }
        .marker-line {
          width: 1px; height: 30px; margin: 0 auto;
          position: relative; z-index: 1;
        }
        .marker-card {
          background: rgba(10,14,26,0.95);
          border: 1px solid; border-radius: 10px;
          padding: 10px 14px; white-space: nowrap;
          backdrop-filter: blur(16px);
          transform: translateY(4px) scale(0.95);
          opacity: 0; pointer-events: none;
          transition: all 0.25s cubic-bezier(0.4,0,0.2,1);
          position: relative; z-index: 3;
          min-width: 180px; text-align: left;
        }
        .marker-card-title {
          font-size: 0.78rem; font-weight: 700;
          font-family: 'Inter', sans-serif;
          letter-spacing: 0.3px; margin-bottom: 8px;
          padding-bottom: 6px; border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        .marker-card-stats, .marker-card-elec { margin-bottom: 6px; }
        .mcs-row {
          display: flex; justify-content: space-between; align-items: center;
          padding: 2px 0; font-family: 'Inter', sans-serif;
        }
        .mcs-label { font-size: 0.65rem; color: rgba(255,255,255,0.45); }
        .mcs-val { font-size: 0.72rem; font-weight: 600; color: rgba(255,255,255,0.9);
          font-family: 'Roboto Mono', monospace; }
        .mce-header {
          font-size: 0.62rem; font-weight: 700; color: #38bdf8; letter-spacing: 1px;
          margin-bottom: 4px; padding-bottom: 3px;
          border-bottom: 1px solid rgba(56,189,248,0.15);
        }
        .marker-card-sub {
          font-size: 0.6rem; color: rgba(56,189,248,0.7);
          margin-top: 6px; text-align: center; font-family: 'Inter', sans-serif;
          padding-top: 5px; border-top: 1px solid rgba(255,255,255,0.06);
        }
        .marker-3d:hover .marker-dot { transform: scale(1.5); }
        .marker-3d:hover .marker-card {
          opacity: 1; transform: translateY(0) scale(1); pointer-events: all;
        }
        .marker-3d:hover .marker-line { height: 40px; }
      `;
      document.head.appendChild(style);
    }
  }

  // Feed real component data into marker hover cards
  updateMarkersWithData(components) {
    if (!this.markers) return;
    const subsystems = {};
    components.forEach(c => {
      const sub = c.subsystem || 'fuselage';
      if (!subsystems[sub]) subsystems[sub] = { comps: [], totalHealth: 0, totalTemp: 0, faults: 0, nextCheck: null };
      subsystems[sub].comps.push(c);
      subsystems[sub].totalHealth += c.health;
      subsystems[sub].totalTemp += c.temperature;
      if (c.warning_status === 'fault' || c.warning_status === 'caution') subsystems[sub].faults++;
      if (c.next_inspection) {
        const d = new Date(c.next_inspection);
        if (!subsystems[sub].nextCheck || d < subsystems[sub].nextCheck) subsystems[sub].nextCheck = d;
      }
    });

    this.markers.forEach(m => {
      const sub = subsystems[m.def.subsystem];
      if (!sub) return;
      const avgHealth = Math.round(sub.totalHealth / sub.comps.length);
      const avgTemp = Math.round(sub.totalTemp / sub.comps.length);
      const hColor = avgHealth >= 90 ? '#22c55e' : avgHealth >= 75 ? '#eab308' : '#ef4444';
      const nextDays = sub.nextCheck ? Math.ceil((sub.nextCheck - new Date()) / (1000 * 60 * 60 * 24)) : null;
      const nextColor = nextDays !== null ? (nextDays < 0 ? '#ef4444' : nextDays < 30 ? '#eab308' : '#22c55e') : '#666';
      const nextLabel = nextDays !== null ? (nextDays < 0 ? `${Math.abs(nextDays)}d OVERDUE` : `${nextDays} days`) : '—';

      const statsEl = m.el.querySelector('.marker-card-stats');
      if (statsEl) {
        statsEl.innerHTML = `
          <div class="mcs-row"><span class="mcs-label">Health</span><span class="mcs-val" style="color:${hColor}">${avgHealth}%</span></div>
          <div class="mcs-row"><span class="mcs-label">Avg Temp</span><span class="mcs-val">${avgTemp}°C</span></div>
          <div class="mcs-row"><span class="mcs-label">Components</span><span class="mcs-val">${sub.comps.length}</span></div>
          <div class="mcs-row"><span class="mcs-label">Faults</span><span class="mcs-val" style="color:${sub.faults > 0 ? '#ef4444' : '#22c55e'}">${sub.faults}</span></div>
          <div class="mcs-row"><span class="mcs-label">Next Check</span><span class="mcs-val" style="color:${nextColor};font-size:0.6rem">${nextLabel}</span></div>
        `;
      }
      // Update the dot color based on health
      const dot = m.el.querySelector('.marker-dot');
      if (dot) {
        dot.style.boxShadow = `0 0 12px ${hColor}, 0 0 24px ${hColor}40`;
      }
    });
  }

  // Toggle electrical info visibility on markers
  toggleElectricalView(show) {
    if (!this.markers) return;
    this.markers.forEach(m => {
      const stats = m.el.querySelector('.marker-card-stats');
      const elec = m.el.querySelector('.marker-card-elec');
      if (stats) stats.style.display = show ? 'none' : 'block';
      if (elec) elec.style.display = show ? 'block' : 'none';
    });
  }

  _updateMarkers() {
    if (!this.markers || this.level !== 1) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;

    this.markers.forEach(m => {
      // Project 3D world position to 2D screen coordinates
      const pos = m.worldPos.clone();
      pos.project(this.camera);

      const x = (pos.x * 0.5 + 0.5) * w;
      const y = (-pos.y * 0.5 + 0.5) * h;

      // Check if marker is in front of camera
      if (pos.z > 0 && pos.z < 1 && x > -50 && x < w + 50 && y > -50 && y < h + 50) {
        m.el.style.left = `${x}px`;
        m.el.style.top = `${y}px`;
        m.el.style.opacity = '1';
      } else {
        m.el.style.opacity = '0';
      }
    });
  }

  _onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate(time) {
    requestAnimationFrame((t) => this._animate(t));
    this.controls.update();
    if (this.level === 2) {
      this.subsystemViewer.animate(time * 0.001);
    }
    // Update 3D marker positions each frame
    this._updateMarkers();
    this.renderer.render(this.scene, this.camera);
  }
}
