import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Lightbulb,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  SplitSquareVertical,
  Terminal,
  Trash2,
  Wand2,
} from 'lucide-react';
import { compileFireScript } from '../../firescript';
import {
  getSmartCodeAssist,
  VISUAL_CODE_HELPER_CARDS,
} from '../../firescript/CodeGuidelineData';
import {
  combineFaSections,
  createStarterScriptForLanguageChoice,
  SCRIPT_LANGUAGE_OPTIONS,
  splitFaContentIntoSections,
  type ScriptLanguageChoice,
} from '../../services/AppQuizCodeAndFsService';
import { generateDefaultScriptForType } from '../../services/AssetService';
import {
  buildControllerTemplate,
  generateFireScriptWithAI,
} from '../../services/GeminiService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { FireScriptConsoleEntry } from '../../types/firescript';

interface CommandSnippet {
  label: string;
  snippet: string;
  hint: string;
}

type PaletteCategory =
  | 'Custom Script'
  | 'Movement'
  | 'Gameplay'
  | 'World & FX'
  | 'Events'
  | 'API & Scene'
  | 'Logic'
  | 'UI'
  | 'Comms'
  | 'Data'
  | 'Dev';

const PALETTE_ITEMS: Record<PaletteCategory, CommandSnippet[]> = {
  'Custom Script': [
    { label: 'name + Show', snippet: 'name = "shiv"\nShow = hi `name`', hint: 'Direct variable + backtick interpolation' },
    { label: 'If / else', snippet: 'If (name =)\n  Show = hi `name`\nelse (please check)', hint: 'Presence check (=) with else display' },
    { label: '=== / ==', snippet: 'score = 100\nIf (score === 100) {\n  Show = "Strict 100"\n}', hint: 'Strict (===) vs loose (==) comparison' },
    { label: '! Array ¡', snippet: 'Name ! Mohan , satyam , shiv ¡', hint: 'Bang-bar array list' },
    { label: 'function', snippet: 'function openDoor() {\n  Show = "Door Opened"\n}\nopenDoor()', hint: 'Reusable function + call' },
    { label: 'loop (n)', snippet: 'loop (3) {\n  Show = "Tick `i`"\n}', hint: 'Bounded loop block' },
    { label: 'Object :', snippet: 'player : name = "shiv", level = 5, isPro = true ;\nShow = player.name', hint: 'Object declaration + dot access' },
    { label: 'Ads not allow', snippet: 'bannerAds = not allow\nrewardAds = allow', hint: 'Top-level ad policy allow / not allow' },
  ],
  Movement: [
    { label: 'move forward', snippet: 'move forward = 9p', hint: 'Move forward by 9 position units' },
    { label: 'move backward', snippet: 'move backward = 5p', hint: 'Move backward by 5 units' },
    { label: 'move left', snippet: 'move left = 4p', hint: 'Strafe left by 4 units' },
    { label: 'move right', snippet: 'move right = 4p', hint: 'Strafe right by 4 units' },
    { label: 'turn right', snippet: 'turn right = 180d', hint: 'Rotate right 180 degrees' },
    { label: 'turn left', snippet: 'turn left = 90d', hint: 'Rotate left 90 degrees' },
    { label: 'speed', snippet: 'speed = 8p', hint: 'Set movement speed' },
    { label: 'stop', snippet: 'stop', hint: 'Stop active movement & loop' },
  ],
  Gameplay: [
    { label: 'jump = 5p', snippet: 'jump = 5p', hint: 'Vertical gameplay jump' },
    { label: 'jump height', snippet: 'jump height = 4p', hint: 'Set impulse jump height' },
    { label: 'play anim', snippet: 'play animation = "Jump"', hint: 'Trigger rigged animation clip' },
    { label: 'play audio', snippet: 'play audio = "Jump_SFX"', hint: 'Play scene audio clip' },
    { label: 'spawn', snippet: 'spawn = "Enemy"', hint: 'Spawn a prefab or object clone' },
    { label: 'destroy', snippet: 'destroy = "Target"', hint: 'Destroy object or self during play' },
    { label: 'wait = 1s', snippet: 'wait = 1s', hint: 'Pause block execution for 1 second' },
    { label: 'wait = 500ms', snippet: 'wait = 500ms', hint: 'Pause block execution for 500ms' },
  ],
  'World & FX': [
    { label: 'sky = Evening', snippet: 'sky = "Evening"', hint: 'Switch 3D sky preset (Day/Night/Evening/Rainy)' },
    { label: 'weather = rain', snippet: 'weather = "rain"', hint: 'Enable weather particles (rain/winter/autumn/none)' },
    { label: 'loop map', snippet: 'loop map = true', hint: 'Enable seamless endless map looping' },
    { label: 'unloop map', snippet: 'unloop map = true', hint: 'Disable endless map looping' },
    { label: 'graphics high', snippet: 'graphics quality = "high"', hint: 'Set rendering quality (low/medium/high)' },
    { label: 'lod = true', snippet: 'lod = true', hint: 'Enable distance Level of Detail optimization' },
    { label: 'chunk streaming', snippet: 'chunk streaming = true', hint: 'Stream open-world chunks around player' },
    { label: 'record screen', snippet: 'record screen = true', hint: 'Start/stop gameplay screen recording' },
    { label: 'mic = true', snippet: 'mic = true', hint: 'Enable/disable microphone input' },
    { label: 'facecam = true', snippet: 'facecam = true', hint: 'Show/hide corner Facecam PiP' },
    { label: 'live stream', snippet: 'live stream = "youtube"', hint: 'Start live broadcast (youtube/instagram/facebook)' },
  ],
  Events: [
    { label: 'On start :', snippet: 'On start :\n  speed = 5p\n;', hint: 'Runs when game starts' },
    { label: 'On click :', snippet: 'On click :\n  Alert = "Clicked!"\n  return;\n', hint: 'Runs when clicked in Play mode' },
    { label: 'On hit :', snippet: 'On hit :\n  Speak = "You have been hit"\n  jump = 5p\n;', hint: 'Runs on collision/hit' },
    { label: 'On press :', snippet: 'On press :\n  speed = 12p\n;', hint: 'Runs while pressed' },
    { label: 'On release :', snippet: 'On release :\n  speed = 5p\n;', hint: 'Runs when released' },
    { label: 'On message :', snippet: 'On message :\n  Alert = "Message received"\n;', hint: 'Runs when a message arrives' },
    { label: 'On land :', snippet: 'On land :\n  play anim = "Idle"\n;', hint: 'Runs when landing on ground' },
  ],
  'API & Scene': [
    {
      label: 'url + api.get',
      snippet: 'On start :\n  url = "https://api.mygame.com/v1/profile"\n  api.get = "user_data"\n  return;',
      hint: 'Fetch JSON data from HTTP API',
    },
    {
      label: 'url + api.send',
      snippet: 'On click "Start_Match_Btn" :\n  url = "https://api.mygame.com/v1/match/join"\n  api.send = { player: "Hero", mode: "3D_Battle" }\n  return;',
      hint: 'Send JSON POST payload to API',
    },
    {
      label: 'On api success :',
      snippet: 'On api success :\n  Profile = back\n  Show on screen = "Welcome " + Profile.name ;',
      hint: 'Handle returned JSON in On api success',
    },
    {
      label: 'On api error :',
      snippet: 'On api error :\n  Err = back\n  Alert = "Network Error: " + Err\n  Show on screen = Alert ;',
      hint: 'Handle API error cleanly',
    },
    {
      label: 'shift scene',
      snippet: 'shift scene = "Arena_2D_Scene" ;',
      hint: 'Stop current scene loops and load target scene',
    },
  ],
  Logic: [
    { label: 'loop = 9p', snippet: 'loop = 9p', hint: 'Position-based loop until 9p distance' },
    { label: 'loop = 3', snippet: 'loop = 3', hint: 'Count-based loop (3 iterations)' },
    { label: 'loop = forever', snippet: 'loop = forever', hint: 'Continuous safe frame loop' },
    { label: 'loop = 1.1', snippet: 'loop = 1.1', hint: 'Incremental 1.1 counter loop' },
    { label: '1.1 = 5s.stop', snippet: 'loop = 1.1 = 5s.stop', hint: 'Timed incremental loop stopping at 5s' },
    { label: 'loop = stop', snippet: 'loop = stop', hint: 'Stop active loop in current block' },
    { label: 'label + jump', snippet: 'label StartPoint:\njump = StartPoint', hint: 'Local script flow jump' },
    { label: 'return;', snippet: 'return;', hint: 'Publish block variables for back' },
    { label: 'Var = back', snippet: 'Alert = back', hint: 'Pull returned value from another block' },
  ],
  UI: [
    {
      label: 'Show on screen',
      snippet: 'Show on screen:\n  Alert = back ;\n  Score = back ;\n;',
      hint: 'Display alerts or returned variables on HUD',
    },
    { label: 'Show = "..."', snippet: 'Show on screen = "Score: " + Score', hint: 'Inline HUD display inside a block' },
    { label: 'Alert = "..."', snippet: 'Alert = "Hello World"', hint: 'Assign Alert text' },
    { label: 'open = Inventory', snippet: 'open = "Inventory"', hint: 'Open Inventory overlay panel' },
    { label: 'open = Settings', snippet: 'open = "Settings"', hint: 'Open Settings overlay panel' },
    { label: 'open = Game Menu', snippet: 'open = "Game Menu"', hint: 'Open Game Menu overlay panel' },
    { label: 'hide = "Alert"', snippet: 'hide = "Alert"', hint: 'Hide HUD display item' },
  ],
  Comms: [
    { label: 'Speak = "..."', snippet: 'Speak = "Hello Player"', hint: 'Text-to-speech voice output' },
    { label: 'send message', snippet: 'send message = "OpenDoor"', hint: 'Dispatch message event to scene' },
  ],
  Data: [
    { label: 'time.now', snippet: 'CurrentTime = time.now', hint: 'Current epoch timestamp ms' },
    { label: 'time.localString', snippet: 'LocalTime = time.localString', hint: 'Formatted local clock string' },
    { label: 'time.india', snippet: 'IndiaTime = time.india', hint: 'Live India IST clock string' },
    { label: 'time.india.hour', snippet: 'IndiaHour = time.india.hour', hint: 'Current IST hour (0-23)' },
    { label: 'time.us', snippet: 'USTime = time.us', hint: 'Live US Eastern clock string' },
    { label: 'time.us.hour', snippet: 'USHour = time.us.hour', hint: 'Current US Eastern hour (0-23)' },
    { label: 'Loop.value', snippet: 'Score = Loop.value', hint: 'Read current incremental 1.1 loop value' },
  ],
  Dev: [
    {
      label: 'Load Full Showcase',
      snippet: '__SHOWCASE__',
      hint: 'Load complete showcase script (Patrol + Click + Return/Back + Hit/Speak/Jump + Message)',
    },
    { label: '; terminator', snippet: ';', hint: 'End current isolated event block' },
  ],
};

const SHOWCASE_SCRIPT = `On start :
  Score = 0
  move forward = 9p
  wait = 1s
  turn right = 180d
  loop = 1.1 = 5s.stop
;

On click :
  Alert = "Hello Player"
  Score = 100
  return;

Show on screen:
  Alert = back ;
  Score = back ;

On hit :
  Speak = "You have been hit"
  jump = 5p
;

On message :
  Alert = "Message received"
;`;

function badgeColorForTag(tag: FireScriptConsoleEntry['tag']): string {
  switch (tag) {
    case 'ERROR':
      return 'text-rose-400 bg-rose-500/15 border-rose-500/30';
    case 'WARN':
      return 'text-amber-300 bg-amber-500/15 border-amber-500/30';
    case 'LOOP':
    case 'TIMER':
      return 'text-cyan-300 bg-cyan-500/15 border-cyan-500/30';
    case 'RETURN':
    case 'BACK':
      return 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30';
    case 'SPEAK':
    case 'MSG':
      return 'text-purple-300 bg-purple-500/15 border-purple-500/30';
    case 'API':
    case 'SCENE':
      return 'text-sky-300 bg-sky-500/15 border-sky-500/30';
    case 'STOP':
    case 'END':
      return 'text-orange-300 bg-orange-500/15 border-orange-500/30';
    default:
      return 'text-blue-300 bg-blue-500/15 border-blue-500/30';
  }
}

const FireScriptEditorBase: React.FC = () => {
  const project = useSceneStore((s) => s.project);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const selectedObjectId = useSceneStore((s) => s.selectedObjectId);
  const rawSelectedObj = useSceneStore((s) => s.getSelectedObject());
  const selectObject = useSceneStore((s) => s.selectObject);
  const updateObjectScript = useSceneStore((s) => s.updateObjectScript);
  const updateEngineSettings = useSceneStore((s) => s.updateEngineSettings);
  const setObjectDiagnostics = useRuntimeStore((s) => s.setObjectDiagnostics);
  const addLog = useRuntimeStore((s) => s.addLog);
  const setGuidelineOpen = useRuntimeStore((s) => s.setGuidelineOpen);

  // Collect all scriptable objects in current scene + linked HUD controls so buttons (Fire_Btn, Scope_Btn, Run_Btn, Jump_Btn, Skill_Btn) and Joysticks are always visible in the Script Tab
  const scriptTargets = useMemo(() => {
    const hudScenes = project.scenes.filter(
      (sc) => sc.isHudScene && sc.linkedTarget3dId === activeScene.id
    );
    const hudObjects = hudScenes.flatMap((sc) => sc.objects);
    const combined = [...activeScene.objects, ...hudObjects];
    const unique = new Map<string, (typeof combined)[number]>();
    for (const obj of combined) {
      if (!unique.has(obj.id)) {
        unique.set(obj.id, obj);
      }
    }
    return Array.from(unique.values());
  }, [activeScene, project.scenes]);

  const selectedObj = useMemo(() => {
    if (selectedObjectId) {
      const fromTargets = scriptTargets.find((o) => o.id === selectedObjectId);
      if (fromTargets) return fromTargets;
    }
    if (rawSelectedObj) return rawSelectedObj;
    return (
      scriptTargets.find((o) => o.id === 'char_hero' || o.type === 'character_3d') ??
      scriptTargets[0] ??
      null
    );
  }, [selectedObjectId, rawSelectedObj, scriptTargets]);

  const consoleOpen = useRuntimeStore((s) => s.fireScriptConsoleOpen);
  const toggleConsole = useRuntimeStore((s) => s.toggleFireScriptConsole);
  const consoleEntries = useRuntimeStore((s) => s.fireScriptConsoleEntries);
  const liveVariables = useRuntimeStore((s) => s.liveVariables);
  const liveLoops = useRuntimeStore((s) => s.liveLoops);
  const clearConsoleEntries = useRuntimeStore((s) => s.clearConsoleEntries);
  const autoScroll = useRuntimeStore((s) => s.fireScriptConsoleAutoScroll);
  const setAutoScroll = useRuntimeStore((s) => s.setFireScriptConsoleAutoScroll);
  const selectedScriptLanguage = useRuntimeStore((s) => s.selectedScriptLanguage);
  const scriptLanguageByObjectId = useRuntimeStore((s) => s.scriptLanguageByObjectId);
  const setObjectScriptLanguage = useRuntimeStore((s) => s.setObjectScriptLanguage);
  const setScriptLanguagePickerOpen = useRuntimeStore((s) => s.setScriptLanguagePickerOpen);

  const activeScriptLang: ScriptLanguageChoice = useMemo(() => {
    if (selectedObj && scriptLanguageByObjectId[selectedObj.id]) {
      return scriptLanguageByObjectId[selectedObj.id];
    }
    if (selectedObj?.fireScript && /\(\s*FSH\s*\)/i.test(selectedObj.fireScript)) {
      return 'fa';
    }
    return selectedScriptLanguage || 'firescript';
  }, [selectedObj, scriptLanguageByObjectId, selectedScriptLanguage]);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const consoleScrollRef = useRef<HTMLDivElement | null>(null);

  const [draft, setDraft] = useState('');
  const [evalDraft, setEvalDraft] = useState('');
  const [cursorPos, setCursorPos] = useState(0);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [visualHelperOpen, setVisualHelperOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<PaletteCategory>('Movement');
  const [consoleTab, setConsoleTab] = useState<'log' | 'vars' | 'loops' | 'errors'>('log');
  const evalDebounceRef = useRef<number | null>(null);

  const codeAssistEnabled = project.settings.codeAssistEnabled ?? true;
  const editorTheme = project.settings.editorTheme ?? 'obsidian';

  useEffect(() => {
    const initial = selectedObj?.fireScript ?? '';
    if (evalDebounceRef.current) {
      clearTimeout(evalDebounceRef.current);
      evalDebounceRef.current = null;
    }
    setDraft(initial);
    setEvalDraft(initial);
    setStatusNote(null);
  }, [selectedObj?.id, selectedObj?.fireScript]);

  useEffect(() => {
    return () => {
      if (evalDebounceRef.current) {
        clearTimeout(evalDebounceRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (consoleOpen && autoScroll && consoleScrollRef.current) {
      consoleScrollRef.current.scrollTop = consoleScrollRef.current.scrollHeight;
    }
  }, [consoleEntries, consoleOpen, autoScroll]);

  const assist = useMemo(
    () =>
      getSmartCodeAssist(
        evalDraft,
        cursorPos,
        project.scenes.map((s) => s.name)
      ),
    [evalDraft, cursorPos, project.scenes]
  );

  const compiled = useMemo(() => compileFireScript(evalDraft), [evalDraft]);

  if (!selectedObj) {
    return (
      <div className="p-4 text-xs text-slate-400">
        Select an object in the Scene Hierarchy to edit its FireScript.
      </div>
    );
  }

  const errors = compiled.diagnostics.filter((d) => d.severity === 'error');
  const warnings = compiled.diagnostics.filter((d) => d.severity === 'warning');
  const lines = draft.split('\n');

  const editorBgClass =
    editorTheme === 'midnight'
      ? 'bg-[#090F1E]'
      : editorTheme === 'contrast'
      ? 'bg-[#050608]'
      : 'bg-[#0B0D12]';

  const flushEvalNow = (scriptVal: string) => {
    if (evalDebounceRef.current) {
      clearTimeout(evalDebounceRef.current);
      evalDebounceRef.current = null;
    }
    setEvalDraft(scriptVal);
    const res = compileFireScript(scriptVal);
    setObjectDiagnostics(selectedObj.id, res.diagnostics);
    return res;
  };

  const insertSnippet = (snippet: string, hint: string) => {
    if (snippet === '__SHOWCASE__') {
      setDraft(SHOWCASE_SCRIPT);
      updateObjectScript(selectedObj.id, SHOWCASE_SCRIPT);
      flushEvalNow(SHOWCASE_SCRIPT);
      setStatusNote('Loaded complete FireScript Showcase script.');
      return;
    }

    const ta = textareaRef.current;
    if (!ta) {
      const next = draft ? `${draft}\n${snippet}` : snippet;
      setDraft(next);
      flushEvalNow(next);
      setStatusNote(hint);
      return;
    }

    const start = ta.selectionStart ?? draft.length;
    const end = ta.selectionEnd ?? draft.length;
    const before = draft.slice(0, start);
    const after = draft.slice(end);
    const needsNewlineBefore = before.length > 0 && !before.endsWith('\n') && !before.endsWith(' ');
    const prefix = needsNewlineBefore ? '\n  ' : '';
    const inserted = `${prefix}${snippet}`;
    const next = `${before}${inserted}${after}`;

    setDraft(next);
    flushEvalNow(next);
    setStatusNote(hint);

    requestAnimationFrame(() => {
      ta.focus();
      const pos = before.length + inserted.length;
      ta.setSelectionRange(pos, pos);
      setCursorPos(pos);
    });
  };

  const handleSave = () => {
    updateObjectScript(selectedObj.id, draft);
    const res = flushEvalNow(draft);
    const curErrs = res.diagnostics.filter((d) => d.severity === 'error');
    setStatusNote(
      curErrs.length === 0
        ? 'Saved & compiled cleanly.'
        : `Saved with ${curErrs.length} syntax error(s).`
    );
  };

  const handleRunCheck = () => {
    updateObjectScript(selectedObj.id, draft);
    const res = flushEvalNow(draft);
    const curErrs = res.diagnostics.filter((d) => d.severity === 'error');
    const curWarns = res.diagnostics.filter((d) => d.severity === 'warning');
    if (curErrs.length === 0) {
      addLog('info', selectedObj.name, 'FireScript validated with 0 errors.');
      setStatusNote(
        curWarns.length > 0
          ? `Valid with ${curWarns.length} warning(s).`
          : 'Script validated cleanly (0 errors).'
      );
    } else {
      addLog(
        'error',
        selectedObj.name,
        `Line ${curErrs[0].line}: ${curErrs[0].message}`
      );
      setStatusNote(`Error on line ${curErrs[0].line}: ${curErrs[0].message}`);
    }
  };

  const handleReset = () => {
    const def = generateDefaultScriptForType(selectedObj.type, selectedObj.name);
    setDraft(def);
    updateObjectScript(selectedObj.id, def);
    flushEvalNow(def);
    setStatusNote('Reset to default FireScript template.');
  };

  const handleGenerateAI = async () => {
    setIsGenerating(true);
    setStatusNote(null);
    const attachedTarget = selectedObj.attachedTo
      ? activeScene.objects.find((o) => o.id === selectedObj.attachedTo)?.name
      : undefined;

    if (!aiPrompt.trim() && selectedObj.type !== 'button_custom') {
      const tpl = buildControllerTemplate(
        selectedObj.type,
        selectedObj.name,
        attachedTarget
      );
      setDraft(tpl);
      updateObjectScript(selectedObj.id, tpl);
      flushEvalNow(tpl);
      setStatusNote(`Generated ${selectedObj.name} FireScript template.`);
      setIsGenerating(false);
      return;
    }

    const result = await generateFireScriptWithAI({
      prompt:
        aiPrompt.trim() ||
        `Generate FireScript gameplay logic for ${selectedObj.name} (${selectedObj.type})`,
      objectName: selectedObj.name,
      objectType: selectedObj.type,
      attachedTarget,
      existingScript: draft,
    });

    setDraft(result.script);
    updateObjectScript(selectedObj.id, result.script);
    flushEvalNow(result.script);
    setStatusNote(
      result.source === 'gemini'
        ? 'Generated via Gemini AI.'
        : result.error || 'Loaded smart FireScript template.'
    );
    setIsGenerating(false);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Quick Object & HUD Button FireScript Switcher */}
      <div className="px-2.5 py-1.5 border-b border-[#1E2536] bg-[#0B0E17] flex items-center gap-1 overflow-x-auto">
        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 shrink-0 mr-1">
          Script:
        </span>
        {scriptTargets.map((obj) => {
          const isCurrent = obj.id === selectedObj.id;
          const isHudBtn =
            obj.type === 'button_fire' ||
            obj.type === 'button_scope' ||
            obj.type === 'button_run' ||
            obj.type === 'button_jump' ||
            obj.type === 'button_skill' ||
            obj.type === 'joystick';
          return (
            <button
              key={obj.id}
              type="button"
              onClick={() => selectObject(obj.id)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 transition-colors border ${
                isCurrent
                  ? 'bg-orange-500/20 border-orange-500/60 text-orange-200'
                  : isHudBtn
                  ? 'bg-[#141A29] border-[#26314A] text-cyan-300 hover:text-white'
                  : 'bg-[#141824] border-[#1F273B] text-slate-300 hover:text-white'
              }`}
              title={`View/Edit FireScript for ${obj.name}`}
            >
              {obj.name}
            </button>
          );
        })}
      </div>

      {/* Script Language Selection Strip (C++, C#, C, FireScript, FA 3-Section Split) */}
      <div className="px-2.5 py-1.5 border-b border-[#1E2536] bg-[#0D111B] flex items-center justify-between gap-1.5 flex-wrap">
        <div className="flex items-center gap-1 overflow-x-auto">
          <span className="text-[9px] font-bold uppercase tracking-wider text-purple-300 shrink-0 mr-1">
            Lang:
          </span>
          {SCRIPT_LANGUAGE_OPTIONS.map((opt) => {
            const active = activeScriptLang === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setObjectScriptLanguage(selectedObj.id, opt.id);
                  if (opt.id === 'fa') {
                    const split = splitFaContentIntoSections(draft, selectedObj.name);
                    const combined = combineFaSections(split);
                    setDraft(combined);
                    updateObjectScript(selectedObj.id, combined);
                    setStatusNote('FA (3-Section Split View) active: Top FSH · Middle FSC · Bottom FS');
                  } else if (!draft.trim() || /\(\s*FSH\s*\)/i.test(draft)) {
                    const tpl = createStarterScriptForLanguageChoice(opt.id, selectedObj.name);
                    setDraft(tpl);
                    updateObjectScript(selectedObj.id, tpl);
                    setStatusNote(`Loaded ${opt.label} (${opt.extension}) single editor template.`);
                  }
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 border transition-colors ${
                  active
                    ? opt.isSplitThreeSection
                      ? 'bg-purple-600/30 border-purple-400 text-purple-100'
                      : 'bg-blue-600/30 border-blue-400 text-blue-100'
                    : 'bg-[#141926] border-[#232C42] text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setScriptLanguagePickerOpen(true)}
          className="px-2 py-0.5 rounded bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/45 text-purple-200 text-[10px] font-semibold flex items-center gap-1 shrink-0"
          title="Open Script Language Selection Popup (C++, C#, C, FireScript, FA)"
        >
          <Code2 className="w-3 h-3" />
          <span>Choose Language</span>
        </button>
      </div>

      {/* Action Toolbar */}
      <div className="px-3 py-2 border-b border-[#1E2536] flex items-center justify-between gap-1.5 flex-wrap">
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={handleSave}
            className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold flex items-center gap-1"
          >
            <Save className="w-3 h-3" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={handleRunCheck}
            className="px-2 py-1 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 text-[11px] font-medium flex items-center gap-1"
          >
            <Play className="w-3 h-3" />
            <span>Validate</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-2 py-1 rounded bg-[#1A202E] hover:bg-[#232B3D] text-slate-300 text-[11px] flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => updateEngineSettings({ codeAssistEnabled: !codeAssistEnabled })}
            title="Toggle Smart Code Assist"
            className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 ${
              codeAssistEnabled
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                : 'bg-[#171C28] border-[#262F44] text-slate-400'
            }`}
          >
            <Lightbulb className="w-3 h-3" />
            <span>Assist</span>
          </button>

          <button
            type="button"
            onClick={() => setGuidelineOpen(true)}
            title="Open FireScript Code Guideline"
            className="px-2 py-1 rounded border bg-[#171C28] border-[#262F44] text-slate-200 hover:text-white text-[11px] font-medium flex items-center gap-1"
          >
            <BookOpen className="w-3 h-3 text-blue-400" />
            <span>Guide</span>
          </button>

          <button
            type="button"
            onClick={toggleConsole}
            className={`px-2 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
              consoleOpen
                ? 'bg-cyan-600/20 border-cyan-500/50 text-cyan-300'
                : 'bg-[#171C28] border-[#262F44] text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle live FireScript execution console without restarting"
          >
            <Terminal className="w-3 h-3" />
            <span>{consoleOpen ? 'ON' : 'OFF'}</span>
            {consoleEntries.length > 0 && (
              <span className="px-1 rounded bg-black/40 text-[10px] tabular-nums">
                {consoleEntries.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Categorized Command Palette + Visual-to-Code Helper */}
      <div className="border-b border-[#1E2536] bg-[#0F131C]">
        <div className="px-3 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPaletteOpen((v) => !v)}
              className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200"
            >
              {paletteOpen ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronUp className="w-3 h-3" />
              )}
              <span>Palette</span>
            </button>

            <button
              type="button"
              onClick={() => setVisualHelperOpen((v) => !v)}
              className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${
                visualHelperOpen ? 'text-purple-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wand2 className="w-3 h-3" />
              <span>Visual-to-Code</span>
            </button>
          </div>
          <span className="text-[10px] text-slate-500">Click to insert</span>
        </div>

        {visualHelperOpen && (
          <div className="px-2.5 pb-2 pt-1 border-t border-[#1B2234] space-y-1.5 bg-[#0C101A]">
            <div className="text-[10px] text-purple-300 font-medium">
              Tap an action card to insert tested FireScript blocks:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
              {VISUAL_CODE_HELPER_CARDS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => insertSnippet(card.code, `Inserted ${card.title}`)}
                  className="text-left p-2 rounded-lg bg-[#141A29] hover:bg-[#1C2438] border border-[#26314A] hover:border-purple-500/40 transition-colors"
                >
                  <div className="text-[11px] font-semibold text-white">
                    {card.title}
                  </div>
                  <div className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                    {card.category} · {card.summary}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {paletteOpen && (
          <div className="px-2.5 pb-2 space-y-1.5">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(Object.keys(PALETTE_ITEMS) as PaletteCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium shrink-0 transition-colors ${
                    activeCategory === cat
                      ? 'bg-blue-600/25 text-blue-300 border border-blue-500/40'
                      : 'bg-[#161B28] text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
              {PALETTE_ITEMS[activeCategory].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  title={item.hint}
                  onClick={() => insertSnippet(item.snippet, item.hint)}
                  className="px-2 py-0.5 rounded bg-[#171E2E] hover:bg-[#222B41] border border-[#27314A] text-[10px] font-mono-code text-slate-200 transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* AI FireScript Generator Strip */}
      <div className="px-3 py-2 border-b border-[#1E2536] bg-[#0D1017] space-y-1.5">
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder={`Describe ${selectedObj.name} behavior for AI...`}
            className="flex-1 bg-[#141925] border border-[#242C3F] rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-purple-500"
          />
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateAI}
            className="px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isGenerating ? 'Gen...' : 'AI Script'}</span>
          </button>
        </div>
        {statusNote && <div className="text-[11px] text-blue-300">{statusNote}</div>}
      </div>

      {/* Smart Code Assist Contextual Strip */}
      {codeAssistEnabled && (
        <div className="px-3 py-1.5 border-b border-[#1E2536] bg-[#111726] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold text-amber-300 flex items-center gap-1">
              <Lightbulb className="w-3 h-3" />
              <span>Smart Assist · {assist.contextTitle}</span>
            </span>
          </div>
          <p className="text-[10px] text-slate-400 leading-snug">{assist.explanation}</p>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {assist.suggestions.map((s) => (
              <button
                key={s.label}
                type="button"
                title={s.note}
                onClick={() => insertSnippet(s.insert, s.note)}
                className="px-2 py-0.5 rounded bg-[#1A2236] hover:bg-[#232F4A] border border-amber-500/30 text-[10px] font-mono-code text-amber-200 transition-colors"
              >
                + {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Code Editor View: 3-Section Split View for FA (Top: FSH, Middle: FSC, Bottom: FS) vs Single Clean Editor for C++ / C# / C / FireScript */}
      {activeScriptLang === 'fa' ? (
        (() => {
          const faSections = splitFaContentIntoSections(draft, selectedObj.name);
          const updateFaPart = (part: 'fsh' | 'fsc' | 'fs', nextVal: string) => {
            const nextSections = { ...faSections, [part]: nextVal };
            const combined = combineFaSections(nextSections);
            setDraft(combined);
            setEvalDraft(nextSections.fs);
            updateObjectScript(selectedObj.id, combined);
          };
          return (
            <div className={`flex-1 min-h-[260px] flex flex-col ${editorBgClass} overflow-y-auto divide-y divide-[#1E263A] font-mono-code text-xs`}>
              {/* 1. Top Section: FSH (Layout / Structure) */}
              <div className="flex flex-col min-h-[95px] flex-1">
                <div className="px-3 py-1 bg-orange-500/15 border-b border-orange-500/30 flex items-center justify-between text-[10px]">
                  <span className="font-bold text-orange-300 flex items-center gap-1.5">
                    <SplitSquareVertical className="w-3 h-3" />
                    <span>1. TOP SECTION — FSH (Layout &amp; Structure)</span>
                  </span>
                  <span className="text-orange-200/80 font-mono">(FSH) ... (/FSH)</span>
                </div>
                <textarea
                  value={faSections.fsh}
                  spellCheck={false}
                  onChange={(e) => updateFaPart('fsh', e.target.value)}
                  placeholder="(page) (box Hero) (h2) Title (/h2) button Action button / button (/box) (/page)"
                  className="flex-1 w-full p-2.5 bg-transparent text-orange-100 leading-5 outline-none resize-none whitespace-pre overflow-auto"
                />
              </div>

              {/* 2. Middle Section: FSC (Colors / Styling / Design) */}
              <div className="flex flex-col min-h-[95px] flex-1">
                <div className="px-3 py-1 bg-cyan-500/15 border-b border-cyan-500/30 flex items-center justify-between text-[10px]">
                  <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                    <SplitSquareVertical className="w-3 h-3" />
                    <span>2. MIDDLE SECTION — FSC (Colors, Styling &amp; Design using = and ,)</span>
                  </span>
                  <span className="text-cyan-200/80 font-mono">(FSC) ... (/FSC)</span>
                </div>
                <textarea
                  value={faSections.fsc}
                  spellCheck={false}
                  onChange={(e) => updateFaPart('fsc', e.target.value)}
                  placeholder="button { bg = #2563eb, color = #ffffff, border - radius = 10px }"
                  className="flex-1 w-full p-2.5 bg-transparent text-cyan-100 leading-5 outline-none resize-none whitespace-pre overflow-auto"
                />
              </div>

              {/* 3. Bottom Section: FS (Logic / Script) */}
              <div className="flex flex-col min-h-[105px] flex-1">
                <div className="px-3 py-1 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between text-[10px]">
                  <span className="font-bold text-amber-300 flex items-center gap-1.5">
                    <SplitSquareVertical className="w-3 h-3" />
                    <span>3. BOTTOM SECTION — FS (Logic &amp; FireScript)</span>
                  </span>
                  <span className="text-amber-200/80 font-mono">(FS) ... (/FS)</span>
                </div>
                <textarea
                  ref={textareaRef}
                  value={faSections.fs}
                  spellCheck={false}
                  onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? 0)}
                  onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? 0)}
                  onChange={(e) => updateFaPart('fs', e.target.value)}
                  placeholder='On start :\n  speed = 6p\n;\nOn click :\n  Show on screen = "FA Running!"\n;'
                  className="flex-1 w-full p-2.5 bg-transparent text-amber-100 leading-5 outline-none resize-none whitespace-pre overflow-auto"
                />
              </div>
            </div>
          );
        })()
      ) : (
        <div className={`relative flex-1 min-h-[140px] flex ${editorBgClass} overflow-hidden font-mono-code text-xs`}>
          <div className="w-9 py-2.5 bg-[#0E1118] border-r border-[#1D2332] text-right pr-2 text-slate-500 select-none overflow-hidden tabular-nums leading-5">
            {lines.map((_, idx) => {
              const lineNum = idx + 1;
              const hasErr = activeScriptLang === 'firescript' && errors.some((e) => e.line === lineNum);
              const hasWarn =
                activeScriptLang === 'firescript' && !hasErr && warnings.some((w) => w.line === lineNum);
              return (
                <div
                  key={lineNum}
                  className={
                    hasErr
                      ? 'text-rose-400 font-bold bg-rose-500/15'
                      : hasWarn
                      ? 'text-amber-300 bg-amber-500/10'
                      : ''
                  }
                >
                  {lineNum}
                </div>
              );
            })}
          </div>

          <textarea
            ref={textareaRef}
            value={draft}
            spellCheck={false}
            onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? 0)}
            onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? 0)}
            onChange={(e) => {
              const val = e.target.value;
              const targetId = selectedObj.id;
              setCursorPos(e.target.selectionStart ?? val.length);
              setDraft(val);
              if (evalDebounceRef.current) {
                clearTimeout(evalDebounceRef.current);
              }
              evalDebounceRef.current = window.setTimeout(() => {
                evalDebounceRef.current = null;
                setEvalDraft(val);
                updateObjectScript(targetId, val);
                if (activeScriptLang === 'firescript') {
                  const res = compileFireScript(val);
                  setObjectDiagnostics(targetId, res.diagnostics);
                }
              }, 150);
            }}
            className="flex-1 h-full p-2.5 bg-transparent text-slate-100 leading-5 outline-none resize-none whitespace-pre overflow-auto gpu-scroll"
          />
        </div>
      )}

      {/* Toggleable 4-Tab FireScript Execution Console */}
      {consoleOpen && (
        <div className="border-t border-[#232C42] bg-[#080A0F] flex flex-col max-h-56">
          <div className="px-2.5 py-1.5 bg-[#0F131D] border-b border-[#1D2436] flex items-center justify-between gap-2 text-[10px]">
            <div className="flex items-center gap-1 overflow-x-auto">
              {(
                [
                  { id: 'log', label: `Log (${consoleEntries.length})` },
                  { id: 'vars', label: `Live Vars (${liveVariables.length})` },
                  { id: 'loops', label: `Loops (${liveLoops.length})` },
                  {
                    id: 'errors',
                    label: `Errors (${
                      errors.length +
                      consoleEntries.filter((e) => e.tag === 'ERROR' || e.tag === 'WARN').length
                    })`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setConsoleTab(tab.id)}
                  className={`px-2 py-0.5 rounded font-medium shrink-0 tabular-nums transition-colors ${
                    consoleTab === tab.id
                      ? 'bg-cyan-600/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {consoleTab === 'log' && (
                <button
                  type="button"
                  onClick={() => setAutoScroll(!autoScroll)}
                  className={`px-1.5 py-0.5 rounded border ${
                    autoScroll
                      ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                      : 'border-[#27314A] text-slate-400'
                  }`}
                >
                  Auto
                </button>
              )}
              <button
                type="button"
                onClick={clearConsoleEntries}
                className="p-1 rounded hover:bg-[#1B2233] text-slate-400 hover:text-white"
                title="Clear Console"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div
            ref={consoleScrollRef}
            className="flex-1 overflow-y-auto gpu-scroll px-2.5 py-1.5 space-y-1 font-mono-code text-[11px]"
          >
            {consoleTab === 'log' &&
              (consoleEntries.length === 0 ? (
                <div className="text-slate-500 py-2">
                  Press Play to stream live FireScript execution events, API calls, scene shifts, loops, and timers.
                </div>
              ) : (
                consoleEntries.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-1.5 leading-snug">
                    <span className="text-slate-600 text-[10px] shrink-0 tabular-nums">
                      {entry.timestamp}
                    </span>
                    <span
                      className={`px-1 rounded border text-[9px] font-semibold shrink-0 ${badgeColorForTag(
                        entry.tag
                      )}`}
                    >
                      [{entry.tag}]
                    </span>
                    <span className="text-slate-400 shrink-0">{entry.source}:</span>
                    <span className="text-slate-200 break-words">{entry.message}</span>
                  </div>
                ))
              ))}

            {consoleTab === 'vars' &&
              (liveVariables.length === 0 ? (
                <div className="text-slate-500 py-2">
                  No active runtime variables yet. Press Play to inspect live FireScript state.
                </div>
              ) : (
                <div className="space-y-1">
                  {liveVariables.map((v, idx) => (
                    <div
                      key={`${v.source}_${v.key}_${idx}`}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#101522] border border-[#1E263A]"
                    >
                      <div className="min-w-0 truncate">
                        <span className="text-cyan-300 font-semibold">{v.key}</span>
                        <span className="text-slate-500 text-[10px] ml-1.5">
                          · {v.source} · {v.scope}
                        </span>
                      </div>
                      <span className="text-emerald-300 shrink-0 tabular-nums">{v.value}</span>
                    </div>
                  ))}
                </div>
              ))}

            {consoleTab === 'loops' &&
              (liveLoops.length === 0 ? (
                <div className="text-slate-500 py-2">
                  No active loops running. Add loop = forever or loop = 1.1 = 5s.stop and press Play.
                </div>
              ) : (
                <div className="space-y-1">
                  {liveLoops.map((lp) => (
                    <div
                      key={lp.id}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#101522] border border-[#1E263A] tabular-nums"
                    >
                      <div className="min-w-0 truncate">
                        <span className={lp.active ? 'text-emerald-300' : 'text-slate-400'}>
                          {lp.source} ({lp.blockEvent})
                        </span>
                        <span className="text-slate-500 text-[10px] ml-1.5">
                          · {lp.mode}
                        </span>
                      </div>
                      <div className="text-slate-300 shrink-0 text-[10px]">
                        val {lp.counter.toFixed(1)} · iter {lp.iterations} · {lp.elapsedSeconds.toFixed(1)}s
                        {lp.stopAfterSeconds ? ` / ${lp.stopAfterSeconds}s` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              ))}

            {consoleTab === 'errors' && (
              <div className="space-y-1">
                {errors.map((err, i) => (
                  <div
                    key={`ce_${i}`}
                    className="px-2 py-1 rounded bg-rose-500/10 border border-rose-500/30 text-rose-300"
                  >
                    Syntax Line {err.line}: {err.message}
                  </div>
                ))}
                {warnings.map((w, i) => (
                  <div
                    key={`cw_${i}`}
                    className="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-200"
                  >
                    Warning Line {w.line}: {w.message}
                  </div>
                ))}
                {consoleEntries
                  .filter((e) => e.tag === 'ERROR' || e.tag === 'WARN')
                  .map((entry) => (
                    <div
                      key={entry.id}
                      className="px-2 py-1 rounded bg-[#15121B] border border-rose-500/25 text-rose-200"
                    >
                      [{entry.timestamp}] {entry.source}: {entry.message}
                    </div>
                  ))}
                {errors.length === 0 &&
                  warnings.length === 0 &&
                  consoleEntries.filter((e) => e.tag === 'ERROR' || e.tag === 'WARN').length ===
                    0 && (
                    <div className="text-emerald-400 py-2">
                      No syntax or runtime errors recorded.
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Diagnostics Footer */}
      <div className="border-t border-[#1E2536] bg-[#10131C] px-3 py-2 max-h-28 overflow-y-auto">
        {errors.length === 0 && warnings.length === 0 ? (
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              FireScript syntax valid · {compiled.ast.blocks.length} block(s)
              {compiled.ast.customAst?.statements?.length
                ? ` · ${compiled.ast.customAst.statements.length} custom stmt(s)`
                : ''}
            </span>
          </div>
        ) : (
          <div className="space-y-1">
            {errors.map((err, i) => (
              <div key={`err_${i}`} className="flex items-start gap-1.5 text-[11px] text-rose-400">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Line {err.line}: {err.message}
                </span>
              </div>
            ))}
            {warnings.map((warn, i) => (
              <div key={`warn_${i}`} className="flex items-start gap-1.5 text-[11px] text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Line {warn.line}: {warn.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const FireScriptEditor = React.memo(FireScriptEditorBase);

