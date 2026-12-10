import { compileFireScript } from '../firescript';
import type { ObjectType } from '../types/object';
import { resolveApiUrl } from './BackendHandshakeAndTimerService';

export interface GenerateFireScriptParams {
  prompt: string;
  objectName: string;
  objectType: ObjectType;
  attachedTarget?: string | null;
  existingScript?: string;
}

export interface GenerateFireScriptResult {
  script: string;
  source: 'gemini' | 'template';
  error?: string;
}

export function buildControllerTemplate(
  objectType: ObjectType,
  objectName: string,
  attachedTargetName?: string | null
): string {
  const targetNote = attachedTargetName ? `# Controls ${attachedTargetName}\n` : '';
  switch (objectType) {
    case 'joystick':
      return `${targetNote}on joystick move:\n  move direction = joystick.axis\n  move speed = speed\n;`;
    case 'button_run':
      return `${targetNote}on button press "${objectName}":\n  speed = 12p\n  play anim = "Sprint"\n;\n\non button release "${objectName}":\n  speed = 5p\n  play anim = "Walk"\n;`;
    case 'button_jump':
      return `${targetNote}on button press "${objectName}":\n  jump height = 4p\n  play anim = "Jump"\n;`;
    case 'button_scope':
      return `${targetNote}on button press "${objectName}":\n  camera zoom = 2.5x\n;\n\non button release "${objectName}":\n  camera zoom = 1x\n;`;
    case 'button_custom':
      return `${targetNote}on button press "${objectName}":\n  move forward = 3p\n  play anim = "Spin_Attack"\n;`;
    case 'camera_loop':
      return `on start:\n  camera = ${objectName}\n  camera follow = ${attachedTargetName || 'Hero_Character'}\n  camera distance = 8p\n;`;
    case 'enemy_3d':
    case 'enemy_2d':
      return `on start:\n  move forward = 9p\n  wait = 1s\n  turn right = 180d\n  loop = forever\n;\n\non hit "Hero_Character":\n  stop\n  play anim = "Alert"\n;`;
    default:
      return `on start:\n  speed = 5p\n  move forward = 9p\n;`;
  }
}

export async function generateFireScriptWithAI(
  params: GenerateFireScriptParams
): Promise<GenerateFireScriptResult> {
  try {
    const res = await fetch(resolveApiUrl('/api/gemini/firescript'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = (await res.json()) as { script?: string; error?: string };
    if (!res.ok || !data.script) {
      throw new Error(data.error || `Server returned ${res.status}`);
    }

    const compiled = compileFireScript(data.script);
    if (!compiled.isValid) {
      return {
        script: data.script,
        source: 'gemini',
        error: compiled.diagnostics[0]?.message || 'Generated script has syntax warnings.',
      };
    }

    return {
      script: data.script,
      source: 'gemini',
    };
  } catch (err) {
    return {
      script: buildControllerTemplate(
        params.objectType,
        params.objectName,
        params.attachedTarget
      ),
      source: 'template',
      error: err instanceof Error ? err.message : 'AI service unavailable; loaded starter template.',
    };
  }
}
