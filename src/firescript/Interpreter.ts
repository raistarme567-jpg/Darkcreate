import type {
  FireScriptConsoleEntry,
  FireScriptEventBlockNode,
  FireScriptEventType,
  FireScriptLoopSpec,
  FireScriptProgramAST,
  FireScriptStatementNode,
  FireScriptValue,
  LiveLoopWatchEntry,
  LiveVariableWatchEntry,
} from '../types/firescript';
import {
  CustomRuntimeScope,
  executeCustomScriptProgram,
  typedValueToString,
} from './CustomScriptEngine';
import type { FireScriptReturnRegistry, FireScriptRuntimeVal } from './ReturnRegistry';
import { fireScriptSpeechService } from './SpeechService';
import { evaluateTimeExpression } from './TimeSystem';

export interface ScriptExecutionContext {
  objectId: string;
  objectName: string;
  activeAnim: string;
  isStopped: boolean;
  speed: number;
  returnRegistry: FireScriptReturnRegistry;
  moveForwardBy: (dist: number) => void;
  moveBackwardBy: (dist: number) => void;
  moveLeftBy: (dist: number) => void;
  moveRightBy: (dist: number) => void;
  moveByAxis: (axisX: number, axisY: number, speed: number) => void;
  turnByDegrees: (deg: number) => void;
  rotateTowards: (targetName: string) => void;
  jumpByHeight: (height: number) => void;
  playAnimation: (animName: string) => void;
  playAudio?: (audioName: string) => { played: boolean; reason?: string };
  setTag?: (tagName: string) => void;
  setLayer?: (layerName: string) => void;
  spawnObject?: (targetName: string) => { ok: boolean; message: string };
  cloneObject?: (targetName: string) => { ok: boolean; message: string };
  destroyObject?: (targetName: string) => { ok: boolean; message: string };
  setSkyPreset?: (skyName: string) => { ok: boolean; message: string };
  setWeatherPreset?: (weatherName: string) => { ok: boolean; message: string };
  setEndlessLoop?: (targetName: string, enabled: boolean) => { ok: boolean; message: string };
  setGraphicsQuality?: (quality: string) => { ok: boolean; message: string };
  setRecordAction?: (action: string) => { ok: boolean; message: string };
  setMic?: (enabled: boolean) => { ok: boolean; message: string };
  setFacecam?: (enabled: boolean) => { ok: boolean; message: string };
  setLiveStream?: (mode: string) => { ok: boolean; message: string };
  setLodEnabled?: (enabled: boolean) => { ok: boolean; message: string };
  setChunkStreamingEnabled?: (enabled: boolean) => { ok: boolean; message: string };
  stopMovement: () => void;
  setActiveCamera: (camName: string) => void;
  setCameraFollow: (targetName: string) => void;
  setCameraDistance: (dist: number) => void;
  setCameraHeight: (height: number) => void;
  setCameraZoom: (zoom: number) => void;
  getJoystickAxis: () => { x: number; y: number };
  setScreenDisplay: (key: string, value: string, visible?: boolean) => void;
  hideScreenDisplay: (key: string) => void;
  sendMessage: (msgName: string) => void;
  openPanelOrScene: (targetName: string) => { opened: boolean; message: string };
  openMultiMediaPicker?: (mediaKind: 'video' | 'photo' | 'audio') => void;
  shiftScene: (sceneName: string) => { shifted: boolean; message: string };
  triggerAd?: (adName: string, isReward: boolean) => { triggered: boolean; message: string };
  setAdChannelPolicy?: (channel: string, allowed: boolean) => void;
  executeApiRequest: (
    method: 'GET' | 'POST',
    url: string,
    payloadOrKey: FireScriptRuntimeVal
  ) => void;
  onReturnPublished?: () => void;
  consoleLog: (
    tag: FireScriptConsoleEntry['tag'],
    message: string,
    blockEvent?: string,
    line?: number
  ) => void;
}

type LocalVarMap = Map<string, { originalKey: string; value: FireScriptRuntimeVal }>;

interface ActiveLoopRuntime {
  spec: FireScriptLoopSpec;
  iterationsDone: number;
  distanceTraveled: number;
  incrementalValue: number;
  elapsedTimerSeconds: number;
  timerStartedLogged: boolean;
  hadExplicitWait: boolean;
}

interface CoroutineState {
  id: number;
  block: FireScriptEventBlockNode;
  ip: number;
  waitRemaining: number;
  active: boolean;
  localVars: LocalVarMap;
  iterationMoveDist: number;
  activeLoop?: ActiveLoopRuntime;
  jumpCountInFrame: number;
}

const BUILTIN_SIDE_EFFECT_TARGETS = new Set([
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
  'wait',
  'loop',
  'speak',
  'send message',
  'open',
  'show',
  'hide',
  'show on screen',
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
]);

function stringifyVal(v: FireScriptRuntimeVal | undefined): string {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

export class FireScriptInterpreter {
  private ast: FireScriptProgramAST;
  private coroutines: CoroutineState[] = [];
  private hitCooldowns = new Map<string, number>();
  private nextCoroutineId = 1;
  private customScope: CustomRuntimeScope | null = null;

  constructor(ast: FireScriptProgramAST) {
    this.ast = ast;
  }

  getAST(): FireScriptProgramAST {
    return this.ast;
  }

  hasEvent(eventType: FireScriptEventType): boolean {
    return this.ast.blocks.some((b) => b.event === eventType);
  }

  haltAllCoroutines() {
    for (const co of this.coroutines) {
      co.active = false;
      co.activeLoop = undefined;
    }
    this.coroutines = [];
  }

  triggerStart(ctx: ScriptExecutionContext) {
    this.coroutines = [];
    this.customScope = null;

    if (this.ast.customAst && this.ast.customAst.hasTopLevelStatements) {
      try {
        this.customScope = executeCustomScriptProgram(this.ast.customAst, ctx);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Custom script execution failed.';
        ctx.consoleLog('ERROR', msg, 'CustomScript');
      }
    }

    const hasInteractiveReturn = this.ast.blocks.some(
      (b) =>
        b.event !== 'start' &&
        b.body.some((s) => s.type === 'Command' && s.target === 'return')
    );

    for (const block of this.ast.blocks) {
      if (block.event === 'start' || block.event === 'play_ads') {
        this.spawnCoroutine(
          block,
          ctx,
          block.event === 'play_ads' ? 'On PlayAds' : 'On start'
        );
      } else if (block.event === 'show_screen') {
        this.evaluateShowOnScreenBlock(block, ctx, !hasInteractiveReturn);
      } else if (block.event === 'speak_block') {
        const usesBack = block.body.some((s) => s.value?.kind === 'back');
        if (!usesBack || !hasInteractiveReturn) {
          this.spawnCoroutine(block, ctx, 'Speak');
        }
      }
    }
    this.stepCoroutines(0, ctx);
  }

  refreshReactiveDisplays(ctx: ScriptExecutionContext) {
    for (const block of this.ast.blocks) {
      if (block.event === 'show_screen') {
        this.evaluateShowOnScreenBlock(block, ctx, true);
      } else if (block.event === 'speak_block' && block.body.some((s) => s.value?.kind === 'back')) {
        this.spawnCoroutine(block, ctx, 'Speak');
      }
    }
  }

  getDebugSnapshot(objectName: string): {
    variables: LiveVariableWatchEntry[];
    loops: LiveLoopWatchEntry[];
  } {
    const variables: LiveVariableWatchEntry[] = [];
    const loops: LiveLoopWatchEntry[] = [];
    const seenKeys = new Set<string>();

    if (this.customScope) {
      for (const cv of this.customScope.getAllVariables()) {
        const dedupeKey = `${objectName}:${cv.name}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);
        variables.push({
          key: cv.name,
          value: typedValueToString(cv.value),
          source: objectName,
          scope: 'local',
        });
      }
    }

    for (const co of this.coroutines) {
      if (!co.active) continue;
      for (const item of co.localVars.values()) {
        const dedupeKey = `${objectName}:${item.originalKey}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);
        variables.push({
          key: item.originalKey,
          value: stringifyVal(item.value),
          source: objectName,
          scope: 'local',
        });
      }
      if (co.activeLoop) {
        loops.push({
          id: `${objectName}_${co.id}`,
          source: objectName,
          blockEvent: `On ${co.block.event.replace('_', ' ')}${co.block.argument ? ` "${co.block.argument}"` : ''}`,
          mode: co.activeLoop.spec.mode,
          counter: co.activeLoop.incrementalValue,
          iterations: co.activeLoop.iterationsDone,
          elapsedSeconds: Number(co.activeLoop.elapsedTimerSeconds.toFixed(2)),
          stopAfterSeconds: co.activeLoop.spec.stopAfterSeconds,
          active: co.active,
        });
      }
    }
    return { variables, loops };
  }

  triggerEvent(
    eventType: Exclude<FireScriptEventType, 'start' | 'show_screen' | 'speak_block'>,
    argument: string | undefined,
    ctx: ScriptExecutionContext,
    dt: number,
    initialVars?: Record<string, FireScriptRuntimeVal>,
    extraMatchArgs?: string[]
  ) {
    if (eventType === 'hit') {
      const cooldownKey = `${argument || '__any__'}_${(extraMatchArgs || []).join(',')}`;
      const last = this.hitCooldowns.get(cooldownKey);
      const now = performance.now();
      if (last !== undefined && now - last < 750) return;
      this.hitCooldowns.set(cooldownKey, now);
    }

    const candidates = new Set<string>();
    if (argument) candidates.add(argument.toLowerCase());
    if (extraMatchArgs) {
      for (const m of extraMatchArgs) {
        if (m) candidates.add(m.toLowerCase());
      }
    }

    for (const block of this.ast.blocks) {
      if (block.event !== eventType) continue;
      if (block.argument) {
        const blockArgLower = block.argument.toLowerCase();
        if (!candidates.has(blockArgLower)) continue;
      }

      const label = `On ${block.event.replace('_', ' ')}${block.argument ? ` "${block.argument}"` : ''}`;
      const co = this.spawnCoroutine(block, ctx, label, initialVars);
      this.runCoroutine(co, dt, ctx);
    }
    this.coroutines = this.coroutines.filter((c) => c.active);
  }

  stepCoroutines(dt: number, ctx: ScriptExecutionContext) {
    for (const co of this.coroutines) {
      if (!co.active) continue;

      if (co.activeLoop?.spec.stopAfterSeconds !== undefined) {
        co.activeLoop.elapsedTimerSeconds += dt;
        if (co.activeLoop.elapsedTimerSeconds >= co.activeLoop.spec.stopAfterSeconds) {
          const lastCounter = co.activeLoop.incrementalValue;
          const dur = co.activeLoop.spec.stopAfterSeconds;
          co.active = false;
          co.activeLoop = undefined;
          ctx.consoleLog(
            'TIMER',
            `${dur}s timer expired — stopping loop cleanly.`,
            `On ${co.block.event}`,
            co.block.line
          );
          ctx.consoleLog(
            'STOP',
            `Loop terminated (last counter: ${lastCounter.toFixed(1)}).`,
            `On ${co.block.event}`,
            co.block.line
          );
          continue;
        }
      }

      co.jumpCountInFrame = 0;
      this.runCoroutine(co, dt, ctx);
    }
    this.coroutines = this.coroutines.filter((c) => c.active);
  }

  private spawnCoroutine(
    block: FireScriptEventBlockNode,
    ctx: ScriptExecutionContext,
    eventLabel: string,
    initialVars?: Record<string, FireScriptRuntimeVal>
  ): CoroutineState {
    const localVars: LocalVarMap = new Map();
    if (initialVars) {
      for (const [k, v] of Object.entries(initialVars)) {
        localVars.set(k.toLowerCase(), { originalKey: k, value: v });
      }
    }

    const incLoopStmt = block.body.find(
      (s) => s.target === 'loop' && s.value?.loopSpec?.mode === 'incremental'
    );
    let activeLoop: ActiveLoopRuntime | undefined;
    if (incLoopStmt?.value?.loopSpec) {
      const spec = incLoopStmt.value.loopSpec;
      activeLoop = {
        spec,
        iterationsDone: 0,
        distanceTraveled: 0,
        incrementalValue: spec.startValue ?? 1.1,
        elapsedTimerSeconds: 0,
        timerStartedLogged: false,
        hadExplicitWait: block.body.some(
          (s) => s.target === 'wait' || s.target.startsWith('move ')
        ),
      };
      ctx.consoleLog(
        'LOOP',
        `Counter: ${activeLoop.incrementalValue.toFixed(1)}`,
        eventLabel,
        incLoopStmt.line
      );
      if (spec.stopAfterSeconds !== undefined) {
        activeLoop.timerStartedLogged = true;
        ctx.consoleLog(
          'TIMER',
          `${spec.stopAfterSeconds}s timer started`,
          eventLabel,
          incLoopStmt.line
        );
      }
    }

    if (block.event !== 'update' && block.event !== 'joystick_move') {
      ctx.consoleLog('START', `${eventLabel} started`, eventLabel, block.line);
    }

    const co: CoroutineState = {
      id: this.nextCoroutineId++,
      block,
      ip: 0,
      waitRemaining: 0,
      active: true,
      localVars,
      iterationMoveDist: 0,
      activeLoop,
      jumpCountInFrame: 0,
    };
    this.coroutines.push(co);
    return co;
  }

  private evaluateShowOnScreenBlock(
    block: FireScriptEventBlockNode,
    ctx: ScriptExecutionContext,
    resolveBackValues: boolean
  ) {
    const localVars: LocalVarMap = new Map();
    for (const stmt of block.body) {
      if (stmt.type !== 'Assignment' || !stmt.value) continue;
      if (stmt.value.kind === 'back' && !resolveBackValues) {
        continue;
      }
      const key = stmt.rawTarget || stmt.target;
      if (stmt.target === 'hide') {
        const hideName = stringifyVal(
          this.resolveAnyValue(
            stmt.value,
            localVars,
            undefined,
            ctx,
            stmt.line,
            'Show on screen',
            undefined,
            block.event
          )
        );
        if (hideName) ctx.hideScreenDisplay(hideName);
        continue;
      }
      const val = this.resolveAnyValue(
        stmt.value,
        localVars,
        undefined,
        ctx,
        stmt.line,
        'Show on screen',
        key,
        block.event
      );
      if (val !== undefined) {
        localVars.set(key.toLowerCase(), { originalKey: key, value: val });
        ctx.setScreenDisplay(key, stringifyVal(val), true);
        ctx.consoleLog('SCREEN', `${key} = "${stringifyVal(val)}"`, 'Show on screen', stmt.line);
      }
    }
  }

  private runCoroutine(co: CoroutineState, dt: number, ctx: ScriptExecutionContext) {
    if (!co.active) return;

    if (co.waitRemaining > 0) {
      co.waitRemaining -= dt;
      if (co.waitRemaining > 0) return;
      co.waitRemaining = 0;
    }

    const blockLabel = `On ${co.block.event.replace('_', ' ')}`;
    let safetyBudget = 64;

    while (co.ip < co.block.body.length && safetyBudget-- > 0) {
      const stmt = co.block.body[co.ip];
      co.ip++;

      if (stmt.type === 'Label') {
        continue;
      }

      if (stmt.type === 'Command' && stmt.target === 'return') {
        const published = ctx.returnRegistry.publish(
          co.localVars,
          ctx.objectName,
          blockLabel
        );
        const summary = published
          .map((p) => `${p.originalKey}=${JSON.stringify(p.value)}`)
          .join(', ');
        ctx.consoleLog(
          'RETURN',
          published.length > 0 ? `Published ${summary}` : 'Returned (0 local variables)',
          blockLabel,
          stmt.line
        );
        ctx.onReturnPublished?.();
        co.active = false;
        ctx.consoleLog('END', `${blockLabel} ended`, blockLabel, stmt.line);
        return;
      }

      if (stmt.type === 'Command' && stmt.target === 'stop') {
        ctx.isStopped = true;
        ctx.stopMovement();
        co.activeLoop = undefined;
        ctx.consoleLog('STOP', `${blockLabel} stopped movement & loop`, blockLabel, stmt.line);
        continue;
      }

      if (stmt.target === 'wait') {
        const rawNum = this.resolveNumericValue(
          stmt.value,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          co.block.event
        );
        const secs = stmt.value?.unit === 'ms' ? rawNum / 1000 : rawNum;
        if (secs > 0) {
          co.waitRemaining = secs;
          return;
        }
        continue;
      }

      if (stmt.target === 'jump') {
        const val = stmt.value;
        if (val?.kind === 'identifier') {
          const targetLabel = val.raw.toLowerCase();
          const labelIdx = co.block.body.findIndex(
            (s) => s.type === 'Label' && s.target === targetLabel
          );
          if (labelIdx !== -1) {
            co.jumpCountInFrame++;
            if (co.jumpCountInFrame > 16) {
              ctx.consoleLog(
                'WARN',
                `Jump cycle guard yielded frame at "jump = ${val.raw}".`,
                blockLabel,
                stmt.line
              );
              co.ip = labelIdx;
              return;
            }
            ctx.consoleLog('JUMP', `Jumped to label "${val.raw}"`, blockLabel, stmt.line);
            const prevIp = co.ip;
            co.ip = labelIdx;
            if (labelIdx < prevIp) {
              return;
            }
            continue;
          } else {
            ctx.consoleLog(
              'ERROR',
              `Jump target label "${val.raw}" not found in ${blockLabel}.`,
              blockLabel,
              stmt.line
            );
            continue;
          }
        } else {
          const height = this.resolveNumericValue(
            val,
            co.localVars,
            co.activeLoop,
            ctx,
            stmt.line,
            blockLabel,
            co.block.event
          );
          ctx.jumpByHeight(height);
          ctx.consoleLog('JUMP', `Gameplay jump height=${height}p`, blockLabel, stmt.line);
          continue;
        }
      }

      if (stmt.target === 'loop') {
        const spec = stmt.value?.loopSpec;
        if (!spec) continue;

        if (spec.mode === 'stop') {
          co.activeLoop = undefined;
          co.active = false;
          ctx.consoleLog('STOP', 'Loop stopped via "loop = stop".', blockLabel, stmt.line);
          return;
        }

        if (!co.activeLoop) {
          co.activeLoop = {
            spec,
            iterationsDone: 0,
            distanceTraveled: 0,
            incrementalValue: spec.startValue ?? 1.1,
            elapsedTimerSeconds: 0,
            timerStartedLogged: false,
            hadExplicitWait: co.block.body.some(
              (s) => s.target === 'wait' || s.target.startsWith('move ')
            ),
          };
          if (spec.stopAfterSeconds !== undefined && !co.activeLoop.timerStartedLogged) {
            co.activeLoop.timerStartedLogged = true;
            ctx.consoleLog(
              'TIMER',
              `${spec.stopAfterSeconds}s timer started`,
              blockLabel,
              stmt.line
            );
          }
        }

        const loopRt = co.activeLoop;
        loopRt.iterationsDone++;

        if (spec.mode === 'distance') {
          const targetDist = Math.max(0, spec.distance ?? 0);
          if (co.iterationMoveDist <= 0) {
            ctx.consoleLog(
              'WARN',
              `Position loop "loop = ${targetDist}p" stopped after 0 movement in iteration.`,
              blockLabel,
              stmt.line
            );
            co.activeLoop = undefined;
            continue;
          }
          loopRt.distanceTraveled += co.iterationMoveDist;
          co.iterationMoveDist = 0;
          if (loopRt.distanceTraveled < targetDist && loopRt.iterationsDone < 1000) {
            co.ip = 0;
            return;
          }
          ctx.consoleLog(
            'LOOP',
            `Position loop reached ${loopRt.distanceTraveled}p / ${targetDist}p target.`,
            blockLabel,
            stmt.line
          );
          co.activeLoop = undefined;
          continue;
        }

        if (spec.mode === 'count') {
          const maxCount = Math.max(0, spec.count ?? 0);
          if (loopRt.iterationsDone < maxCount) {
            co.ip = 0;
            return;
          }
          ctx.consoleLog(
            'LOOP',
            `Count loop finished (${maxCount} iterations).`,
            blockLabel,
            stmt.line
          );
          co.activeLoop = undefined;
          continue;
        }

        if (spec.mode === 'incremental') {
          loopRt.incrementalValue = Number(
            (loopRt.incrementalValue + (spec.stepValue ?? 1.0)).toFixed(1)
          );
          ctx.consoleLog(
            'LOOP',
            `Counter: ${loopRt.incrementalValue.toFixed(1)}`,
            blockLabel,
            stmt.line
          );
          co.ip = 0;
          co.iterationMoveDist = 0;
          if (!loopRt.hadExplicitWait) {
            co.waitRemaining = 0.45;
          }
          return;
        }

        if (spec.mode === 'forever') {
          co.ip = 0;
          co.iterationMoveDist = 0;
          return;
        }
      }

      this.executeStatement(stmt, co, ctx, dt, blockLabel);
    }

    if (safetyBudget <= 0) {
      ctx.consoleLog(
        'WARN',
        `${blockLabel} yielded after reaching per-frame step budget.`,
        blockLabel,
        co.block.line
      );
      return;
    }

    if (co.ip >= co.block.body.length) {
      co.active = false;
      if (co.block.event !== 'update' && co.block.event !== 'joystick_move') {
        ctx.consoleLog('END', `${blockLabel} completed`, blockLabel, co.block.line);
      }
    }
  }

  private resolveAnyValue(
    val: FireScriptValue | undefined,
    localVars: LocalVarMap,
    activeLoop: ActiveLoopRuntime | undefined,
    ctx: ScriptExecutionContext,
    line: number,
    blockLabel: string,
    receivingVarName?: string,
    blockEventType?: FireScriptEventType
  ): FireScriptRuntimeVal | undefined {
    if (!val) return undefined;

    if (val.kind === 'string') {
      if (val.raw.includes('`')) {
        return val.raw.replace(/`([^`]+)`/g, (_m, kRaw: string) => {
          const key = kRaw.trim();
          const localMatch = localVars.get(key.toLowerCase());
          if (localMatch !== undefined) return stringifyVal(localMatch.value);
          const customMatch = this.customScope?.getPath(key);
          if (customMatch !== undefined) return typedValueToString(customMatch);
          return '';
        });
      }
      return val.raw;
    }
    if (val.kind === 'boolean') return Boolean(val.boolValue);
    if (val.kind === 'number') return val.numValue ?? 0;

    if (val.kind === 'concat' && val.parts) {
      return val.parts
        .map((part) =>
          stringifyVal(
            this.resolveAnyValue(
              part,
              localVars,
              activeLoop,
              ctx,
              line,
              blockLabel,
              receivingVarName,
              blockEventType
            )
          )
        )
        .join('');
    }

    if (val.kind === 'object' && val.objectValue) {
      const obj: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val.objectValue)) {
        obj[k] = this.resolveAnyValue(
          v,
          localVars,
          activeLoop,
          ctx,
          line,
          blockLabel,
          k,
          blockEventType
        );
      }
      return obj;
    }

    if (val.kind === 'back') {
      const lookupName = receivingVarName || '';
      const entry = ctx.returnRegistry.retrieve(lookupName, blockEventType);
      if (!entry) {
        ctx.consoleLog(
          'ERROR',
          `ERROR: No matching returned value for ${lookupName || 'back'}.`,
          blockLabel,
          line
        );
        return undefined;
      }
      ctx.consoleLog(
        'BACK',
        `Retrieved ${entry.originalKey} = ${JSON.stringify(entry.value)} (from ${entry.sourceObject})`,
        blockLabel,
        line
      );
      return entry.value;
    }

    if (val.kind === 'member') {
      const lowerRaw = val.raw.toLowerCase();
      if (lowerRaw === 'loop.value') {
        return activeLoop ? activeLoop.incrementalValue : 0;
      }
      if (lowerRaw.startsWith('time.')) {
        const res = evaluateTimeExpression(val.raw);
        if (!res.ok) {
          ctx.consoleLog('ERROR', res.error || 'Time error', blockLabel, line);
          return undefined;
        }
        return res.value;
      }

      // Nested local object property lookup (e.g. Profile.name)
      const pathParts = val.memberPath || val.raw.split('.');
      const rootVar = localVars.get(pathParts[0].toLowerCase())?.value;
      if (rootVar && typeof rootVar === 'object') {
        let cur: unknown = rootVar;
        for (let p = 1; p < pathParts.length; p++) {
          if (cur && typeof cur === 'object' && pathParts[p] in (cur as Record<string, unknown>)) {
            cur = (cur as Record<string, unknown>)[pathParts[p]];
          } else {
            cur = undefined;
            break;
          }
        }
        if (cur !== undefined) {
          return cur as FireScriptRuntimeVal;
        }
      }
      return '';
    }

    if (val.kind === 'identifier') {
      const lower = val.raw.toLowerCase();
      if (lower === 'speed') return ctx.speed;
      const local = localVars.get(lower);
      if (local !== undefined) return local.value;
      return val.raw;
    }

    return val.raw;
  }

  private resolveNumericValue(
    val: FireScriptValue | undefined,
    localVars: LocalVarMap,
    activeLoop: ActiveLoopRuntime | undefined,
    ctx: ScriptExecutionContext,
    line: number,
    blockLabel: string,
    blockEventType?: FireScriptEventType
  ): number {
    const resolved = this.resolveAnyValue(
      val,
      localVars,
      activeLoop,
      ctx,
      line,
      blockLabel,
      undefined,
      blockEventType
    );
    if (typeof resolved === 'number') return resolved;
    if (typeof resolved === 'string') {
      const n = parseFloat(resolved);
      return Number.isNaN(n) ? 0 : n;
    }
    return 0;
  }

  private executeStatement(
    stmt: FireScriptStatementNode,
    co: CoroutineState,
    ctx: ScriptExecutionContext,
    dt: number,
    blockLabel: string
  ) {
    const val = stmt.value;

    if (!BUILTIN_SIDE_EFFECT_TARGETS.has(stmt.target)) {
      const varName = stmt.rawTarget || stmt.target;
      const resolved = this.resolveAnyValue(
        val,
        co.localVars,
        co.activeLoop,
        ctx,
        stmt.line,
        blockLabel,
        varName,
        co.block.event
      );

      // Handle `video = open`, `photo = open`, `audio = open` multi-file media picker trigger
      const targetLower = stmt.target.trim().toLowerCase();
      const rhsLower = stringifyVal(resolved).trim().toLowerCase() || (val?.raw || '').trim().toLowerCase();
      if (
        (targetLower === 'video' || targetLower === 'photo' || targetLower === 'audio') &&
        (rhsLower === 'open' || rhsLower === 'select' || rhsLower.startsWith('select_'))
      ) {
        ctx.openMultiMediaPicker?.(targetLower as 'video' | 'photo' | 'audio');
        ctx.consoleLog(
          'OPEN',
          `${targetLower} = open -> Multi-file ${targetLower} picker opened (comma-separated names & APK bundling enabled)`,
          blockLabel,
          stmt.line
        );
        co.localVars.set(stmt.target, {
          originalKey: varName,
          value: `open (${targetLower} multi-file picker)`,
        });
        return;
      }

      if (resolved !== undefined) {
        co.localVars.set(stmt.target, { originalKey: varName, value: resolved });
      }
      return;
    }

    switch (stmt.target) {
      case 'speed': {
        ctx.speed = this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event);
        co.localVars.set('speed', { originalKey: 'speed', value: ctx.speed });
        break;
      }
      case 'jump':
      case 'jump height': {
        const h = this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event);
        ctx.jumpByHeight(h);
        break;
      }
      case 'move forward': {
        const dist = this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event);
        co.iterationMoveDist += Math.abs(dist);
        ctx.moveForwardBy(dist);
        break;
      }
      case 'move back':
      case 'move backward': {
        const dist = this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event);
        co.iterationMoveDist += Math.abs(dist);
        ctx.moveBackwardBy(dist);
        break;
      }
      case 'move left': {
        const dist = this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event);
        co.iterationMoveDist += Math.abs(dist);
        ctx.moveLeftBy(dist);
        break;
      }
      case 'move right': {
        const dist = this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event);
        co.iterationMoveDist += Math.abs(dist);
        ctx.moveRightBy(dist);
        break;
      }
      case 'move direction': {
        if (
          val?.kind === 'member' &&
          val.objectName?.toLowerCase() === 'joystick' &&
          val.propertyName?.toLowerCase() === 'axis'
        ) {
          const axis = ctx.getJoystickAxis();
          ctx.moveByAxis(axis.x, axis.y, ctx.speed * Math.max(dt, 0.016));
        }
        break;
      }
      case 'move speed': {
        const s = this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event);
        if (s > 0) ctx.speed = s;
        break;
      }
      case 'turn right': {
        const deg = this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event);
        ctx.turnByDegrees(-deg);
        break;
      }
      case 'turn left': {
        const deg = this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event);
        ctx.turnByDegrees(deg);
        break;
      }
      case 'rotate towards': {
        if (val?.raw) ctx.rotateTowards(val.raw);
        break;
      }
      case 'camera': {
        if (val?.raw) ctx.setActiveCamera(val.raw);
        break;
      }
      case 'camera follow': {
        if (val?.raw) ctx.setCameraFollow(val.raw);
        break;
      }
      case 'camera distance': {
        ctx.setCameraDistance(
          this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event)
        );
        break;
      }
      case 'camera height': {
        ctx.setCameraHeight(
          this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event)
        );
        break;
      }
      case 'camera zoom': {
        ctx.setCameraZoom(
          Math.max(
            0.2,
            this.resolveNumericValue(val, co.localVars, co.activeLoop, ctx, stmt.line, blockLabel, co.block.event)
          )
        );
        break;
      }
      case 'play anim':
      case 'play animation': {
        const animVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const animName = stringifyVal(animVal) || val?.raw || 'Idle';
        ctx.activeAnim = animName;
        ctx.playAnimation(animName);
        break;
      }
      case 'play audio': {
        const audioVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const audioName = stringifyVal(audioVal) || val?.raw || '';
        const res = ctx.playAudio?.(audioName);
        if (res && !res.played) {
          ctx.consoleLog('ERROR', res.reason || `Audio "${audioName}" not found.`, blockLabel, stmt.line);
        } else {
          ctx.consoleLog('AUDIO', `Playing "${audioName}"`, blockLabel, stmt.line);
        }
        break;
      }
      case 'tag': {
        const tagVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const nextTag = stringifyVal(tagVal).trim();
        if (nextTag) {
          ctx.setTag?.(nextTag);
          co.localVars.set('tag', { originalKey: 'tag', value: nextTag });
        }
        break;
      }
      case 'layer': {
        const layerVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const nextLayer = stringifyVal(layerVal).trim();
        if (nextLayer) {
          ctx.setLayer?.(nextLayer);
        }
        break;
      }
      case 'spawn': {
        const targetVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const targetName = stringifyVal(targetVal).trim();
        const res = ctx.spawnObject?.(targetName);
        if (res) {
          ctx.consoleLog(res.ok ? 'SPAWN' : 'ERROR', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'clone': {
        const targetVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const targetName = stringifyVal(targetVal).trim() || 'self';
        const res = ctx.cloneObject?.(targetName);
        if (res) {
          ctx.consoleLog(res.ok ? 'SPAWN' : 'ERROR', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'destroy': {
        const targetVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const targetName = stringifyVal(targetVal).trim() || 'self';
        const res = ctx.destroyObject?.(targetName);
        if (res) {
          ctx.consoleLog(res.ok ? 'SPAWN' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'sky': {
        const skyVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const skyName = stringifyVal(skyVal).trim();
        const res = ctx.setSkyPreset?.(skyName);
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'weather': {
        const weatherVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const weatherName = stringifyVal(weatherVal).trim();
        const res = ctx.setWeatherPreset?.(weatherName);
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'loop world':
      case 'endless loop': {
        const toggleVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const s = stringifyVal(toggleVal).trim().toLowerCase();
        const enabled = s === 'on' || s === 'true' || s === 'yes' || s === 'loop' || s === '1';
        const res = ctx.setEndlessLoop?.('self', enabled);
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'loop map': {
        const targetVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const tName = stringifyVal(targetVal).trim() || 'self';
        const res = ctx.setEndlessLoop?.(tName, true);
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'unloop map': {
        const targetVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const tName = stringifyVal(targetVal).trim() || 'self';
        const res = ctx.setEndlessLoop?.(tName, false);
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'graphics quality': {
        const qVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const res = ctx.setGraphicsQuality?.(stringifyVal(qVal).trim());
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'record screen': {
        const rVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const res = ctx.setRecordAction?.(stringifyVal(rVal).trim());
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'mic': {
        const mVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const s = stringifyVal(mVal).trim().toLowerCase();
        const enabled = s === 'on' || s === 'true' || s === 'yes' || s === '1';
        const res = ctx.setMic?.(enabled);
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'facecam': {
        const fVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const s = stringifyVal(fVal).trim().toLowerCase();
        const enabled = s === 'on' || s === 'true' || s === 'yes' || s === '1';
        const res = ctx.setFacecam?.(enabled);
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'live stream': {
        const lVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const res = ctx.setLiveStream?.(stringifyVal(lVal).trim());
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'lod': {
        const lodVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const s = stringifyVal(lodVal).trim().toLowerCase();
        const enabled = s === 'on' || s === 'true' || s === 'yes' || s === '1';
        const res = ctx.setLodEnabled?.(enabled);
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'chunk streaming': {
        const cVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const s = stringifyVal(cVal).trim().toLowerCase();
        const enabled = s === 'on' || s === 'true' || s === 'yes' || s === '1';
        const res = ctx.setChunkStreamingEnabled?.(enabled);
        if (res) {
          ctx.consoleLog(res.ok ? 'SCENE' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'speak': {
        const text = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          'Speak',
          co.block.event
        );
        if (text !== undefined) {
          const str = stringifyVal(text);
          const result = fireScriptSpeechService.speak(str);
          ctx.consoleLog(
            'SPEAK',
            result.spoken ? `"${str}"` : `"${str}" (${result.reason || 'skipped'})`,
            blockLabel,
            stmt.line
          );
        }
        break;
      }
      case 'send message': {
        const msg = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          'Message',
          co.block.event
        );
        if (msg !== undefined && stringifyVal(msg).trim()) {
          const msgName = stringifyVal(msg).trim();
          ctx.sendMessage(msgName);
          ctx.consoleLog('MSG', `Sent message "${msgName}"`, blockLabel, stmt.line);
        }
        break;
      }
      case 'open': {
        const target = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          'Open',
          co.block.event
        );
        if (target !== undefined) {
          const res = ctx.openPanelOrScene(stringifyVal(target));
          ctx.consoleLog(res.opened ? 'OPEN' : 'WARN', res.message, blockLabel, stmt.line);
        }
        break;
      }
      case 'show on screen': {
        const disp = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          'Alert',
          co.block.event
        );
        if (disp !== undefined) {
          const str = stringifyVal(disp);
          ctx.setScreenDisplay('Screen', str, true);
          ctx.consoleLog('SCREEN', str, blockLabel, stmt.line);
        }
        break;
      }
      case 'show': {
        const key = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        if (key !== undefined) {
          const k = stringifyVal(key);
          const existing = co.localVars.get(k.toLowerCase());
          ctx.setScreenDisplay(k, existing ? stringifyVal(existing.value) : k, true);
        }
        break;
      }
      case 'hide': {
        const key = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        if (key !== undefined) {
          ctx.hideScreenDisplay(stringifyVal(key));
        }
        break;
      }
      case 'api.get':
      case 'api.send': {
        const blockUrl = stringifyVal(co.localVars.get('url')?.value);
        const argVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        if (!blockUrl) {
          ctx.consoleLog(
            'ERROR',
            `Missing "url = \\"https://...\\"" before "${stmt.rawTarget}" in ${blockLabel}.`,
            blockLabel,
            stmt.line
          );
          break;
        }
        const method = stmt.target === 'api.get' ? 'GET' : 'POST';
        ctx.consoleLog('API', `${method} ${blockUrl}`, blockLabel, stmt.line);
        ctx.executeApiRequest(method, blockUrl, argVal ?? '');
        break;
      }
      case 'shift scene':
      case 'shift page': {
        const sceneTarget = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        if (sceneTarget !== undefined) {
          const sName = stringifyVal(sceneTarget);
          const res = ctx.shiftScene(sName);
          ctx.consoleLog(
            res.shifted ? 'SCENE' : 'WARN',
            res.message,
            blockLabel,
            stmt.line
          );
          if (res.shifted) {
            this.haltAllCoroutines();
            return;
          }
        }
        break;
      }
      case 'show ad':
      case 'show reward ad': {
        const adTarget = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const adName = stringifyVal(adTarget).trim() || 'Default_Ad';
        const isReward = stmt.target === 'show reward ad';
        const res = ctx.triggerAd?.(adName, isReward);
        if (res) {
          ctx.consoleLog(
            res.triggered ? 'AD' : 'WARN',
            res.message,
            blockLabel,
            stmt.line
          );
        }
        break;
      }
      case 'bannerads':
      case 'banner ads':
      case 'popunderads':
      case 'popunder ads':
      case 'rewardads':
      case 'reward ads':
      case 'popupads':
      case 'popup ads':
      case 'purchaseads':
      case 'purchase ads':
      case 'socialbarads':
      case 'socialbar ads':
      case 'social bar ads':
      case 'nativebannerads':
      case 'nativebanner ads':
      case 'native banner ads': {
        const polVal = this.resolveAnyValue(
          val,
          co.localVars,
          co.activeLoop,
          ctx,
          stmt.line,
          blockLabel,
          undefined,
          co.block.event
        );
        const rawStr = stringifyVal(polVal).trim().toLowerCase();
        const allowed =
          rawStr === 'allow' ||
          rawStr === 'on' ||
          rawStr === 'true' ||
          rawStr === 'enable' ||
          rawStr === '1';
        const norm = stmt.target.replace(/\s+/g, '');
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
          `Ad policy ${channel} = ${allowed ? 'allow' : 'block'}`,
          blockLabel,
          stmt.line
        );
        break;
      }
      default:
        break;
    }
  }
}
