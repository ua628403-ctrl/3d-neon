import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import { buildLevelData, SKINS } from '../data/gameData';
import {
  CheckpointData,
  CoinData,
  GameState,
  HazardData,
  HudSnapshot,
  LevelData,
  PlatformData,
} from '../types/game';

interface PlatformRuntime {
  data: PlatformData;
  mesh: THREE.Group;
  origX: number;
  origY: number;
  fallTimer: number;
  dropped: boolean;
}

interface HazardRuntime {
  data: HazardData;
  mesh: THREE.Group;
}

interface CoinRuntime {
  data: CoinData;
  mesh: THREE.Group;
}

interface CheckpointRuntime {
  data: CheckpointData;
  mesh: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
}

interface ParticleRuntime {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCheckpointToast: (message: string) => void;
  onPlayerFail: (levelNum: number) => void;
  onPlayerWin: (result: {
    levelNum: number;
    levelData: LevelData;
    elapsed: number;
    runCoins: number;
  }) => void;
  onContextLostChange?: (lost: boolean) => void;
}

// Pre-allocated math helpers (zero GC in render loop)
const _dummyObj = new THREE.Object3D();
const _lookTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
      const renderable = obj as THREE.Mesh;
      if (renderable.geometry) {
        renderable.geometry.dispose();
      }
      if (renderable.material) {
        if (Array.isArray(renderable.material)) {
          renderable.material.forEach((m) => m.dispose());
        } else {
          renderable.material.dispose();
        }
      }
    }
  });
}

export class NeonArcadeEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture | null = null;
  private isSoftwareGl: boolean;

  private gridHelper: THREE.GridHelper;
  private lavaMesh: THREE.Mesh;
  private starField: THREE.InstancedMesh;
  private levelGroup: THREE.Group;
  private showcaseGroup: THREE.Group;
  private pinkLight: THREE.PointLight;
  private dirLight: THREE.DirectionalLight;

  // Player composite group
  private playerGroup: THREE.Group;
  private playerBody: THREE.Group;
  private torsoMat: THREE.MeshStandardMaterial;
  private coreMat: THREE.MeshStandardMaterial;
  private leftBoot: THREE.Mesh;
  private rightBoot: THREE.Mesh;

  // Shared particle geometry
  private partGeo: THREE.BoxGeometry;
  private particles: ParticleRuntime[] = [];

  // Runtime state
  public gameState: GameState = 'menu';
  public currentLevelNum = 1;
  private activeSkinId = 'cyan';
  private levelData: LevelData | null = null;
  private levelMeshes: {
    platforms: PlatformRuntime[];
    hazards: HazardRuntime[];
    coins: CoinRuntime[];
    checkpoints: CheckpointRuntime[];
    portal: THREE.Group | null;
  } = { platforms: [], hazards: [], coins: [], checkpoints: [], portal: null };

  private player = {
    x: 0,
    y: 1.6,
    vx: 0,
    vy: 0,
    jumpsLeft: 2,
    grounded: false,
    sliding: false,
    spawnX: 0,
    spawnY: 1.6,
    runCoins: 0,
    elapsed: 0,
  };

  public keys = {
    left: false,
    right: false,
    jump: false,
    slide: false,
  };

  private callbacks: EngineCallbacks;
  private frameId = 0;
  private lastTime = performance.now();
  private hudTimerAccumulator = 0;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0C0E19);
    this.scene.fog = new THREE.FogExp2(0x0C0E19, 0.026);

    // Studio RoomEnvironment IBL
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      140,
    );
    this.camera.position.set(0, 4.5, 11);

    // Three-point + Hemisphere lighting rig
    const hemi = new THREE.HemisphereLight(0x8899CC, 0x191B26, 0.85);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xDBFCFF, 1.15);
    this.dirLight.position.set(8, 16, 10);
    if (!this.isSoftwareGl) {
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.width = 1024;
      this.dirLight.shadow.mapSize.height = 1024;
      const d = 18;
      this.dirLight.shadow.camera.left = -d;
      this.dirLight.shadow.camera.right = d;
      this.dirLight.shadow.camera.top = d;
      this.dirLight.shadow.camera.bottom = -d;
      this.dirLight.shadow.camera.near = 0.5;
      this.dirLight.shadow.camera.far = 45;
      this.dirLight.shadow.bias = -0.0005;
      this.dirLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.pinkLight = new THREE.PointLight(0xFF2A85, 1.4, 42);
    this.pinkLight.position.set(-5, 6, 4);
    this.scene.add(this.pinkLight);

    // Background neon grid + lava floor
    this.gridHelper = new THREE.GridHelper(220, 90, 0x9D4EDD, 0x1D1F2B);
    this.gridHelper.position.y = -4.2;
    this.scene.add(this.gridHelper);

    const lavaGeo = new THREE.PlaneGeometry(300, 34);
    const lavaMat = new THREE.MeshBasicMaterial({
      color: 0xE30071,
      transparent: true,
      opacity: 0.38,
    });
    this.lavaMesh = new THREE.Mesh(lavaGeo, lavaMat);
    this.lavaMesh.rotation.x = -Math.PI / 2;
    this.lavaMesh.position.y = -4.0;
    this.scene.add(this.lavaMesh);

    // Atmospheric instanced starfield pillars/nodes in background
    const starGeo = new THREE.OctahedronGeometry(0.14, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xDBFCFF });
    const starCount = 140;
    this.starField = new THREE.InstancedMesh(starGeo, starMat, starCount);
    for (let i = 0; i < starCount; i++) {
      const sx = ((i * 73) % 240) - 40;
      const sy = ((i * 37) % 26) - 2;
      const sz = -10 - ((i * 29) % 38);
      _dummyObj.position.set(sx, sy, sz);
      const scale = 0.6 + ((i * 19) % 10) * 0.08;
      _dummyObj.scale.setScalar(scale);
      _dummyObj.updateMatrix();
      this.starField.setMatrixAt(i, _dummyObj.matrix);
    }
    this.starField.instanceMatrix.needsUpdate = true;
    this.starField.frustumCulled = false;
    this.starField.computeBoundingSphere();
    this.scene.add(this.starField);

    // Level & Showcase groups
    this.levelGroup = new THREE.Group();
    this.scene.add(this.levelGroup);

    this.showcaseGroup = this.buildMenuShowcase();
    this.scene.add(this.showcaseGroup);

    // Composite 7-part Procedural Runner Character
    this.playerGroup = new THREE.Group();
    this.playerBody = new THREE.Group();
    this.torsoMat = new THREE.MeshStandardMaterial({
      color: 0x00F0FF,
      emissive: 0x00848D,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.65,
    });
    this.coreMat = new THREE.MeshStandardMaterial({
      color: 0xFFFFFF,
      emissive: 0x00F0FF,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.2,
    });
    const darkArmorMat = new THREE.MeshStandardMaterial({
      color: 0x1D1F2B,
      roughness: 0.55,
      metalness: 0.8,
    });

    // 1. Primary torso chassis
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.72, 0.66), this.torsoMat);
    torsoMesh.position.y = 0.05;
    torsoMesh.castShadow = !this.isSoftwareGl;
    this.playerBody.add(torsoMesh);

    // 2. Helmet crown cowl
    const crownMesh = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.60), darkArmorMat);
    crownMesh.position.y = 0.43;
    this.playerBody.add(crownMesh);

    // 3. Visor strip
    const visorMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
    const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.70), visorMat);
    visorMesh.position.set(0.18, 0.24, 0);
    this.playerBody.add(visorMesh);

    // 4. Chest energy core
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), this.coreMat);
    chestCore.position.set(0.32, 0.02, 0);
    this.playerBody.add(chestCore);

    // 5. Rear stabilizer fin
    const finMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.22), darkArmorMat);
    finMesh.position.set(-0.36, 0.12, 0);
    finMesh.rotation.z = 0.22;
    this.playerBody.add(finMesh);

    // 6 & 7. Left & Right articulated boots
    const bootGeo = new THREE.BoxGeometry(0.32, 0.24, 0.24);
    this.leftBoot = new THREE.Mesh(bootGeo, darkArmorMat);
    this.leftBoot.position.set(0, -0.40, -0.18);
    this.playerBody.add(this.leftBoot);

    this.rightBoot = new THREE.Mesh(bootGeo, darkArmorMat);
    this.rightBoot.position.set(0, -0.40, 0.18);
    this.playerBody.add(this.rightBoot);

    this.playerGroup.add(this.playerBody);
    this.playerGroup.visible = false;
    this.scene.add(this.playerGroup);

    this.partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    window.addEventListener('resize', this.handleResize);

    soundEngine.setPlayingChecker(() => this.gameState === 'playing');
    this.lastTime = performance.now();
    this.startLoop();
  }

  private buildMenuShowcase(): THREE.Group {
    const group = new THREE.Group();

    const deckGeo = new THREE.BoxGeometry(7.2, 0.9, 4.4);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x1D1F2B,
      emissive: 0x00F0FF,
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.7,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.set(0, -0.5, 0);
    deck.add(new THREE.LineSegments(new THREE.EdgesGeometry(deckGeo), new THREE.LineBasicMaterial({ color: 0x00F0FF })));
    group.add(deck);

    const stepGeo = new THREE.BoxGeometry(3.8, 0.9, 4.0);
    const stepMat = new THREE.MeshStandardMaterial({
      color: 0x1D1F2B,
      emissive: 0x9D4EDD,
      emissiveIntensity: 0.28,
      roughness: 0.3,
      metalness: 0.7,
    });
    const step1 = new THREE.Mesh(stepGeo, stepMat);
    step1.position.set(-7.5, 0.6, 0);
    step1.add(new THREE.LineSegments(new THREE.EdgesGeometry(stepGeo), new THREE.LineBasicMaterial({ color: 0x9D4EDD })));
    group.add(step1);

    const step2 = new THREE.Mesh(stepGeo, stepMat);
    step2.position.set(7.5, 0.9, 0);
    step2.add(new THREE.LineSegments(new THREE.EdgesGeometry(stepGeo), new THREE.LineBasicMaterial({ color: 0x00E676 })));
    group.add(step2);

    const portal = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.16, 12, 32),
      new THREE.MeshStandardMaterial({ color: 0x00E676, emissive: 0x00E676, emissiveIntensity: 0.8 }),
    );
    portal.position.set(7.8, 2.8, 0);
    group.add(portal);

    return group;
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLostChange?.(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLostChange?.(false);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  };

  public setSkin(skinId: string): void {
    this.activeSkinId = skinId;
    const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0];
    this.torsoMat.color.setHex(skin.color);
    this.torsoMat.emissive.setHex(skin.emissive);
    this.coreMat.emissive.setHex(skin.color);
  }

  public clearLevel(): void {
    while (this.levelGroup.children.length > 0) {
      const child = this.levelGroup.children[0];
      this.levelGroup.remove(child);
      disposeObjectTree(child);
    }
    this.levelMeshes = { platforms: [], hazards: [], coins: [], checkpoints: [], portal: null };
  }

  public loadLevel(lvlNum: number, skinId: string): void {
    this.currentLevelNum = lvlNum;
    this.setSkin(skinId);
    this.levelData = buildLevelData(lvlNum);
    this.clearLevel();

    this.showcaseGroup.visible = false;
    this.playerGroup.visible = true;

    this.player.x = 0;
    this.player.y = 1.6;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.jumpsLeft = 2;
    this.player.grounded = false;
    this.player.sliding = false;
    this.player.spawnX = 0;
    this.player.spawnY = 1.6;
    this.player.runCoins = 0;
    this.player.elapsed = 0;
    this.keys.left = false;
    this.keys.right = false;
    this.keys.slide = false;

    // Snap camera immediately on level start so there's no sweeping lag from menu
    this.camera.position.set(2.4, 3.6, 11);
    this.camera.lookAt(2.4, 2.4, 0);

    // Build composite platforms
    const underMat = new THREE.MeshStandardMaterial({ color: 0x0C0E19, roughness: 0.7, metalness: 0.4 });

    this.levelData.platforms.forEach((p) => {
      const pGroup = new THREE.Group();
      pGroup.position.set(p.x, p.y, 0);

      const topGeo = new THREE.BoxGeometry(p.w, p.h * 0.65, p.d);
      const topMat = new THREE.MeshStandardMaterial({
        color: 0x1D1F2B,
        emissive: p.color,
        emissiveIntensity: 0.28,
        roughness: 0.28,
        metalness: 0.72,
      });
      const topMesh = new THREE.Mesh(topGeo, topMat);
      topMesh.position.y = p.h * 0.175;
      topMesh.receiveShadow = !this.isSoftwareGl;
      topMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(topGeo), new THREE.LineBasicMaterial({ color: p.color })));
      pGroup.add(topMesh);

      const underGeo = new THREE.BoxGeometry(Math.max(0.5, p.w - 0.35), p.h * 0.35, p.d * 0.82);
      const underMesh = new THREE.Mesh(underGeo, underMat.clone());
      underMesh.position.y = -p.h * 0.325;
      pGroup.add(underMesh);

      this.levelGroup.add(pGroup);
      this.levelMeshes.platforms.push({
        data: p,
        mesh: pGroup,
        origX: p.x,
        origY: p.y,
        fallTimer: -1,
        dropped: false,
      });
    });

    // Build composite hazards
    this.levelData.hazards.forEach((h) => {
      const hGroup = new THREE.Group();
      if (h.type === 'spike') {
        hGroup.position.set(h.x, h.y + 0.25, 0);
        const coneGeo = new THREE.ConeGeometry(0.44, 0.92, 4);
        const coneMat = new THREE.MeshStandardMaterial({
          color: 0xFF2A85,
          emissive: 0xE30071,
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.5,
        });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        hGroup.add(cone);

        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.5, 0.14, 8),
          new THREE.MeshStandardMaterial({ color: 0x191B26, roughness: 0.6, metalness: 0.8 }),
        );
        collar.position.y = -0.38;
        hGroup.add(collar);
      } else if (h.type === 'rotator') {
        const len = h.len ?? 2.2;
        hGroup.position.set(h.x, h.y, 0);
        const barMat = new THREE.MeshStandardMaterial({
          color: 0xFF2A85,
          emissive: 0xE30071,
          emissiveIntensity: 0.8,
          roughness: 0.2,
          metalness: 0.6,
        });
        const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.26, 0.42), barMat);
        hGroup.add(bar);

        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.56, 12),
          new THREE.MeshStandardMaterial({ color: 0x272935, roughness: 0.4, metalness: 0.85 }),
        );
        hub.rotation.x = Math.PI / 2;
        hGroup.add(hub);
      } else {
        hGroup.position.set(h.x, h.y, 0);
        const wallMat = new THREE.MeshStandardMaterial({
          color: 0x9D4EDD,
          emissive: 0x6A0BAA,
          emissiveIntensity: 0.75,
          roughness: 0.25,
          metalness: 0.5,
        });
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.72, 3.3), wallMat);
        hGroup.add(wall);

        const capMat = new THREE.MeshStandardMaterial({ color: 0x1D1F2B, roughness: 0.5, metalness: 0.85 });
        const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 3.4), capMat);
        topCap.position.y = 0.88;
        hGroup.add(topCap);

        const botCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 3.4), capMat);
        botCap.position.y = -0.88;
        hGroup.add(botCap);
      }
      this.levelGroup.add(hGroup);
      this.levelMeshes.hazards.push({ data: h, mesh: hGroup });
    });

    // Build composite coins
    this.levelData.coins.forEach((c) => {
      const cGroup = new THREE.Group();
      cGroup.position.set(c.x, c.y, 0);

      const outerMat = new THREE.MeshStandardMaterial({
        color: 0xFFD600,
        emissive: 0x997A00,
        emissiveIntensity: 0.7,
        metalness: 0.85,
        roughness: 0.2,
      });
      const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 16), outerMat);
      outerRing.rotation.x = Math.PI / 2;
      cGroup.add(outerRing);

      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshBasicMaterial({ color: 0xFFF8CC }),
      );
      cGroup.add(core);

      this.levelGroup.add(cGroup);
      this.levelMeshes.coins.push({ data: c, mesh: cGroup });
    });

    // Build checkpoints
    this.levelData.checkpoints.forEach((cp) => {
      const cpGroup = new THREE.Group();
      cpGroup.position.set(cp.x, cp.y + 1.1, -1.3);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0x00F0FF,
        emissive: 0x00848D,
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.6,
      });
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 0.28), beaconMat);
      cpGroup.add(pylon);

      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 20), beaconMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.8;
      cpGroup.add(halo);

      this.levelGroup.add(cpGroup);
      this.levelMeshes.checkpoints.push({ data: cp, mesh: cpGroup, beaconMat });
    });

    // Finish portal
    const portalGroup = new THREE.Group();
    portalGroup.position.set(this.levelData.finish.x, this.levelData.finish.y, 0);

    const portalMat = new THREE.MeshStandardMaterial({
      color: 0x00E676,
      emissive: 0x00E676,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.6,
    });
    const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.18, 12, 32), portalMat);
    portalGroup.add(outerTorus);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.07, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xDBFCFF }),
    );
    portalGroup.add(innerRing);

    this.levelGroup.add(portalGroup);
    this.levelMeshes.portal = portalGroup;

    this.emitHud();
  }

  public startLevel(lvlNum: number, skinId: string): void {
    this.loadLevel(lvlNum, skinId);
    this.gameState = 'playing';
    soundEngine.startMusic();
  }

  public returnToMenu(): void {
    soundEngine.stopMusic();
    this.gameState = 'menu';
    this.clearLevel();
    this.playerGroup.visible = false;
    this.showcaseGroup.visible = true;
    this.levelData = null;
  }

  public pause(): void {
    if (this.gameState === 'playing') {
      this.gameState = 'paused';
    }
  }

  public resume(): void {
    if (this.gameState === 'paused') {
      this.gameState = 'playing';
    }
  }

  public respawnAtCheckpoint(): void {
    this.player.x = this.player.spawnX;
    this.player.y = this.player.spawnY;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.jumpsLeft = 2;
    this.keys.left = false;
    this.keys.right = false;
    this.keys.slide = false;

    this.levelMeshes.platforms.forEach((pm) => {
      if (pm.data.type === 'falling') {
        pm.mesh.position.set(pm.origX, pm.origY, 0);
        pm.fallTimer = -1;
        pm.dropped = false;
      }
    });
    this.gameState = 'playing';
  }

  public triggerJump(): void {
    if (this.gameState !== 'playing') return;
    if (this.player.jumpsLeft > 0) {
      const isDouble = !this.player.grounded && this.player.jumpsLeft === 1;
      this.player.vy = isDouble ? 11.4 : 12.2;
      this.player.grounded = false;
      this.player.jumpsLeft--;
      if (isDouble) {
        soundEngine.doubleJump();
        this.spawnParticles(this.player.x, this.player.y - 0.4, 0, 0x9D4EDD, 8);
      } else {
        soundEngine.jump();
        this.spawnParticles(this.player.x, this.player.y - 0.5, 0, 0x00F0FF, 6);
      }
    }
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.partGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: (Math.random() - 0.5) * 6,
        vy: Math.random() * 5 + 1,
        vz: (Math.random() - 0.5) * 4,
        life: 0.5,
      });
    }
  }

  private emitHud(): void {
    if (!this.levelData) return;
    this.callbacks.onHudUpdate({
      levelNum: this.currentLevelNum,
      tierName: this.levelData.tier.name,
      isBoss: this.levelData.isBoss,
      runCoins: this.player.runCoins,
      elapsed: this.player.elapsed,
    });
  }

  private updatePhysics(dt: number, timeSec: number): void {
    if (!this.levelData) return;

    // Horizontal movement
    const moveDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const targetVx = moveDir * 9.2;
    this.player.vx += (targetVx - this.player.vx) * Math.min(1, dt * 14);
    this.player.x += this.player.vx * dt;

    // Slide scale
    this.player.sliding = this.keys.slide;
    this.playerGroup.scale.y = this.player.sliding ? 0.55 : 1.0;

    // Gravity
    this.player.vy -= (this.player.sliding ? 42 : 28) * dt;
    this.player.y += this.player.vy * dt;

    // Moving & falling platforms
    for (let i = 0; i < this.levelMeshes.platforms.length; i++) {
      const pm = this.levelMeshes.platforms[i];
      const p = pm.data;
      if (p.type === 'moving') {
        const offset =
          Math.sin(timeSec * (p.moveSpeed ?? 1.5) + (p.phase ?? 0)) * (p.moveAmp ?? 1.4);
        if (p.moveAxis === 'x') pm.mesh.position.x = pm.origX + offset;
        else pm.mesh.position.y = pm.origY + offset;
      } else if (p.type === 'falling') {
        if (pm.fallTimer > 0) {
          pm.fallTimer -= dt;
          pm.mesh.position.x = pm.origX + (Math.random() - 0.5) * 0.12;
          if (pm.fallTimer <= 0) pm.dropped = true;
        }
        if (pm.dropped) {
          pm.mesh.position.y -= 10 * dt;
        }
      }
    }

    // Platform collisions (top landing)
    this.player.grounded = false;
    const halfH = this.player.sliding ? 0.28 : 0.52;
    const halfW = 0.34;

    for (let i = 0; i < this.levelMeshes.platforms.length; i++) {
      const pm = this.levelMeshes.platforms[i];
      if (pm.dropped && pm.mesh.position.y < -6) continue;
      const px = pm.mesh.position.x;
      const py = pm.mesh.position.y;
      const pw = pm.data.w / 2;
      const ph = pm.data.h / 2;

      if (this.player.x + halfW > px - pw && this.player.x - halfW < px + pw) {
        const platTop = py + ph;
        if (
          this.player.vy <= 0 &&
          this.player.y - halfH <= platTop + 0.15 &&
          this.player.y - halfH >= platTop - 0.55
        ) {
          this.player.y = platTop + halfH;
          this.player.vy = 0;
          this.player.grounded = true;
          this.player.jumpsLeft = 2;
          if (pm.data.type === 'falling' && pm.fallTimer < 0 && !pm.dropped) {
            pm.fallTimer = 0.45;
          }
        }
      }
    }

    // Hazards update & collision
    for (let i = 0; i < this.levelMeshes.hazards.length; i++) {
      const hm = this.levelMeshes.hazards[i];
      const h = hm.data;
      if (h.type === 'rotator') {
        hm.mesh.rotation.z = timeSec * (h.speed ?? 2.0);
      } else if (h.type === 'wall') {
        hm.mesh.position.y =
          (h.baseY ?? h.y) + Math.sin(timeSec * (h.speed ?? 2.2) + (h.phase ?? 0)) * 1.4;
      }

      const dx = Math.abs(this.player.x - hm.mesh.position.x);
      const dy = Math.abs(this.player.y - hm.mesh.position.y);
      const hitX = h.type === 'rotator' ? 0.65 : 0.52;
      const hitY = h.type === 'wall' ? (this.player.sliding ? 0.65 : 1.0) : 0.65;

      if (dx < hitX && dy < hitY) {
        this.triggerFail();
        return;
      }
    }

    // Coins
    for (let i = 0; i < this.levelMeshes.coins.length; i++) {
      const cm = this.levelMeshes.coins[i];
      if (cm.data.collected) continue;
      cm.mesh.rotation.y = timeSec * 3.5;
      if (Math.hypot(this.player.x - cm.data.x, this.player.y - cm.data.y) < 1.05) {
        cm.data.collected = true;
        cm.mesh.visible = false;
        this.player.runCoins++;
        soundEngine.coin();
        this.spawnParticles(cm.data.x, cm.data.y, 0, 0xFFD600, 10);
        this.emitHud();
      }
    }

    // Checkpoints
    for (let i = 0; i < this.levelMeshes.checkpoints.length; i++) {
      const cpm = this.levelMeshes.checkpoints[i];
      if (!cpm.data.activated && Math.abs(this.player.x - cpm.data.x) < 1.0) {
        cpm.data.activated = true;
        cpm.beaconMat.color.setHex(0x00E676);
        cpm.beaconMat.emissive.setHex(0x00E676);
        this.player.spawnX = cpm.data.x;
        this.player.spawnY = cpm.data.y + 1.2;
        soundEngine.checkpoint();
        this.callbacks.onCheckpointToast('Checkpoint Activated');
      }
    }

    // Finish portal
    if (this.levelMeshes.portal) {
      this.levelMeshes.portal.rotation.z = timeSec * 2.2;
      if (
        Math.hypot(
          this.player.x - this.levelData.finish.x,
          this.player.y - this.levelData.finish.y,
        ) < 1.55
      ) {
        this.triggerWin();
        return;
      }
    }

    // Lava / fall check
    if (this.player.y < -3.6) {
      this.triggerFail();
      return;
    }

    // Player visual tilt, stride & smooth camera follow
    this.playerGroup.position.set(this.player.x, this.player.y, 0);
    this.playerBody.rotation.z = -this.player.vx * 0.03;

    if (this.player.grounded && Math.abs(this.player.vx) > 0.6) {
      const stride = Math.sin(timeSec * 16) * 0.16;
      this.leftBoot.position.x = stride;
      this.rightBoot.position.x = -stride;
    } else {
      this.leftBoot.position.x = 0;
      this.rightBoot.position.x = 0;
    }

    const camAlphaX = 1 - Math.exp(-6 * dt);
    const camAlphaY = 1 - Math.exp(-4 * dt);
    this.camera.position.x += (this.player.x + 2.4 - this.camera.position.x) * camAlphaX;
    this.camera.position.y +=
      (Math.max(2.2, this.player.y + 2.0) - this.camera.position.y) * camAlphaY;
    _lookTarget.set(this.camera.position.x, this.camera.position.y - 1.2, 0);
    this.camera.lookAt(_lookTarget);

    this.gridHelper.position.x = this.camera.position.x;
    this.lavaMesh.position.x = this.camera.position.x;
    this.pinkLight.position.x = this.camera.position.x - 4;
    this.dirLight.position.x = this.camera.position.x + 8;
    this.dirLight.target.position.x = this.camera.position.x;
  }

  private triggerFail(): void {
    soundEngine.death();
    this.spawnParticles(this.player.x, this.player.y, 0, 0xFF2A85, 16);
    this.gameState = 'failed';
    this.callbacks.onPlayerFail(this.currentLevelNum);
  }

  private triggerWin(): void {
    if (!this.levelData) return;
    soundEngine.win();
    this.gameState = 'won';
    this.callbacks.onPlayerWin({
      levelNum: this.currentLevelNum,
      levelData: this.levelData,
      elapsed: this.player.elapsed,
      runCoins: this.player.runCoins,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      const timeSec = now / 1000;

      if (this.gameState === 'playing') {
        this.player.elapsed += dt;
        this.updatePhysics(dt, timeSec);
        this.hudTimerAccumulator += dt;
        if (this.hudTimerAccumulator >= 0.05) {
          this.hudTimerAccumulator = 0;
          this.emitHud();
        }
      } else if (this.gameState === 'menu') {
        this.camera.position.x = Math.sin(timeSec * 0.25) * 4;
        this.camera.position.y = 4.0 + Math.sin(timeSec * 0.4) * 0.4;
        _lookTarget.set(0, 0.5, 0);
        this.camera.lookAt(_lookTarget);
        this.gridHelper.position.x = this.camera.position.x;
        this.lavaMesh.position.x = this.camera.position.x;
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.vy -= 12 * dt;
        pt.mat.opacity = Math.max(0, pt.life * 2);
        if (pt.life <= 0) {
          this.scene.remove(pt.mesh);
          pt.mat.dispose();
          this.particles.splice(i, 1);
        }
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = window.requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = window.requestAnimationFrame(tick);
    }
  }

  public getActiveSkinId(): string {
    return this.activeSkinId;
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearLevel();
    disposeObjectTree(this.showcaseGroup);
    disposeObjectTree(this.playerGroup);
    this.gridHelper.geometry.dispose();
    if (Array.isArray(this.gridHelper.material)) {
      this.gridHelper.material.forEach((m) => m.dispose());
    } else {
      this.gridHelper.material.dispose();
    }
    this.lavaMesh.geometry.dispose();
    (this.lavaMesh.material as THREE.Material).dispose();
    this.starField.geometry.dispose();
    (this.starField.material as THREE.Material).dispose();
    this.partGeo.dispose();

    for (const pt of this.particles) {
      this.scene.remove(pt.mesh);
      pt.mat.dispose();
    }
    this.particles = [];

    if (this.envTexture) {
      this.envTexture.dispose();
      this.envTexture = null;
    }
    this.renderer.dispose();
  }
}
