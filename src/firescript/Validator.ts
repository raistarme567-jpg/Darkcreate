import type { FireScriptDiagnostic, FireScriptProgramAST } from '../types/firescript';

const KNOWN_ASSIGNMENTS = [
  'speed',
  'jump',
  'jump height',
  'move forward',
  'move back',
  'move backward',
  'move left',
  'move right',
  'move direction',
  'move speed',
  'turn right',
  'turn left',
  'rotate towards',
  'camera',
  'camera distance',
  'camera zoom',
  'camera follow',
  'camera height',
  'play anim',
  'play animation',
  'play audio',
  'tag',
  'layer',
  'spawn',
  'clone',
  'destroy',
  'wait',
  'loop',
  'speak',
  'send message',
  'open',
  'show',
  'hide',
  'show on screen',
  'url',
  'api.get',
  'api.send',
  'shift scene',
  'shift page',
  'show ad',
  'show reward ad',
  'sky',
  'weather',
  'loop world',
  'loop map',
  'unloop map',
  'endless loop',
  'graphics quality',
  'record screen',
  'mic',
  'facecam',
  'live stream',
  'lod',
  'chunk streaming',
  'bannerads',
  'banner ads',
  'popunderads',
  'popunder ads',
  'rewardads',
  'reward ads',
  'popupads',
  'popup ads',
  'purchaseads',
  'purchase ads',
  'socialbarads',
  'socialbar ads',
  'social bar ads',
  'nativebannerads',
  'nativebanner ads',
  'native banner ads',
];

const KNOWN_ASSIGNMENT_SET = new Set(KNOWN_ASSIGNMENTS);
const VALID_COMMANDS = new Set(['stop', 'return']);

const VALID_TIME_MEMBERS = new Set([
  'time.now',
  'time.localstring',
  'time.second',
  'time.minute',
  'time.hour',
  'time.india',
  'time.india.second',
  'time.india.minute',
  'time.india.hour',
  'time.us',
  'time.us.second',
  'time.us.minute',
  'time.us.hour',
]);

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

function findClosestCommand(target: string): string | null {
  let best: string | null = null;
  let bestDist = Infinity;
  for (const cand of KNOWN_ASSIGNMENTS) {
    const d = levenshtein(target, cand);
    if (d < bestDist) {
      bestDist = d;
      best = cand;
    }
  }
  if (best && bestDist <= 3) return best;
  return null;
}

export function validateFireScriptAST(ast: FireScriptProgramAST): FireScriptDiagnostic[] {
  const diagnostics: FireScriptDiagnostic[] = [];
  const hasAnyReturnInScript = ast.blocks.some(
    (b) =>
      b.body.some((s) => s.type === 'Command' && s.target === 'return') ||
      b.body.some((s) => s.target === 'api.get' || s.target === 'api.send')
  );

  for (const block of ast.blocks) {
    const eventLabel =
      block.event === 'show_screen'
        ? 'Show on screen'
        : `On ${block.event.replace('_', ' ')}`;

    if (!block.closedBySemicolon) {
      diagnostics.push({
        line: block.endLine ?? block.line,
        column: 1,
        severity: 'error',
        message: `Missing block ending ";" for "${eventLabel}" block.`,
      });
    }

    if (block.body.length === 0) {
      diagnostics.push({
        line: block.line,
        column: 1,
        severity: 'warning',
        message: `Event block "${eventLabel}" has no statements.`,
      });
    }

    const blockLabels = new Set<string>();
    for (const stmt of block.body) {
      if (stmt.type === 'Label') {
        blockLabels.add(stmt.target);
      }
    }

    for (const stmt of block.body) {
      if (stmt.type === 'Label') continue;

      if (stmt.type === 'Command') {
        if (!VALID_COMMANDS.has(stmt.target)) {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: `Unknown command "${stmt.target}".`,
          });
        }
        continue;
      }

      if (stmt.target === 'back' || stmt.target === 'return' || stmt.target === 'stop') {
        diagnostics.push({
          line: stmt.line,
          column: stmt.column ?? 1,
          severity: 'error',
          message: `"${stmt.rawTarget}" cannot be assigned a value.`,
        });
        continue;
      }

      const isKnownBuiltin = KNOWN_ASSIGNMENT_SET.has(stmt.target);
      const isMultiWord = stmt.target.includes(' ') || stmt.target.includes('.');
      if (!isKnownBuiltin && isMultiWord) {
        const suggestion = findClosestCommand(stmt.target);
        diagnostics.push({
          line: stmt.line,
          column: stmt.column ?? 1,
          severity: 'error',
          message: suggestion
            ? `Unknown FireScript command "${stmt.rawTarget}". Did you mean "${suggestion}"?`
            : `Unknown FireScript command "${stmt.rawTarget}".`,
        });
        continue;
      }

      const val = stmt.value;
      if (!val) continue;

      if (stmt.target === 'url') {
        if (val.kind === 'string') {
          const trimmed = val.raw.trim();
          if (!/^https?:\/\//i.test(trimmed)) {
            diagnostics.push({
              line: stmt.line,
              column: stmt.column ?? 1,
              severity: 'error',
              message: '"url" must start with "https://" or "http://".',
            });
          }
        } else if (val.kind !== 'identifier' && val.kind !== 'concat') {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: '"url" expects an HTTP/HTTPS URL string (e.g. url = "https://api.mygame.com/v1/profile").',
          });
        }
      }

      if ((stmt.target === 'api.get' || stmt.target === 'api.send') && !val.raw.trim()) {
        diagnostics.push({
          line: stmt.line,
          column: stmt.column ?? 1,
          severity: 'error',
          message: `"${stmt.rawTarget}" requires a key, URL, or JSON payload.`,
        });
      }

      if (stmt.target === 'shift scene' || stmt.target === 'shift page') {
        if (val.kind !== 'string' && val.kind !== 'identifier') {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: `"${stmt.rawTarget}" expects a scene or page name in quotes (e.g. ${stmt.target} = "Leaderboard").`,
          });
        }
      }

      if (stmt.target === 'show ad' || stmt.target === 'show reward ad') {
        if (val.kind !== 'string' && val.kind !== 'identifier') {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: `"${stmt.rawTarget}" expects an ad name in quotes (e.g. ${stmt.target} = "Top_Banner_Ad").`,
          });
        }
      }

      if (val.kind === 'member' && val.objectName?.toLowerCase() === 'time') {
        if (!VALID_TIME_MEMBERS.has(val.raw.toLowerCase())) {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: `Unknown clock property "${val.raw}". Try time.now, time.localString, time.hour, time.india, time.india.hour, or time.us.hour.`,
          });
        }
      }

      if (val.kind === 'back' && !hasAnyReturnInScript) {
        diagnostics.push({
          line: stmt.line,
          column: stmt.column ?? 1,
          severity: 'warning',
          message: `"${stmt.rawTarget} = back" has no "return;" in this script (will read from shared scene Return Registry if another block/object returns it).`,
        });
      }

      if (stmt.target === 'wait') {
        if (
          val.kind !== 'number' ||
          Number.isNaN(val.numValue ?? NaN) ||
          (val.numValue ?? 0) < 0
        ) {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: '"wait" requires a positive time duration (e.g. wait = 1s or wait = 500ms).',
          });
        }
      }

      if (stmt.target === 'loop') {
        if (val.kind !== 'loop_spec' || !val.loopSpec) {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message:
              'Invalid loop expression. Use "loop = 9p", "loop = 3", "loop = forever", "loop = true", "loop = 1.1", "loop = 1.1 = 5s.stop", or "loop = stop".',
          });
        } else if (
          val.loopSpec.stopAfterSeconds !== undefined &&
          (Number.isNaN(val.loopSpec.stopAfterSeconds) || val.loopSpec.stopAfterSeconds <= 0)
        ) {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: 'Timed loop duration must be positive (e.g. loop = 1.1 = 5s.stop).',
          });
        } else if (val.loopSpec.mode === 'count' && (val.loopSpec.count ?? 0) < 0) {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: 'Loop count must be >= 0.',
          });
        }
      }

      if (
        [
          'speed',
          'jump height',
          'move forward',
          'move back',
          'move backward',
          'move left',
          'move right',
          'turn right',
          'turn left',
          'camera distance',
          'camera zoom',
          'camera height',
        ].includes(stmt.target)
      ) {
        if (val.kind === 'number' && Number.isNaN(val.numValue ?? NaN)) {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: `"${stmt.rawTarget}" requires a valid numeric value.`,
          });
        } else if (val.kind === 'string') {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: `"${stmt.rawTarget}" expects a number or unit value (e.g. 9p, 180d), not a string.`,
          });
        }
      }

      if (stmt.target === 'jump') {
        if (val.kind === 'identifier') {
          if (!blockLabels.has(val.raw.toLowerCase())) {
            diagnostics.push({
              line: stmt.line,
              column: stmt.column ?? 1,
              severity: 'error',
              message: `Jump label "${val.raw}" not found in this block. Define "label ${val.raw}:" in the same block or use a height like "jump = 5p".`,
            });
          }
        } else if (val.kind === 'number') {
          if (Number.isNaN(val.numValue ?? NaN) || (val.numValue ?? 0) <= 0) {
            diagnostics.push({
              line: stmt.line,
              column: stmt.column ?? 1,
              severity: 'error',
              message: '"jump" height must be greater than 0 (e.g. jump = 5p).',
            });
          }
        } else {
          diagnostics.push({
            line: stmt.line,
            column: stmt.column ?? 1,
            severity: 'error',
            message: '"jump" expects a height like "5p" or a local label name like "StartPoint".',
          });
        }
      }

      if (
        (stmt.target === 'play anim' || stmt.target === 'play animation') &&
        val.kind !== 'string' &&
        val.kind !== 'identifier'
      ) {
        diagnostics.push({
          line: stmt.line,
          column: stmt.column ?? 1,
          severity: 'error',
          message: `"${stmt.rawTarget}" expects an animation name in quotes (e.g. play animation = "Walk").`,
        });
      }

      if (stmt.target === 'play audio' && val.kind !== 'string' && val.kind !== 'identifier') {
        diagnostics.push({
          line: stmt.line,
          column: stmt.column ?? 1,
          severity: 'error',
          message: '"play audio" expects an audio clip or preset name (e.g. play audio = "Jump").',
        });
      }

      if (
        (stmt.target === 'tag' ||
          stmt.target === 'layer' ||
          stmt.target === 'spawn' ||
          stmt.target === 'clone' ||
          stmt.target === 'destroy' ||
          stmt.target === 'sky' ||
          stmt.target === 'weather' ||
          stmt.target === 'loop world' ||
          stmt.target === 'loop map' ||
          stmt.target === 'unloop map' ||
          stmt.target === 'endless loop' ||
          stmt.target === 'graphics quality' ||
          stmt.target === 'record screen' ||
          stmt.target === 'mic' ||
          stmt.target === 'facecam' ||
          stmt.target === 'live stream' ||
          stmt.target === 'lod' ||
          stmt.target === 'chunk streaming' ||
          stmt.target === 'bannerads' ||
          stmt.target === 'banner ads' ||
          stmt.target === 'popunderads' ||
          stmt.target === 'popunder ads' ||
          stmt.target === 'rewardads' ||
          stmt.target === 'reward ads' ||
          stmt.target === 'popupads' ||
          stmt.target === 'popup ads' ||
          stmt.target === 'purchaseads' ||
          stmt.target === 'purchase ads' ||
          stmt.target === 'socialbarads' ||
          stmt.target === 'socialbar ads' ||
          stmt.target === 'social bar ads' ||
          stmt.target === 'nativebannerads' ||
          stmt.target === 'nativebanner ads' ||
          stmt.target === 'native banner ads') &&
        val.kind !== 'string' &&
        val.kind !== 'identifier' &&
        val.kind !== 'boolean'
      ) {
        diagnostics.push({
          line: stmt.line,
          column: stmt.column ?? 1,
          severity: 'error',
          message: `"${stmt.rawTarget}" expects a preset, name, or on/off toggle (e.g. ${stmt.target} = "${stmt.target === 'sky' ? 'Evening' : stmt.target === 'weather' ? 'Rain' : stmt.target === 'graphics quality' ? 'High' : stmt.target === 'live stream' ? 'youtube' : 'on'}").`,
        });
      }
    }
  }

  return diagnostics;
}
