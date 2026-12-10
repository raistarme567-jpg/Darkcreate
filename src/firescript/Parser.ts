import { createEventBlock, createProgramAST, createStatement } from './AST';
import {
  parseCustomScript,
  splitFireScriptSegments,
} from './CustomScriptEngine';
import { tokenizeFireScript } from './Lexer';
import type {
  FireScriptDiagnostic,
  FireScriptEventBlockNode,
  FireScriptEventType,
  FireScriptLoopSpec,
  FireScriptProgramAST,
  FireScriptToken,
  FireScriptUnit,
  FireScriptValue,
} from '../types/firescript';

function mapEventPhrase(phrase: string): FireScriptEventType | null {
  switch (phrase) {
    case 'start':
      return 'start';
    case 'update':
      return 'update';
    case 'joystick move':
      return 'joystick_move';
    case 'button press':
      return 'button_press';
    case 'button release':
      return 'button_release';
    case 'press':
      return 'press';
    case 'release':
      return 'release';
    case 'click':
      return 'click';
    case 'hit':
    case 'hit tag':
      return 'hit';
    case 'message':
      return 'message';
    case 'land':
      return 'land';
    case 'api success':
      return 'api_success';
    case 'api error':
      return 'api_error';
    case 'ad reward':
      return 'ad_reward';
    case 'playads':
    case 'play ads':
      return 'play_ads';
    default:
      return null;
  }
}

interface EventHeaderMatch {
  event: FireScriptEventType;
  argument?: string;
  nextIndex: number;
  line: number;
  error?: FireScriptDiagnostic;
}

function tryMatchEventHeader(tokens: FireScriptToken[], index: number): EventHeaderMatch | null {
  const tok = tokens[index];
  if (!tok || tok.type === 'EOF') return null;

  const lower = tok.value.toLowerCase();

  // `Show on screen:` (only block header if followed by `:`, NOT `Show on screen = ...`)
  if (lower === 'show') {
    const t1 = tokens[index + 1];
    const t2 = tokens[index + 2];
    const t3 = tokens[index + 3];
    if (
      t1?.value.toLowerCase() === 'on' &&
      t2?.value.toLowerCase() === 'screen' &&
      t1.line === tok.line &&
      t2.line === tok.line
    ) {
      if (t3?.type === 'COLON' && t3.line === tok.line) {
        return {
          event: 'show_screen',
          nextIndex: index + 4,
          line: tok.line,
        };
      }
      if (t3?.type === 'OPERATOR' && t3.value === '=') {
        return null; // It's an inline `Show on screen = ...` assignment statement!
      }
      return {
        event: 'show_screen',
        nextIndex: index + 3,
        line: tok.line,
        error: {
          line: tok.line,
          column: t2.column,
          severity: 'error',
          message: 'Event header "Show on screen" must end with ":".',
        },
      };
    }
    return null;
  }

  // `Speak:` standalone block (whereas `Speak = "..."` is a statement)
  if (lower === 'speak') {
    const t1 = tokens[index + 1];
    if (t1?.type === 'COLON' && t1.line === tok.line) {
      return {
        event: 'speak_block',
        nextIndex: index + 2,
        line: tok.line,
      };
    }
    return null;
  }

  // `On <event> ["arg"] :`
  if (lower === 'on') {
    let j = index + 1;
    let colonIdx = -1;
    while (j < tokens.length && tokens[j].line === tok.line) {
      const t = tokens[j];
      if (t.type === 'COLON') {
        colonIdx = j;
        break;
      }
      if (t.type === 'OPERATOR' || t.type === 'SEMICOLON') {
        break;
      }
      j++;
    }

    if (colonIdx === -1) {
      const words: string[] = [];
      let endIdx = index + 1;
      while (
        endIdx < tokens.length &&
        tokens[endIdx].line === tok.line &&
        tokens[endIdx].type !== 'SEMICOLON'
      ) {
        words.push(tokens[endIdx].value);
        endIdx++;
      }
      return {
        event: 'start',
        nextIndex: endIdx,
        line: tok.line,
        error: {
          line: tok.line,
          column: tok.column,
          severity: 'error',
          message: `Event header "on ${words.join(' ')}" must end with a colon ":".`,
        },
      };
    }

    const head = tokens.slice(index + 1, colonIdx);
    const words: string[] = [];
    let arg: string | undefined;
    for (const h of head) {
      if (h.type === 'STRING') {
        arg = h.value;
      } else {
        words.push(h.value.toLowerCase());
      }
    }

    const phrase = words.join(' ');
    const mapped = mapEventPhrase(phrase);
    if (!mapped) {
      return {
        event: 'start',
        nextIndex: colonIdx + 1,
        line: tok.line,
        error: {
          line: tok.line,
          column: tok.column,
          severity: 'error',
          message: `Unknown event "on ${phrase}". Expected start, click, hit, press, release, message, land, api success, api error, ad reward, playAds, update, joystick move, button press, or button release.`,
        },
      };
    }

    return {
      event: mapped,
      argument: arg,
      nextIndex: colonIdx + 1,
      line: tok.line,
    };
  }

  return null;
}

function parseUnitNumberToken(tok: FireScriptToken): {
  numValue: number;
  unit: FireScriptUnit;
} {
  const lower = tok.value.toLowerCase();
  if (lower.endsWith('ms')) {
    return {
      numValue: parseFloat(tok.value.slice(0, -2)),
      unit: 'ms',
    };
  }
  const last = lower.slice(-1) as FireScriptUnit;
  if (last === 'p' || last === 's' || last === 'd' || last === 'x') {
    return {
      numValue: parseFloat(tok.value.slice(0, -1)),
      unit: last,
    };
  }
  return {
    numValue: parseFloat(tok.value),
    unit: '',
  };
}

function parsePrimaryValue(
  tokens: FireScriptToken[],
  startIdx: number,
  diagnostics: FireScriptDiagnostic[]
): { value: FireScriptValue | null; nextIndex: number } {
  const tok = tokens[startIdx];
  if (!tok || tok.type === 'EOF' || tok.type === 'SEMICOLON') {
    return { value: null, nextIndex: startIdx };
  }

  // JSON-like Object literal `{ player: "Ujjwal", mode: "3D_Battle" }`
  if (tok.type === 'LBRACE') {
    let k = startIdx + 1;
    const objMap: Record<string, FireScriptValue> = {};
    let closed = false;
    const rawParts: string[] = [];

    while (k < tokens.length && tokens[k].type !== 'EOF') {
      const cur = tokens[k];
      if (cur.type === 'RBRACE') {
        closed = true;
        k++;
        break;
      }
      if (cur.type === 'COMMA') {
        k++;
        continue;
      }
      if (cur.type === 'SEMICOLON') {
        break;
      }

      const keyTok = tokens[k];
      if (
        keyTok.type !== 'IDENTIFIER' &&
        keyTok.type !== 'STRING' &&
        keyTok.type !== 'KEYWORD'
      ) {
        diagnostics.push({
          line: keyTok.line,
          column: keyTok.column,
          severity: 'error',
          message: `Expected property key inside "{ ... }", got "${keyTok.value}".`,
        });
        k++;
        continue;
      }
      const propKey = keyTok.value;
      k++;

      if (tokens[k]?.type !== 'COLON') {
        diagnostics.push({
          line: keyTok.line,
          column: keyTok.column,
          severity: 'error',
          message: `Expected ":" after key "${propKey}" inside object payload.`,
        });
        continue;
      }
      k++;

      const valRes = parseValueExpr(tokens, k, diagnostics);
      if (!valRes.value) {
        diagnostics.push({
          line: keyTok.line,
          column: keyTok.column,
          severity: 'error',
          message: `Expected value after "${propKey}:".`,
        });
        continue;
      }
      objMap[propKey] = valRes.value;
      rawParts.push(`${propKey}: ${valRes.value.raw}`);
      k = valRes.nextIndex;
    }

    if (!closed) {
      diagnostics.push({
        line: tok.line,
        column: tok.column,
        severity: 'error',
        message: 'Unterminated object literal "{ ... }". Expected closing "}".',
      });
    }

    return {
      value: {
        kind: 'object',
        raw: `{ ${rawParts.join(', ')} }`,
        objectValue: objMap,
      },
      nextIndex: k,
    };
  }

  if (tok.type === 'STRING') {
    return {
      value: { kind: 'string', raw: tok.value },
      nextIndex: startIdx + 1,
    };
  }

  if (tok.type === 'BOOLEAN') {
    return {
      value: {
        kind: 'boolean',
        raw: tok.value,
        boolValue: tok.value === 'true',
      },
      nextIndex: startIdx + 1,
    };
  }

  if (tok.type === 'KEYWORD' && tok.value.toLowerCase() === 'back') {
    return {
      value: { kind: 'back', raw: 'back' },
      nextIndex: startIdx + 1,
    };
  }

  if (tok.type === 'NUMBER' || tok.type === 'UNIT_NUMBER') {
    const { numValue, unit } = parseUnitNumberToken(tok);
    if (
      tokens[startIdx + 1]?.type === 'DOT' &&
      tokens[startIdx + 2] &&
      (tokens[startIdx + 2].type === 'IDENTIFIER' || tokens[startIdx + 2].type === 'KEYWORD')
    ) {
      const prop = tokens[startIdx + 2].value.toLowerCase();
      return {
        value: {
          kind: 'member',
          raw: `${tok.value}.${prop}`,
          numValue,
          unit,
          objectName: tok.value,
          propertyName: prop,
          memberPath: [tok.value, prop],
        },
        nextIndex: startIdx + 3,
      };
    }

    return {
      value: {
        kind: 'number',
        raw: tok.value,
        numValue,
        unit: tok.type === 'UNIT_NUMBER' ? unit : '',
      },
      nextIndex: startIdx + 1,
    };
  }

  if (tok.type === 'IDENTIFIER' || tok.type === 'KEYWORD') {
    const parts: string[] = [tok.value];
    let k = startIdx;
    while (
      tokens[k + 1]?.type === 'DOT' &&
      tokens[k + 2] &&
      (tokens[k + 2].type === 'IDENTIFIER' || tokens[k + 2].type === 'KEYWORD')
    ) {
      parts.push(tokens[k + 2].value);
      k += 2;
    }

    if (parts.length > 1) {
      return {
        value: {
          kind: 'member',
          raw: parts.join('.'),
          objectName: parts[0],
          propertyName: parts.slice(1).join('.'),
          memberPath: parts,
        },
        nextIndex: k + 1,
      };
    }

    return {
      value: {
        kind: 'identifier',
        raw: tok.value,
      },
      nextIndex: startIdx + 1,
    };
  }

  return { value: null, nextIndex: startIdx };
}

function parseValueExpr(
  tokens: FireScriptToken[],
  startIdx: number,
  diagnostics: FireScriptDiagnostic[]
): { value: FireScriptValue | null; nextIndex: number } {
  const first = parsePrimaryValue(tokens, startIdx, diagnostics);
  if (!first.value) return first;

  const firstLine = tokens[startIdx]?.line;
  const parts: FireScriptValue[] = [first.value];
  let cursor = first.nextIndex;

  while (
    tokens[cursor]?.type === 'PLUS' &&
    tokens[cursor].line === firstLine
  ) {
    const nextRes = parsePrimaryValue(tokens, cursor + 1, diagnostics);
    if (!nextRes.value) {
      diagnostics.push({
        line: tokens[cursor].line,
        column: tokens[cursor].column,
        severity: 'error',
        message: 'Expected expression after "+" operator.',
      });
      cursor++;
      break;
    }
    parts.push(nextRes.value);
    cursor = nextRes.nextIndex;
  }

  if (parts.length === 1) {
    return first;
  }

  return {
    value: {
      kind: 'concat',
      raw: parts.map((p) => (p.kind === 'string' ? `"${p.raw}"` : p.raw)).join(' + '),
      parts,
    },
    nextIndex: cursor,
  };
}

function toSeconds(val: FireScriptValue): number | null {
  if (typeof val.numValue !== 'number' || Number.isNaN(val.numValue)) return null;
  if (val.unit === 'ms') return val.numValue / 1000;
  return val.numValue;
}

function buildLoopValue(
  firstVal: FireScriptValue,
  secondVal?: FireScriptValue
): FireScriptValue {
  const firstLower = firstVal.raw.toLowerCase();
  let spec: FireScriptLoopSpec | undefined;

  if (secondVal) {
    const secs =
      secondVal.kind === 'member' && secondVal.propertyName === 'stop'
        ? toSeconds(secondVal)
        : null;
    if (
      firstVal.kind === 'number' &&
      (firstVal.raw === '1.1' || firstVal.numValue === 1.1) &&
      secs !== null
    ) {
      spec = {
        mode: 'incremental',
        startValue: 1.1,
        stepValue: 1.0,
        stopAfterSeconds: secs,
      };
      return {
        kind: 'loop_spec',
        raw: `${firstVal.raw} = ${secondVal.raw}`,
        numValue: firstVal.numValue,
        loopSpec: spec,
      };
    }
    return {
      kind: 'identifier',
      raw: `${firstVal.raw} = ${secondVal.raw}`,
    };
  }

  if (firstLower === 'forever' || (firstVal.kind === 'boolean' && firstVal.boolValue === true)) {
    spec = { mode: 'forever' };
  } else if (firstLower === 'stop' || (firstVal.kind === 'boolean' && firstVal.boolValue === false)) {
    spec = { mode: 'stop' };
  } else if (firstVal.kind === 'number' && firstVal.unit === 'p') {
    spec = { mode: 'distance', distance: firstVal.numValue ?? 0 };
  } else if (firstVal.kind === 'number' && (firstVal.raw === '1.1' || !Number.isInteger(firstVal.numValue ?? 0))) {
    spec = {
      mode: 'incremental',
      startValue: firstVal.numValue ?? 1.1,
      stepValue: 1.0,
    };
  } else if (firstVal.kind === 'number') {
    spec = { mode: 'count', count: Math.floor(firstVal.numValue ?? 0) };
  }

  if (spec) {
    return {
      kind: 'loop_spec',
      raw: firstVal.raw,
      numValue: firstVal.numValue,
      unit: firstVal.unit,
      loopSpec: spec,
    };
  }

  return firstVal;
}

function joinLhsTokens(lhsTokens: FireScriptToken[]): string {
  let out = '';
  for (let i = 0; i < lhsTokens.length; i++) {
    const t = lhsTokens[i];
    const prev = lhsTokens[i - 1];
    if (i > 0 && t.type !== 'DOT' && prev?.type !== 'DOT') {
      out += ' ';
    }
    out += t.value;
  }
  return out;
}

export function parseFireScript(source: string): {
  ast: FireScriptProgramAST;
  diagnostics: FireScriptDiagnostic[];
} {
  const { classicSource, customSource, hasCustomCode } = splitFireScriptSegments(source);
  const { tokens, errors: lexErrors } = tokenizeFireScript(classicSource);
  const diagnostics: FireScriptDiagnostic[] = lexErrors.map((e) => ({
    line: e.line,
    column: e.column,
    severity: 'error',
    message: e.message,
  }));

  const blocks: FireScriptEventBlockNode[] = [];
  let currentBlock: FireScriptEventBlockNode | null = null;
  let i = 0;

  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok.type === 'EOF') break;

    const headerMatch = tryMatchEventHeader(tokens, i);
    if (headerMatch) {
      if (headerMatch.error) {
        diagnostics.push(headerMatch.error);
        currentBlock = null;
        i = headerMatch.nextIndex;
        continue;
      }
      currentBlock = createEventBlock(
        headerMatch.event,
        headerMatch.line,
        headerMatch.argument
      );
      blocks.push(currentBlock);
      i = headerMatch.nextIndex;
      continue;
    }

    // Semicolon block/statement terminator
    if (tok.type === 'SEMICOLON') {
      if (!currentBlock) {
        diagnostics.push({
          line: tok.line,
          column: tok.column,
          severity: 'warning',
          message: 'Extra ";" found outside of an event block.',
        });
        i++;
        continue;
      }

      currentBlock.closedBySemicolon = true;
      currentBlock.endLine = tok.line;

      // Support single-line AND multi-line `Show on screen: Alert = back ; Score = back ;`
      const nextTok = tokens[i + 1];
      const nextHeader = nextTok ? tryMatchEventHeader(tokens, i + 1) : null;
      if (currentBlock.event === 'show_screen' && nextTok && nextTok.type !== 'EOF' && !nextHeader) {
        if (nextTok.type === 'SEMICOLON') {
          currentBlock = null;
          i += 2;
          continue;
        }
        let k = i + 1;
        let hasEq = false;
        while (k < tokens.length && tokens[k].line === nextTok.line && tokens[k].type !== 'EOF') {
          if (tokens[k].type === 'SEMICOLON') break;
          if (tokens[k].type === 'OPERATOR' && tokens[k].value === '=') {
            hasEq = true;
            break;
          }
          k++;
        }
        const firstWord = nextTok.value.toLowerCase();
        const isImperativeAction =
          firstWord === 'move' ||
          firstWord === 'turn' ||
          firstWord === 'loop' ||
          firstWord === 'wait' ||
          firstWord === 'jump' ||
          firstWord === 'speed' ||
          firstWord === 'stop' ||
          firstWord === 'return' ||
          firstWord === 'shift' ||
          firstWord === 'play' ||
          firstWord === 'spawn' ||
          firstWord === 'clone' ||
          firstWord === 'destroy' ||
          firstWord === 'tag' ||
          firstWord === 'layer' ||
          firstWord === 'sky' ||
          firstWord === 'weather' ||
          firstWord === 'unloop' ||
          firstWord === 'graphics' ||
          firstWord === 'endless' ||
          firstWord === 'record' ||
          firstWord === 'mic' ||
          firstWord === 'facecam' ||
          firstWord === 'live' ||
          firstWord === 'lod' ||
          firstWord === 'chunk' ||
          firstWord === 'api' ||
          (firstWord === 'show' &&
            (tokens[i + 2]?.value.toLowerCase() === 'ad' ||
              tokens[i + 2]?.value.toLowerCase() === 'reward'));
        if (hasEq && !isImperativeAction) {
          i++;
          continue;
        }
      }

      currentBlock = null;
      i++;
      continue;
    }

    if (!currentBlock) {
      diagnostics.push({
        line: tok.line,
        column: tok.column,
        severity: 'error',
        message: `Statement "${tok.value}" found outside of an event block. Start with an event header like "On start :" and end blocks with ";".`,
      });
      const errLine = tok.line;
      while (i < tokens.length && tokens[i].line === errLine && tokens[i].type !== 'EOF') {
        i++;
      }
      continue;
    }

    const stmtLine = tok.line;
    const stmtCol = tok.column;
    const lowerTok = tok.value.toLowerCase();

    if (lowerTok === 'label') {
      const nameTok = tokens[i + 1];
      const colonTok = tokens[i + 2];
      if (!nameTok || nameTok.type === 'EOF' || nameTok.line !== stmtLine) {
        diagnostics.push({
          line: stmtLine,
          column: stmtCol,
          severity: 'error',
          message: 'Expected label name after "label" (e.g. label StartPoint:).',
        });
        i++;
        continue;
      }
      currentBlock.body.push(
        createStatement('Label', nameTok.value.toLowerCase(), stmtLine, undefined, nameTok.value, stmtCol)
      );
      if (colonTok?.type === 'COLON' && colonTok.line === stmtLine) {
        i += 3;
      } else {
        diagnostics.push({
          line: stmtLine,
          column: nameTok.column,
          severity: 'warning',
          message: `Label "label ${nameTok.value}" should end with ":".`,
        });
        i += 2;
      }
      continue;
    }

    if (lowerTok === 'stop' && tokens[i + 1]?.type !== 'OPERATOR') {
      currentBlock.body.push(
        createStatement('Command', 'stop', stmtLine, undefined, 'stop', stmtCol)
      );
      i++;
      continue;
    }

    if (lowerTok === 'return' && tokens[i + 1]?.type !== 'OPERATOR') {
      currentBlock.body.push(
        createStatement('Command', 'return', stmtLine, undefined, 'return', stmtCol)
      );
      i++;
      continue;
    }

    if (currentBlock.event === 'speak_block' && tok.type === 'STRING') {
      currentBlock.body.push(
        createStatement(
          'Assignment',
          'speak',
          stmtLine,
          { kind: 'string', raw: tok.value },
          'Speak',
          stmtCol
        )
      );
      i++;
      continue;
    }

    let eqIdx = -1;
    let scan = i;
    while (scan < tokens.length && tokens[scan].type !== 'EOF') {
      const st = tokens[scan];
      if (st.type === 'SEMICOLON') break;
      if (st.line !== stmtLine && scan > i) break;
      if (st.type === 'OPERATOR' && st.value === '=') {
        eqIdx = scan;
        break;
      }
      if (scan > i) {
        const nextHeader = tryMatchEventHeader(tokens, scan);
        if (nextHeader && !nextHeader.error) break;
      }
      scan++;
    }

    if (eqIdx === -1) {
      const phrase = tokens
        .slice(i, scan)
        .map((t) => t.value)
        .join(' ');
      diagnostics.push({
        line: stmtLine,
        column: stmtCol,
        severity: 'error',
        message: `Invalid statement "${phrase}". Expected "<command> = <value>", "stop", "return", or "label <Name>:".`,
      });
      i = Math.max(i + 1, scan);
      continue;
    }

    if (eqIdx === i) {
      diagnostics.push({
        line: stmtLine,
        column: stmtCol,
        severity: 'error',
        message: 'Missing variable or command name before "=".',
      });
      i = eqIdx + 1;
      continue;
    }

    const lhsTokens = tokens.slice(i, eqIdx);
    const rawTarget = joinLhsTokens(lhsTokens);
    const target = rawTarget.toLowerCase();

    const { value: firstVal, nextIndex } = parseValueExpr(tokens, eqIdx + 1, diagnostics);
    if (!firstVal) {
      diagnostics.push({
        line: stmtLine,
        column: tokens[eqIdx].column + 1,
        severity: 'error',
        message: `Missing value after "=" for "${rawTarget}".`,
      });
      i = eqIdx + 1;
      continue;
    }

    let finalVal: FireScriptValue = firstVal;
    let nextCursor = nextIndex;

    if (target.replace(/\s+/g, '').endsWith('ads')) {
      if (
        firstVal.kind === 'identifier' &&
        firstVal.raw.toLowerCase() === 'not' &&
        tokens[nextCursor]?.value.toLowerCase() === 'allow' &&
        tokens[nextCursor].line === stmtLine
      ) {
        finalVal = { kind: 'string', raw: 'not allow' };
        nextCursor++;
      }
    }

    if (target === 'loop') {
      if (tokens[nextCursor]?.type === 'OPERATOR' && tokens[nextCursor].value === '=') {
        const { value: secondVal, nextIndex: afterSecond } = parsePrimaryValue(
          tokens,
          nextCursor + 1,
          diagnostics
        );
        if (secondVal) {
          finalVal = buildLoopValue(firstVal, secondVal);
          nextCursor = afterSecond;
        }
      } else {
        finalVal = buildLoopValue(firstVal);
      }
    }

    currentBlock.body.push(
      createStatement('Assignment', target, stmtLine, finalVal, rawTarget, stmtCol)
    );
    i = nextCursor;
  }

  const ast = createProgramAST(blocks);
  if (hasCustomCode && customSource.trim()) {
    const customRes = parseCustomScript(customSource);
    ast.customAst = customRes.program;
    diagnostics.push(...customRes.diagnostics);
    diagnostics.sort((a, b) => a.line - b.line);
  }

  return {
    ast,
    diagnostics,
  };
}
