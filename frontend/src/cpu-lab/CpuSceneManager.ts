import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  DEFAULT_CAMERA,
  type CameraPreset,
  type LayerId,
} from './cpuContent';
import { buildProceduralCpu } from './ProceduralCpuBuilder';

export interface ProjectedCallout {
  id: LayerId;
  x: number;
  y: number;
  visible: boolean;
}

export interface ProjectedHotspot {
  id: LayerId;
  x: number;
  y: number;
  visible: boolean;
}

export interface ProjectedGuideLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  visible: boolean;
}

export interface ProjectionFrame {
  callouts: ProjectedCallout[];
  hotspots: ProjectedHotspot[];
  guides: ProjectedGuideLine[];
  explodeFactor: number;
}

interface LayerRecord {
  id: LayerId;
  object: THREE.Object3D;
  explodedY: number;
  assembledY: number;
  anchorLocal: THREE.Vector3;
  hotspotLocal: THREE.Vector3;
  halfWidth: number;
  halfDepth: number;
  centerYOffset: number;
  currentOpacity: number;
  targetOpacity: number;
}

const LAYER_ORDER_TOP_TO_BOTTOM: LayerId[] = [
  'Layer_IHS',
  'Layer_Substrate',
  'Layer_Die',
  'Layer_InternalCircuit',
  'Layer_Pins',
];

function createFallbackBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 900;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(800, 520, 40, 800, 450, 920);
  bg.addColorStop(0, '#0f284f');
  bg.addColorStop(0.42, '#07142a');
  bg.addColorStop(1, '#030812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1600, 900);

  // Subtle circuit board bokeh traces
  ctx.strokeStyle = 'rgba(42, 130, 230, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const x = (i * 47) % 1600;
    const y = (i * 83) % 900;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 90, y);
    ctx.lineTo(x + 120, y + 30);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDarkStudioEnvScene(): THREE.Scene {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#05080f');

  // Dark charcoal/navy studio enclosure so non-light directions reflect deep shadows
  const enclosure = new THREE.Mesh(
    new THREE.BoxGeometry(28, 22, 28),
    new THREE.MeshBasicMaterial({
      color: '#05080f',
      side: THREE.BackSide,
    })
  );
  envScene.add(enclosure);

  const addPanel = (
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    rgb: [number, number, number]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    panel.position.set(...pos);
    panel.lookAt(...lookAt);
    envScene.add(panel);
  };

  // 2 crisp overhead/front-left rectangular white-silver softbox panels
  addPanel(9.0, 3.8, [-3.6, 9.5, 4.6], [0, 0, 0], [3.4, 3.6, 4.0]);
  addPanel(7.5, 2.4, [6.2, 8.2, 2.2], [0, 0, 0], [2.4, 2.7, 3.2]);

  // 1 warm subtle side bounce strip (#ffdcb8) for 24K gold pins & copper traces
  addPanel(6.5, 2.8, [8.5, 1.2, 5.5], [0, -0.4, 0], [1.85, 1.52, 1.18]);

  // 2 narrow electric-blue/cyan rim strips along lower/rear sides for gunmetal reflections
  addPanel(10.0, 1.1, [-8.0, -1.8, -5.5], [0, -0.6, 0], [0.0, 1.35, 2.8]);
  addPanel(8.5, 0.9, [7.5, -2.0, -6.0], [0, -0.6, 0], [0.0, 1.9, 2.6]);

  return envScene;
}

function disposeEnvScene(envScene: THREE.Scene): void {
  envScene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => m.dispose());
    }
  });
}

export class CpuSceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget;

  private cpuRoot: THREE.Group | null = null;
  private layers = new Map<LayerId, LayerRecord>();
  private pedestalObj: THREE.Object3D | null = null;
  private bgTexture: THREE.Texture | null = null;
  private focusAccentLight: THREE.PointLight;

  private rafId = 0;
  private lastTime = performance.now();
  private disposed = false;

  // Animation states
  private currentExplode = 1;
  private targetExplode = 1;
  private highlightedLayers = new Set<LayerId>();
  private targetAccentIntensity = 0;
  private targetAccentPos = new THREE.Vector3(1.1, 0.8, 2.3);

  // Camera smooth transition
  private cameraAnimActive = false;
  private cameraTargetPos = new THREE.Vector3(...DEFAULT_CAMERA.position);
  private cameraTargetLook = new THREE.Vector3(...DEFAULT_CAMERA.target);

  // Callbacks (called without framework re-renders)
  private onProjectionUpdate?: (frame: ProjectionFrame) => void;
  private onModelSourceChange?: (source: 'glb' | 'procedural') => void;

  // Reusable vectors for zero-GC per-frame projection
  private tmpVec = new THREE.Vector3();
  private tmpTop = new THREE.Vector3();
  private tmpBot = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    callbacks: {
      onProjectionUpdate?: (frame: ProjectionFrame) => void;
      onModelSourceChange?: (source: 'glb' | 'procedural') => void;
    } = {}
  ) {
    this.container = container;
    this.onProjectionUpdate = callbacks.onProjectionUpdate;
    this.onModelSourceChange = callbacks.onModelSourceChange;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.85;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Backdrop
    this.scene = new THREE.Scene();
    this.bgTexture = createFallbackBackdropTexture();
    this.scene.background = this.bgTexture;
    this.loadBackdropImage();

    // 3. Custom Dark-Studio Softbox HDRI Environment (PMREM)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const studioEnvScene = createDarkStudioEnvScene();
    this.envRenderTarget = this.pmremGenerator.fromScene(studioEnvScene, 0.03);
    disposeEnvScene(studioEnvScene);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.92;

    // 4. Camera
    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    this.camera.position.set(...DEFAULT_CAMERA.position);

    // 5. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...DEFAULT_CAMERA.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 2.8;
    this.controls.maxDistance = 13.5;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 1.6;

    // Cancel camera tween when user grabs controls
    this.controls.addEventListener('start', () => {
      this.cameraAnimActive = false;
    });

    // 6. Studio & Sci-Fi Lighting (deep, moody, high-contrast studio balance)
    const hemiLight = new THREE.HemisphereLight(0x8ec5ff, 0x050d1e, 0.22);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.3);
    keyLight.position.set(4.5, 7.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2.0;
    keyLight.shadow.camera.far = 18.0;
    const shadowExtent = 3.8;
    keyLight.shadow.camera.left = -shadowExtent;
    keyLight.shadow.camera.right = shadowExtent;
    keyLight.shadow.camera.top = shadowExtent;
    keyLight.shadow.camera.bottom = -shadowExtent;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    keyLight.shadow.radius = 2.5;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3ab8ff, 0.6);
    rimLight.position.set(-5.5, 3.8, -4.5);
    this.scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x7eb6f5, 0.28);
    fillLight.position.set(-3.5, 1.2, 4.0);
    this.scene.add(fillLight);

    const pedestalGlow = new THREE.PointLight(0x0066ff, 0.42, 4.2, 2.0);
    pedestalGlow.position.set(0, -1.3, 0.4);
    this.scene.add(pedestalGlow);

    // Subtle clean white studio accent light aimed at focused hardware layer(s)
    this.focusAccentLight = new THREE.PointLight(0xffffff, 0, 6.0, 1.8);
    this.focusAccentLight.position.copy(this.targetAccentPos);
    this.scene.add(this.focusAccentLight);

    // 7. Post-processing (RenderPass + UnrealBloomPass + OutputPass)
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.composer.setSize(width, height);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.24,
      0.28,
      0.92
    );
    this.composer.addPass(this.bloomPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    // 8. Load GLB (with graceful procedural fallback)
    this.loadCpuModel();

    // 9. Resize observer & animation loop
    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.animate();
  }

  private loadBackdropImage(): void {
    const loader = new THREE.TextureLoader();
    loader.load(
      '/images/bg-motherboard.png?v=2',
      (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        if (this.bgTexture) this.bgTexture.dispose();
        this.bgTexture = tex;
        this.scene.background = tex;
        this.updateBackgroundCover();
      },
      undefined,
      () => {
        // Keep procedural fallback backdrop cleanly
      }
    );
  }

  private updateBackgroundCover(): void {
    if (!this.bgTexture || !this.bgTexture.image) return;
    const img = this.bgTexture.image as { width?: number; height?: number };
    if (!img.width || !img.height) return;

    const canvasAspect =
      (this.container.clientWidth || window.innerWidth) /
      (this.container.clientHeight || window.innerHeight);
    const imageAspect = img.width / img.height;

    this.bgTexture.matrixAutoUpdate = false;
    if (canvasAspect > imageAspect) {
      const scaleY = imageAspect / canvasAspect;
      this.bgTexture.matrix.setUvTransform(0, 0, 1, scaleY, 0, 0.5, 0.5);
    } else {
      const scaleX = canvasAspect / imageAspect;
      this.bgTexture.matrix.setUvTransform(0, 0, scaleX, 1, 0, 0.5, 0.5);
    }
  }

  private loadCpuModel(): void {
    const loader = new GLTFLoader();
    loader.load(
      '/models/cpu_exploded.glb?v=3',
      (gltf) => {
        if (this.disposed) return;
        this.mountCpuRoot(gltf.scene, 'glb');
      },
      undefined,
      () => {
        if (this.disposed) return;
        const fallback = buildProceduralCpu();
        this.mountCpuRoot(fallback, 'procedural');
      }
    );
  }

  private findNamedNode(
    root: THREE.Object3D,
    targetName: string
  ): THREE.Object3D | null {
    const exact = root.getObjectByName(targetName);
    if (exact) return exact;

    const lower = targetName.toLowerCase();
    let found: THREE.Object3D | null = null;
    root.traverse((child) => {
      if (found) return;
      const n = child.name.toLowerCase();
      if (n === lower || n.startsWith(lower + '_') || n.startsWith(lower + '.')) {
        found = child;
      }
    });
    return found;
  }

  private mountCpuRoot(
    loadedScene: THREE.Object3D,
    source: 'glb' | 'procedural'
  ): void {
    if (this.cpuRoot) {
      this.scene.remove(this.cpuRoot);
    }
    this.layers.clear();
    this.pedestalObj = null;

    const root = new THREE.Group();
    root.name = 'CPU_Stage_Root';
    root.add(loadedScene);

    // Check if any required layer is missing from GLB; if so, pull from procedural fallback
    let proceduralCache: THREE.Group | null = null;
    const ensureProcedural = () => {
      if (!proceduralCache) proceduralCache = buildProceduralCpu();
      return proceduralCache;
    };

    // First compute raw scale from Layer_IHS / Layer_Substrate / whole model
    loadedScene.updateMatrixWorld(true);
    const layerNodes = new Map<LayerId, THREE.Object3D>();
    for (const id of LAYER_ORDER_TOP_TO_BOTTOM) {
      const node = this.findNamedNode(loadedScene, id);
      if (node) layerNodes.set(id, node);
    }
    const pedestal = this.findNamedNode(loadedScene, 'Pedestal_Base');

    // If GLB had fewer than 3 recognized layers, fall back to full procedural
    if (source === 'glb' && layerNodes.size < 3) {
      const fallback = buildProceduralCpu();
      this.mountCpuRoot(fallback, 'procedural');
      return;
    }

    // Measure horizontal span of the CPU layers to normalize scale cleanly
    const cpuOnlyBox = new THREE.Box3();
    layerNodes.forEach((node) => {
      cpuOnlyBox.expandByObject(node);
    });
    if (cpuOnlyBox.isEmpty()) {
      cpuOnlyBox.setFromObject(loadedScene);
    }

    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    cpuOnlyBox.getSize(rawSize);
    cpuOnlyBox.getCenter(rawCenter);

    const horizSpan = Math.max(rawSize.x, rawSize.z, 0.001);
    const targetSpan = 3.45;
    const uniformScale = targetSpan / horizSpan;

    loadedScene.scale.multiplyScalar(uniformScale);
    loadedScene.position.set(
      -rawCenter.x * uniformScale,
      -rawCenter.y * uniformScale + 0.34,
      -rawCenter.z * uniformScale
    );
    root.updateMatrixWorld(true);

    // Attach missing individual layers if any
    for (const id of LAYER_ORDER_TOP_TO_BOTTOM) {
      if (!layerNodes.has(id)) {
        const fbNode = ensureProcedural().getObjectByName(id);
        if (fbNode) {
          root.add(fbNode);
          layerNodes.set(id, fbNode);
        }
      }
    }
    if (pedestal) {
      this.pedestalObj = pedestal;
    } else {
      const fbPed = ensureProcedural().getObjectByName('Pedestal_Base');
      if (fbPed) {
        root.add(fbPed);
        this.pedestalObj = fbPed;
      }
    }

    // Calibrate loaded/procedural materials for crisp contrast & store original emissive states
    const isUnderPedestal = (obj: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur === this.pedestalObj) return true;
        cur = cur.parent;
      }
      return false;
    };
    const deepNeonBlue = new THREE.Color('#0088ff');
    const maxAnisotropy = Math.min(
      16,
      this.renderer.capabilities.getMaxAnisotropy()
    );

    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const inPedestal = isUnderPedestal(mesh);
        mesh.castShadow = !inPedestal;
        mesh.receiveShadow = true;

        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (!std) return;
          if ('envMapIntensity' in std) {
            std.envMapIntensity = inPedestal ? 0.72 : 0.95;
          }
          // Apply maximum anisotropic filtering to all PBR textures
          const textures = [
            std.map,
            std.normalMap,
            std.roughnessMap,
            std.metalnessMap,
            std.emissiveMap,
          ];
          for (const tex of textures) {
            if (tex) {
              tex.anisotropy = maxAnisotropy;
              tex.needsUpdate = true;
            }
          }
          if ('emissive' in std) {
            const hasEmissive =
              std.emissive.r + std.emissive.g + std.emissive.b > 0.01;
            if (inPedestal && hasEmissive) {
              std.emissiveIntensity = Math.min(std.emissiveIntensity ?? 1, 0.95);
              if (std.emissive.r > 0.35 && std.emissive.g > 0.65) {
                std.emissive.lerp(deepNeonBlue, 0.65);
              }
            }
            if (!std.userData.origEmissive) {
              std.userData.origEmissive = std.emissive.clone();
              std.userData.origEmissiveIntensity = std.emissiveIntensity ?? 1;
            }
          }
          if (std.userData.origOpacity === undefined) {
            std.userData.origOpacity = std.opacity ?? 1;
            std.userData.origTransparent = std.transparent ?? false;
            std.userData.origDepthWrite = std.depthWrite ?? true;
          }
        });
      }
    });

    // Compute per-layer bounding boxes, exploded Y, and tightly stacked assembled Y
    const rawBoxes = new Map<LayerId, THREE.Box3>();
    for (const id of LAYER_ORDER_TOP_TO_BOTTOM) {
      const node = layerNodes.get(id)!;
      node.updateMatrixWorld(true);
      rawBoxes.set(id, new THREE.Box3().setFromObject(node));
    }

    // Stack bottom-up from Layer_Pins when assembled so all layers seal flush with zero air gaps
    const pinsNode = layerNodes.get('Layer_Pins')!;
    const pinsBox = rawBoxes.get('Layer_Pins')!;
    const icBox = rawBoxes.get('Layer_InternalCircuit')!;
    const subBox = rawBoxes.get('Layer_Substrate')!;
    const dieBox = rawBoxes.get('Layer_Die')!;
    const ihsBox = rawBoxes.get('Layer_IHS')!;

    const pinsH = Math.max(pinsBox.max.y - pinsBox.min.y, 0.06);
    const icH = Math.max(icBox.max.y - icBox.min.y, 0.06);
    const subH = Math.max(subBox.max.y - subBox.min.y, 0.05);
    const ihsH = Math.max(ihsBox.max.y - ihsBox.min.y, 0.06);

    const assembledWorldCenterY = new Map<LayerId, number>();

    // 1. Pins remain anchored at base
    const pinsTop = pinsBox.max.y;
    assembledWorldCenterY.set('Layer_Pins', pinsBox.min.y + pinsH * 0.5);

    // 2. InternalCircuit seats tightly flush onto Pins carrier (slight overlap eliminates daylight)
    const icMinY = pinsTop - 0.035;
    const icTop = icMinY + icH;
    assembledWorldCenterY.set('Layer_InternalCircuit', icMinY + icH * 0.5);

    // 3. Substrate seats tightly flush onto InternalCircuit frame
    const subMinY = icTop - 0.04;
    const subTop = subMinY + subH;
    assembledWorldCenterY.set('Layer_Substrate', subMinY + subH * 0.5);

    // 4. Die tucks neatly inside the sealed Substrate/IHS package cavity (never props the lid open)
    const dieH = Math.max(dieBox.max.y - dieBox.min.y, 0.04);
    const dieCenterY = Math.min(subTop - dieH * 0.25, icTop + 0.01);
    assembledWorldCenterY.set('Layer_Die', dieCenterY);

    // 5. IHS lid seats flush directly down onto the Substrate surface with zero gap
    const ihsMinY = subTop - 0.055;
    assembledWorldCenterY.set('Layer_IHS', ihsMinY + ihsH * 0.5);

    // Convert world Y delta into each layer node's actual parent local space
    const parentWorldScale = new THREE.Vector3();
    for (const id of LAYER_ORDER_TOP_TO_BOTTOM) {
      const node = layerNodes.get(id)!;
      const box = rawBoxes.get(id)!;
      const boxCenter = new THREE.Vector3();
      const boxSize = new THREE.Vector3();
      box.getCenter(boxCenter);
      box.getSize(boxSize);

      let parentScaleY = 1;
      if (node.parent) {
        node.parent.getWorldScale(parentWorldScale);
        parentScaleY = parentWorldScale.y || 1;
      }
      const targetWorldCenter = assembledWorldCenterY.get(id) ?? boxCenter.y;
      const worldDeltaY = targetWorldCenter - boxCenter.y;
      const explodedY = node.position.y;
      const assembledY = explodedY + worldDeltaY / parentScaleY;

      // Left-edge anchor in world-offset relative to node origin
      const anchorWorld = new THREE.Vector3(
        box.min.x,
        boxCenter.y,
        boxCenter.z
      );
      const anchorLocal = node.worldToLocal(anchorWorld.clone());

      // Front-right / upper-surface hotspot anchor for the glowing white inspection button
      const hotspotWorld = new THREE.Vector3(
        boxCenter.x + boxSize.x * 0.22,
        box.max.y + 0.02,
        boxCenter.z + boxSize.z * 0.18
      );
      const hotspotLocal = node.worldToLocal(hotspotWorld.clone());

      this.layers.set(id, {
        id,
        object: node,
        explodedY,
        assembledY,
        anchorLocal,
        hotspotLocal,
        halfWidth: boxSize.x * 0.5,
        halfDepth: boxSize.z * 0.5,
        centerYOffset: boxCenter.y - pinsNode.position.y,
        currentOpacity: 1,
        targetOpacity: 1,
      });
    }

    this.cpuRoot = root;
    this.scene.add(root);
    this.applyLayerPositions();
    this.applyHighlights();
    this.onModelSourceChange?.(source);
  }

  public setExplodeTarget(factor: number): void {
    this.targetExplode = Math.max(0, Math.min(1, factor));
  }

  public setAutoRotate(enabled: boolean): void {
    this.controls.autoRotate = enabled;
  }

  public setPanMode(enabled: boolean): void {
    if (enabled) {
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      };
    } else {
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      };
    }
  }

  public toggleZoom(zoomedIn: boolean): void {
    const dir = new THREE.Vector3()
      .subVectors(this.camera.position, this.controls.target)
      .normalize();
    const targetDist = zoomedIn ? 4.4 : 7.3;
    this.cameraTargetLook.copy(this.controls.target);
    this.cameraTargetPos
      .copy(this.controls.target)
      .addScaledVector(dir, targetDist);
    this.cameraAnimActive = true;
  }

  public focusCamera(preset: CameraPreset): void {
    this.cameraTargetPos.set(...preset.position);
    this.cameraTargetLook.set(...preset.target);
    this.cameraAnimActive = true;
  }

  public setHighlightLayers(layerIds: LayerId[]): void {
    this.highlightedLayers = new Set(layerIds);
    this.applyHighlights();
  }

  public resetView(): void {
    this.targetExplode = 1;
    this.controls.autoRotate = false;
    this.setPanMode(false);
    this.highlightedLayers.clear();
    this.applyHighlights();
    this.focusCamera(DEFAULT_CAMERA);
  }

  private applyLayerPositions(): void {
    this.layers.forEach((rec) => {
      rec.object.position.y = THREE.MathUtils.lerp(
        rec.assembledY,
        rec.explodedY,
        this.currentExplode
      );
    });
  }

  private applyLayerOpacity(rec: LayerRecord): void {
    const factor = rec.currentOpacity;
    const isFull = factor >= 0.985;

    rec.object.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      mats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (!std) return;
        const origOpacity = (std.userData.origOpacity as number | undefined) ?? 1;
        const origTransparent =
          (std.userData.origTransparent as boolean | undefined) ?? false;
        const origDepthWrite =
          (std.userData.origDepthWrite as boolean | undefined) ?? true;

        if (isFull) {
          std.opacity = origOpacity;
          std.transparent = origTransparent;
          std.depthWrite = origDepthWrite;
        } else {
          std.opacity = origOpacity * factor;
          std.transparent = true;
          std.depthWrite = false;
        }
      });
    });
  }

  private applyHighlights(): void {
    const hasSelection = this.highlightedLayers.size > 0;
    let sumY = 0;
    let countY = 0;

    this.layers.forEach((rec, id) => {
      const isFocused = !hasSelection || this.highlightedLayers.has(id);
      rec.targetOpacity = isFocused ? 1 : 0.3;

      if (hasSelection && this.highlightedLayers.has(id)) {
        rec.object.updateMatrixWorld(true);
        const worldAnchor = rec.hotspotLocal.clone();
        rec.object.localToWorld(worldAnchor);
        sumY += worldAnchor.y;
        countY++;
      }
    });

    if (countY > 0) {
      this.targetAccentPos.set(1.1, sumY / countY + 0.65, 2.3);
      this.targetAccentIntensity = 0.55;
    } else {
      this.targetAccentIntensity = 0;
    }
  }

  private projectToScreen(
    worldPos: THREE.Vector3,
    width: number,
    height: number
  ): { x: number; y: number; visible: boolean } {
    this.tmpVec.copy(worldPos).project(this.camera);
    const visible = this.tmpVec.z >= -1 && this.tmpVec.z <= 1;
    return {
      x: (this.tmpVec.x * 0.5 + 0.5) * width,
      y: (-this.tmpVec.y * 0.5 + 0.5) * height,
      visible,
    };
  }

  private emitProjections(): void {
    if (!this.onProjectionUpdate || this.layers.size === 0) return;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    const callouts: ProjectedCallout[] = [];
    const hotspots: ProjectedHotspot[] = [];
    for (const id of LAYER_ORDER_TOP_TO_BOTTOM) {
      const rec = this.layers.get(id);
      if (!rec) continue;
      rec.object.updateMatrixWorld(true);
      const worldAnchor = rec.anchorLocal.clone();
      rec.object.localToWorld(worldAnchor);
      const pt = this.projectToScreen(worldAnchor, width, height);
      callouts.push({ id, x: pt.x, y: pt.y, visible: pt.visible });

      const worldHotspot = rec.hotspotLocal.clone();
      rec.object.localToWorld(worldHotspot);
      const hpt = this.projectToScreen(worldHotspot, width, height);
      hotspots.push({ id, x: hpt.x, y: hpt.y, visible: hpt.visible });
    }

    // 4 vertical dashed alignment guide lines between top (IHS) and bottom (Pins)
    const guides: ProjectedGuideLine[] = [];
    const topRec = this.layers.get('Layer_IHS');
    const botRec = this.layers.get('Layer_Pins');
    if (topRec && botRec) {
      const topBox = new THREE.Box3().setFromObject(topRec.object);
      const botBox = new THREE.Box3().setFromObject(botRec.object);
      const corners: [number, number][] = [
        [botBox.min.x + 0.08, botBox.min.z + 0.08],
        [botBox.max.x - 0.08, botBox.min.z + 0.08],
        [botBox.min.x + 0.08, botBox.max.z - 0.08],
        [botBox.max.x - 0.08, botBox.max.z - 0.08],
      ];
      for (const [cx, cz] of corners) {
        this.tmpTop.set(cx, topBox.min.y, cz);
        this.tmpBot.set(cx, botBox.max.y, cz);
        const p1 = this.projectToScreen(this.tmpTop, width, height);
        const p2 = this.projectToScreen(this.tmpBot, width, height);
        guides.push({
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          visible: p1.visible && p2.visible,
        });
      }
    }

    this.onProjectionUpdate({
      callouts,
      hotspots,
      guides,
      explodeFactor: this.currentExplode,
    });
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    // Smooth explode interpolation
    if (Math.abs(this.currentExplode - this.targetExplode) > 0.0005) {
      const alpha = 1 - Math.exp(-6.5 * dt);
      this.currentExplode = THREE.MathUtils.lerp(
        this.currentExplode,
        this.targetExplode,
        alpha
      );
      this.applyLayerPositions();
    } else if (this.currentExplode !== this.targetExplode) {
      this.currentExplode = this.targetExplode;
      this.applyLayerPositions();
    }

    // Smooth non-focused layer dimming & targeted white studio accent light
    const dimAlpha = 1 - Math.exp(-8.0 * dt);
    this.layers.forEach((rec) => {
      if (Math.abs(rec.currentOpacity - rec.targetOpacity) > 0.002) {
        rec.currentOpacity = THREE.MathUtils.lerp(
          rec.currentOpacity,
          rec.targetOpacity,
          dimAlpha
        );
        this.applyLayerOpacity(rec);
      } else if (rec.currentOpacity !== rec.targetOpacity) {
        rec.currentOpacity = rec.targetOpacity;
        this.applyLayerOpacity(rec);
      }
    });

    this.focusAccentLight.position.lerp(this.targetAccentPos, dimAlpha);
    this.focusAccentLight.intensity = THREE.MathUtils.lerp(
      this.focusAccentLight.intensity,
      this.targetAccentIntensity,
      dimAlpha
    );

    // Smooth camera preset transition
    if (this.cameraAnimActive) {
      const alpha = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(this.cameraTargetPos, alpha);
      this.controls.target.lerp(this.cameraTargetLook, alpha);
      if (
        this.camera.position.distanceTo(this.cameraTargetPos) < 0.015 &&
        this.controls.target.distanceTo(this.cameraTargetLook) < 0.015
      ) {
        this.cameraAnimActive = false;
      }
    }

    this.controls.update();
    this.composer.render();
    this.emitProjections();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
    this.updateBackgroundCover();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.controls.dispose();
    this.composer.dispose();
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    if (this.bgTexture) this.bgTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
