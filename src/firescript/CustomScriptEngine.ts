import type {
  FireScriptDiagnostic,
  FireScriptValue,
} from '../types/firescript';
import type { ScriptExecutionContext } from './Interpreter';
import { fireScriptSpeechService } from './SpeechService';
import { evaluateTimeExpression } from './TimeSystem';

/**
 * C / C++ / C#-inspired strongly-typed internal value representation
 * used by the Dark Create Custom Scripting Engine.
 * Safe-by-default: zero eval(), zero Function(), bounded loops (max 10,000).
 */
export type ScriptPrimitiveKind =
  | 'string'
  | 'number'
  | 'boolean'
  | 'array'
  | 'object'
  | 'void';

export interface ScriptTypedValue {
  kind: ScriptPrimitiveKind;
  strVal?: string;
  numVal?: number;
  boolVal?: boolean;
  arrVal?: ScriptTypedValue[];
  objVal?: Record<string, ScriptTypedValue>;
}

export const MAX_CUSTOM_LOOP_ITERATIONS = 10_000;

export function makeVoidVal(): ScriptTypedValue {
  return { kind: 'void' };
}

export function makeStringVal(v: string): ScriptTypedValue {
  return { kind: 'string', strVal: v };
}

export function makeNumberVal(v: number): ScriptTypedValue {
  return { kind: 'number', numVal: Number.isFinite(v) ? v : 0 };
}

export function makeBooleanVal(v: boolean): ScriptTypedValue {
  return { kind: 'boolean', boolVal: v };
}

export function makeArrayVal(items: ScriptTypedValue[]): ScriptTypedValue {
  return { kind: 'array', arrVal: items };
}

export function makeObjectVal(props: Record<string, ScriptTypedValue>): ScriptTypedValue {
  return { kind: 'object', objVal: props };
}

export function typedValueToString(val: ScriptTypedValue | undefined): string {
  if (!val || val.kind === 'void') return '';
  if (val.kind === 'string') return val.strVal ?? '';
  if (val.kind === 'number') return String(val.numVal ?? 0);
  if (val.kind === 'boolean') return String(Boolean(val.boolVal));
  if (val.kind === 'array') {
    return (val.arrVal ?? []).map((item) => typedValueToString(item)).join(', ');
  }
  if (val.kind === 'object') {
    const entries = Object.entries(val.objVal ?? {}).map(
      ([k, v]) => `${k}: ${typedValueToString(v)}`
    );
    return `{ ${entries.join(', ')} }`;
  }
  return '';
}

export function typedValueToRuntimePrimitive(val: ScriptTypedValue | undefined): unknown {
  if (!val || val.kind === 'void') return '';
  if (val.kind === 'string') return val.strVal ?? '';
  if (val.kind === 'number') return val.numVal ?? 0;
  if (val.kind === 'boolean') return Boolean(val.boolVal);
  if (val.kind === 'array') return (val.arrVal ?? []).map(typedValueToRuntimePrimitive);
  if (val.kind === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.objVal ?? {})) {
      out[k] = typedValueToRuntimePrimitive(v);
    }
    return out;
  }
  return '';
}

export function runtimePrimitiveToTypedValue(raw: unknown): ScriptTypedValue {
  if (raw === null || raw === undefined) return makeVoidVal();
  if (typeof raw === 'string') return makeStringVal(raw);
  if (typeof raw === 'number') return makeNumberVal(raw);
  if (typeof raw === 'boolean') return makeBooleanVal(raw);
  if (Array.isArray(raw)) {
    return makeArrayVal(raw.map(runtimePrimitiveToTypedValue));
  }
  if (typeof raw === 'object') {
    const out: Record<string, ScriptTypedValue> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      out[k] = runtimePrimitiveToTypedValue(v);
    }
    return makeObjectVal(out);
  }
  return makeStringVal(String(raw));
}

export function isTypedValuePresent(val: ScriptTypedValue | undefined): boolean {
  if (!val || val.kind === 'void') return false;
  if (val.kind === 'string') return (val.strVal ?? '').trim().length > 0;
  if (val.kind === 'number') return !Number.isNaN(val.numVal ?? NaN);
  if (val.kind === 'boolean') return true;
  if (val.kind === 'array') return (val.arrVal ?? []).length > 0;
  if (val.kind === 'object') return Object.keys(val.objVal ?? {}).length > 0;
  return false;
}

export function isTypedValueTruthy(val: ScriptTypedValue | undefined): boolean {
  if (!val || val.kind === 'void') return false;
  if (val.kind === 'boolean') return Boolean(val.boolVal);
  if (val.kind === 'number') return (val.numVal ?? 0) !== 0;
  if (val.kind === 'string') return (val.strVal ?? '').length > 0;
  if (val.kind === 'array') return (val.arrVal ?? []).length > 0;
  if (val.kind === 'object') return Object.keys(val.objVal ?? {}).length > 0;
  return false;
}

export function strictEqualsTyped(a: ScriptTypedValue, b: ScriptTypedValue): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'void') return true;
  if (a.kind === 'string') return (a.strVal ?? '') === (b.strVal ?? '');
  if (a.kind === 'number') return (a.numVal ?? 0) === (b.numVal ?? 0);
  if (a.kind === 'boolean') return Boolean(a.boolVal) === Boolean(b.boolVal);
  if (a.kind === 'array') {
    const la = a.arrVal ?? [];
    const lb = b.arrVal ?? [];
    if (la.length !== lb.length) return false;
    return la.every((item, idx) => strictEqualsTyped(item, lb[idx]));
  }
  if (a.kind === 'object') {
    const ka = Object.keys(a.objVal ?? {});
    const kb = Object.keys(b.objVal ?? {});
    if (ka.length !== kb.length) return false;
    return ka.every(
      (k) =>
        Object.prototype.hasOwnProperty.call(b.objVal, k) &&
        strictEqualsTyped(a.objVal![k], b.objVal![k])
    );
  }
  return false;
}

export function looseEqualsTyped(a: ScriptTypedValue, b: ScriptTypedValue): boolean {
  if (a.kind === b.kind) return strictEqualsTyped(a, b);
  if (a.kind === 'void' || b.kind === 'void') return a.kind === 'void' && b.kind === 'void';
  if (
    (a.kind === 'number' && b.kind === 'string') ||
    (a.kind === 'string' && b.kind === 'number')
  ) {
    const str = a.kind === 'string' ? (a.strVal ?? '').trim() : (b.strVal ?? '').trim();
    const num = a.kind === 'number' ? a.numVal ?? 0 : b.numVal ?? 0;
    if (str === '') return false;
    const parsed = Number(str);
    return !Number.isNaN(parsed) && parsed === num;
  }
  if (
    (a.kind === 'boolean' && b.kind === 'number') ||
    (a.kind === 'number' && b.kind === 'boolean')
  ) {
    const boolN = (a.kind === 'boolean' ? a.boolVal : b.boolVal) ? 1 : 0;
    const num = a.kind === 'number' ? a.numVal ?? 0 : b.numVal ?? 0;
    return boolN === num;
  }
  if (
    (a.kind === 'boolean' && b.kind === 'string') ||
    (a.kind === 'string' && b.kind === 'boolean')
  ) {
    const bVal = a.kind === 'boolean' ? Boolean(a.boolVal) : Boolean(b.boolVal);
    const str = (a.kind === 'string' ? a.strVal : b.strVal) ?? '';
    return String(bVal) === str.trim().toLowerCase();
  }
  return typedValueToString(a) === typedValueToString(b);
}

// ---------- AST Types ----------

export type CustomStmtNode =
  | {
      type: 'Assign';
      targetPath: string[];
      rawTarget: string;
      exprRaw: string;
      line: number;
    }
  | {
      type: 'ArrayDecl';
      name: string;
      rawElements: string[];
      line: number;
    }
  | {
      type: 'ObjectDecl';
      name: string;
      entries: Array<{ key: string; exprRaw: string }>;
      line: number;
    }
  | {
      type: 'Show';
      exprRaw: string;
      line: number;
    }
  | {
      type: 'Speak';
      exprRaw: string;
      line: number;
    }
  | {
      type: 'If';
      conditionRaw: string;
      thenBody: CustomStmtNode[];
      elseBody?: CustomStmtNode[];
      line: number;
    }
  | {
      type: 'Loop';
      countExprRaw: string;
      body: CustomStmtNode[];
      line: number;
    }
  | {
      type: 'FuncDecl';
      name: string;
      params: string[];
      body: CustomStmtNode[];
      line: number;
    }
  | {
      type: 'FuncCall';
      name: string;
      argsRaw: string[];
      line: number;
    }
  | {
      type: 'Return';
      exprRaw?: string;
      line: number;
    }
  | {
      type: 'CommandStmt';
      command: string;
      exprRaw: string;
      line: number;
    };

export interface CustomScriptProgram {
  statements: CustomStmtNode[];
  hasTopLevelStatements: boolean;
}

const AD_POLICY_TARGETS = new Set([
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
]);

const CLASSIC_COMMAND_TARGETS = new Set([
  'speed',
  'jump',
  'jump height',
  'move forward',
  'move back',
  'move backward',
  'move left',
  'move right',
  'turn right',
  'turn left',
  'rotate towards',
  'camera',
  'camera follow',
  'camera distance',
  'camera height',
  'camera zoom',
  'play anim',
  'play animation',
  'play audio',
  'tag',
  'layer',
  'spawn',
  'clone',
  'destroy',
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
  'send message',
  'open',
  'show on screen',
  'hide',
  'shift scene',
  'shift page',
  'show ad',
  'show reward ad',
]);

const CLASSIC_HEADER_RE =
  /^\s*(on\s+[a-z ]+(?:"[^"]*")?\s*:|show\s+on\s+screen\s*:|speak\s*:)/i;

const CUSTOM_SYNTAX_HINT_RE =
  /\b(if|else|function)\b|\bloop\s*\(|`[^`]+`|![^¡]*¡|===|==|^\s*show\s*=/im;

/**
 * Splits a FireScript document into:
 * - classicSource: pure classic event blocks (preserving exact line numbers)
 * - customSource: top-level custom syntax OR event blocks containing custom syntax (preserving exact line numbers)
 */
export function splitFireScriptSegments(source: string): {
  classicSource: string;
  customSource: string;
  hasCustomCode: boolean;
} {
  const lines = source.split('\n');
  const classicLines: string[] = lines.map(() => '');
  const customLines: string[] = lines.map(() => '');

  let i = 0;
  let hasCustomCode = false;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) {
      i++;
      continue;
    }

    if (CLASSIC_HEADER_RE.test(trimmed)) {
      const startIdx = i;
      const isStartBlock = /^\s*on\s+start\s*:/i.test(trimmed);
      let blockEnd = i;
      let foundSemi = false;
      let braceDepth = 0;

      for (let j = i; j < lines.length; j++) {
        const cur = lines[j];
        for (let c = 0; c < cur.length; c++) {
          if (cur[c] === '{') braceDepth++;
          else if (cur[c] === '}') braceDepth = Math.max(0, braceDepth - 1);
        }
        // Check if block ends with standalone or trailing ; (and not inside braces)
        const withoutComment = cur.replace(/\/\/.*$/, '').trim();
        if (j > startIdx && braceDepth === 0 && withoutComment.endsWith(';')) {
          blockEnd = j;
          foundSemi = true;
          break;
        }
        // Also single-line header ending in `;`
        if (
          j === startIdx &&
          braceDepth === 0 &&
          withoutComment.endsWith(';') &&
          withoutComment.indexOf(':') < withoutComment.length - 1
        ) {
          blockEnd = j;
          foundSemi = true;
          break;
        }
        // Stop before another classic header
        if (j > startIdx && braceDepth === 0 && CLASSIC_HEADER_RE.test(withoutComment)) {
          blockEnd = j - 1;
          break;
        }
        blockEnd = j;
      }

      const blockSlice = lines.slice(startIdx, blockEnd + 1).join('\n');
      const usesCustom = CUSTOM_SYNTAX_HINT_RE.test(blockSlice);

      if (usesCustom && isStartBlock) {
        hasCustomCode = true;
        // Strip the `On start :` header and trailing `;` so custom parser executes its body cleanly
        for (let k = startIdx; k <= blockEnd; k++) {
          let l = lines[k];
          if (k === startIdx) {
            l = l.replace(/^\s*on\s+start\s*:/i, '');
          }
          if (k === blockEnd && foundSemi) {
            l = l.replace(/;\s*$/, '');
          }
          customLines[k] = l;
        }
      } else {
        for (let k = startIdx; k <= blockEnd; k++) {
          classicLines[k] = lines[k];
        }
      }

      i = blockEnd + 1;
      continue;
    }

    // Outside any classic event block -> route to Custom Script Engine!
    hasCustomCode = true;
    customLines[i] = line;
    i++;
  }

  return {
    classicSource: classicLines.join('\n'),
    customSource: customLines.join('\n'),
    hasCustomCode,
  };
}

// ---------- Parser Helpers ----------

function stripLineComment(line: string): string {
  let inQuote: string | null = null;
  let inBacktick = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '\\' && inQuote) {
      i++;
      continue;
    }
    if (!inBacktick && (ch === '"' || ch === "'")) {
      inQuote = inQuote === ch ? null : inQuote === null ? ch : inQuote;
      continue;
    }
    if (!inQuote && ch === '`') {
      inBacktick = !inBacktick;
      continue;
    }
    if (!inQuote && !inBacktick) {
      if (ch === '#') return line.slice(0, i);
      if (ch === '/' && line[i + 1] === '/') return line.slice(0, i);
    }
  }
  return line;
}

function splitTopLevelComma(raw: string): string[] {
  const parts: string[] = [];
  let current = '';
  let quote: string | null = null;
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let bangDepth = 0;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && quote) {
      current += ch + (raw[i + 1] ?? '');
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = quote === ch ? null : quote === null ? ch : quote;
      current += ch;
      continue;
    }
    if (!quote) {
      if (ch === '(') parenDepth++;
      else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
      else if (ch === '[') bracketDepth++;
      else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
      else if (ch === '{') braceDepth++;
      else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
      else if (ch === '!') bangDepth++;
      else if (ch === '¡') bangDepth = Math.max(0, bangDepth - 1);
      else if (
        ch === ',' &&
        parenDepth === 0 &&
        bracketDepth === 0 &&
        braceDepth === 0 &&
        bangDepth === 0
      ) {
        if (current.trim()) parts.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

interface SourceLine {
  text: string;
  line: number;
}

function findMatchingParenEnd(text: string, openIdx: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = openIdx; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\' && quote) {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = quote === ch ? null : quote === null ? ch : quote;
      continue;
    }
    if (!quote) {
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) return i;
      }
    }
  }
  return -1;
}

function findSingleTopLevelEq(text: string): number {
  let quote: string | null = null;
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\' && quote) {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = quote === ch ? null : quote === null ? ch : quote;
      continue;
    }
    if (!quote) {
      if (ch === '(') paren++;
      else if (ch === ')') paren = Math.max(0, paren - 1);
      else if (ch === '[') bracket++;
      else if (ch === ']') bracket = Math.max(0, bracket - 1);
      else if (ch === '{') brace++;
      else if (ch === '}') brace = Math.max(0, brace - 1);
      else if (
        ch === '=' &&
        paren === 0 &&
        bracket === 0 &&
        brace === 0 &&
        text[i - 1] !== '=' &&
        text[i - 1] !== '!' &&
        text[i - 1] !== '<' &&
        text[i - 1] !== '>' &&
        text[i + 1] !== '='
      ) {
        return i;
      }
    }
  }
  return -1;
}

function parseBlockSlice(
  lines: SourceLine[],
  startIdx: number,
  diagnostics: FireScriptDiagnostic[]
): { body: CustomStmtNode[]; nextIndex: number } {
  const first = lines[startIdx];
  const openBracePos = first.text.indexOf('{');
  if (openBracePos === -1) {
    return { body: [], nextIndex: startIdx };
  }

  let depth = 0;
  const collected: SourceLine[] = [];
  let foundClose = false;
  let endIdx = startIdx;

  for (let i = startIdx; i < lines.length; i++) {
    const raw = lines[i].text;
    let sliceStart = i === startIdx ? openBracePos + 1 : 0;
    let sliceEnd = raw.length;
    let quote: string | null = null;

    for (let c = i === startIdx ? openBracePos : 0; c < raw.length; c++) {
      const ch = raw[c];
      if (ch === '\\' && quote) {
        c++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = quote === ch ? null : quote === null ? ch : quote;
        continue;
      }
      if (!quote) {
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            sliceEnd = c;
            foundClose = true;
            endIdx = i;
            break;
          }
        }
      }
    }

    const segment = raw.slice(sliceStart, sliceEnd).trim();
    if (segment) {
      // Handle multiple `;`-separated or inline statements inside a single-line `{ ... }`
      collected.push({ text: segment, line: lines[i].line });
    }
    if (foundClose) break;
    endIdx = i;
  }

  if (!foundClose) {
    diagnostics.push({
      line: first.line,
      column: 1,
      severity: 'error',
      message: 'Unclosed "{" block. Expected matching "}".',
    });
  }

  const body = parseStatements(collected, diagnostics);
  return { body, nextIndex: endIdx + 1 };
}

function parseStatements(
  lines: SourceLine[],
  diagnostics: FireScriptDiagnostic[]
): CustomStmtNode[] {
  const stmts: CustomStmtNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const { text, line } = lines[i];
    const trimmed = text.trim().replace(/;+\s*$/, '').trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Object multi-line or single-line block: `player : name = "shiv", level = 5, isPro = true ;`
    const colonObjMatch = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.*)$/);
    if (
      colonObjMatch &&
      !/^on\s+/i.test(trimmed) &&
      !/^show\s+on\s+screen/i.test(trimmed) &&
      !/^speak$/i.test(colonObjMatch[1])
    ) {
      const objName = colonObjMatch[1];
      let bodyText = colonObjMatch[2];
      let endIdx = i;
      if (!text.includes(';')) {
        const chunks: string[] = [bodyText];
        for (let k = i + 1; k < lines.length; k++) {
          const cur = lines[k].text;
          chunks.push(cur.replace(/;\s*$/, ''));
          endIdx = k;
          if (cur.includes(';')) break;
        }
        bodyText = chunks.join(', ');
      }
      const rawEntries = splitTopLevelComma(bodyText);
      const entries: Array<{ key: string; exprRaw: string }> = [];
      for (const pair of rawEntries) {
        const eq = findSingleTopLevelEq(pair);
        const colIdx = eq === -1 ? pair.indexOf(':') : -1;
        const splitAt = eq !== -1 ? eq : colIdx;
        if (splitAt > 0) {
          const k = pair.slice(0, splitAt).trim();
          const v = pair.slice(splitAt + 1).trim();
          if (k && v) entries.push({ key: k, exprRaw: v });
        }
      }
      stmts.push({ type: 'ObjectDecl', name: objName, entries, line });
      i = endIdx + 1;
      continue;
    }

    // 2. Function declaration: `function openDoor() { ... }`
    if (/^function\s+/i.test(trimmed)) {
      const fnMatch = trimmed.match(
        /^function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(.*)$/i
      );
      if (!fnMatch) {
        diagnostics.push({
          line,
          column: 1,
          severity: 'error',
          message: 'Invalid function syntax. Use: function openDoor() { Show = "Door Opened" }',
        });
        i++;
        continue;
      }
      const fnName = fnMatch[1];
      const params = fnMatch[2]
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      const rest = fnMatch[3].trim();

      if (rest.startsWith('{')) {
        const { body, nextIndex } = parseBlockSlice(lines, i, diagnostics);
        stmts.push({ type: 'FuncDecl', name: fnName, params, body, line });
        i = nextIndex;
      } else if (i + 1 < lines.length && lines[i + 1].text.trim().startsWith('{')) {
        const { body, nextIndex } = parseBlockSlice(lines, i + 1, diagnostics);
        stmts.push({ type: 'FuncDecl', name: fnName, params, body, line });
        i = nextIndex;
      } else if (rest) {
        const inlineBody = parseStatements([{ text: rest, line }], diagnostics);
        stmts.push({ type: 'FuncDecl', name: fnName, params, body: inlineBody, line });
        i++;
      } else {
        diagnostics.push({
          line,
          column: 1,
          severity: 'error',
          message: `Function "${fnName}" requires a "{ ... }" body.`,
        });
        i++;
      }
      continue;
    }

    // 3. Loop block: `loop (5) { ... }`
    if (/^loop\s*\(/i.test(trimmed)) {
      const openIdx = trimmed.indexOf('(');
      const closeIdx = findMatchingParenEnd(trimmed, openIdx);
      if (closeIdx === -1) {
        diagnostics.push({
          line,
          column: 1,
          severity: 'error',
          message: 'Unclosed "(" in loop(...) statement.',
        });
        i++;
        continue;
      }
      const countExprRaw = trimmed.slice(openIdx + 1, closeIdx).trim() || '1';
      const rest = trimmed.slice(closeIdx + 1).trim();
      if (rest.startsWith('{')) {
        const { body, nextIndex } = parseBlockSlice(lines, i, diagnostics);
        stmts.push({ type: 'Loop', countExprRaw, body, line });
        i = nextIndex;
      } else if (i + 1 < lines.length && lines[i + 1].text.trim().startsWith('{')) {
        const { body, nextIndex } = parseBlockSlice(lines, i + 1, diagnostics);
        stmts.push({ type: 'Loop', countExprRaw, body, line });
        i = nextIndex;
      } else if (rest) {
        const inlineBody = parseStatements([{ text: rest, line }], diagnostics);
        stmts.push({ type: 'Loop', countExprRaw, body: inlineBody, line });
        i++;
      } else {
        diagnostics.push({
          line,
          column: 1,
          severity: 'error',
          message: 'loop(...) requires a "{ ... }" body or statement.',
        });
        i++;
      }
      continue;
    }

    // 4. Conditional: `If (...) ...` + optional `else (...) / else { ... } / else <stmt>`
    if (/^if\s*\(/i.test(trimmed)) {
      const openIdx = trimmed.indexOf('(');
      const closeIdx = findMatchingParenEnd(trimmed, openIdx);
      if (closeIdx === -1) {
        diagnostics.push({
          line,
          column: 1,
          severity: 'error',
          message: 'Unclosed "(" in If(...) condition.',
        });
        i++;
        continue;
      }
      const conditionRaw = trimmed.slice(openIdx + 1, closeIdx).trim();
      let afterCond = trimmed.slice(closeIdx + 1).trim();
      let thenBody: CustomStmtNode[] = [];
      let nextIdx = i + 1;
      let inlineElseRemainder: string | null = null;

      if (afterCond.startsWith('{')) {
        // Check if closing brace has inline `else` on same line
        const res = parseBlockSlice(lines, i, diagnostics);
        thenBody = res.body;
        nextIdx = res.nextIndex;
        // Handle `} else ...` on last line of block
        const lastRaw = lines[nextIdx - 1]?.text ?? '';
        const closePos = lastRaw.lastIndexOf('}');
        if (closePos !== -1) {
          const trailing = lastRaw.slice(closePos + 1).trim();
          if (/^else\b/i.test(trailing)) {
            inlineElseRemainder = trailing;
          }
        }
      } else if (afterCond) {
        const elseSplitMatch = afterCond.match(/\belse\b/i);
        if (elseSplitMatch && elseSplitMatch.index !== undefined) {
          const thenPart = afterCond.slice(0, elseSplitMatch.index).trim();
          inlineElseRemainder = afterCond.slice(elseSplitMatch.index).trim();
          if (thenPart) {
            thenBody = parseStatements([{ text: thenPart, line }], diagnostics);
          }
        } else {
          thenBody = parseStatements([{ text: afterCond, line }], diagnostics);
        }
      } else if (i + 1 < lines.length && lines[i + 1].text.trim().startsWith('{')) {
        const res = parseBlockSlice(lines, i + 1, diagnostics);
        thenBody = res.body;
        nextIdx = res.nextIndex;
      } else if (
        i + 1 < lines.length &&
        !/^else\b/i.test(lines[i + 1].text.trim())
      ) {
        thenBody = parseStatements([lines[i + 1]], diagnostics);
        nextIdx = i + 2;
      }

      // Parse optional else branch
      let elseBody: CustomStmtNode[] | undefined;
      const checkElseFrom = (elseTextRaw: string, elseLineNum: number, curNextIdx: number) => {
        const stripped = elseTextRaw.replace(/^else\b/i, '').trim();
        if (!stripped && curNextIdx < lines.length && lines[curNextIdx].text.trim().startsWith('{')) {
          const res = parseBlockSlice(lines, curNextIdx, diagnostics);
          elseBody = res.body;
          nextIdx = res.nextIndex;
          return;
        }
        if (/^if\s*\(/i.test(stripped)) {
          // Chained `else If (...)`
          const synthetic = [{ text: stripped, line: elseLineNum }, ...lines.slice(curNextIdx)];
          const nested = parseStatements(synthetic, diagnostics);
          elseBody = nested.slice(0, 1);
          nextIdx = lines.length;
          return;
        }
        if (stripped.startsWith('{')) {
          // Inline or multi-line `{ ... }`
          const tempLines = [{ text: stripped, line: elseLineNum }, ...lines.slice(curNextIdx)];
          const res = parseBlockSlice(tempLines, 0, diagnostics);
          elseBody = res.body;
          nextIdx = curNextIdx + Math.max(0, res.nextIndex - 1);
          return;
        }
        if (stripped.startsWith('(') && stripped.endsWith(')')) {
          const inner = stripped.slice(1, -1).trim();
          // Determine whether inner looks like an assignment/call or direct display message
          if (
            findSingleTopLevelEq(inner) !== -1 ||
            /^[A-Za-z_][A-Za-z0-9_]*\s*\(/.test(inner)
          ) {
            elseBody = parseStatements([{ text: inner, line: elseLineNum }], diagnostics);
          } else {
            const quoted =
              (inner.startsWith('"') && inner.endsWith('"')) ||
              (inner.startsWith("'") && inner.endsWith("'"))
                ? inner
                : JSON.stringify(inner);
            elseBody = [{ type: 'Show', exprRaw: quoted, line: elseLineNum }];
          }
          return;
        }
        if (stripped) {
          elseBody = parseStatements([{ text: stripped, line: elseLineNum }], diagnostics);
        } else if (curNextIdx < lines.length) {
          elseBody = parseStatements([lines[curNextIdx]], diagnostics);
          nextIdx = curNextIdx + 1;
        }
      };

      if (inlineElseRemainder) {
        checkElseFrom(inlineElseRemainder, line, nextIdx);
      } else if (nextIdx < lines.length && /^else\b/i.test(lines[nextIdx].text.trim())) {
        const elseLineObj = lines[nextIdx];
        const consumedIdx = nextIdx + 1;
        nextIdx = consumedIdx;
        checkElseFrom(elseLineObj.text.trim(), elseLineObj.line, consumedIdx);
      }

      stmts.push({ type: 'If', conditionRaw, thenBody, elseBody, line });
      i = nextIdx;
      continue;
    }

    // 5. Bang-Bar Array declaration: `Name ! Mohan , satyam , shiv ¡` or `Name = ! ... ¡`
    const bangMatch = trimmed.match(
      /^([A-Za-z_][A-Za-z0-9_]*)\s*(?:=\s*)?!([\s\S]*)¡$/
    );
    if (bangMatch) {
      const arrName = bangMatch[1];
      const inner = bangMatch[2];
      const elements = splitTopLevelComma(inner);
      stmts.push({ type: 'ArrayDecl', name: arrName, rawElements: elements, line });
      i++;
      continue;
    }

    // Check unclosed `! ...` missing closing `¡`
    if (/^[A-Za-z_][A-Za-z0-9_]*\s*(?:=\s*)?![^=]/.test(trimmed) && !trimmed.includes('¡')) {
      diagnostics.push({
        line,
        column: 1,
        severity: 'error',
        message: 'Array declaration using "!" must close with inverted exclamation mark "¡".',
      });
      i++;
      continue;
    }

    // 6. Return statement
    if (/^return\b/i.test(trimmed)) {
      const rest = trimmed.replace(/^return\b/i, '').trim();
      stmts.push({ type: 'Return', exprRaw: rest || undefined, line });
      i++;
      continue;
    }

    // 7. Function call: `openDoor()` or `greet("shiv")`
    const callMatch = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\((.*)\)$/);
    if (callMatch && !/^(if|loop|function)$/i.test(callMatch[1])) {
      const fnName = callMatch[1];
      const argsRaw = callMatch[2].trim() ? splitTopLevelComma(callMatch[2]) : [];
      stmts.push({ type: 'FuncCall', name: fnName, argsRaw, line });
      i++;
      continue;
    }

    // 8. Assignment / Show / Speak / Classic Command / Ad Policy (`=`):
    const eqPos = findSingleTopLevelEq(trimmed);
    if (eqPos > 0) {
      const rawTarget = trimmed.slice(0, eqPos).trim();
      const lowerTarget = rawTarget.toLowerCase();
      const exprRaw = trimmed.slice(eqPos + 1).trim();

      if (!exprRaw) {
        diagnostics.push({
          line,
          column: eqPos + 1,
          severity: 'error',
          message: `Missing value after "=" for "${rawTarget}".`,
        });
        i++;
        continue;
      }

      if (lowerTarget === 'show' || lowerTarget === 'show on screen') {
        stmts.push({ type: 'Show', exprRaw, line });
        i++;
        continue;
      }
      if (lowerTarget === 'speak') {
        stmts.push({ type: 'Speak', exprRaw, line });
        i++;
        continue;
      }
      if (AD_POLICY_TARGETS.has(lowerTarget) || CLASSIC_COMMAND_TARGETS.has(lowerTarget)) {
        stmts.push({ type: 'CommandStmt', command: lowerTarget, exprRaw, line });
        i++;
        continue;
      }

      const targetPath = rawTarget.split('.').map((s) => s.trim()).filter(Boolean);
      stmts.push({ type: 'Assign', targetPath, rawTarget, exprRaw, line });
      i++;
      continue;
    }

    // 9. Stray closing brace or unmatched text
    if (trimmed === '}' || trimmed === ';') {
      i++;
      continue;
    }

    diagnostics.push({
      line,
      column: 1,
      severity: 'error',
      message: `Unrecognized statement "${trimmed}". Use "var = value", "Show = ...", "If (...)", "loop (n) { ... }", "function name() { ... }", or "Name ! a, b ¡".`,
    });
    i++;
  }

  return stmts;
}

export function parseCustomScript(source: string): {
  program: CustomScriptProgram;
  diagnostics: FireScriptDiagnostic[];
} {
  const diagnostics: FireScriptDiagnostic[] = [];
  const rawLines = source.split('\n');
  const lines: SourceLine[] = [];

  for (let idx = 0; idx < rawLines.length; idx++) {
    const cleaned = stripLineComment(rawLines[idx]).trim();
    if (cleaned) {
      lines.push({ text: cleaned, line: idx + 1 });
    }
  }

  const statements = parseStatements(lines, diagnostics);
  return {
    program: {
      statements,
      hasTopLevelStatements: statements.length > 0,
    },
    diagnostics,
  };
}

// ---------- Runtime Scope & Expression Evaluator ----------

interface CustomFuncDef {
  params: string[];
  body: CustomStmtNode[];
}

export class CustomRuntimeScope {
  private vars = new Map<string, { name: string; value: ScriptTypedValue }>();
  private parent?: CustomRuntimeScope;
  private functions: Map<string, CustomFuncDef>;

  constructor(parent?: CustomRuntimeScope, functions?: Map<string, CustomFuncDef>) {
    this.parent = parent;
    this.functions = functions ?? parent?.functions ?? new Map();
  }

  defineFunction(name: string, def: CustomFuncDef) {
    this.functions.set(name.toLowerCase(), def);
  }

  getFunction(name: string): CustomFuncDef | undefined {
    return this.functions.get(name.toLowerCase());
  }

  has(name: string): boolean {
    const key = name.toLowerCase();
    if (this.vars.has(key)) return true;
    return this.parent ? this.parent.has(key) : false;
  }

  get(name: string): ScriptTypedValue | undefined {
    const key = name.toLowerCase();
    if (this.vars.has(key)) return this.vars.get(key)!.value;
    return this.parent ? this.parent.get(key) : undefined;
  }

  set(name: string, val: ScriptTypedValue) {
    const key = name.toLowerCase();
    if (!this.vars.has(key) && this.parent?.has(key)) {
      this.parent.set(name, val);
      return;
    }
    this.vars.set(key, { name, value: val });
  }

  setLocal(name: string, val: ScriptTypedValue) {
    this.vars.set(name.toLowerCase(), { name, value: val });
  }

  setPath(path: string[], val: ScriptTypedValue) {
    if (path.length <= 1) {
      this.set(path[0] || 'var', val);
      return;
    }
    const rootName = path[0];
    let root = this.get(rootName);
    if (!root || root.kind !== 'object') {
      root = makeObjectVal({});
    }
    const clonedObj: Record<string, ScriptTypedValue> = { ...(root.objVal ?? {}) };
    let cursor = clonedObj;
    for (let i = 1; i < path.length - 1; i++) {
      const seg = path[i];
      const existing = cursor[seg];
      if (!existing || existing.kind !== 'object') {
        cursor[seg] = makeObjectVal({});
      } else {
        cursor[seg] = makeObjectVal({ ...(existing.objVal ?? {}) });
      }
      cursor = cursor[seg].objVal!;
    }
    cursor[path[path.length - 1]] = val;
    this.set(rootName, makeObjectVal(clonedObj));
  }

  getPath(pathRaw: string): ScriptTypedValue | undefined {
    const parts = pathRaw.split('.').map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return undefined;

    if (parts[0].toLowerCase() === 'time') {
      const res = evaluateTimeExpression(pathRaw);
      if (res.ok && res.value !== undefined) {
        return runtimePrimitiveToTypedValue(res.value);
      }
    }

    // Check array indexing like `Name[0]`
    const rootMatch = parts[0].match(/^([A-Za-z_][A-Za-z0-9_]*)\[(\d+)\]$/);
    if (rootMatch) {
      const arr = this.get(rootMatch[1]);
      const idx = Number(rootMatch[2]);
      if (arr?.kind === 'array' && arr.arrVal && idx >= 0 && idx < arr.arrVal.length) {
        return arr.arrVal[idx];
      }
      return makeVoidVal();
    }

    let cur: ScriptTypedValue | undefined = this.get(parts[0]);
    if (!cur) return undefined;
    for (let i = 1; i < parts.length; i++) {
      const seg = parts[i];
      if (seg === 'length' && cur.kind === 'array') {
        return makeNumberVal((cur.arrVal ?? []).length);
      }
      if (seg === 'length' && cur.kind === 'string') {
        return makeNumberVal((cur.strVal ?? '').length);
      }
      if (cur.kind !== 'object' || !cur.objVal) return undefined;
      const objMap: Record<string, ScriptTypedValue> = cur.objVal;
      const foundKey: string | undefined = Object.keys(objMap).find(
        (k) => k.toLowerCase() === seg.toLowerCase()
      );
      if (!foundKey) return undefined;
      cur = objMap[foundKey];
    }
    return cur;
  }

  getAllVariables(): Array<{ name: string; value: ScriptTypedValue }> {
    const out = new Map<string, { name: string; value: ScriptTypedValue }>();
    if (this.parent) {
      for (const v of this.parent.getAllVariables()) {
        out.set(v.name.toLowerCase(), v);
      }
    }
    for (const [k, v] of this.vars.entries()) {
      out.set(k, v);
    }
    return Array.from(out.values());
  }
}

export function interpolateBackticks(text: string, scope: CustomRuntimeScope): string {
  return text.replace(/`([^`]+)`/g, (_m, exprInside: string) => {
    const key = exprInside.trim();
    const resolved = scope.getPath(key);
    return resolved ? typedValueToString(resolved) : '';
  });
}

function evaluateSimpleOperand(raw: string, scope: CustomRuntimeScope): ScriptTypedValue {
  const t = raw.trim();
  if (!t) return makeVoidVal();

  // Quoted string (supports backtick interpolation inside quotes)
  if (
    (t.startsWith('"') && t.endsWith('"') && t.length >= 2) ||
    (t.startsWith("'") && t.endsWith("'") && t.length >= 2)
  ) {
    const inner = t.slice(1, -1);
    return makeStringVal(inner.includes('`') ? interpolateBackticks(inner, scope) : inner);
  }

  // Booleans
  if (t === 'true') return makeBooleanVal(true);
  if (t === 'false') return makeBooleanVal(false);

  // Numbers (including optional p/d/s/ms units)
  if (/^-?\d+(\.\d+)?$/.test(t)) {
    return makeNumberVal(Number(t));
  }

  // Bang-bar array literal `! a, b ¡`
  if (t.startsWith('!') && t.endsWith('¡')) {
    const items = splitTopLevelComma(t.slice(1, -1)).map((el) =>
      evaluateLiteralOrWord(el, scope)
    );
    return makeArrayVal(items);
  }

  // Bracket array literal `[ a, b ]`
  if (t.startsWith('[') && t.endsWith(']')) {
    const items = splitTopLevelComma(t.slice(1, -1)).map((el) =>
      evaluateExpr(el, scope)
    );
    return makeArrayVal(items);
  }

  // Object literal `{ k: v, ... }`
  if (t.startsWith('{') && t.endsWith('}')) {
    const pairs = splitTopLevelComma(t.slice(1, -1));
    const obj: Record<string, ScriptTypedValue> = {};
    for (const pair of pairs) {
      const col = pair.indexOf(':');
      const eq = pair.indexOf('=');
      const splitAt = col !== -1 ? col : eq;
      if (splitAt > 0) {
        const k = pair.slice(0, splitAt).trim().replace(/^["']|["']$/g, '');
        const v = pair.slice(splitAt + 1).trim();
        obj[k] = evaluateExpr(v, scope);
      }
    }
    return makeObjectVal(obj);
  }

  // Variable or member path lookup
  if (/^[A-Za-z_][A-Za-z0-9_.\[\]]*$/.test(t)) {
    const found = scope.getPath(t);
    if (found !== undefined) return found;
    // Unquoted bare word (e.g. `allow`, `not allow`, `Evening`)
    return makeStringVal(t);
  }

  return makeStringVal(interpolateBackticks(t, scope));
}

function evaluateLiteralOrWord(raw: string, scope: CustomRuntimeScope): ScriptTypedValue {
  const t = raw.trim();
  if (!t) return makeStringVal('');
  if (
    (t.startsWith('"') && t.endsWith('"')) ||
    (t.startsWith("'") && t.endsWith("'"))
  ) {
    return makeStringVal(interpolateBackticks(t.slice(1, -1), scope));
  }
  if (/^-?\d+(\.\d+)?$/.test(t)) return makeNumberVal(Number(t));
  if (t === 'true') return makeBooleanVal(true);
  if (t === 'false') return makeBooleanVal(false);
  if (/^[A-Za-z_][A-Za-z0-9_.]*$/.test(t)) {
    const existing = scope.getPath(t);
    if (existing !== undefined) return existing;
  }
  return makeStringVal(interpolateBackticks(t, scope));
}

function splitTopLevelOperator(
  expr: string,
  ops: string[]
): { left: string; op: string; right: string } | null {
  let quote: string | null = null;
  let paren = 0;
  let bracket = 0;
  let brace = 0;

  // Sort longest ops first so `===` matches before `==` before `=`
  const sortedOps = [...ops].sort((a, b) => b.length - a.length);

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '\\' && quote) {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = quote === ch ? null : quote === null ? ch : quote;
      continue;
    }
    if (!quote) {
      if (ch === '(') paren++;
      else if (ch === ')') paren = Math.max(0, paren - 1);
      else if (ch === '[') bracket++;
      else if (ch === ']') bracket = Math.max(0, bracket - 1);
      else if (ch === '{') brace++;
      else if (ch === '}') brace = Math.max(0, brace - 1);
      else if (paren === 0 && bracket === 0 && brace === 0) {
        for (const op of sortedOps) {
          if (expr.slice(i, i + op.length) === op) {
            // Avoid matching `=` as prefix of `==` or `===` or `!=` or `<=` or `>=`
            if (
              op === '=' &&
              (expr[i + 1] === '=' ||
                expr[i - 1] === '=' ||
                expr[i - 1] === '!' ||
                expr[i - 1] === '<' ||
                expr[i - 1] === '>')
            ) {
              continue;
            }
            return {
              left: expr.slice(0, i).trim(),
              op,
              right: expr.slice(i + op.length).trim(),
            };
          }
        }
      }
    }
  }
  return null;
}

export function evaluateExpr(exprRaw: string, scope: CustomRuntimeScope): ScriptTypedValue {
  const t = exprRaw.trim();
  if (!t) return makeVoidVal();

  // Strip redundant outer parentheses `(a + b)`
  if (t.startsWith('(') && findMatchingParenEnd(t, 0) === t.length - 1) {
    return evaluateExpr(t.slice(1, -1), scope);
  }

  // If expression is a pure string literal `"..."`
  if (
    (t.startsWith('"') && t.endsWith('"') && t.length >= 2) ||
    (t.startsWith("'") && t.endsWith("'") && t.length >= 2)
  ) {
    // Check there isn't another `+` outside quotes
    const inner = t.slice(1, -1);
    if (!splitTopLevelOperator(t, ['+', '-', '*', '/', '===', '==', '!=', '!=='])) {
      return makeStringVal(inner.includes('`') ? interpolateBackticks(inner, scope) : inner);
    }
  }

  // Special creator template form: unquoted phrase containing backtick, e.g. `hi \`name\``
  if (t.includes('`') && !t.startsWith('"') && !t.startsWith("'") && !splitTopLevelOperator(t, ['+'])) {
    return makeStringVal(interpolateBackticks(t, scope));
  }

  // Binary `+` concatenation or addition
  const addSplit = splitTopLevelOperator(t, ['+']);
  if (addSplit && addSplit.left && addSplit.right) {
    const l = evaluateExpr(addSplit.left, scope);
    const r = evaluateExpr(addSplit.right, scope);
    if (l.kind === 'number' && r.kind === 'number') {
      return makeNumberVal((l.numVal ?? 0) + (r.numVal ?? 0));
    }
    return makeStringVal(typedValueToString(l) + typedValueToString(r));
  }

  // Binary `-`, `*`, `/`
  const arithSplit = splitTopLevelOperator(t, ['-', '*', '/']);
  if (arithSplit && arithSplit.left && arithSplit.right) {
    const l = evaluateExpr(arithSplit.left, scope);
    const r = evaluateExpr(arithSplit.right, scope);
    const ln = l.kind === 'number' ? l.numVal ?? 0 : Number(typedValueToString(l)) || 0;
    const rn = r.kind === 'number' ? r.numVal ?? 0 : Number(typedValueToString(r)) || 0;
    if (arithSplit.op === '-') return makeNumberVal(ln - rn);
    if (arithSplit.op === '*') return makeNumberVal(ln * rn);
    if (arithSplit.op === '/') return makeNumberVal(rn === 0 ? 0 : ln / rn);
  }

  return evaluateSimpleOperand(t, scope);
}

/**
 * Evaluates If (...) condition supporting:
 * - `name =`           -> presence / existence check
 * - `name = "shiv"`    -> presence + value check
 * - `a == b`           -> loose equality ("100" == 100 -> true)
 * - `a === b`          -> strict type + value equality ("100" === 100 -> false)
 * - `!=`, `!==`, `<`, `>`, `<=`, `>=`
 */
export function evaluateCondition(condRaw: string, scope: CustomRuntimeScope): boolean {
  const c = condRaw.trim();
  if (!c) return false;

  // Check logical `&&` / `||`
  const orSplit = splitTopLevelOperator(c, ['||']);
  if (orSplit) {
    return evaluateCondition(orSplit.left, scope) || evaluateCondition(orSplit.right, scope);
  }
  const andSplit = splitTopLevelOperator(c, ['&&']);
  if (andSplit) {
    return evaluateCondition(andSplit.left, scope) && evaluateCondition(andSplit.right, scope);
  }

  // Comparison operators (strict order: ===, !==, ==, !=, <=, >=, <, >, =)
  const cmp = splitTopLevelOperator(c, ['===', '!==', '==', '!=', '<=', '>=', '<', '>', '=']);
  if (cmp) {
    if (cmp.op === '=') {
      const targetVal = scope.getPath(cmp.left);
      if (!cmp.right) {
        // `If (name =)` -> Presence / Existence check!
        return isTypedValuePresent(targetVal);
      }
      if (!isTypedValuePresent(targetVal)) return false;
      const expected = evaluateExpr(cmp.right, scope);
      return looseEqualsTyped(targetVal!, expected);
    }

    const leftVal = evaluateExpr(cmp.left, scope);
    const rightVal = evaluateExpr(cmp.right, scope);

    switch (cmp.op) {
      case '===':
        return strictEqualsTyped(leftVal, rightVal);
      case '!==':
        return !strictEqualsTyped(leftVal, rightVal);
      case '==':
        return looseEqualsTyped(leftVal, rightVal);
      case '!=':
        return !looseEqualsTyped(leftVal, rightVal);
      case '<':
        return (leftVal.numVal ?? Number(typedValueToString(leftVal))) < (rightVal.numVal ?? Number(typedValueToString(rightVal)));
      case '>':
        return (leftVal.numVal ?? Number(typedValueToString(leftVal))) > (rightVal.numVal ?? Number(typedValueToString(rightVal)));
      case '<=':
        return (leftVal.numVal ?? Number(typedValueToString(leftVal))) <= (rightVal.numVal ?? Number(typedValueToString(rightVal)));
      case '>=':
        return (leftVal.numVal ?? Number(typedValueToString(leftVal))) >= (rightVal.numVal ?? Number(typedValueToString(rightVal)));
    }
  }

  // Fallback truthiness
  const val = evaluateExpr(c, scope);
  return isTypedValueTruthy(val);
}

function parseUnitNumber(raw: string): { num: number; unit: string } {
  const m = raw.trim().match(/^(-?\d+(?:\.\d+)?)(ms|p|s|d|x)?$/i);
  if (!m) return { num: 0, unit: '' };
  return { num: Number(m[1]), unit: (m[2] || '').toLowerCase() };
}

function executeClassicCommandFromCustom(
  command: string,
  exprRaw: string,
  line: number,
  scope: CustomRuntimeScope,
  ctx: ScriptExecutionContext
) {
  const val = evaluateExpr(exprRaw, scope);
  const str = typedValueToString(val).trim();
  const { num } = parseUnitNumber(exprRaw.trim());
  const numVal = val.kind === 'number' ? val.numVal ?? 0 : num;

  if (AD_POLICY_TARGETS.has(command)) {
    const low = exprRaw.trim().replace(/^["']|["']$/g, '').toLowerCase();
    const allowed =
      low === 'allow' || low === 'on' || low === 'true' || low === 'enable' || low === '1';
    const norm = command.replace(/\s+/g, '');
    const channel = norm.startsWith('banner')
      ? 'banner'
      : norm.startsWith('popunder')
      ? 'popunder'
      : norm.startsWith('reward')
      ? 'reward'
      : norm.startsWith('popup')
      ? 'popup'
      : norm.startsWith('purchase')
      ? 'purchase'
      : norm.startsWith('socialbar')
      ? 'social_bar'
      : 'native_banner';
    ctx.setAdChannelPolicy?.(channel, allowed);
    ctx.consoleLog(
      'AD',
      `Ad policy ${channel} = ${allowed ? 'allow' : 'not allow'}`,
      'CustomScript',
      line
    );
    return;
  }

  switch (command) {
    case 'speed':
      ctx.speed = numVal;
      scope.set('speed', makeNumberVal(numVal));
      break;
    case 'jump':
    case 'jump height':
      ctx.jumpByHeight(numVal);
      break;
    case 'move forward':
      ctx.moveForwardBy(numVal);
      break;
    case 'move back':
    case 'move backward':
      ctx.moveBackwardBy(numVal);
      break;
    case 'move left':
      ctx.moveLeftBy(numVal);
      break;
    case 'move right':
      ctx.moveRightBy(numVal);
      break;
    case 'turn right':
      ctx.turnByDegrees(-numVal);
      break;
    case 'turn left':
      ctx.turnByDegrees(numVal);
      break;
    case 'play anim':
    case 'play animation':
      ctx.activeAnim = str || 'Idle';
      ctx.playAnimation(str || 'Idle');
      break;
    case 'play audio':
      ctx.playAudio?.(str);
      break;
    case 'sky':
      ctx.setSkyPreset?.(str);
      break;
    case 'weather':
      ctx.setWeatherPreset?.(str);
      break;
    case 'graphics quality':
      ctx.setGraphicsQuality?.(str);
      break;
    case 'show ad':
    case 'show reward ad':
      ctx.triggerAd?.(str || 'Default_Ad', command === 'show reward ad');
      break;
    case 'show on screen':
      ctx.setScreenDisplay('Show', str, true);
      ctx.consoleLog('SCREEN', str, 'CustomScript', line);
      break;
    case 'hide':
      ctx.hideScreenDisplay(str);
      break;
    case 'send message':
      ctx.sendMessage(str);
      break;
    case 'open':
      ctx.openPanelOrScene(str);
      break;
    case 'shift scene':
    case 'shift page':
      ctx.shiftScene(str);
      break;
    default:
      break;
  }
}

class ReturnSignal {
  value: ScriptTypedValue;
  constructor(value: ScriptTypedValue) {
    this.value = value;
  }
}

function execBlock(
  stmts: CustomStmtNode[],
  scope: CustomRuntimeScope,
  ctx: ScriptExecutionContext,
  depth = 0
): ScriptTypedValue {
  if (depth > 48) {
    throw new Error('Maximum call/block recursion depth exceeded (48).');
  }

  // Hoist function declarations inside this block
  for (const s of stmts) {
    if (s.type === 'FuncDecl') {
      scope.defineFunction(s.name, { params: s.params, body: s.body });
    }
  }

  for (const s of stmts) {
    switch (s.type) {
      case 'FuncDecl':
        break;

      case 'Assign': {
        const val = evaluateExpr(s.exprRaw, scope);
        scope.setPath(s.targetPath, val);
        break;
      }

      case 'ArrayDecl': {
        const items = s.rawElements.map((el) => evaluateLiteralOrWord(el, scope));
        scope.set(s.name, makeArrayVal(items));
        break;
      }

      case 'ObjectDecl': {
        const obj: Record<string, ScriptTypedValue> = {};
        for (const entry of s.entries) {
          obj[entry.key] = evaluateExpr(entry.exprRaw, scope);
        }
        scope.set(s.name, makeObjectVal(obj));
        break;
      }

      case 'Show': {
        const val = evaluateExpr(s.exprRaw, scope);
        const text = typedValueToString(val);
        ctx.setScreenDisplay('Show', text, true);
        ctx.consoleLog('SCREEN', `Show = "${text}"`, 'CustomScript', s.line);
        break;
      }

      case 'Speak': {
        const val = evaluateExpr(s.exprRaw, scope);
        const text = typedValueToString(val);
        const res = fireScriptSpeechService.speak(text);
        ctx.consoleLog(
          'SPEAK',
          res.spoken ? `"${text}"` : `"${text}" (${res.reason || 'skipped'})`,
          'CustomScript',
          s.line
        );
        break;
      }

      case 'If': {
        const ok = evaluateCondition(s.conditionRaw, scope);
        if (ok) {
          execBlock(s.thenBody, scope, ctx, depth + 1);
        } else if (s.elseBody && s.elseBody.length > 0) {
          execBlock(s.elseBody, scope, ctx, depth + 1);
        }
        break;
      }

      case 'Loop': {
        const countVal = evaluateExpr(s.countExprRaw, scope);
        const rawCount =
          countVal.kind === 'number'
            ? Math.floor(countVal.numVal ?? 0)
            : Math.floor(Number(typedValueToString(countVal)) || 0);
        const bounded = Math.max(0, Math.min(rawCount, MAX_CUSTOM_LOOP_ITERATIONS));
        if (rawCount > MAX_CUSTOM_LOOP_ITERATIONS) {
          ctx.consoleLog(
            'WARN',
            `Loop count (${rawCount}) capped safely at ${MAX_CUSTOM_LOOP_ITERATIONS} iterations.`,
            'CustomScript',
            s.line
          );
        }
        const loopScope = new CustomRuntimeScope(scope);
        for (let iter = 0; iter < bounded; iter++) {
          loopScope.setLocal('i', makeNumberVal(iter));
          loopScope.setLocal('index', makeNumberVal(iter));
          execBlock(s.body, loopScope, ctx, depth + 1);
        }
        break;
      }

      case 'FuncCall': {
        const fn = scope.getFunction(s.name);
        if (!fn) {
          ctx.consoleLog(
            'ERROR',
            `Function "${s.name}()" is not defined.`,
            'CustomScript',
            s.line
          );
          break;
        }
        const fnScope = new CustomRuntimeScope(scope);
        fn.params.forEach((paramName, idx) => {
          const argExpr = s.argsRaw[idx];
          fnScope.setLocal(
            paramName,
            argExpr ? evaluateExpr(argExpr, scope) : makeVoidVal()
          );
        });
        try {
          execBlock(fn.body, fnScope, ctx, depth + 1);
        } catch (err) {
          if (err instanceof ReturnSignal) {
            // Normal function return
          } else {
            throw err;
          }
        }
        break;
      }

      case 'Return': {
        const retVal = s.exprRaw ? evaluateExpr(s.exprRaw, scope) : makeVoidVal();
        throw new ReturnSignal(retVal);
      }

      case 'CommandStmt': {
        executeClassicCommandFromCustom(s.command, s.exprRaw, s.line, scope, ctx);
        break;
      }
    }
  }

  return makeVoidVal();
}

export function executeCustomScriptProgram(
  program: CustomScriptProgram,
  ctx: ScriptExecutionContext
): CustomRuntimeScope {
  const globalScope = new CustomRuntimeScope();
  if (!program.statements || program.statements.length === 0) {
    return globalScope;
  }

  try {
    execBlock(program.statements, globalScope, ctx, 0);
  } catch (err) {
    if (err instanceof ReturnSignal) {
      // Top-level return
    } else {
      const msg = err instanceof Error ? err.message : 'Custom script runtime error';
      ctx.consoleLog('ERROR', `Runtime error: ${msg}`, 'CustomScript');
    }
  }
  return globalScope;
}

export function customAstToClassicFallbackValue(raw: string): FireScriptValue {
  return { kind: 'string', raw };
}
