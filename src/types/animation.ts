export type AnimationBoneTarget =
  | 'root'
  | 'torso'
  | 'head'
  | 'leftArm'
  | 'rightArm'
  | 'leftLeg'
  | 'rightLeg';

export type AnimationProperty = 'position' | 'rotation' | 'scale';

export interface AnimationKeyframe {
  id: string;
  time: number; // seconds
  value: [number, number, number];
}

export interface AnimationTrackData {
  id: string;
  bone: AnimationBoneTarget;
  property: AnimationProperty;
  keyframes: AnimationKeyframe[];
}

export interface AnimationClipData {
  id: string;
  name: string;
  duration: number;
  fps: number;
  loop: boolean;
  source: 'preset' | 'created' | 'imported';
  targetObjectId?: string;
  tracks: AnimationTrackData[];
}
