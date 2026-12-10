import type {
  FireScriptEventBlockNode,
  FireScriptEventType,
  FireScriptProgramAST,
  FireScriptStatementNode,
  FireScriptValue,
} from '../types/firescript';

export function createProgramAST(blocks: FireScriptEventBlockNode[]): FireScriptProgramAST {
  return {
    type: 'Program',
    blocks,
  };
}

export function createEventBlock(
  event: FireScriptEventType,
  line: number,
  argument?: string
): FireScriptEventBlockNode {
  return {
    type: 'EventBlock',
    event,
    argument,
    body: [],
    line,
    closedBySemicolon: false,
  };
}

export function createStatement(
  type: 'Assignment' | 'Command' | 'Label',
  target: string,
  line: number,
  value?: FireScriptValue,
  rawTarget?: string,
  column?: number
): FireScriptStatementNode {
  return {
    type,
    target,
    rawTarget: rawTarget ?? target,
    value,
    line,
    column,
  };
}
