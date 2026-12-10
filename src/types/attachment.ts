export type AttachmentTargetCategory =
  | 'character_3d'
  | 'character_2d'
  | 'enemy_3d'
  | 'enemy_2d'
  | 'model_3d'
  | 'camera';

export interface AttachmentRelation {
  controllerId: string;
  controllerName: string;
  targetId: string | null;
  targetName: string | null;
}

export interface AttachmentValidationResult {
  valid: boolean;
  reason?: string;
}
