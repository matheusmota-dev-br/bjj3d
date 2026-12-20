// Live rigged CC0 MPFB2 No-Gi athlete (SkinnedMesh) driven by GrappleMap's 23 landmarks.
// Uses top-down world-space direction-matching quaternion retargeting (zero Euler hacks).

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Landmarks } from "@bjj3d/metrics";

export type Outfit = "nogi" | "gi";

export interface AthletePalette {
  skin: number;
  rashguard: number;
  shorts: number;
  hair: number;
}

export const ATHLETE_PALETTES: AthletePalette[] = [
  { skin: 0xcfa07e, rashguard: 0xe69a2e, shorts: 0x1e293b, hair: 0x2a1f19 }, // Fighter 0: Amber
  { skin: 0xb07c5c, rashguard: 0x2563eb, shorts: 0x0f1f3d, hair: 0x181412 }, // Fighter 1: Blue
];

interface BoneRest {
  bone: THREE.Bone;
  restLocalQuat: THREE.Quaternion;
  restWorldQuat: THREE.Quaternion;
  restWorldDir: THREE.Vector3; // unit direction toward primary child in rest world space
}

/** One load per model file; a failed load is forgotten so the next athlete tries again. */
const templateCache = new Map<string, Promise<THREE.Group>>();

function loadTemplate(url: string): Promise<THREE.Group> {
  let p = templateCache.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      new GLTFLoader().load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        (err) => {
          templateCache.delete(url);
          reject(err);
        },
      );
    });
    templateCache.set(url, p);
  }
  return p;
}

/** Normalize glTF bone lookups whether dots are preserved ("pelvis.L") or stripped ("pelvisL"). */
function findBone(map: Map<string, THREE.Bone>, name: string): THREE.Bone | null {
  return map.get(name) ?? map.get(name.replaceAll(".", "")) ?? map.get(name.replaceAll(".", "_")) ?? null;
}

const textureLoader = new THREE.TextureLoader();
const paletteTexCache = new Map<string, Promise<THREE.Texture>>();
function loadPaletteTexture(url: string): Promise<THREE.Texture> {
  let p = paletteTexCache.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      textureLoader.load(
        url,
        (tex) => {
          tex.flipY = false;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          resolve(tex);
        },
        undefined,
        (err) => {
          // Forget a failed texture so a later outfit change tries it again.
          paletteTexCache.delete(url);
          reject(err);
        },
      );
    });
    paletteTexCache.set(url, p);
  }
  return p;
}

export class Athlete {
  readonly group = new THREE.Group();
  private ready = false;
  private model: THREE.Group | null = null;
  private bones = new Map<string, THREE.Bone>();
  private rests = new Map<string, BoneRest>();
  private rootBone: THREE.Bone | null = null;
  private restHipWorldOffset = new THREE.Vector3(0, 0.87, 0);
  private restFrame = new THREE.Matrix4();
  private restFrameInv = new THREE.Matrix4();
  private restScaleRef = 0.85;
  private mainMat: THREE.MeshStandardMaterial | null = null;
  private paletteIndex: number;
  private outfit: Outfit = "nogi";
  private buildScale = 1;
  private lastLandmarks: Landmarks | null = null;
  onReady?: () => void;

  // Scratch vectors/quaternions to keep per-frame retargeting allocation-free
  private vA = new THREE.Vector3();
  private vB = new THREE.Vector3();
  private vC = new THREE.Vector3();
  private vUp = new THREE.Vector3();
  private vLeft = new THREE.Vector3();
  private vFwd = new THREE.Vector3();
  private vCur = new THREE.Vector3();
  private mTarget = new THREE.Matrix4();
  private mRot = new THREE.Matrix4();
  private qParent = new THREE.Quaternion();
  private qBoneWorld = new THREE.Quaternion();
  private qDelta = new THREE.Quaternion();
  private qNewWorld = new THREE.Quaternion();
  private qTarget = new THREE.Quaternion();
  private qRestRootWorld = new THREE.Quaternion();

  constructor(paletteIndex: number, modelUrl = "models/bjj_fighter_nogi.glb") {
    this.paletteIndex = paletteIndex;
    this.group.visible = false;
    const texUrl = paletteIndex === 0 ? "models/bjj_nogi_amber.png" : "models/bjj_nogi_albedo.png";
    Promise.all([loadTemplate(modelUrl), loadPaletteTexture(texUrl)])
      .then(([tpl, mapTex]) => {
        this.initFromTemplate(tpl, mapTex);
        if (this.lastLandmarks) this.pose(this.lastLandmarks);
        this.onReady?.();
      })
      .catch((err) => {
        console.warn("Athlete GLB unavailable; keeping mannequin fallback:", err);
      });
  }

  get isReady() {
    return this.ready;
  }

  setBuild(scale: number) {
    this.buildScale = THREE.MathUtils.clamp(scale, 0.85, 1.2);
  }

  private textureUrlFor(outfit: Outfit): string {
    if (outfit === "gi") {
      return this.paletteIndex === 0 ? "models/bjj_gi_white.png" : "models/bjj_gi_blue.png";
    }
    return this.paletteIndex === 0 ? "models/bjj_nogi_amber.png" : "models/bjj_nogi_albedo.png";
  }

  setOutfit(outfit: Outfit, onSwapped?: () => void) {
    if (this.outfit === outfit) return;
    this.outfit = outfit;
    if (!this.mainMat) return;
    const url = this.textureUrlFor(outfit);
    loadPaletteTexture(url)
      .then((tex) => {
        if (this.outfit !== outfit || !this.mainMat) return;
        this.mainMat.map = tex;
        this.mainMat.roughness = outfit === "gi" ? 0.86 : 0.64;
        this.mainMat.needsUpdate = true;
        onSwapped?.();
      })
      .catch((err) => console.warn("Failed to swap outfit texture:", err));
  }

  setTension(amount: number) {
    if (!this.mainMat) return;
    this.mainMat.emissive.setHex(amount > 0.35 ? 0x6b1025 : 0x000000);
    this.mainMat.emissiveIntensity = amount > 0.35 ? (amount - 0.35) * 0.55 : 0;
  }

  private initFromTemplate(template: THREE.Group, mapTex: THREE.Texture) {
    const clone = SkeletonUtils.clone(template) as THREE.Group;
    clone.updateMatrixWorld(true);
    const mat = new THREE.MeshStandardMaterial({
      map: mapTex,
      roughness: this.outfit === "gi" ? 0.86 : 0.64,
      metalness: 0.02,
      envMapIntensity: 0.42,
    });
    this.mainMat = mat;
    if (this.outfit !== "nogi") {
      loadPaletteTexture(this.textureUrlFor(this.outfit))
        .then((t) => {
          mat.map = t;
          mat.needsUpdate = true;
        })
        .catch(() => { /* keep the no-gi texture */ });
    }

    clone.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        const b = obj as THREE.Bone;
        this.bones.set(b.name, b);
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mesh.geometry.computeVertexNormals();
        mesh.material = mat;
      }
    });

    // Compute exact full-limb rest-pose directions (true joint-to-joint vectors)
    const pairs: [string, string][] = [
      ["spine05", "spine01"],
      ["neck01", "neck03"],
      ["head", ""],
      ["clavicle.L", "upperarm01.L"],
      ["upperarm01.L", "lowerarm01.L"],
      ["lowerarm01.L", "wrist.L"],
      ["clavicle.R", "upperarm01.R"],
      ["upperarm01.R", "lowerarm01.R"],
      ["lowerarm01.R", "wrist.R"],
      ["upperleg01.L", "lowerleg01.L"],
      ["lowerleg01.L", "foot.L"],
      ["foot.L", "toe1-1.L"],
      ["upperleg01.R", "lowerleg01.R"],
      ["lowerleg01.R", "foot.R"],
      ["foot.R", "toe1-1.R"],
    ];

    const posA = new THREE.Vector3();
    const posB = new THREE.Vector3();
    for (const [bName, childName] of pairs) {
      const b = findBone(this.bones, bName);
      if (!b) continue;
      b.getWorldPosition(posA);
      const qW = new THREE.Quaternion();
      b.getWorldQuaternion(qW);
      let dir = new THREE.Vector3(0, 1, 0);
      const ch = childName ? findBone(this.bones, childName) : null;
      if (ch) {
        ch.getWorldPosition(posB);
        if (posB.distanceToSquared(posA) > 1e-6) {
          dir.subVectors(posB, posA).normalize();
        }
      } else {
        dir.set(0, 1, 0);
      }
      this.rests.set(bName, {
        bone: b,
        restLocalQuat: b.quaternion.clone(),
        restWorldQuat: qW,
        restWorldDir: dir,
      });
    }

    this.rootBone = findBone(this.bones, "root");
    const hipL = findBone(this.bones, "upperleg01.L");
    const hipR = findBone(this.bones, "upperleg01.R");
    const shL = findBone(this.bones, "upperarm01.L");
    const shR = findBone(this.bones, "upperarm01.R");
    const neck = findBone(this.bones, "neck01");
    const ankleL = findBone(this.bones, "foot.L");

    if (hipL && hipR && shL && shR && neck) {
      const pHL = new THREE.Vector3(), pHR = new THREE.Vector3();
      const pSL = new THREE.Vector3(), pSR = new THREE.Vector3();
      const pNk = new THREE.Vector3();
      hipL.getWorldPosition(pHL);
      hipR.getWorldPosition(pHR);
      shL.getWorldPosition(pSL);
      shR.getWorldPosition(pSR);
      neck.getWorldPosition(pNk);
      this.restHipWorldOffset.addVectors(pHL, pHR).multiplyScalar(0.5);

      const up = pNk.clone().sub(this.restHipWorldOffset).normalize();
      const left = pSL.clone().sub(pSR);
      left.addScaledVector(up, -left.dot(up)).normalize();
      const fwd = left.clone().cross(up).normalize(); // (+X × +Y = +Z forward in glTF)
      this.restFrame.makeBasis(left, up, fwd);
      this.restFrameInv.copy(this.restFrame).invert();

      if (ankleL) {
        const pAL = new THREE.Vector3();
        ankleL.getWorldPosition(pAL);
        this.restScaleRef = Math.max(0.4, pHL.distanceTo(pAL));
      }
    }

    if (this.rootBone) this.rootBone.getWorldQuaternion(this.qRestRootWorld);
    this.model = clone;
    this.group.add(clone);
    this.ready = true;
  }

  private liftClavicle(bName: string, amount: number) {
    const rest = this.rests.get(bName);
    if (!rest) return;
    const b = rest.bone;
    // Every bone of the clone hangs under the clone's group, so it always has a parent.
    b.parent!.getWorldQuaternion(this.qParent);
    this.qBoneWorld.multiplyQuaternions(this.qParent, rest.restLocalQuat);
    this.vCur.copy(rest.restWorldDir).applyQuaternion(this.qDelta.copy(rest.restWorldQuat).invert()).applyQuaternion(this.qBoneWorld).normalize();
    this.vC.copy(this.vCur).lerp(this.vUp, THREE.MathUtils.clamp(amount, 0, 0.28)).normalize();
    this.qDelta.setFromUnitVectors(this.vCur, this.vC);
    this.qNewWorld.multiplyQuaternions(this.qDelta, this.qBoneWorld);
    b.quaternion.copy(this.qParent).invert().multiply(this.qNewWorld);
    b.updateMatrixWorld(false);
  }

  private alignBone(bName: string, targetDir: THREE.Vector3) {
    const rest = this.rests.get(bName);
    if (!rest || targetDir.lengthSq() < 1e-8) return;
    const b = rest.bone;

    // Every bone of the clone hangs under the clone's group, so it always has a parent.
    b.parent!.getWorldQuaternion(this.qParent);
    // Current world orientation if bone kept its rest local rotation relative to rotated parent
    this.qBoneWorld.multiplyQuaternions(this.qParent, rest.restLocalQuat);
    // Transform restWorldDir from bone's rest world frame into its current world frame
    this.vCur.copy(rest.restWorldDir).applyQuaternion(this.qDelta.copy(rest.restWorldQuat).invert()).applyQuaternion(this.qBoneWorld).normalize();
    this.vB.copy(targetDir).normalize();

    this.qDelta.setFromUnitVectors(this.vCur, this.vB);
    this.qNewWorld.multiplyQuaternions(this.qDelta, this.qBoneWorld);
    b.quaternion.copy(this.qParent).invert().multiply(this.qNewWorld);
    b.updateMatrixWorld(false);
  }

  pose(l: Landmarks) {
    this.lastLandmarks = l;
    if (!this.model) return;

    // Reset bone local rotations cleanly before top-down pass
    for (const r of this.rests.values()) r.bone.quaternion.copy(r.restLocalQuat);

    // Subtle height normalization so limbs match GrappleMap joint coordinates accurately
    const legLen = Math.max(0.4, l.LeftHip.distanceTo(l.LeftAnkle));
    const scale = THREE.MathUtils.clamp(legLen / this.restScaleRef, 0.88, 1.16);
    this.model.scale.set(scale * (0.94 + 0.06 * this.buildScale), scale, scale * (0.94 + 0.06 * this.buildScale));

    // Compute target torso basis from GrappleMap landmarks
    this.vA.addVectors(l.LeftShoulder, l.RightShoulder).multiplyScalar(0.5); // shMid
    this.vUp.subVectors(l.Neck, l.MidHip).normalize();
    this.vLeft.subVectors(l.LeftShoulder, l.RightShoulder);
    this.vLeft.addScaledVector(this.vUp, -this.vLeft.dot(this.vUp));
    if (this.vLeft.lengthSq() < 1e-6) this.vLeft.set(1, 0, 0);
    else this.vLeft.normalize();
    this.vFwd.crossVectors(this.vLeft, this.vUp).normalize();
    this.vLeft.crossVectors(this.vUp, this.vFwd).normalize();

    this.mTarget.makeBasis(this.vLeft, this.vUp, this.vFwd);
    this.mRot.multiplyMatrices(this.mTarget, this.restFrameInv);
    this.qTarget.setFromRotationMatrix(this.mRot);

    this.model.quaternion.copy(this.qTarget);
    // Shift model root so its hip center lands directly on GrappleMap's MidHip
    this.vC.copy(this.restHipWorldOffset).multiply(this.model.scale).applyQuaternion(this.qTarget);
    this.model.position.subVectors(l.MidHip, this.vC);
    this.model.updateMatrixWorld(true);

    // Top-down single-primary-bone alignment along exact GrappleMap limb directions
    // (child sub-bones inherit rotation cleanly without double-bending or pinching!)
    const torsoDir = this.vB.subVectors(this.vA, l.MidHip);
    this.alignBone("spine05", torsoDir);

    const neckDir = this.vB.subVectors(l.Neck, this.vA);
    this.alignBone("neck01", neckDir);
    const headDir = this.vB.subVectors(l.Head, l.Neck);
    this.alignBone("head", headDir);

    // Arms (gentle clavicle lift when arm rises above shoulder height to reduce shoulder pinching)
    const uAL = this.vB.subVectors(l.LeftElbow, l.LeftShoulder);
    if (uAL.lengthSq() > 1e-6) {
      const elev = Math.max(0, uAL.clone().normalize().dot(this.vUp));
      if (elev > 0.1) this.liftClavicle("clavicle.L", elev * 0.22);
    }
    this.alignBone("upperarm01.L", uAL);
    this.alignBone("lowerarm01.L", this.vB.subVectors(l.LeftWrist, l.LeftElbow));

    const uAR = this.vB.subVectors(l.RightElbow, l.RightShoulder);
    if (uAR.lengthSq() > 1e-6) {
      const elev = Math.max(0, uAR.clone().normalize().dot(this.vUp));
      if (elev > 0.1) this.liftClavicle("clavicle.R", elev * 0.22);
    }
    this.alignBone("upperarm01.R", uAR);
    this.alignBone("lowerarm01.R", this.vB.subVectors(l.RightWrist, l.RightElbow));

    // Legs & Feet
    this.alignBone("upperleg01.L", this.vB.subVectors(l.LeftKnee, l.LeftHip));
    this.alignBone("lowerleg01.L", this.vB.subVectors(l.LeftAnkle, l.LeftKnee));
    this.alignBone("foot.L", this.vB.subVectors(l.LeftToe, l.LeftHeel));

    this.alignBone("upperleg01.R", this.vB.subVectors(l.RightKnee, l.RightHip));
    this.alignBone("lowerleg01.R", this.vB.subVectors(l.RightAnkle, l.RightKnee));
    this.alignBone("foot.R", this.vB.subVectors(l.RightToe, l.RightHeel));

    this.model.updateMatrixWorld(true);
  }
}
