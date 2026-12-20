// The 3D view: two jointed mannequins placed from GrappleMap poses, a playback clock, the
// tension glow on the attacked joint, and the camera.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { isReoriented, JOINTS, mirror, reorient, type Joint, type Pose } from "@bjj3d/core";
import { builtinPlaces, type Environment, type Place, type PlaceDef, type Theme } from "./environment.ts";
import { BELT_COLORS, Mannequin, type Belt, type Paint } from "./mannequin.ts";
import { Athlete, type Outfit } from "./athlete.ts";
export type { Outfit };
import { builtinLooks, sharedUniforms, type Look, type LookDef, type SharedUniforms } from "./materials.ts";
import { computeBalance, defaultMetrics, landmarksFromPlayer, type Kind, type Landmarks, type MetricRegistry, type Reading, type Side } from "@bjj3d/metrics";

/** Player 0 is amber, player 1 blue, for as long as a chain of transitions goes on. */
export const COLORS = ["#f2b544", "#5fb4ff"] as const;
const SECONDS_PER_FRAME = 0.8;

export type CameraMode = "directed" | "free" | "side" | "top" | "eyes0" | "eyes1";

export interface Clip {
  /** Frames to play; keyframe k is poses[k * substeps]. */
  poses: Pose[];
  substeps: number;
  kind: Kind | null;
  /** Keep the bodies where the previous clip left them (rotated, shifted, mirrored, swapped). */
  chain: boolean;
}

export interface Frame {
  time: number;
  last: number;
  reading: Reading | null;
  /** Screen position of the attacked joint, in CSS pixels. */
  joint: { x: number; y: number } | null;
  /** The finishing moment: 0 outside it, rising to 1 at its peak. */
  impact: number;
  /** True on the one frame the finishing moment starts. */
  impactStart: boolean;
}

/** What a fighter can be given: thickness and belt. */
export interface Style { build: number; belt: Belt }

interface Fighter {
  mannequin: Mannequin;
  athlete: Athlete;
  uniforms: SharedUniforms;
  style: Style;
  paints: Partial<Record<Look, Paint>>;
}

export interface ViewerOptions {
  /** The submission metrics (default: the built-ins). */
  metrics?: MetricRegistry;
  /** Places, added to the built-ins (same id replaces one). */
  places?: PlaceDef[];
  /** Looks, added to the built-ins (same id replaces one). */
  looks?: LookDef[];
  /** Belt colours by id, added to the built-ins (white, blue, purple, brown, black). */
  belts?: Record<Belt, string>;
  /** Keep the drawn frame readable from the canvas (default true). */
  preserveDrawingBuffer?: boolean;
}

/** What the customizing screen looks at. */
export type StudioFocus = "body" | "belt";

export class Viewer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.05, 50);
  readonly controls: OrbitControls;
  readonly canvas: HTMLCanvasElement;
  readonly metrics: MetricRegistry;
  readonly places = new Map<Place, PlaceDef>();
  readonly looks = new Map<Look, LookDef>();
  readonly belts: Record<Belt, string>;
  private fighters: Fighter[];
  private frames: [Landmarks, Landmarks][] = [];
  private poses: Pose[] = [];
  /** The current clip's GrappleMap player 0 is shown as body 1 (a chain may swap them). */
  swapped = false;
  private target: { player: number; side: Side; kind: Kind } | null = null;
  private clock = new THREE.Clock();
  private focus = new THREE.Vector3();
  private key: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private env: Environment | null = null;
  time = 0;
  playing = false;
  speed = 1;
  loop = false;
  mirrored = false;
  look: Look = "solid";
  outfit: Outfit = "nogi";
  /** Fires once the live rigged athlete GLBs finish loading. */
  onAthletesReady: () => void = () => {};
  private athletesNotified = false;

  setOutfit(outfit: Outfit) {
    if (this.outfit === outfit) return;
    this.outfit = outfit;
    let remaining = this.fighters.length;
    const done = () => {
      remaining--;
      if (remaining <= 0) this.onAthletesReady();
    };
    for (const f of this.fighters) f.athlete.setOutfit(outfit, done);
  }
  cameraMode: CameraMode = "directed";
  visible: [boolean, boolean] = [true, true];
  onFrame: (f: Frame) => void = () => {};
  /** The user grabbed the view while the camera was directed. */
  onGrab: () => void = () => {};
  /** Slow down and push in when a lock enters its danger range. */
  impactEffect = true;
  private impact: { t: number; joint: THREE.Vector3; started: boolean } | null = null;
  private impactDone = false;
  private sticks: THREE.LineSegments | null = null;
  showBalance = false;
  private balanceVisuals: {
    group: THREE.Group;
    cog: THREE.Mesh;
    drop: THREE.Line;
    ring: THREE.Mesh;
    hull: THREE.LineLoop;
    hullMat: THREE.LineBasicMaterial;
    color: number;
  }[] = [];

  private ensureBalanceVisuals() {
    if (this.balanceVisuals.length) return;
    const cols = [0xf2b544, 0x5fb4ff];
    for (let i = 0; i < 2; i++) {
      const color = cols[i];
      const group = new THREE.Group();
      const cog = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 18, 14),
        new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95 })
      );
      cog.renderOrder = 25;
      const drop = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 })
      );
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.032, 0.056, 32),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.009;
      const hullMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 });
      const maxHullPts = 24;
      const hullGeom = new THREE.BufferGeometry();
      hullGeom.setAttribute("position", new THREE.BufferAttribute(new Float32Array(maxHullPts * 3), 3));
      hullGeom.setDrawRange(0, 0);
      const hull = new THREE.LineLoop(hullGeom, hullMat);
      group.add(cog, drop, ring, hull);
      group.visible = false;
      this.scene.add(group);
      this.balanceVisuals.push({ group, cog, drop, ring, hull, hullMat, color });
    }
  }

  setShowBalance(on: boolean) {
    this.showBalance = Boolean(on);
    if (this.showBalance) this.ensureBalanceVisuals();
    for (const bv of this.balanceVisuals) bv.group.visible = this.showBalance;
  }

  private onPointerDown = () => { if (this.cameraMode === "directed" && this.studio === null) this.onGrab(); };
  private onResize = () => this.resize();

  /**
   * `preserveDrawingBuffer` keeps the last frame readable from the canvas (toDataURL), at the
   * cost of an extra copy of every frame; leave it on only if you read pixels back.
   */
  constructor(canvas: HTMLCanvasElement, options: ViewerOptions = {}) {
    this.canvas = canvas;
    this.metrics = options.metrics ?? defaultMetrics;
    for (const d of [...builtinPlaces, ...(options.places ?? [])]) this.places.set(d.id, d);
    for (const d of [...builtinLooks, ...(options.looks ?? [])]) this.looks.set(d.id, d);
    this.belts = { ...BELT_COLORS, ...options.belts };
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: options.preserveDrawingBuffer ?? true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.36;
    pmrem.dispose();
    this.scene.background = new THREE.Color("#0e1726");
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.495;

    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.hemi = new THREE.HemisphereLight("#e2ecfa", "#1c283b", 1.35);
    const key = new THREE.DirectionalLight("#fff6e8", 2.45);
    key.position.set(1.8, 4.2, 2.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.5, far: 10 });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.key = key;
    const fill = new THREE.DirectionalLight("#93c5fd", 0.72);
    fill.position.set(-2.4, 2.2, -1.6);
    const rim = new THREE.DirectionalLight("#bae6fd", 0.92);
    rim.position.set(-0.6, 2.8, -3.2);
    this.scene.add(this.hemi, key, key.target, fill, rim);

    this.fighters = COLORS.map((_, idx) => {
      const mannequin = new Mannequin();
      const athlete = new Athlete(idx, "models/bjj_fighter_nogi.glb");
      athlete.onReady = () => {
        if (!this.athletesNotified && this.fighters.every((x) => x.athlete.isReady)) {
          this.athletesNotified = true;
          this.onAthletesReady();
        }
      };
      this.scene.add(mannequin.group, athlete.group);
      return { mannequin, athlete, uniforms: sharedUniforms(), style: { build: 1, belt: "white" as Belt }, paints: {} };
    });
    this.setLook(this.look);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    addEventListener("resize", this.onResize);
    this.resize();
    this.renderer.setAnimationLoop(() => this.step(Math.min(this.clock.getDelta(), 0.1)));
  }

  /**
   * Releases everything the viewer holds: the animation loop, its listeners, the controls,
   * every geometry, material and texture in the scene, and the WebGL context itself. The
   * viewer cannot be used afterwards; make a new one on a new canvas.
   */
  dispose() {
    this.renderer.setAnimationLoop(null);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    removeEventListener("resize", this.onResize);
    this.controls.dispose();
    const materials = new Set<THREE.Material>();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of [m.material].flat()) if (mat) materials.add(mat as THREE.Material);
    });
    for (const f of this.fighters) for (const p of Object.values(f.paints)) for (const mat of Object.values(p as Paint)) materials.add(mat);
    for (const mat of materials) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
    if (this.scene.background instanceof THREE.Texture) this.scene.background.dispose();
    this.key.shadow.map?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /** Draws GrappleMap's stick figures over the mannequins. */
  showSticks(on: boolean) {
    if (on && !this.sticks) {
      const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(STICKS.length * 12, 3));
      this.sticks = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#ffffff", depthTest: false }));
      this.sticks.renderOrder = 10;
      this.scene.add(this.sticks);
    }
    if (this.sticks) this.sticks.visible = on;
  }

  /** A fighter's thickness and belt. */
  setStyle(i: number, style: Style) {
    const f = this.fighters[i];
    if (f.style.belt !== style.belt) f.paints = {};
    f.style = { ...style };
    f.mannequin.build = style.build;
    this.setLook(this.look);
  }

  /** Puts the fighters somewhere else: a mat, a gym, a studio or the dark grid. */
  setEnvironment(place: Place, theme: Theme) {
    if (this.env) {
      this.scene.remove(this.env.group);
      this.env.group.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const mat of [m.material].flat()) { (mat as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); (mat as THREE.Material | undefined)?.dispose(); }
      });
    }
    this.env = (this.places.get(place) ?? this.places.get("mat")!).build(theme);
    this.scene.add(this.env.group);
    this.scene.background = this.env.background;
    this.scene.fog = this.env.fog;
    this.hemi.intensity = this.env.hemi;
    this.controls.maxDistance = this.env.maxDistance;
    // The x-ray look (and any added look) may draw differently on bright backgrounds: build it again.
    for (const f of this.fighters) for (const id of Object.keys(f.paints)) if (id !== "solid" && id !== "wood") delete f.paints[id];
    this.setLook(this.look);
    this.frameCamera(true);
  }

  setLook(look: Look) {
    this.look = look;
    const onLight = !!this.env?.light;
    this.fighters.forEach((f, i) => {
      f.uniforms.onLight.value = onLight ? 1 : 0;
      const def = this.looks.get(look) ?? this.looks.get("solid")!;
      f.mannequin.paint((f.paints[look] ??= def.paint(COLORS[i], f.uniforms, this.belts[f.style.belt] ?? this.belts.white, onLight)));
      f.mannequin.shadows = def.shadows ?? true;
    });
  }

  /** Shows a clip, continuing from the current pose when it chains. */
  show(clip: Clip) {
    let poses = clip.poses;
    const previous = this.poses.at(this.time >= this.last ? -1 : Math.round(this.time * this.substeps));
    // The contact solver can move a shared end by a few centimetres more than GrappleMap's
    // own 4 cm tolerance, so chaining matches loosely and fades out what is left.
    const r = clip.chain && previous ? isReoriented(poses[0], previous, 0.1) : null;
    this.swapped = r?.swapPlayers ?? false;
    if (r) poses = poses.map((p) => reorient(p, r));
    else if (this.mirrored) poses = poses.map(mirror);
    this.substeps = clip.substeps;
    this.setPoses(poses, clip.kind);
    this.fadeFrom = r && previous ? previous.map((pl) => landmarksFromPlayer(pl)).map((l, k) => {
      const first = this.frames[0][k];
      const out = {} as Landmarks;
      for (const j of Object.keys(l) as (Joint | "MidHip")[]) out[j] = l[j].clone().sub(first[j]);
      return out;
    }) as [Landmarks, Landmarks] : null;
    this.time = 0;
    this.playing = poses.length > 1;
    this.impact = null;
    this.impactDone = false;
    this.lastKey = -1;
    this.directedJump = !r;
    if (!r) this.frameCamera(true);
  }

  /** The editor's view: these poses, this keyframe, no camera moves, nothing playing. */
  preview(poses: Pose[], time: number) {
    this.setPoses(poses, null);
    this.fadeFrom = null;
    this.impact = null;
    this.time = Math.min(time, this.last);
    this.playing = false;
  }

  /** The poses on screen (after mirroring and chaining), for the editor to start from. */
  get currentPoses() { return this.poses; }
  /** The submission kind whose joint is lit, if any. */
  get currentKind(): Kind | null { return this.target?.kind ?? null; }

  setMirrored(on: boolean) {
    if (on === this.mirrored) return;
    this.mirrored = on;
    this.setPoses(this.poses.map(mirror), this.target?.kind ?? null);
    this.frameCamera(true);
  }

  private setPoses(poses: Pose[], kind: Kind | null) {
    this.poses = poses;
    this.frames = poses.map((p) => p.map(landmarksFromPlayer) as [Landmarks, Landmarks]);
    this.target = kind ? this.pickTarget(kind) : null;
  }

  /** The attacked player and side: whichever reaches the highest reading over the clip. */
  private pickTarget(kind: Kind) {
    let best = { player: 0, side: "Left" as Side, kind, score: -1 };
    for (const player of [0, 1])
      for (const side of this.metrics.sides(kind)) {
        const score = this.frames.reduce((s, f) => s + this.metrics.get(kind).read(f[player], f[1 - player], side).value, 0);
        if (score > best.score) best = { player, side, kind, score };
      }
    return best;
  }

  /** What the chain's join is off by, faded out over the first half keyframe. */
  private fadeFrom: [Landmarks, Landmarks] | null = null;

  /** Frames per keyframe gap; time runs in keyframes so technique steps stay put. */
  private substeps = 1;

  /** The last keyframe. */
  get last() { return Math.max(0, (this.frames.length - 1) / this.substeps); }

  /** Sphere around both bodies over the whole clip. */
  private bounds() {
    const box = new THREE.Box3();
    for (const f of this.frames) for (const l of f) for (const p of Object.values(l)) box.expandByPoint(p);
    return box.getBoundingSphere(new THREE.Sphere());
  }

  /** Camera distance that fits a sphere of this radius in the view, whatever the aspect. */
  private fitDistance(radius: number) {
    const v = THREE.MathUtils.degToRad(this.camera.fov) / 2;
    const h = Math.atan(Math.tan(v) * this.camera.aspect);
    // Inside a room the camera stays short of the walls, even if that crops the view.
    return Math.min((radius / Math.sin(Math.min(v, h))) * 1.05, (this.env?.maxDistance ?? 12) - 0.2);
  }

  private radius = 1;

  frameCamera(jump: boolean) {
    if (!this.frames.length || this.studio !== null) return;
    const sphere = this.bounds();
    this.radius = Math.max(sphere.radius, 0.6);
    this.focus.copy(sphere.center);
    if (jump && this.cameraMode === "free") {
      this.controls.target.copy(this.focus);
      const d = this.fitDistance(this.radius);
      const dir = new THREE.Vector3(Math.sin(Math.PI / 4), 0.55, Math.cos(Math.PI / 4)).normalize();
      this.camera.position.copy(this.focus).addScaledVector(dir, d);
    }
  }

  setCamera(mode: CameraMode) {
    const from = this.cameraMode;
    this.cameraMode = mode;
    this.controls.enabled = mode === "free";
    this.applyFov();
    if (mode === "free" && from !== "directed") this.frameCamera(true);
    if (mode === "directed") { this.lastKey = -1; this.directedJump = from !== "free"; this.eased.position.copy(this.camera.position); this.eased.target.copy(this.controls.target); }
  }

  // --- the directed camera: for each keyframe, the angle that shows the move best

  private goal = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  /** The camera's own slow approach to the goal, before the finishing push-in. */
  private eased = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  private azimuth = Math.PI / 4;
  private lastKey = -1;
  private directedJump = true;

  /**
   * Where the camera should be for these landmarks: close enough to fill the view with
   * both bodies, from a direction that keeps the attacked joint in sight, does not look
   * along the line between the two bodies, and stays near the previous direction.
   */
  private directedGoal(l: Landmarks[], continuity: boolean, margin = 1.12) {
    const box = new THREE.Box3();
    for (const p of l) for (const v of Object.values(p)) box.expandByPoint(v);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 0.5);
    const dist = this.fitDistance(radius * margin);
    // Slightly below the center, so the bodies sit above the filmstrip.
    const target = sphere.center.clone().add(new THREE.Vector3(0, -radius * 0.12, 0));
    const between = l[1].Core.clone().sub(l[0].Core).setY(0).normalize();
    const joint = this.target ? this.metrics.get(this.target.kind).glowPoint(l[this.target.player], this.target.side) : null;

    let best = { score: Infinity, azimuth: this.azimuth, elevation: 0.5 };
    for (let i = 0; i < 24; i++) {
      const az = (i / 24) * Math.PI * 2;
      for (const el of [0.45, 0.7]) {
        const dir = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
        let score = 0;
        // Bodies side by side read better than one behind the other.
        score += Math.abs(dir.x * between.x + dir.z * between.z) * 1.5;
        // The attacked joint should not hide behind a limb or a torso.
        if (joint) score += occlusion(target.clone().addScaledVector(dir, dist), joint, l, this.target!) * 4;
        // A gentle elevation looks natural; from straight above the action flattens.
        score += Math.abs(el - 0.5) * 0.6;
        if (continuity) {
          const d = Math.abs(((az - this.azimuth + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          score += (d / Math.PI) * 1.2;
        }
        if (score < best.score) best = { score, azimuth: az, elevation: el };
      }
    }
    this.azimuth = best.azimuth;
    const dir = new THREE.Vector3(Math.cos(best.elevation) * Math.sin(best.azimuth), Math.sin(best.elevation), Math.cos(best.elevation) * Math.cos(best.azimuth));
    return { position: target.clone().addScaledVector(dir, dist), target };
  }

  /**
   * Images of the given keyframes, as the directed camera sees them. 640 × 360 serves the
   * panel's card at full width on a 2× screen; the strip only shrinks them.
   */
  thumbnails(keys: number[], width = 640, height = 360): string[] {
    const frames = keys.map((key) => [0, 1].map((p) => this.landmarksAt(key, p)));
    return this.renderFrames(frames, this.target, width, height);
  }

  /** A small image of any pose (a position, or the end of a transition), with its glow. */
  snapshot(pose: Pose, kind: Kind | null, width = 352, height = 198): string {
    const l = pose.map(landmarksFromPlayer);
    let target: { player: number; side: Side; kind: Kind } | null = null;
    if (kind) {
      let best = -1;
      for (const player of [0, 1])
        for (const side of this.metrics.sides(kind)) {
          const v = this.metrics.get(kind).read(l[player], l[1 - player], side).value;
          if (v > best) { best = v; target = { player, side, kind }; }
        }
    }
    return this.renderFrames([l], target, width, height)[0];
  }

  /** Renders frames offscreen with the directed camera; the live scene is restored by the next tick. */
  private renderFrames(frames: Landmarks[][], target: { player: number; side: Side; kind: Kind } | null, width: number, height: number): string[] {
    const rt = new THREE.WebGLRenderTarget(width, height, { samples: 4 });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const cam = new THREE.PerspectiveCamera(40, width / height, 0.05, 50);
    const pixels = new Uint8Array(width * height * 4);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    const image = ctx.createImageData(width, height);
    const saved = { azimuth: this.azimuth, sticks: this.sticks?.visible ?? false, target: this.target, aspect: this.camera.aspect, fov: this.camera.fov };
    if (this.sticks) this.sticks.visible = false;
    for (const bv of this.balanceVisuals) bv.group.visible = false;
    this.target = target;
    this.camera.aspect = cam.aspect; // fitDistance reads the live camera's aspect and lens
    this.camera.fov = cam.fov;
    const out: string[] = [];
    for (const l of frames) {
      this.fighters.forEach((f, p) => {
        const useAthlete = this.look === "solid" && f.athlete.isReady;
        f.athlete.group.visible = useAthlete;
        f.mannequin.group.visible = !useAthlete;
        if (useAthlete) {
          f.athlete.setBuild(f.style.build);
          f.athlete.pose(l[p]);
          f.athlete.setTension(0);
        } else {
          f.mannequin.pose(l[p]);
        }
        f.uniforms.tension.value = 0;
        f.uniforms.intensity.value = 1;
      });
      if (target) {
        const u = this.fighters[target.player].uniforms;
        const val = this.metrics.get(target.kind).read(l[target.player], l[1 - target.player], target.side).value;
        u.tension.value = val;
        u.tensionCenter.value.copy(this.metrics.get(target.kind).glowPoint(l[target.player], target.side));
        if (this.look === "solid" && this.fighters[target.player].athlete.isReady) {
          this.fighters[target.player].athlete.setTension(val);
        }
      }
      const mid = l[0].MidHip.clone().add(l[1].MidHip).multiplyScalar(0.5);
      this.key.target.position.copy(mid);
      this.key.position.copy(mid).add(new THREE.Vector3(1.5, 4, 2));
      const g = this.directedGoal(l, false, 0.95);
      cam.position.copy(g.position);
      cam.lookAt(g.target);
      this.renderer.setRenderTarget(rt);
      this.renderer.render(this.scene, cam);
      this.renderer.readRenderTargetPixels(rt, 0, 0, width, height, pixels);
      // WebGL reads bottom-up; the canvas wants top-down.
      for (let y = 0; y < height; y++) image.data.set(pixels.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4);
      ctx.putImageData(image, 0, 0);
      out.push(canvas.toDataURL("image/jpeg", 0.9));
    }
    this.renderer.setRenderTarget(null);
    rt.dispose();
    this.azimuth = saved.azimuth;
    this.target = saved.target;
    this.camera.aspect = saved.aspect;
    this.camera.fov = saved.fov;
    if (this.sticks) this.sticks.visible = saved.sticks;
    return out;
  }

  private landmarksAt(keyTime: number, player: number): Landmarks {
    const time = keyTime * this.substeps;
    const last = this.frames.length - 1;
    const i = Math.min(Math.floor(time), Math.max(0, last - 1));
    const u = last === 0 ? 0 : time - i;
    const at = (k: number) => this.frames[THREE.MathUtils.clamp(k, 0, last)][player];
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const out = {} as Landmarks;
    for (const j of [...JOINTS, "MidHip"] as (Joint | "MidHip")[]) {
      const a = p0[j], b = p1[j], c = p2[j], d = p3[j];
      out[j] = new THREE.Vector3(catmull(a.x, b.x, c.x, d.x, u), catmull(a.y, b.y, c.y, d.y, u), catmull(a.z, b.z, c.z, d.z, u));
    }
    const fade = this.fadeFrom && Math.max(0, 1 - keyTime / 0.5);
    if (fade) for (const j of Object.keys(out) as (Joint | "MidHip")[]) out[j].addScaledVector(this.fadeFrom![player][j], fade);
    return out;
  }

  // --- the customizing screen: one fighter alone, standing

  studio: number | null = null;
  /** A standing pose (both players) to show a fighter in while customizing. */
  studioPose: Pose | null = null;
  private studioLandmarks: Landmarks | null = null;
  private camAnim: { from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3]; t: number } | null = null;
  private studioFocusPart: StudioFocus | null = null;

  setStudio(i: number | null) {
    this.studio = i;
    this.studioFocusPart = null;
    if (i === null || !this.studioPose) {
      this.studio = null;
      this.camAnim = null;
      this.frameCamera(true);
      this.setCamera(this.cameraMode);
      return;
    }
    // The standing player, moved to the origin and turned to face the camera's side (+z).
    const l = landmarksFromPlayer(this.studioPose[i]);
    const facing = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(l.Neck, l.Core), new THREE.Vector3().subVectors(l.RightHip, l.LeftHip));
    const turn = new THREE.Quaternion().setFromUnitVectors(facing.setY(0).normalize(), new THREE.Vector3(0, 0, 1));
    const shift = new THREE.Vector3(-l.MidHip.x, 0, -l.MidHip.z);
    for (const p of Object.values(l)) p.add(shift).applyQuaternion(turn);
    this.studioLandmarks = l;
    this.controls.enabled = true;
    this.focusStudio("body", true);
  }

  /** Glides the camera to the whole body, or to the waist for the belt. */
  focusStudio(part: StudioFocus, jump = false) {
    const l = this.studioLandmarks;
    if (this.studio === null || !l || (part === this.studioFocusPart && !jump)) return;
    this.studioFocusPart = part;
    const top = l.Head.y + 0.12;
    const views: Record<StudioFocus, [THREE.Vector3, THREE.Vector3, number]> = {
      body: [new THREE.Vector3(0, top * 0.52, 0), new THREE.Vector3(0.38, 0.12, 1), this.fitDistance(top * 0.6)],
      belt: [l.MidHip.clone().lerp(l.Core, 0.3), new THREE.Vector3(0.3, 0.2, 1), 1.3],
    };
    const [target, dir, dist] = views[part];
    const position = target.clone().addScaledVector(dir.normalize(), dist);
    if (jump) { this.controls.target.copy(target); this.camera.position.copy(position); this.camAnim = null; return; }
    this.camAnim = { from: [this.camera.position.clone(), this.controls.target.clone()], to: [position, target], t: 0 };
  }

  /** Moves the scene's center sideways by this many CSS pixels (for a drawer over the view). */
  private shift = 0;
  setViewShift(px: number) {
    this.shift = document.documentElement.dir === "rtl" ? -px : px;
    this.resize();
  }

  /**
   * The lens for the mode. A grappler's view is mostly the opponent at arm's length: a wide lens shows more of it.
   * On a portrait screen the other views open the lens vertically until it is as wide as a square screen's, rather
   * than backing the camera off: in a room it would stop at the wall (5.2 m in the gym) and crop the fighters.
   */
  private applyFov() {
    const base = this.cameraMode.startsWith("eyes") ? 80 : 40;
    const a = this.camera.aspect;
    this.camera.fov = base === 40 && a < 1 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base) / 2) / a)) : base;
    this.camera.updateProjectionMatrix();
  }

  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.applyFov();
    if (this.shift) this.camera.setViewOffset(w, h, -this.shift, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.frameCamera(true);
    this.lastKey = -1;
  }

  private lastDt = 0.016;

  /** Advances the clock by dt seconds and draws a frame (the animation loop calls it). */
  step(dt: number) {
    this.lastDt = dt;
    if (this.studio !== null) return this.tickStudio(dt);
    if (!this.frames.length) return;
    // The finishing moment: time crawls, then picks up again.
    let impactStart = false;
    if (this.impact) {
      this.impact.t += dt;
      impactStart = !this.impact.started;
      this.impact.started = true;
      if (this.impact.t > IMPACT.total) this.impact = null;
    }
    const envelope = this.impact ? impactEnvelope(this.impact.t) : 0;
    const slow = this.impact ? impactSpeed(this.impact.t) : 1;
    if (this.playing) {
      this.time += (dt / SECONDS_PER_FRAME) * this.speed * slow;
      if (this.time >= this.last) {
        if (this.loop && this.last > 0) { this.time = 0; this.impactDone = false; }
        else { this.time = this.last; this.playing = false; }
      }
    }
    if (this.time < 0.05) this.impactDone = false;

    const l = [0, 1].map((p) => this.landmarksAt(this.time, p));
    this.fighters.forEach((f, p) => {
      const useAthlete = this.look === "solid" && f.athlete.isReady && this.cameraMode !== `eyes${p}`;
      f.athlete.group.visible = this.visible[p] && useAthlete;
      f.mannequin.group.visible = this.visible[p] && !useAthlete;
      if (useAthlete) {
        f.athlete.setBuild(f.style.build);
        f.athlete.pose(l[p]);
        f.athlete.setTension(0);
      } else {
        f.mannequin.pose(l[p]);
      }
      f.uniforms.tension.value = 0;
      // Through someone's eyes their own body fills the lens; keep it faint.
      f.uniforms.intensity.value = this.cameraMode === `eyes${p}` ? 0.12 : 1;
    });

    let reading: Reading | null = null;
    let joint: Frame["joint"] = null;
    if (this.target) {
      const { player, side, kind } = this.target;
      reading = this.metrics.get(kind).read(l[player], l[1 - player], side);
      const pos = this.metrics.get(kind).glowPoint(l[player], side);
      const u = this.fighters[player].uniforms;
      u.tension.value = this.visible[player] ? reading.value : 0;
      u.tensionCenter.value.copy(pos);
      if (this.look === "solid" && this.fighters[player].athlete.isReady) {
        this.fighters[player].athlete.setTension(this.visible[player] ? reading.value : 0);
      }
      if (reading.danger && this.playing && this.impactEffect && !this.impactDone && !this.impact) {
        this.impact = { t: 0, joint: pos.clone(), started: false };
        this.impactDone = true;
      }
      if (this.impact) this.impact.joint.copy(pos);
    }

    if (this.sticks?.visible) {
      const a = this.sticks.geometry.getAttribute("position") as THREE.BufferAttribute;
      let k = 0;
      for (const p of l) for (const [x, y] of STICKS) { a.setXYZ(k++, p[x].x, p[x].y, p[x].z); a.setXYZ(k++, p[y].x, p[y].y, p[y].z); }
      a.needsUpdate = true;
    }
    if (this.showBalance) {
      this.ensureBalanceVisuals();
      for (let i = 0; i < 2; i++) {
        const bv = this.balanceVisuals[i];
        const shown = this.visible[i];
        bv.group.visible = shown;
        if (!shown) continue;
        const b = computeBalance(l[i]);
        bv.cog.position.copy(b.cog);
        const dp = bv.drop.geometry.getAttribute("position") as THREE.BufferAttribute;
        dp.setXYZ(0, b.cog.x, b.cog.y, b.cog.z);
        dp.setXYZ(1, b.cog.x, 0.01, b.cog.z);
        dp.needsUpdate = true;
        bv.ring.position.set(b.cog.x, 0.01, b.cog.z);
        const count = Math.min(b.base.length, 24);
        const hp = bv.hull.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let k = 0; k < count; k++) {
          hp.setXYZ(k, b.base[k].x, b.base[k].y, b.base[k].z);
        }
        bv.hull.geometry.setDrawRange(0, count);
        hp.needsUpdate = true;
        bv.hullMat.color.setHex(b.stable ? bv.color : 0xfb7185);
        (bv.ring.material as THREE.MeshBasicMaterial).color.setHex(b.stable ? bv.color : 0xfb7185);
      }
    } else if (this.balanceVisuals.length) {
      for (const bv of this.balanceVisuals) bv.group.visible = false;
    }
    const mid = l[0].MidHip.clone().add(l[1].MidHip).multiplyScalar(0.5);
    this.key.target.position.copy(mid);
    this.key.position.copy(mid).add(new THREE.Vector3(1.5, 4, 2));
    this.updateCamera(l, envelope);
    if (this.target) {
      const { player, side, kind } = this.target;
      // The camera moved this frame; project with where it is now, not where it was drawn last.
      this.camera.updateMatrixWorld();
      const s = this.metrics.get(kind).glowPoint(l[player], side).project(this.camera);
      joint = { x: ((s.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - s.y) / 2) * this.canvas.clientHeight };
    }
    this.renderer.render(this.scene, this.camera);
    this.onFrame({ time: this.time, last: this.last, reading, joint, impact: envelope, impactStart });
  }

  private tickStudio(dt: number) {
    this.fighters.forEach((f, p) => {
      const shown = p === this.studio;
      const useAthlete = this.look === "solid" && f.athlete.isReady;
      f.athlete.group.visible = shown && useAthlete;
      f.mannequin.group.visible = shown && !useAthlete;
      if (shown && this.studioLandmarks) {
        if (useAthlete) {
          f.athlete.setBuild(f.style.build);
          f.athlete.pose(this.studioLandmarks);
          f.athlete.setTension(0);
        } else {
          f.mannequin.pose(this.studioLandmarks);
        }
      }
      f.uniforms.tension.value = 0;
      f.uniforms.intensity.value = 1;
    });
    if (this.sticks) this.sticks.visible = false;
    for (const bv of this.balanceVisuals) bv.group.visible = false;
    if (this.camAnim) {
      const a = this.camAnim;
      a.t = Math.min(1, a.t + dt / 0.7);
      const e = a.t * a.t * (3 - 2 * a.t);
      this.camera.position.lerpVectors(a.from[0], a.to[0], e);
      this.controls.target.lerpVectors(a.from[1], a.to[1], e);
      if (a.t >= 1) this.camAnim = null;
    }
    this.key.target.position.set(0, 0.9, 0);
    this.key.position.set(1.5, 4.9, 2);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  private updateCamera(l: Landmarks[], impact: number) {
    const c = l[0].MidHip.clone().add(l[1].MidHip).multiplyScalar(0.5);
    switch (this.cameraMode) {
      case "directed": {
        const key = Math.floor(this.time + 1e-6);
        if (key !== this.lastKey) {
          const g = this.directedGoal(l, !this.directedJump);
          this.goal = g;
          this.lastKey = key;
          if (this.directedJump) { this.eased.position.copy(g.position); this.eased.target.copy(g.target); this.directedJump = false; }
        }
        // Glide toward the goal; while playing, orbit slowly so the view never feels frozen.
        const k = 1 - Math.exp(-this.lastDt * 2.2);
        this.eased.position.lerp(this.goal.position, k);
        this.eased.target.lerp(this.goal.target, k);
        if (this.playing) {
          const drift = 0.05 * this.lastDt;
          this.eased.position.sub(this.eased.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), drift).add(this.eased.target);
          this.goal.position.sub(this.goal.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), drift).add(this.goal.target);
          this.azimuth += drift;
        }
        // At the finishing moment, push in toward the joint and come back.
        this.camera.position.copy(this.eased.position);
        this.controls.target.copy(this.eased.target);
        if (impact > 0 && this.impact) {
          const j = this.impact.joint;
          this.controls.target.lerp(j, 0.7 * impact);
          this.camera.position.lerp(j.clone().add(this.eased.position.clone().sub(j).multiplyScalar(0.5)), impact);
        }
        this.camera.lookAt(this.controls.target);
        return;
      }
      case "free":
        // Drift the orbit center along when a chain of transitions wanders across the mat.
        this.controls.target.lerp(this.focus, 0.05);
        this.controls.update();
        return;
      case "side": {
        const d = this.fitDistance(this.radius);
        this.camera.position.set(c.x, this.focus.y + 0.15 * d, c.z + d);
        this.camera.lookAt(c.x, this.focus.y, c.z);
        return;
      }
      case "top": {
        this.camera.position.set(c.x, this.fitDistance(this.radius), c.z + 0.01);
        this.camera.lookAt(c.x, 0, c.z);
        return;
      }
      case "eyes0":
      case "eyes1": {
        const me = l[this.cameraMode === "eyes0" ? 0 : 1], other = l[this.cameraMode === "eyes0" ? 1 : 0];
        // From just in front of the face, looking at the opponent's chest.
        const look = other.Core.clone().lerp(other.Neck, 0.4);
        const eye = me.Head.clone().addScaledVector(look.clone().sub(me.Head).normalize(), 0.13);
        this.camera.position.copy(eye);
        this.camera.lookAt(look);
        return;
      }
    }
  }
}

/** The finishing moment, in seconds: slow in, hold, speed back up. */
const IMPACT = { in: 0.25, hold: 1.1, out: 0.55, total: 1.9, slowest: 0.12 };
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** 0 → 1 → 0 over the moment. */
function impactEnvelope(t: number) {
  if (t < IMPACT.in) return smooth(t / IMPACT.in);
  if (t < IMPACT.in + IMPACT.hold) return 1;
  return 1 - smooth((t - IMPACT.in - IMPACT.hold) / IMPACT.out);
}
/** Playback speed factor over the moment. */
const impactSpeed = (t: number) => 1 - (1 - IMPACT.slowest) * impactEnvelope(t);

/**
 * How much of the way from the camera to a joint passes through the bodies: the sum over
 * every limb and torso segment (except those the joint belongs to) of how deep the line
 * of sight cuts into it, in units of its thickness.
 */
function occlusion(eye: THREE.Vector3, joint: THREE.Vector3, l: Landmarks[], target: { player: number; side: Side }) {
  const own = new RegExp(`^${target.side}`);
  const line = new THREE.Line3(eye, joint.clone().addScaledVector(eye.clone().sub(joint).normalize(), 0.08));
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  let total = 0;
  l.forEach((body, p) => {
    for (const [j, k] of STICKS) {
      if (p === target.player && own.test(j) && own.test(k)) continue;
      const seg = new THREE.Line3(body[j], body[k]);
      // Closest approach between the sight line and the segment, sampled along the segment.
      let best = Infinity;
      for (let t = 0; t <= 1; t += 0.1) {
        seg.at(t, a);
        line.closestPointToPoint(a, true, b);
        best = Math.min(best, a.distanceTo(b));
      }
      const thick = 0.07;
      if (best < thick) total += (thick - best) / thick;
    }
  });
  return total;
}

/** GrappleMap's own stick figures, for checking the mannequins against the data. */
const STICKS: [Joint, Joint][] = [
  ["Head", "Neck"], ["Neck", "Core"], ["LeftHip", "RightHip"], ["LeftShoulder", "RightShoulder"],
  ...(["Left", "Right"] as const).flatMap((s) => [
    [`${s}Shoulder`, `${s}Elbow`], [`${s}Elbow`, `${s}Wrist`], [`${s}Wrist`, `${s}Hand`], [`${s}Hand`, `${s}Fingers`],
    [`${s}Hip`, `${s}Knee`], [`${s}Knee`, `${s}Ankle`], [`${s}Ankle`, `${s}Heel`], [`${s}Heel`, `${s}Toe`], [`${s}Ankle`, `${s}Toe`],
    [`${s}Hip`, "Core"], [`${s}Shoulder`, "Neck"],
  ] as [Joint, Joint][]),
];

function catmull(p0: number, p1: number, p2: number, p3: number, u: number) {
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}
