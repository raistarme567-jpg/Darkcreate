import type { AttachmentValidationResult } from '../types/attachment';
import type { GameObject, ObjectType } from '../types/object';

const CONTROLLER_TYPES = new Set<ObjectType>([
  'joystick',
  'button_run',
  'button_jump',
  'button_scope',
  'button_custom',
]);

const CAMERA_TYPES = new Set<ObjectType>(['camera_main', 'camera_3d', 'camera_loop']);

const CHARACTER_OR_MODEL_TYPES = new Set<ObjectType>([
  'character_3d',
  'character_2d',
  'capsule_3d',
  'capsule_2d',
  'enemy_3d',
  'enemy_2d',
  'model_3d',
  'cube',
  'box_3d',
  'box_2d',
  'sphere',
  'car_3d',
  'bike_3d',
  'environment_3d',
  'sprite_2d',
  'chain_curtain',
]);

export function isControllerType(type: ObjectType): boolean {
  return CONTROLLER_TYPES.has(type);
}

export function isCameraType(type: ObjectType): boolean {
  return CAMERA_TYPES.has(type);
}

export function getValidAttachmentTargets(
  source: GameObject,
  allObjects: GameObject[]
): GameObject[] {
  return allObjects.filter((candidate) => {
    if (candidate.id === source.id) return false;
    return validateAttachment(source, candidate).valid;
  });
}

export function validateAttachment(
  source: GameObject,
  target: GameObject
): AttachmentValidationResult {
  if (source.id === target.id) {
    return { valid: false, reason: 'An object cannot attach to itself.' };
  }

  if (source.type === 'joystick' || source.type === 'button_run' || source.type === 'button_jump' || source.type === 'button_custom') {
    if (CHARACTER_OR_MODEL_TYPES.has(target.type) || CAMERA_TYPES.has(target.type)) {
      return { valid: true };
    }
    return {
      valid: false,
      reason: 'Controllers can only attach to Characters, 3D Models, 2D Sprites, or Cameras.',
    };
  }

  if (source.type === 'button_scope') {
    if (CAMERA_TYPES.has(target.type) || CHARACTER_OR_MODEL_TYPES.has(target.type)) {
      return { valid: true };
    }
    return {
      valid: false,
      reason: 'Scope buttons should attach to a Camera or Character.',
    };
  }

  if (CAMERA_TYPES.has(source.type)) {
    if (CHARACTER_OR_MODEL_TYPES.has(target.type)) {
      return { valid: true };
    }
    return {
      valid: false,
      reason: 'Cameras can only follow Characters, Enemies, or 3D Models.',
    };
  }

  if (CHARACTER_OR_MODEL_TYPES.has(target.type) || CAMERA_TYPES.has(target.type)) {
    return { valid: true };
  }

  return {
    valid: false,
    reason: 'Incompatible target type for attachment.',
  };
}
