import { parseFireScript } from './Parser';
import { validateFireScriptAST } from './Validator';
import type { CompiledFireScript } from '../types/firescript';

export { tokenizeFireScript } from './Lexer';
export { parseFireScript } from './Parser';
export { validateFireScriptAST } from './Validator';
export { FireScriptEventDispatcher } from './EventDispatcher';
export { FireScriptInterpreter } from './Interpreter';
export { FireScriptReturnRegistry } from './ReturnRegistry';
export { evaluateTimeExpression } from './TimeSystem';
export { fireScriptSpeechService } from './SpeechService';
export type { ScriptExecutionContext } from './Interpreter';

export function compileFireScript(source: string): CompiledFireScript {
  const { ast, diagnostics: parseDiagnostics } = parseFireScript(source);
  const validateDiagnostics = validateFireScriptAST(ast);
  const diagnostics = [...parseDiagnostics, ...validateDiagnostics].sort(
    (a, b) => a.line - b.line
  );
  const hasError = diagnostics.some((d) => d.severity === 'error');
  return {
    ast,
    diagnostics,
    isValid: !hasError,
  };
}
