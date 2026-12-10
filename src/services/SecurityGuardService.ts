import { compileFireScript } from '../firescript';
import type { ObjectType } from '../types/object';
import type { ProjectData } from '../types/scene';

export interface QuarantinedResourceItem {
  id: string;
  sceneId?: string;
  objectId?: string;
  source: string;
  category: 'url' | 'resource' | 'payload' | 'script';
  reason: string;
  blockedAt: string;
}

export interface SecurityScanSummary {
  score: number;
  status: 'secure' | 'attention' | 'guarded';
  checkedObjects: number;
  blockedCount: number;
  lastCheckedAt: string;
  warnings: string[];
}

export interface VerificationPhotoEntry {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

const KNOWN_OBJECT_TYPES = new Set<ObjectType>([
  'character_3d',
  'enemy_3d',
  'model_3d',
  'cube',
  'sphere',
  'plane',
  'environment_3d',
  'text_3d',
  'media_3d',
  'character_2d',
  'enemy_2d',
  'sprite_2d',
  'cube_2d',
  'sphere_2d',
  'background_2d',
  'hud_element',
  'camera_main',
  'camera_3d',
  'camera_loop',
  'light_directional',
  'light_point',
  'light_spot',
  'light_ambient',
  'light_hemi',
  'mirror_3d',
  'smoke_box',
  'tree_3d',
  'grass_3d',
  'joystick',
  'button_run',
  'button_jump',
  'button_scope',
  'button_custom',
  'button_record',
  'button_live',
  'imported_image',
  'imported_file',
  'audio_sfx',
  'fps_counter',
  'logic_node',
  'ad_widget',
  'app_button',
  'app_section',
  'app_text',
  'app_image',
  'app_nav_menu',
  'leaderboard_widget',
]);

const FORBIDDEN_PROTOCOLS = /^(javascript|vbscript|file|blob:javascript):/i;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const DANGEROUS_HTML_RE = /<\s*script\b|on(?:error|load|click|mouseover)\s*=|javascript:/i;

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]' || h === '0.0.0.0') {
    return true;
  }
  if (/^(10\.|127\.|169\.254\.|192\.168\.)/.test(h)) return true;
  const match172 = /^172\.(\d+)\./.exec(h);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

class SecurityGuardEngine {
  validateExternalUrl(rawUrl: string): { allowed: boolean; reason?: string; normalizedUrl?: string } {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) {
      return { allowed: false, reason: 'Empty URL blocked by Inner Security Wall.' };
    }
    if (FORBIDDEN_PROTOCOLS.test(trimmed) || DANGEROUS_HTML_RE.test(trimmed)) {
      return { allowed: false, reason: 'Unsafe URI scheme or script injection pattern rejected.' };
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { allowed: false, reason: `Unsupported protocol "${parsed.protocol}" rejected.` };
      }
      if (isPrivateOrLoopbackHost(parsed.hostname)) {
        return {
          allowed: false,
          reason: `Private or local network host "${parsed.hostname}" is restricted inside Dark Create.`,
        };
      }
      return { allowed: true, normalizedUrl: parsed.toString() };
    } catch {
      return { allowed: false, reason: 'Malformed external URL rejected.' };
    }
  }

  validateImageSource(src: string | undefined): { allowed: boolean; reason?: string } {
    if (!src || !src.trim()) return { allowed: true };
    const trimmed = src.trim();
    if (DANGEROUS_HTML_RE.test(trimmed) || FORBIDDEN_PROTOCOLS.test(trimmed)) {
      return { allowed: false, reason: 'Blocked unsafe markup inside image resource.' };
    }
    if (
      (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) &&
      !trimmed.includes('..') &&
      !trimmed.startsWith('//')
    ) {
      return { allowed: true };
    }
    if (trimmed.startsWith('data:')) {
      if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) {
        if (/^data:image\/svg\+xml;base64,/i.test(trimmed)) {
          try {
            const b64 = trimmed.split(',')[1] || '';
            const decoded = typeof atob === 'function' ? atob(b64.slice(0, 4096)) : '';
            if (DANGEROUS_HTML_RE.test(decoded)) {
              return { allowed: false, reason: 'Blocked SVG containing embedded script tags.' };
            }
          } catch {
            return { allowed: false, reason: 'Malformed base64 SVG data rejected.' };
          }
        }
        return { allowed: true };
      }
      return { allowed: false, reason: 'Unsupported data URI format rejected.' };
    }
    if (trimmed.startsWith('blob:')) {
      return { allowed: true };
    }
    return this.validateExternalUrl(trimmed);
  }

  validateAudioSource(src: string | undefined): { allowed: boolean; reason?: string } {
    if (!src || !src.trim()) return { allowed: true };
    const trimmed = src.trim();
    if (DANGEROUS_HTML_RE.test(trimmed) || FORBIDDEN_PROTOCOLS.test(trimmed)) {
      return { allowed: false, reason: 'Blocked unsafe markup inside audio resource.' };
    }
    if (trimmed.startsWith('data:')) {
      if (/^data:audio\/[a-z0-9.+-]+;base64,/i.test(trimmed)) {
        return { allowed: true };
      }
      return { allowed: false, reason: 'Unsupported audio data URI rejected.' };
    }
    return this.validateExternalUrl(trimmed);
  }

  sanitizeTextInput(input: string, maxLength = 240): string {
    return (input || '')
      .replace(/<\s*\/?\s*script[^>]*>/gi, '')
      .replace(/javascript:/gi, '')
      .slice(0, maxLength);
  }

  assertSafePayload(
    raw: unknown,
    maxDepth = 24
  ): { safe: boolean; cleaned: unknown; violations: string[] } {
    const violations: string[] = [];

    const walk = (node: unknown, depth: number, path: string): unknown => {
      if (depth > maxDepth) {
        violations.push(`Excessive payload nesting blocked at ${path}`);
        return null;
      }
      if (node === null || node === undefined) return node;
      if (typeof node === 'string') {
        if (DANGEROUS_HTML_RE.test(node) && !path.endsWith('.fireScript')) {
          violations.push(`Unsafe script pattern stripped at ${path}`);
          return this.sanitizeTextInput(node, 10000);
        }
        return node;
      }
      if (typeof node === 'number') {
        return Number.isFinite(node) ? node : 0;
      }
      if (typeof node === 'boolean') return node;
      if (Array.isArray(node)) {
        return node.map((item, i) => walk(item, depth + 1, `${path}[${i}]`));
      }
      if (typeof node === 'object') {
        const cleanObj: Record<string, unknown> = {};
        for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
          if (FORBIDDEN_KEYS.has(key)) {
            violations.push(`Blocked restricted object key "${key}" at ${path}`);
            continue;
          }
          cleanObj[key] = walk(val, depth + 1, `${path}.${key}`);
        }
        return cleanObj;
      }
      return null;
    };

    const cleaned = walk(raw, 0, 'root');
    return {
      safe: violations.length === 0,
      cleaned,
      violations,
    };
  }

  checkActionScope(
    actionName: string,
    args?: Record<string, unknown>
  ): { allowed: boolean; reason?: string } {
    const cleanAction = (actionName || '').trim().toLowerCase();
    if (
      cleanAction.includes('admin_file') ||
      cleanAction.includes('firebase_auth') ||
      cleanAction.includes('bypass_wall')
    ) {
      return {
        allowed: false,
        reason: 'Restricted boundary action blocked inside Dark Create.',
      };
    }
    if (args) {
      const check = this.assertSafePayload(args);
      if (!check.safe) {
        return {
          allowed: false,
          reason: check.violations[0] || 'Malformed action payload rejected.',
        };
      }
    }
    return { allowed: true };
  }

  validateVerificationPhotos(
    photos: VerificationPhotoEntry[]
  ): { valid: boolean; message: string } {
    if (photos.length < 2) {
      return {
        valid: false,
        message: `Please select ${2 - photos.length} more photo(s). Exactly 2 photos are required.`,
      };
    }
    if (photos.length > 2) {
      return {
        valid: false,
        message: 'Maximum 2 photos allowed. Please keep only 2 photos.',
      };
    }
    for (const p of photos) {
      if (!p.type.startsWith('image/')) {
        return { valid: false, message: `"${p.name}" is not a valid image photo.` };
      }
      if (p.size > 12 * 1024 * 1024) {
        return { valid: false, message: `"${p.name}" exceeds the 12MB photo limit.` };
      }
      const check = this.validateImageSource(p.dataUrl);
      if (!check.allowed) {
        return { valid: false, message: check.reason || `"${p.name}" failed photo check.` };
      }
    }
    return { valid: true, message: '2 verification photos validated cleanly.' };
  }

  scanProjectIntegrity(project: ProjectData): {
    summary: SecurityScanSummary;
    quarantined: Omit<QuarantinedResourceItem, 'id' | 'blockedAt'>[];
  } {
    const warnings: string[] = [];
    const quarantined: Omit<QuarantinedResourceItem, 'id' | 'blockedAt'>[] = [];
    let checkedObjects = 0;

    for (const scene of project.scenes) {
      if (scene.lightingSettings?.skyCustomImageUrl) {
        const res = this.validateImageSource(scene.lightingSettings.skyCustomImageUrl);
        if (!res.allowed) {
          quarantined.push({
            sceneId: scene.id,
            source: `${scene.name} · Custom Sky`,
            category: 'resource',
            reason: res.reason || 'Untrusted sky photo resource',
          });
        }
      }
      if (scene.background2D?.imageUrl) {
        const res = this.validateImageSource(scene.background2D.imageUrl);
        if (!res.allowed) {
          quarantined.push({
            sceneId: scene.id,
            source: `${scene.name} · 2D Background`,
            category: 'resource',
            reason: res.reason || 'Untrusted 2D background image',
          });
        }
      }

      for (const obj of scene.objects) {
        checkedObjects++;

        if (!KNOWN_OBJECT_TYPES.has(obj.type)) {
          quarantined.push({
            sceneId: scene.id,
            objectId: obj.id,
            source: `${obj.name} (${String(obj.type)})`,
            category: 'resource',
            reason: `Unknown resource type "${String(obj.type)}" quarantined safely.`,
          });
        }

        const imageFields: [string, string | undefined][] = [
          ['Sprite', obj.spriteUrl],
          ['Material Texture', obj.material?.textureUrl],
          ['HUD Texture', obj.hudLayout?.textureUrl],
        ];
        for (const [label, url] of imageFields) {
          if (url) {
            const imgCheck = this.validateImageSource(url);
            if (!imgCheck.allowed) {
              quarantined.push({
                sceneId: scene.id,
                objectId: obj.id,
                source: `${obj.name} · ${label}`,
                category: 'url',
                reason: imgCheck.reason || 'Blocked suspicious image URL',
              });
            }
          }
        }

        if (obj.audioDataUrl) {
          const audCheck = this.validateAudioSource(obj.audioDataUrl);
          if (!audCheck.allowed) {
            quarantined.push({
              sceneId: scene.id,
              objectId: obj.id,
              source: `${obj.name} · Audio`,
              category: 'resource',
              reason: audCheck.reason || 'Blocked unsafe audio data',
            });
          }
        }

        if (obj.streamingConfig?.endpointUrl) {
          const urlCheck = this.validateExternalUrl(obj.streamingConfig.endpointUrl);
          if (!urlCheck.allowed) {
            quarantined.push({
              sceneId: scene.id,
              objectId: obj.id,
              source: `${obj.name} · Stream Endpoint`,
              category: 'url',
              reason: urlCheck.reason || 'Blocked untrusted stream endpoint',
            });
          }
        }

        if (obj.adConfig?.adCode && DANGEROUS_HTML_RE.test(obj.adConfig.adCode)) {
          quarantined.push({
            sceneId: scene.id,
            objectId: obj.id,
            source: `${obj.name} · Ad Markup`,
            category: 'payload',
            reason: 'Unsafe inline script detected in Ad code block.',
          });
        }

        if (obj.fireScript && obj.fireScript.trim().length > 0) {
          const compiled = compileFireScript(obj.fireScript);
          const firstErr = compiled.diagnostics.find((d) => d.severity === 'error');
          if (firstErr) {
            warnings.push(`${obj.name}: Line ${firstErr.line} — ${firstErr.message}`);
          }

          // Inspect URL assignments inside FireScript
          const urlMatches = obj.fireScript.matchAll(/\burl\s*=\s*["']([^"']+)["']/gi);
          for (const m of urlMatches) {
            const urlVal = m[1];
            const urlRes = this.validateExternalUrl(urlVal);
            if (!urlRes.allowed) {
              quarantined.push({
                sceneId: scene.id,
                objectId: obj.id,
                source: `${obj.name} · FireScript URL`,
                category: 'url',
                reason: `${urlRes.reason} (${urlVal.slice(0, 48)})`,
              });
            }
          }
        }
      }
    }

    const penalty = quarantined.length * 14 + Math.min(20, warnings.length * 4);
    const score = Math.max(25, Math.min(100, 100 - penalty));
    const status: SecurityScanSummary['status'] =
      quarantined.length > 0 ? 'guarded' : warnings.length > 0 ? 'attention' : 'secure';

    return {
      summary: {
        score,
        status,
        checkedObjects,
        blockedCount: quarantined.length,
        lastCheckedAt: new Date().toLocaleTimeString(),
        warnings: warnings.slice(0, 8),
      },
      quarantined,
    };
  }
}

export const securityGuardService = new SecurityGuardEngine();
