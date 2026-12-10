import type { FireScriptToken } from '../types/firescript';

export interface LexError {
  line: number;
  column: number;
  message: string;
}

const KEYWORDS = new Set([
  'on',
  'show',
  'speak',
  'stop',
  'forever',
  'return',
  'back',
  'label',
]);

export function tokenizeFireScript(source: string): {
  tokens: FireScriptToken[];
  errors: LexError[];
} {
  const rawLines = source.replace(/\r\n/g, '\n').split('\n');
  const tokens: FireScriptToken[] = [];
  const errors: LexError[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const lineNumber = i + 1;
    const raw = rawLines[i];

    // Strip # or // comments outside string literals
    let commentIdx = -1;
    let inString = false;
    for (let c = 0; c < raw.length; c++) {
      if (raw[c] === '"' && raw[c - 1] !== '\\') {
        inString = !inString;
      }
      if (!inString && (raw[c] === '#' || (raw[c] === '/' && raw[c + 1] === '/'))) {
        commentIdx = c;
        break;
      }
    }

    const clean = commentIdx >= 0 ? raw.slice(0, commentIdx) : raw;
    if (clean.trim().length === 0) {
      continue;
    }

    let col = 0;
    while (col < clean.length) {
      const ch = clean[col];

      if (ch === ' ' || ch === '\t') {
        col++;
        continue;
      }

      if (ch === ':') {
        tokens.push({ type: 'COLON', value: ':', line: lineNumber, column: col + 1 });
        col++;
        continue;
      }

      if (ch === ';') {
        tokens.push({ type: 'SEMICOLON', value: ';', line: lineNumber, column: col + 1 });
        col++;
        continue;
      }

      if (ch === '=') {
        tokens.push({ type: 'OPERATOR', value: '=', line: lineNumber, column: col + 1 });
        col++;
        continue;
      }

      if (ch === '+') {
        tokens.push({ type: 'PLUS', value: '+', line: lineNumber, column: col + 1 });
        col++;
        continue;
      }

      if (ch === '.') {
        tokens.push({ type: 'DOT', value: '.', line: lineNumber, column: col + 1 });
        col++;
        continue;
      }

      if (ch === '{') {
        tokens.push({ type: 'LBRACE', value: '{', line: lineNumber, column: col + 1 });
        col++;
        continue;
      }

      if (ch === '}') {
        tokens.push({ type: 'RBRACE', value: '}', line: lineNumber, column: col + 1 });
        col++;
        continue;
      }

      if (ch === ',') {
        tokens.push({ type: 'COMMA', value: ',', line: lineNumber, column: col + 1 });
        col++;
        continue;
      }

      if (ch === '"') {
        const startCol = col + 1;
        col++;
        let str = '';
        let closed = false;
        while (col < clean.length) {
          if (clean[col] === '\\' && col + 1 < clean.length && clean[col + 1] === '"') {
            str += '"';
            col += 2;
            continue;
          }
          if (clean[col] === '"') {
            closed = true;
            col++;
            break;
          }
          str += clean[col];
          col++;
        }
        if (!closed) {
          errors.push({
            line: lineNumber,
            column: startCol,
            message: 'Unterminated string literal. Expected closing quote ".',
          });
          break;
        }
        tokens.push({ type: 'STRING', value: str, line: lineNumber, column: startCol });
        continue;
      }

      // Numbers & unit numbers (9p, -9p, 1.5s, 500ms, 180d, 2.5x, 1.1)
      if (
        /[0-9]/.test(ch) ||
        (ch === '-' && col + 1 < clean.length && /[0-9]/.test(clean[col + 1]))
      ) {
        const startCol = col + 1;
        let numStr = ch;
        col++;
        let seenDot = false;
        while (col < clean.length) {
          const cur = clean[col];
          if (/[0-9]/.test(cur)) {
            numStr += cur;
            col++;
          } else if (cur === '.' && !seenDot && col + 1 < clean.length && /[0-9]/.test(clean[col + 1])) {
            seenDot = true;
            numStr += cur;
            col++;
          } else {
            break;
          }
        }

        const twoChar = clean.slice(col, col + 2).toLowerCase();
        if (twoChar === 'ms') {
          const after = clean[col + 2] ?? '';
          if (!after || /[\s:.;,}+]/.test(after)) {
            tokens.push({
              type: 'UNIT_NUMBER',
              value: `${numStr}ms`,
              line: lineNumber,
              column: startCol,
            });
            col += 2;
            continue;
          }
        }

        const oneChar = (clean[col] ?? '').toLowerCase();
        if (oneChar === 'p' || oneChar === 's' || oneChar === 'd' || oneChar === 'x') {
          const after = clean[col + 1] ?? '';
          if (!after || /[\s:.;,}+]/.test(after)) {
            tokens.push({
              type: 'UNIT_NUMBER',
              value: `${numStr}${oneChar}`,
              line: lineNumber,
              column: startCol,
            });
            col++;
            continue;
          }
        }

        tokens.push({
          type: 'NUMBER',
          value: numStr,
          line: lineNumber,
          column: startCol,
        });
        continue;
      }

      // Identifiers, keywords, booleans
      if (/[a-zA-Z_]/.test(ch)) {
        const startCol = col + 1;
        let ident = ch;
        col++;
        while (col < clean.length && /[a-zA-Z0-9_-]/.test(clean[col])) {
          ident += clean[col];
          col++;
        }
        const lower = ident.toLowerCase();
        if (lower === 'true' || lower === 'false') {
          tokens.push({
            type: 'BOOLEAN',
            value: lower,
            line: lineNumber,
            column: startCol,
          });
        } else if (KEYWORDS.has(lower)) {
          tokens.push({
            type: 'KEYWORD',
            value: ident,
            line: lineNumber,
            column: startCol,
          });
        } else {
          tokens.push({
            type: 'IDENTIFIER',
            value: ident,
            line: lineNumber,
            column: startCol,
          });
        }
        continue;
      }

      errors.push({
        line: lineNumber,
        column: col + 1,
        message: `Unexpected character "${ch}".`,
      });
      col++;
    }
  }

  tokens.push({
    type: 'EOF',
    value: '',
    line: rawLines.length,
    column: 1,
  });

  return { tokens, errors };
}
