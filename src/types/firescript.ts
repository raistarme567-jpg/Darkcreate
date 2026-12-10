import type { CustomScriptProgram } from '../firescript/CustomScriptEngine';

export type FireScriptTokenType =
  | 'KEYWORD'
  | 'IDENTIFIER'
  | 'NUMBER'
  | 'UNIT_NUMBER'
  | 'BOOLEAN'
  | 'STRING'
  | 'OPERATOR'
  | 'PLUS'
  | 'COLON'
  | 'SEMICOLON'
  | 'DOT'
  | 'LBRACE'
  | 'RBRACE'
  | 'COMMA'
  | 'EOF';

export interface FireScriptToken {
  type: FireScriptTokenType;
  value: string;
  line: number;
  column: number;
}

export type FireScriptEventType =
  | 'start'
  | 'update'
  | 'joystick_move'
  | 'button_press'
  | 'button_release'
  | 'press'
  | 'release'
  | 'click'
  | 'hit'
  | 'message'
  | 'land'
  | 'show_screen'
  | 'speak_block'
  | 'api_success'
  | 'api_error'
  | 'ad_reward'
  | 'play_ads';

export type FireScriptUnit = 'p' | 's' | 'ms' | 'd' | 'x' | '';

export interface FireScriptLoopSpec {
  mode: 'count' | 'distance' | 'forever' | 'incremental' | 'stop';
  count?: number;
  distance?: number;
  startValue?: number;
  stepValue?: number;
  stopAfterSeconds?: number;
}

export interface FireScriptValue {
  kind:
    | 'number'
    | 'string'
    | 'boolean'
    | 'identifier'
    | 'member'
    | 'back'
    | 'loop_spec'
    | 'concat'
    | 'object';
  raw: string;
  numValue?: number;
  boolValue?: boolean;
  unit?: FireScriptUnit;
  objectName?: string;
  propertyName?: string;
  memberPath?: string[];
  loopSpec?: FireScriptLoopSpec;
  parts?: FireScriptValue[];
  objectValue?: Record<string, FireScriptValue>;
}

export interface FireScriptStatementNode {
  type: 'Assignment' | 'Command' | 'Label';
  target: string;
  rawTarget?: string;
  value?: FireScriptValue;
  line: number;
  column?: number;
}

export interface FireScriptEventBlockNode {
  type: 'EventBlock';
  event: FireScriptEventType;
  argument?: string;
  body: FireScriptStatementNode[];
  line: number;
  endLine?: number;
  closedBySemicolon: boolean;
}

export interface FireScriptProgramAST {
  type: 'Program';
  blocks: FireScriptEventBlockNode[];
  customAst?: CustomScriptProgram;
}

export interface FireScriptDiagnostic {
  line: number;
  column: number;
  severity: 'error' | 'warning';
  message: string;
}

export interface CompiledFireScript {
  ast: FireScriptProgramAST;
  diagnostics: FireScriptDiagnostic[];
  isValid: boolean;
}

export interface FireScriptConsoleEntry {
  id: string;
  timestamp: string;
  tag:
    | 'START'
    | 'LOOP'
    | 'TIMER'
    | 'STOP'
    | 'RETURN'
    | 'BACK'
    | 'JUMP'
    | 'SPEAK'
    | 'MSG'
    | 'SCREEN'
    | 'OPEN'
    | 'TIME'
    | 'API'
    | 'SCENE'
    | 'AUDIO'
    | 'ANIM'
    | 'SPAWN'
    | 'PHYSICS'
    | 'AD'
    | 'END'
    | 'ERROR'
    | 'WARN'
    | 'INFO';
  source: string;
  blockEvent?: string;
  message: string;
  line?: number;
}

export interface LiveVariableWatchEntry {
  key: string;
  value: string;
  source: string;
  scope: 'local' | 'returned';
}

export interface LiveLoopWatchEntry {
  id: string;
  source: string;
  blockEvent: string;
  mode: string;
  counter: number;
  iterations: number;
  elapsedSeconds: number;
  stopAfterSeconds?: number;
  active: boolean;
}

export interface ScreenDisplayItem {
  key: string;
  value: string;
  visible: boolean;
  sourceObject: string;
  updatedAt: number;
}

export type InGamePanelName = 'Inventory' | 'Settings' | 'Game Menu' | null;
