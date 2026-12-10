import * as THREE from 'three';
import type { AnimationBoneTarget, AnimationClipData } from '../types/animation';

const BONE_NAMES: Record<AnimationBoneTarget, string> = {
  root: '',
  torso: 'bone_torso',
  head: 'bone_head',
  leftArm: 'bone_leftArm',
  rightArm: 'bone_rightArm',
  leftLeg: 'bone_leftLeg',
  rightLeg: 'bone_rightLeg',
};

const DEFAULT_OFFSETS: Record<AnimationBoneTarget, [number, number, number]> = {
  root: [0, 0, 0],
  torso: [0, 0.95, 0],
  head: [0, 0.72, 0],
  leftArm: [-0.42, 0.62, 0],
  rightArm: [0.42, 0.62, 0],
  leftLeg: [-0.18, 0.9, 0],
  rightLeg: [0.18, 0.9, 0],
};

export function sampleClipTrackValue(
  keyframes: { time: number; value: [number, number, number] }[],
  t: number
): [number, number, number] {
  if (keyframes.length === 0) return [0, 0, 0];
  if (keyframes.length === 1 || t <= keyframes[0].time) {
    return keyframes[0].value;
  }
  const last = keyframes[keyframes.length - 1];
  if (t >= last.time) return last.value;

  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (t >= a.time && t <= b.time) {
      const span = Math.max(0.0001, b.time - a.time);
      const alpha = (t - a.time) / span;
      return [
        a.value[0] + (b.value[0] - a.value[0]) * alpha,
        a.value[1] + (b.value[1] - a.value[1]) * alpha,
        a.value[2] + (b.value[2] - a.value[2]) * alpha,
      ];
    }
  }
  return last.value;
}

export function resetRigPose(group: THREE.Group) {
  (Object.keys(BONE_NAMES) as AnimationBoneTarget[]).forEach((bone) => {
    if (bone === 'root') return;
    const node = group.getObjectByName(BONE_NAMES[bone]);
    if (node) {
      const off = DEFAULT_OFFSETS[bone];
      node.position.set(off[0], off[1], off[2]);
      node.rotation.set(0, 0, 0);
      node.scale.set(1, 1, 1);
    }
  });
}

export function applyAnimationClipToGroup(
  group: THREE.Group,
  clip: AnimationClipData | undefined,
  elapsedTime: number,
  baseRotationDeg?: { x: number; y: number; z: number }
) {
  if (!clip) return;
  const dur = Math.max(0.1, clip.duration);
  const localT = clip.loop ? elapsedTime % dur : Math.min(elapsedTime, dur);

  for (const track of clip.tracks) {
    const val = sampleClipTrackValue(track.keyframes, localT);
    const target =
      track.bone === 'root' ? group : group.getObjectByName(BONE_NAMES[track.bone]);
    if (!target) continue;

    if (track.property === 'rotation') {
      if (track.bone === 'root' && baseRotationDeg) {
        target.rotation.set(
          THREE.MathUtils.degToRad(baseRotationDeg.x + val[0]),
          THREE.MathUtils.degToRad(baseRotationDeg.y + val[1]),
          THREE.MathUtils.degToRad(baseRotationDeg.z + val[2])
        );
      } else {
        target.rotation.set(
          THREE.MathUtils.degToRad(val[0]),
          THREE.MathUtils.degToRad(val[1]),
          THREE.MathUtils.degToRad(val[2])
        );
      }
    } else if (track.property === 'position') {
      const off = DEFAULT_OFFSETS[track.bone];
      if (track.bone !== 'root') {
        target.position.set(off[0] + val[0], off[1] + val[1], off[2] + val[2]);
      }
    } else if (track.property === 'scale') {
      target.scale.set(
        Math.max(0.1, val[0]),
        Math.max(0.1, val[1]),
        Math.max(0.1, val[2])
      );
    }
  }
}

export function applyBlendedAnimationClipToGroup(
  group: THREE.Group,
  clip: AnimationClipData | undefined,
  elapsedTime: number,
  dt: number,
  blendSpeed = 11,
  baseRotationDeg?: { x: number; y: number; z: number }
) {
  if (!clip) return;
  const dur = Math.max(0.1, clip.duration);
  const localT = clip.loop ? elapsedTime % dur : Math.min(elapsedTime, dur);

  for (const track of clip.tracks) {
    const val = sampleClipTrackValue(track.keyframes, localT);
    const target =
      track.bone === 'root' ? group : group.getObjectByName(BONE_NAMES[track.bone]);
    if (!target) continue;

    if (track.property === 'rotation') {
      const tx = THREE.MathUtils.degToRad(
        track.bone === 'root' && baseRotationDeg ? baseRotationDeg.x + val[0] : val[0]
      );
      const ty = THREE.MathUtils.degToRad(
        track.bone === 'root' && baseRotationDeg ? baseRotationDeg.y + val[1] : val[1]
      );
      const tz = THREE.MathUtils.degToRad(
        track.bone === 'root' && baseRotationDeg ? baseRotationDeg.z + val[2] : val[2]
      );
      target.rotation.x = THREE.MathUtils.damp(target.rotation.x, tx, blendSpeed, dt);
      target.rotation.y = THREE.MathUtils.damp(target.rotation.y, ty, blendSpeed, dt);
      target.rotation.z = THREE.MathUtils.damp(target.rotation.z, tz, blendSpeed, dt);
    } else if (track.property === 'position') {
      const off = DEFAULT_OFFSETS[track.bone];
      if (track.bone !== 'root') {
        target.position.x = THREE.MathUtils.damp(target.position.x, off[0] + val[0], blendSpeed, dt);
        target.position.y = THREE.MathUtils.damp(target.position.y, off[1] + val[1], blendSpeed, dt);
        target.position.z = THREE.MathUtils.damp(target.position.z, off[2] + val[2], blendSpeed, dt);
      }
    } else if (track.property === 'scale') {
      target.scale.x = THREE.MathUtils.damp(target.scale.x, Math.max(0.1, val[0]), blendSpeed, dt);
      target.scale.y = THREE.MathUtils.damp(target.scale.y, Math.max(0.1, val[1]), blendSpeed, dt);
      target.scale.z = THREE.MathUtils.damp(target.scale.z, Math.max(0.1, val[2]), blendSpeed, dt);
    }
  }
}
