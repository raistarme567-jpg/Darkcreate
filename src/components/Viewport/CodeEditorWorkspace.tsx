import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Code2,
  Eraser,
  Eye,
  FileCode,
  FilePlus,
  FolderOpen,
  Layout,
  Pencil,
  Play,
  Search,
  Sparkles,
  SplitSquareVertical,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  combineFaSections,
  createDefaultCodeEditorFiles,
  createFirebaseCodeEditorFiles,
  createStarterContentForFile,
  detectLanguageFromFilename,
  executeCodeFileSafely,
  FIRESCRIPT_CODE_HELPER_GUIDE,
  parseAndExecuteFaFile,
  parseFscToCss,
  parseFshToHtml,
  splitFaContentIntoSections,
  validateStrictFireScriptFile,
} from '../../services/AppQuizCodeAndFsService';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

type MobileWorkspaceTab = 'split' | 'editor' | 'preview' | 'files' | 'terminal';

export const CodeEditorWorkspace: React.FC = () => {
  // Subscribe directly to project.scenes and project.activeSceneId so Workspace 1 / 2 / 3 switches work reliably
  const scenes = useSceneStore((s) => s.project.scenes);
  const activeSceneId = useSceneStore((s) => s.project.activeSceneId);
  const projectName = useSceneStore((s) => s.project.name);
  const setActiveScene = useSceneStore((s) => s.setActiveScene);

  const addCodeEditorFile = useSceneStore((s) => s.addCodeEditorFile);
  const updateCodeEditorFile = useSceneStore((s) => s.updateCodeEditorFile);
  const renameCodeEditorFile = useSceneStore((s) => s.renameCodeEditorFile);
  const deleteCodeEditorFile = useSceneStore((s) => s.deleteCodeEditorFile);
  const setActiveCodeEditorFile = useSceneStore((s) => s.setActiveCodeEditorFile);
  const showToast = useRuntimeStore((s) => s.showToast);
  const setScriptLanguagePickerOpen = useRuntimeStore((s) => s.setScriptLanguagePickerOpen);

  const activeScene = useMemo(
    () => scenes.find((sc) => sc.id === activeSceneId) || scenes[0],
    [scenes, activeSceneId]
  );

  // Ensure the active code_editor workspace always has persisted codeFiles in store
  useEffect(() => {
    if (
      activeScene &&
      activeScene.type === 'code_editor' &&
      (!activeScene.codeFiles || activeScene.codeFiles.length === 0)
    ) {
      setActiveScene(activeScene.id);
    }
  }, [activeScene, setActiveScene]);

  const fallbackFiles = useMemo(
    () => createDefaultCodeEditorFiles(projectName),
    [projectName]
  );

  const files =
    activeScene?.codeFiles && activeScene.codeFiles.length > 0
      ? activeScene.codeFiles
      : fallbackFiles;

  const activeFile =
    files.find((f) => f.id === activeScene?.activeCodeFileId) || files[0];

  const [newFileName, setNewFileName] = useState('');
  const [showNewFileInput, setShowNewFileInput] = useState(false);
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [showPreviewPanel, setShowPreviewPanel] = useState(true);

  // Mobile-only (< 640px) tab state; on >= 640px (sm: / computer size) it always uses the original side-by-side 3-column layout
  const [mobileTab, setMobileTab] = useState<MobileWorkspaceTab>('split');

  const [showCodeHelperModal, setShowCodeHelperModal] = useState(false);
  const [helperLanguageFilter, setHelperLanguageFilter] = useState<
    'all' | 'fa' | 'fs' | 'fsh' | 'fsc'
  >('all');
  const [helperSearch, setHelperSearch] = useState('');
  const [activeHelperCategoryId, setActiveHelperCategoryId] = useState<string>(
    FIRESCRIPT_CODE_HELPER_GUIDE[0]?.id || 'fa_unified_single_file'
  );
  const [terminalLogs, setTerminalLogs] = useState<string[]>([
    '[Dark Create Multi-Language Engine] Ready (.fa, .fs, .fsh, .fsc, .py, .html, .css, .js, .cpp)',
  ]);

  const isCodeEmpty = !activeFile || !activeFile.content || activeFile.content.trim().length === 0;

  // Live validation for .fa, .fs, .fsh, and .fsc files (only when non-empty)
  const faLiveValidation = useMemo(() => {
    if (!activeFile || isCodeEmpty || !activeFile.name.toLowerCase().endsWith('.fa')) return null;
    return parseAndExecuteFaFile(activeFile.content, activeFile.name);
  }, [activeFile, isCodeEmpty]);

  const fsLiveValidation = useMemo(() => {
    if (!activeFile || isCodeEmpty || !activeFile.name.toLowerCase().endsWith('.fs')) return null;
    return validateStrictFireScriptFile(activeFile.content);
  }, [activeFile, isCodeEmpty]);

  const fshLiveValidation = useMemo(() => {
    if (!activeFile || isCodeEmpty || !activeFile.name.toLowerCase().endsWith('.fsh')) return null;
    return parseFshToHtml(activeFile.content);
  }, [activeFile, isCodeEmpty]);

  const fscLiveValidation = useMemo(() => {
    if (!activeFile || isCodeEmpty || !activeFile.name.toLowerCase().endsWith('.fsc')) return null;
    return parseFscToCss(activeFile.content);
  }, [activeFile, isCodeEmpty]);

  // Execute active file safely in real time
  const executionResult = useMemo(() => {
    if (!activeFile) return null;
    return executeCodeFileSafely(activeFile, files);
  }, [activeFile, files]);

  // Consolidated error list across all languages (.fa, .fs, .fsh, .fsc, .py, .js, .html, .css, .cpp)
  const activeIssues = useMemo((): { line: number; message: string }[] => {
    if (isCodeEmpty) return [];
    if (faLiveValidation && !faLiveValidation.valid) return faLiveValidation.issues;
    if (fsLiveValidation && !fsLiveValidation.valid) return fsLiveValidation.issues;
    if (fshLiveValidation && !fshLiveValidation.valid) return fshLiveValidation.issues;
    if (fscLiveValidation && !fscLiveValidation.valid) return fscLiveValidation.issues;
    if (executionResult && !executionResult.ok && executionResult.errorMessages) {
      return executionResult.errorMessages;
    }
    return [];
  }, [
    isCodeEmpty,
    faLiveValidation,
    fsLiveValidation,
    fshLiveValidation,
    fscLiveValidation,
    executionResult,
  ]);

  const filteredHelperCategories = useMemo(() => {
    const q = helperSearch.trim().toLowerCase();
    return FIRESCRIPT_CODE_HELPER_GUIDE.filter((cat) => {
      if (helperLanguageFilter !== 'all' && cat.languageTab !== helperLanguageFilter) return false;
      if (!q) return true;
      return (
        cat.title.toLowerCase().includes(q) ||
        cat.category.toLowerCase().includes(q) ||
        cat.simpleExplanation.toLowerCase().includes(q) ||
        cat.exampleCode.toLowerCase().includes(q) ||
        cat.bulletTips.some((r) => r.toLowerCase().includes(q))
      );
    });
  }, [helperSearch, helperLanguageFilter]);

  const selectedHelperCategory =
    filteredHelperCategories.find((c) => c.id === activeHelperCategoryId) ||
    filteredHelperCategories[0] ||
    FIRESCRIPT_CODE_HELPER_GUIDE[0];

  const handleRunActiveFile = () => {
    if (!activeFile) return;
    const res = executeCodeFileSafely(activeFile, files);
    const stamp = new Date().toLocaleTimeString();
    setTerminalLogs((prev) => [
      ...prev.slice(-40),
      `--- [${stamp}] Run ${activeFile.name} (${res.language}) ---`,
      ...res.terminalLines,
    ]);
    if (res.isEmpty) {
      showToast('Please write your code before running.');
    } else if (!res.ok) {
      showToast(`Error in ${activeFile.name} — check the error message in Preview or Terminal.`);
    } else {
      showToast(`Executed ${activeFile.name} (${res.language}) cleanly.`);
    }
  };

  const handleClearActiveFile = () => {
    if (!activeFile) return;
    updateCodeEditorFile(activeFile.id, '');
    showToast(`Cleared ${activeFile.name}. Write your code to see Live Preview.`);
  };

  const handleCreateFile = (presetExt?: string) => {
    const nameToCreate = presetExt
      ? `module_${files.length + 1}${presetExt}`
      : newFileName.trim();
    if (!nameToCreate) return;
    addCodeEditorFile(nameToCreate);
    setNewFileName('');
    setShowNewFileInput(false);
    showToast(`Created file "${nameToCreate}"`);
  };

  const handleLoadUnifiedFaTemplate = () => {
    const faFileName = 'unified_app.fa';
    const content = createStarterContentForFile(faFileName, projectName);
    const existing = files.find((f) => f.name.toLowerCase() === faFileName);
    if (existing) {
      updateCodeEditorFile(existing.id, content);
      setActiveCodeEditorFile(existing.id);
    } else {
      addCodeEditorFile(faFileName, content);
    }
    showToast('Loaded Unified .fa Template: (FSC) Top + (FSH) Middle + (FS) Bottom!');
  };

  const handleLoadFirebaseTemplate = () => {
    const fbFiles = createFirebaseCodeEditorFiles(projectName);
    for (const tplFile of fbFiles) {
      const existing = files.find(
        (f) => f.name.toLowerCase() === tplFile.name.toLowerCase()
      );
      if (existing) {
        updateCodeEditorFile(existing.id, tplFile.content);
      } else {
        addCodeEditorFile(tplFile.name, tplFile.content);
      }
    }
    const targetFs = files.find(
      (f) =>
        f.name.toLowerCase() === 'firebase_unified.fa' ||
        f.name.toLowerCase() === 'firebase_logic.fs'
    );
    if (targetFs) {
      setActiveCodeEditorFile(targetFs.id);
    }
    showToast(
      'Loaded Firebase Template: firebase_unified.fa + firebase_logic.fs + firebase_app.fsh + firebase_style.fsc!'
    );
  };

  const handleInsertHelperExample = (
    snippet: string,
    langTab?: 'fa' | 'fs' | 'fsh' | 'fsc'
  ) => {
    const tab = langTab || selectedHelperCategory?.languageTab || 'fs';
    const targetExt =
      tab === 'fa' ? '.fa' : tab === 'fsc' ? '.fsc' : tab === 'fsh' ? '.fsh' : '.fs';

    const targetLabel =
      targetExt === '.fa'
        ? 'Unified FireScript (.fa)'
        : targetExt === '.fsc'
        ? 'FireScript CSS (.fsc)'
        : targetExt === '.fsh'
        ? 'FlameFire HTML (.fsh)'
        : 'FireScript (.fs)';

    if (!activeFile || !activeFile.name.toLowerCase().endsWith(targetExt)) {
      const matchingFile = files.find((f) => f.name.toLowerCase().endsWith(targetExt));
      if (matchingFile) {
        setActiveCodeEditorFile(matchingFile.id);
        const nextContent =
          targetExt === '.fa'
            ? snippet
            : matchingFile.content.trim()
            ? `${matchingFile.content.trim()}\n\n${snippet}`
            : snippet;
        updateCodeEditorFile(matchingFile.id, nextContent);
        showToast(`Inserted ${targetLabel} example into ${matchingFile.name}`);
        return;
      }
    }
    if (activeFile) {
      const nextContent =
        targetExt === '.fa'
          ? snippet
          : activeFile.content.trim()
          ? `${activeFile.content.trim()}\n\n${snippet}`
          : snippet;
      updateCodeEditorFile(activeFile.id, nextContent);
      showToast(`Inserted ${targetLabel} example into ${activeFile.name}`);
    }
  };

  const getBadgeStyle = (ext: string) => {
    switch (ext) {
      case '.fa':
        return 'bg-purple-500/20 text-purple-200 border-purple-500/45';
      case '.fs':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case '.fsh':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case '.fsc':
        return 'bg-pink-500/20 text-pink-300 border-pink-500/40';
      case '.html':
        return 'bg-orange-500/20 text-orange-300 border-orange-500/40';
      case '.css':
        return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40';
      case '.js':
      case '.javascript':
      case '.ts':
        return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40';
      case '.py':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case '.cpp':
      case '.c':
        return 'bg-purple-500/20 text-purple-300 border-purple-500/40';
      default:
        return 'bg-slate-700/40 text-slate-300 border-slate-600';
    }
  };

  // Live Preview Content renderer
  const renderLivePreviewBody = () => {
    // 1. EMPTY CODE STATE: Show ONLY "Please write your code" with zero extra clutter
    if (isCodeEmpty || executionResult?.isEmpty) {
      return (
        <div className="flex-1 min-h-[180px] flex flex-col items-center justify-center p-6 text-center select-none bg-[#090C14]">
          <div className="w-12 h-12 rounded-2xl bg-slate-800/70 border border-slate-700/70 flex items-center justify-center mb-3">
            <Code2 className="w-6 h-6 text-slate-400" />
          </div>
          <p className="text-base sm:text-lg font-bold text-slate-200 tracking-wide">
            Please write your code
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-xs">
            Start typing in{' '}
            <span className="text-slate-300 font-mono">{activeFile?.name || 'editor'}</span> to see
            the instant live preview here.
          </p>
        </div>
      );
    }

    // 2. ERROR STATE: Prominently show exact syntax/runtime error messages in the Preview
    if (activeIssues.length > 0 || (executionResult && !executionResult.ok)) {
      const errorList =
        activeIssues.length > 0
          ? activeIssues
          : executionResult?.errorMessages || [
              { line: 1, message: 'Syntax or runtime error in code.' },
            ];

      return (
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 bg-[#0B0E17] space-y-3">
          <div className="rounded-xl bg-rose-950/75 border-2 border-rose-500/70 p-3.5 text-xs text-rose-100 space-y-2.5 shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-rose-500/30 pb-2">
              <div className="flex items-center gap-2 font-bold text-rose-300 text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>Code Error Detected ({errorList.length})</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-rose-500/25 text-[10px] font-mono text-rose-200">
                {activeFile?.name}
              </span>
            </div>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {errorList.map((issue, idx) => (
                <div
                  key={`${issue.line}_${idx}`}
                  className="rounded-lg bg-black/45 border border-rose-500/40 px-3 py-2 font-mono text-[11px] leading-relaxed text-rose-200"
                >
                  <span className="inline-block px-1.5 py-0.5 rounded bg-rose-500/30 text-rose-100 font-bold mr-2">
                    Line {issue.line}
                  </span>
                  <span>{issue.message}</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-rose-300/90 pt-1">
              Fix the error above in the code editor and the live preview will update automatically.
            </p>
          </div>
        </div>
      );
    }

    // 3. VALID CODE LIVE PREVIEW BY LANGUAGE MODE
    if (!executionResult) return null;

    // 3A. Web (.html / .css / .js), Unified .fa ((FSC) + (FSH) + (FS)), or FSH/FSC (.fsh / .fsc) live sandboxed iframe
    if (
      (executionResult.previewMode === 'web' ||
        executionResult.previewMode === 'fsh' ||
        executionResult.previewMode === 'fa') &&
      executionResult.webHtmlDoc
    ) {
      return (
        <div className="flex-1 flex flex-col min-h-0 bg-[#0E1320]">
          <iframe
            title="Dark Create Live Code Preview"
            sandbox="allow-scripts"
            srcDoc={executionResult.webHtmlDoc}
            className="w-full flex-1 border-0 bg-[#090d16] min-h-[180px]"
          />
          {executionResult.previewMode === 'fa' && executionResult.faResult && (
            <div className="p-2.5 bg-[#0D111A] border-t border-purple-500/35 text-[11px] space-y-1.5 shrink-0">
              <div className="flex items-center justify-between text-purple-300 font-semibold">
                <span>Unified .fa Live Runtime (FSC + FSH + FS)</span>
                <span className="text-[10px] text-emerald-300">0 errors</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
                <div className="px-2 py-1 rounded bg-pink-500/15 border border-pink-500/30 text-pink-200">
                  Top (FSC): {executionResult.faResult.fscResult.ruleCount} style(s)
                </div>
                <div className="px-2 py-1 rounded bg-rose-500/15 border border-rose-500/30 text-rose-200">
                  Mid (FSH): {executionResult.faResult.fshResult.tagSummary.length} tag(s)
                </div>
                <div className="px-2 py-1 rounded bg-amber-500/15 border border-amber-500/30 text-amber-200">
                  Bot (FS): {Object.keys(executionResult.faResult.fsValidation.ansTable).length} var(s)
                </div>
              </div>
            </div>
          )}
          {executionResult.previewMode === 'fsh' && executionResult.fshResult && (
            <div className="p-2 bg-[#0D111A] border-t border-[#1F2738] text-[11px] space-y-1 shrink-0">
              <div className="flex items-center justify-between text-rose-300 font-semibold">
                <span>FSH + FSC Live DOM</span>
                <span className="text-[10px] text-emerald-300">
                  {executionResult.fscResult
                    ? `${executionResult.fscResult.ruleCount} .fsc style block(s)`
                    : '0 errors'}
                </span>
              </div>
              {executionResult.fshResult.tagSummary.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {executionResult.fshResult.tagSummary.slice(0, 8).map((tag, idx) => (
                    <span
                      key={`${tag}_${idx}`}
                      className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-200 text-[10px] font-mono"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    // 3B. Python 3 (.py) rich live execution preview
    if (executionResult.previewMode === 'python' && executionResult.pythonResult) {
      const py = executionResult.pythonResult;
      return (
        <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-[#0A0E17] text-xs">
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Python 3 Live Output</span>
              </span>
              <span className="text-[10px] font-mono text-emerald-300/80">
                {py.executionTimeMs}ms • 0 errors
              </span>
            </div>
            <div className="rounded-lg bg-[#05070B] border border-[#1E2638] p-2.5 font-mono text-xs space-y-1 text-emerald-200">
              {py.outputLines.length > 0 ? (
                py.outputLines.map((line, i) => (
                  <div key={i} className="leading-relaxed break-words">
                    {line || '\u00A0'}
                  </div>
                ))
              ) : (
                <div className="text-slate-400 italic">
                  Script executed with no print() output. Use print(...) to display values here.
                </div>
              )}
            </div>
          </div>

          {py.variables.length > 0 && (
            <div className="rounded-xl bg-[#111726] border border-[#232D42] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  Python Variables State ({py.variables.length})
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Live Memory</span>
              </div>
              <div className="space-y-1.5">
                {py.variables.map((v) => (
                  <div
                    key={v.name}
                    className="flex items-center justify-between gap-2 text-[11px] font-mono bg-[#0B0E17] px-2.5 py-1.5 rounded-lg border border-[#1E2638]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-amber-300 font-semibold truncate">{v.name}</span>
                      <span className="px-1.5 py-0.2 rounded bg-cyan-500/15 text-[9px] text-cyan-300">
                        {v.type}
                      </span>
                    </div>
                    <span className="text-emerald-300 truncate max-w-[180px]">{v.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {py.functions.length > 0 && (
            <div className="rounded-xl bg-[#111726] border border-[#232D42] p-3 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300 block">
                Defined Python Functions ({py.functions.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {py.functions.map((fn) => (
                  <span
                    key={fn}
                    className="px-2 py-1 rounded bg-purple-500/15 border border-purple-500/30 font-mono text-[11px] text-purple-200"
                  >
                    def {fn}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    // 3C. FireScript (.fs) live runtime preview
    if (executionResult.previewMode === 'firescript') {
      const screenDisplayEntries = fsLiveValidation
        ? Object.entries(fsLiveValidation.screenDisplays)
        : [];
      const ansTableEntries = fsLiveValidation
        ? Object.entries(fsLiveValidation.ansTable)
        : [];

      return (
        <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs bg-[#0A0E17]">
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>FireScript (.fs) Live Runtime</span>
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-emerald-500/20 text-emerald-300">
                VALID .FS
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              Page Selection:{' '}
              <code className="text-amber-300">page.getElementById</code> /{' '}
              <code className="text-amber-300">Name</code> • Content:{' '}
              <code className="text-emerald-300">.innerFSH</code> &amp;{' '}
              <code className="text-emerald-300">.textContent</code>
            </p>
          </div>

          {fsLiveValidation && fsLiveValidation.domPreviewElements.length > 0 && (
            <div className="rounded-xl bg-[#111726] border border-cyan-500/30 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  Live Page Elements (.innerFSH / .textContent)
                </span>
                <span className="text-[10px] text-slate-400">
                  {fsLiveValidation.domPreviewElements.length} element(s)
                </span>
              </div>
              <div className="space-y-2">
                {fsLiveValidation.domPreviewElements.map((el) => (
                  <div
                    key={el.name}
                    className="rounded-lg bg-[#0B0E17] border border-[#232D42] p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-amber-300 font-semibold">
                        #{el.name} &lt;{el.tag}&gt;
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-300">
                        {el.innerFSH ? '.innerFSH' : '.textContent'}
                      </span>
                    </div>
                    {el.innerFSH ? (
                      <div className="text-xs text-slate-100 font-mono pt-1">
                        {el.innerFSH}
                      </div>
                    ) : (
                      <div className="text-xs text-emerald-200 font-mono pt-1">
                        {el.textContent || el.text || el.innerValue}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {screenDisplayEntries.length > 0 && (
            <div className="rounded-xl bg-[#111726] border border-emerald-500/30 p-3 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">
                Screen Output (show in screen)
              </span>
              {screenDisplayEntries.map(([target, msg]) => (
                <div
                  key={target}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 font-semibold text-xs flex items-center justify-between"
                >
                  <span className="text-[10px] font-mono text-emerald-300/80">{target}:</span>
                  <span>{msg}</span>
                </div>
              ))}
            </div>
          )}

          {ansTableEntries.length > 0 && (
            <div className="rounded-xl bg-[#111726] border border-[#232D42] p-3 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                ans.table Values
              </span>
              <div className="space-y-1">
                {ansTableEntries.map(([k, entry]) => (
                  <div
                    key={k}
                    className="flex items-center justify-between text-[11px] font-mono bg-[#0B0E17] px-2.5 py-1 rounded border border-[#1E2638]"
                  >
                    <span className="text-amber-300">
                      {k} <span className="text-slate-500 text-[10px]">({entry.type})</span>
                    </span>
                    <span className="text-emerald-300">{entry.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {fsLiveValidation && (
            <div className="rounded-xl bg-[#111726] border border-[#232D42] p-3 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Execution Trace
              </span>
              <div className="space-y-1 font-mono text-[11px]">
                {fsLiveValidation.simulatedOutput.map((line, idx) => (
                  <div key={idx} className="text-emerald-300">
                    ✓ {line}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    // 3D. Console output preview (.cpp / other languages)
    return (
      <div className="flex-1 overflow-y-auto p-3 font-mono text-xs space-y-1.5 bg-[#0A0E17]">
        {executionResult.terminalLines.map((line, idx) => (
          <div
            key={idx}
            className={
              line.startsWith('$')
                ? 'text-cyan-300 font-semibold'
                : 'text-emerald-300'
            }
          >
            {line}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="w-full h-full bg-[#090C12] text-slate-100 flex flex-col overflow-hidden select-none">
      {/* Top Workspace Header Bar (Original style on computer size >= 640px, compact on mobile < 640px) */}
      <div className="shrink-0 bg-[#101521] border-b border-[#202738] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-br from-emerald-500/20 to-blue-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shrink-0">
            <Code2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-bold text-white truncate">
                Multi-Language Code Editor &amp; FireScript (.fa / .fs / .fsh / .fsc) Studio
              </span>
              {activeFile && (
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${getBadgeStyle(
                    activeFile.extension
                  )}`}
                >
                  {activeFile.language}
                </span>
              )}
              {!isCodeEmpty && activeIssues.length === 0 && (
                <span className="hidden md:inline-flex px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300 items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Valid Syntax</span>
                </span>
              )}
              {!isCodeEmpty && activeIssues.length > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/40 text-[10px] font-semibold text-rose-300 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{activeIssues.length} Error(s)</span>
                </span>
              )}
            </div>
            <p className="hidden sm:block text-[11px] text-slate-400 truncate">
              Supports <span className="text-purple-300 font-semibold">.fa (Unified FSC+FSH+FS)</span>,{' '}
              <span className="text-amber-300 font-semibold">.fs (FireScript)</span>,{' '}
              <span className="text-rose-300 font-semibold">.fsh (FSH)</span>,{' '}
              <span className="text-pink-300 font-semibold">.fsc (FSC = &amp; ,)</span>,{' '}
              <span className="text-emerald-300 font-semibold">.py (Python 3)</span>, .html, .css,
              .js, and .cpp
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setScriptLanguagePickerOpen(true)}
            title="Select Script Language (C++, C#, C, FireScript, or FA 3-Section Split)"
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/45 text-indigo-200 text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Code2 className="w-3.5 h-3.5 text-indigo-300" />
            <span className="hidden md:inline">+ Script Language (C++ / C# / C / FS / FA)</span>
            <span className="md:hidden">Language</span>
          </button>

          <button
            type="button"
            onClick={handleLoadUnifiedFaTemplate}
            title="Load Unified .fa Template (FSC + FSH + FS in One File)"
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/45 text-purple-200 text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <FileCode className="w-3.5 h-3.5 text-purple-300" />
            <span className="hidden md:inline">Unified .fa Template</span>
            <span className="md:hidden">.fa</span>
          </button>

          <button
            type="button"
            onClick={handleLoadFirebaseTemplate}
            title="Load Runnable Firebase Template (.fa + .fsh + .fsc + .fs)"
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/45 text-orange-200 text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-orange-300" />
            <span className="hidden md:inline">Firebase Template (.fa / .fs)</span>
            <span className="md:hidden">Firebase</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCodeHelperModal(true)}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Code Helper (.fa / .fs / .fsh / .fsc Guide)</span>
            <span className="md:hidden">Helper</span>
          </button>

          <button
            type="button"
            onClick={handleClearActiveFile}
            title="Clear Editor Code"
            className="px-2.5 py-1.5 rounded-xl bg-[#161C2B] hover:bg-[#1E263A] border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1"
          >
            <Eraser className="w-3.5 h-3.5 text-rose-400" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPreviewPanel((v) => !v)}
            className={`hidden sm:flex px-2.5 py-1.5 rounded-xl text-xs font-semibold border items-center gap-1.5 ${
              showPreviewPanel
                ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                : 'bg-[#161C2B] border-slate-700 text-slate-300'
            }`}
          >
            <Layout className="w-3.5 h-3.5" />
            <span>{showPreviewPanel ? 'Hide Live Preview' : 'Show Live Preview'}</span>
          </button>

          <button
            type="button"
            onClick={handleRunActiveFile}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5 shadow"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Code</span>
          </button>
        </div>
      </div>

      {/* MOBILE-ONLY (< 640px) Mode Switcher Bar — completely hidden on computer/tablet sizes (sm:hidden) */}
      <div className="sm:hidden shrink-0 bg-[#0D111A] border-b border-[#1E2638] px-2 py-1.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMobileTab('split')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
              mobileTab === 'split'
                ? 'bg-blue-600 text-white shadow'
                : 'bg-[#171E2E] text-slate-300'
            }`}
          >
            <SplitSquareVertical className="w-3.5 h-3.5" />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('editor')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
              mobileTab === 'editor'
                ? 'bg-blue-600 text-white shadow'
                : 'bg-[#171E2E] text-slate-300'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Code</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
              mobileTab === 'preview'
                ? 'bg-blue-600 text-white shadow'
                : 'bg-[#171E2E] text-slate-300'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview</span>
            {activeIssues.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                {activeIssues.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('files')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
              mobileTab === 'files'
                ? 'bg-blue-600 text-white shadow'
                : 'bg-[#171E2E] text-slate-300'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Files ({files.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('terminal')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
              mobileTab === 'terminal'
                ? 'bg-blue-600 text-white shadow'
                : 'bg-[#171E2E] text-slate-300'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Terminal</span>
          </button>
        </div>
      </div>

      {/* Main 3-Column Body: Side-by-side on Computer Size (sm:flex-row >= 640px), Tabbed/Split ONLY on Mobile (< 640px) */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* 1. Left Column: Files Explorer Panel (Always side-by-side on sm:flex, or when mobileTab === 'files' on < 640px) */}
        <div
          className={`${
            mobileTab === 'files' ? 'flex w-full' : 'hidden'
          } sm:flex sm:w-48 md:w-56 shrink-0 bg-[#0D111A] border-r border-[#1E2536] flex-col min-h-0`}
        >
          <div className="p-2.5 border-b border-[#1E2536] flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
              <span>Files ({files.length})</span>
            </span>
            <button
              type="button"
              onClick={() => setShowNewFileInput((v) => !v)}
              title="New File"
              className="p-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30"
            >
              <FilePlus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Language Preset Creators */}
          <div className="px-2.5 py-2 border-b border-[#1E2536] flex flex-wrap gap-1">
            {(
              ['.fa', '.fs', '.cpp', '.cs', '.c', '.fsh', '.fsc', '.py', '.html', '.css', '.js'] as const
            ).map((ext) => (
              <button
                key={ext}
                type="button"
                onClick={() => handleCreateFile(ext)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                  ext === '.fa'
                    ? 'bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border-purple-500/45 font-bold'
                    : 'bg-[#151B29] hover:bg-[#1E2638] text-slate-300 border-[#263044]'
                }`}
              >
                +{ext}
              </button>
            ))}
          </div>

          {showNewFileInput && (
            <div className="p-2 border-b border-[#1E2536] bg-[#111724] space-y-1.5">
              <input
                autoFocus
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateFile();
                  if (e.key === 'Escape') setShowNewFileInput(false);
                }}
                placeholder="e.g. script.py or style.fsc"
                className="w-full px-2 py-1 rounded bg-[#090C12] border border-blue-500/50 text-xs text-white outline-none"
              />
              <div className="flex justify-end gap-1">
                <button
                  type="button"
                  onClick={() => setShowNewFileInput(false)}
                  className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateFile()}
                  className="px-2 py-0.5 rounded bg-blue-600 text-[10px] font-semibold text-white"
                >
                  Create
                </button>
              </div>
            </div>
          )}

          {/* File Tree List */}
          <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
            {files.map((file) => {
              const active = file.id === activeFile?.id;
              const info = detectLanguageFromFilename(file.name);
              return (
                <div
                  key={file.id}
                  onClick={() => {
                    setActiveCodeEditorFile(file.id);
                    if (mobileTab === 'files') setMobileTab('split');
                  }}
                  className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg cursor-pointer text-xs transition ${
                    active
                      ? 'bg-blue-600/20 border border-blue-500/40 text-white font-semibold'
                      : 'text-slate-400 hover:bg-[#141A28] hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode className="w-3.5 h-3.5 shrink-0 text-blue-400" />
                    {renamingFileId === file.id ? (
                      <input
                        autoFocus
                        value={renameDraft}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onBlur={() => {
                          if (renameDraft.trim()) {
                            renameCodeEditorFile(file.id, renameDraft.trim());
                          }
                          setRenamingFileId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (renameDraft.trim()) {
                              renameCodeEditorFile(file.id, renameDraft.trim());
                            }
                            setRenamingFileId(null);
                          }
                        }}
                        className="w-28 bg-[#090C12] border border-blue-500 rounded px-1 py-0.5 text-xs text-white outline-none"
                      />
                    ) : (
                      <span className="truncate">{file.name}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`px-1.5 py-0.2 rounded text-[9px] font-mono border ${getBadgeStyle(
                        info.extension
                      )}`}
                    >
                      {info.extension.replace('.', '').toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenamingFileId(file.id);
                        setRenameDraft(file.name);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-slate-700 text-slate-400 hover:text-white"
                      title="Rename File"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    {files.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteCodeEditorFile(file.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-rose-500/20 text-rose-400"
                        title="Delete File"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center + Right Wrapper: flex-row on Computer Size (sm:flex-row >= 640px), flex-col ONLY on Mobile (< 640px) */}
        <div
          className={`${
            mobileTab === 'files' ? 'hidden sm:flex' : 'flex'
          } flex-1 flex-col sm:flex-row min-w-0 min-h-0 overflow-hidden`}
        >
          {/* 2. Center Column: Code Editor + Bottom Terminal */}
          <div
            className={`${
              mobileTab === 'preview'
                ? 'hidden sm:flex'
                : mobileTab === 'split'
                ? 'flex h-1/2 sm:h-full'
                : 'flex flex-1 sm:h-full'
            } sm:flex-1 flex-col min-w-0 min-h-0 overflow-hidden border-b sm:border-b-0 border-[#1E2536]`}
          >
            {/* Open File Tabs Strip */}
            <div
              className={`${
                mobileTab === 'terminal' ? 'hidden sm:flex' : 'flex'
              } h-9 shrink-0 bg-[#0D111A] border-b border-[#1E2536] px-2 items-center gap-1 overflow-x-auto no-scrollbar`}
            >
              {files.map((file) => {
                const active = file.id === activeFile?.id;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setActiveCodeEditorFile(file.id)}
                    className={`px-2.5 py-1 rounded-t-md text-xs flex items-center gap-1.5 border-t border-x shrink-0 transition ${
                      active
                        ? 'bg-[#131926] border-[#2A354B] text-white font-semibold'
                        : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <FileCode className="w-3 h-3 text-blue-400 shrink-0" />
                    <span>{file.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Main Code Editor: 3-Section Split View for FA (.fa) vs Single Clean Code Editor for C++ / C# / C / FireScript / others */}
            {activeFile && activeFile.name.toLowerCase().endsWith('.fa') ? (
              (() => {
                const faSections = splitFaContentIntoSections(
                  activeFile.content || '',
                  projectName
                );
                const updateFaPart = (part: 'fsh' | 'fsc' | 'fs', nextVal: string) => {
                  const nextSections = { ...faSections, [part]: nextVal };
                  updateCodeEditorFile(activeFile.id, combineFaSections(nextSections));
                };
                return (
                  <div
                    className={`${
                      mobileTab === 'terminal' ? 'hidden sm:flex' : 'flex'
                    } flex-1 min-h-0 bg-[#0B0E16] flex-col divide-y divide-[#1E263A] overflow-y-auto font-mono text-xs`}
                  >
                    {/* 1. Top Section: FSH (Layout & Structure) */}
                    <div className="flex flex-col min-h-[110px] flex-1">
                      <div className="px-3 py-1 bg-orange-500/15 border-b border-orange-500/30 flex items-center justify-between text-[10px]">
                        <span className="font-bold text-orange-300 flex items-center gap-1.5">
                          <SplitSquareVertical className="w-3 h-3" />
                          <span>1. TOP SECTION — FSH (Layout &amp; Structure)</span>
                        </span>
                        <span className="text-orange-200/80 font-mono">(FSH) ... (/FSH)</span>
                      </div>
                      <textarea
                        value={faSections.fsh}
                        onChange={(e) => updateFaPart('fsh', e.target.value)}
                        spellCheck={false}
                        placeholder="(page) (box heroBox) (h1) Title (/h1) button Play Now button / button (/box) (/page)"
                        className="flex-1 w-full bg-transparent p-2.5 text-orange-100 leading-5 outline-none resize-none overflow-y-auto"
                      />
                    </div>

                    {/* 2. Middle Section: FSC (Colors, Styling & Design) */}
                    <div className="flex flex-col min-h-[110px] flex-1">
                      <div className="px-3 py-1 bg-cyan-500/15 border-b border-cyan-500/30 flex items-center justify-between text-[10px]">
                        <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                          <SplitSquareVertical className="w-3 h-3" />
                          <span>2. MIDDLE SECTION — FSC (Colors, Styling &amp; Design using = and ,)</span>
                        </span>
                        <span className="text-cyan-200/80 font-mono">(FSC) ... (/FSC)</span>
                      </div>
                      <textarea
                        value={faSections.fsc}
                        onChange={(e) => updateFaPart('fsc', e.target.value)}
                        spellCheck={false}
                        placeholder="page { bg = #090d16, color = #f8fafc }\nbutton { bg = #2563eb, color = #ffffff, border - radius = 10px }"
                        className="flex-1 w-full bg-transparent p-2.5 text-cyan-100 leading-5 outline-none resize-none overflow-y-auto"
                      />
                    </div>

                    {/* 3. Bottom Section: FS (Logic & Script) */}
                    <div className="flex flex-col min-h-[120px] flex-1">
                      <div className="px-3 py-1 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between text-[10px]">
                        <span className="font-bold text-amber-300 flex items-center gap-1.5">
                          <SplitSquareVertical className="w-3 h-3" />
                          <span>3. BOTTOM SECTION — FS (Logic &amp; FireScript)</span>
                        </span>
                        <span className="text-amber-200/80 font-mono">(FS) ... (/FS)</span>
                      </div>
                      <textarea
                        value={faSections.fs}
                        onChange={(e) => updateFaPart('fs', e.target.value)}
                        spellCheck={false}
                        placeholder='score = 500 + 250\nans.score.value\nShow on screen = "FA 3-Section Split Active!"'
                        className="flex-1 w-full bg-transparent p-2.5 text-amber-100 leading-5 outline-none resize-none overflow-y-auto"
                      />
                    </div>
                  </div>
                );
              })()
            ) : (
              <div
                className={`${
                  mobileTab === 'terminal' ? 'hidden sm:flex' : 'flex'
                } flex-1 min-h-0 bg-[#0B0E16] relative overflow-hidden`}
              >
                {/* Line Numbers Gutter */}
                <div className="w-10 sm:w-11 shrink-0 bg-[#090C12] border-r border-[#1A2130] py-3 text-right pr-2.5 font-mono text-[11px] text-slate-600 select-none overflow-hidden">
                  {(activeFile?.content || '').split('\n').map((_, idx) => {
                    const lineNo = idx + 1;
                    const hasIssue = activeIssues.some((i) => i.line === lineNo);
                    return (
                      <div
                        key={lineNo}
                        className={`leading-6 ${
                          hasIssue
                            ? 'text-rose-400 font-bold bg-rose-500/15 pr-1 -mr-1 rounded'
                            : ''
                        }`}
                      >
                        {lineNo}
                      </div>
                    );
                  })}
                </div>

                {/* Editable Code Surface */}
                <textarea
                  value={activeFile?.content || ''}
                  onChange={(e) => {
                    if (!activeFile) return;
                    updateCodeEditorFile(activeFile.id, e.target.value);
                  }}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  placeholder="Please write your code..."
                  className="flex-1 h-full bg-transparent p-3 font-mono text-xs sm:text-[13px] leading-6 text-slate-100 outline-none resize-none overflow-y-auto selection:bg-blue-500/30"
                />
              </div>
            )}

            {/* Bottom Terminal Output Panel (Always visible at bottom of Center Column on Computer Size sm:flex, or when mobileTab === 'terminal' on mobile) */}
            <div
              className={`${
                mobileTab === 'terminal' ? 'flex flex-1' : 'hidden'
              } sm:flex sm:flex-none sm:h-44 shrink-0 bg-[#080B11] border-t border-[#1E2536] flex-col min-h-0`}
            >
              <div className="px-3 py-1.5 bg-[#0D111A] border-b border-[#1E2536] flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Terminal &amp; Compiler Output</span>
                  {activeFile && (
                    <span className="text-[10px] text-slate-400 font-mono">
                      ({activeFile.language})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTerminalLogs(['[Terminal cleared]'])}
                    className="text-[10px] text-slate-400 hover:text-white"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-2.5 font-mono text-[11px] space-y-1 text-slate-300 select-text">
                {terminalLogs.map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.includes('✖') || line.includes('Error') || line.includes('Traceback')
                        ? 'text-rose-400'
                        : line.includes('✓')
                        ? 'text-emerald-300'
                        : line.startsWith('---')
                        ? 'text-amber-300 font-semibold pt-1'
                        : 'text-slate-300'
                    }
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Right Column: Live Preview Panel (Always side-by-side on Computer Size sm:flex when showPreviewPanel is true) */}
          {showPreviewPanel && (
            <div
              className={`${
                mobileTab === 'preview'
                  ? 'flex flex-1'
                  : mobileTab === 'split'
                  ? 'flex h-1/2'
                  : 'hidden'
              } sm:flex sm:flex-none sm:h-full sm:w-[300px] md:w-[350px] xl:w-[390px] shrink-0 bg-[#0D111A] border-l border-[#1E2536] flex-col min-h-0 overflow-hidden`}
            >
              <div className="p-2.5 border-b border-[#1E2536] flex items-center justify-between shrink-0">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Layout className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Live Preview</span>
                  {!isCodeEmpty && (
                    <span
                      className={`ml-1 px-1.5 py-0.2 rounded text-[10px] font-semibold ${
                        activeIssues.length > 0
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      }`}
                    >
                      {activeIssues.length > 0 ? `${activeIssues.length} Error(s)` : 'Live'}
                    </span>
                  )}
                </span>

                {activeFile && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#161D2E] text-slate-300 font-mono">
                    {activeFile.name}
                  </span>
                )}
              </div>

              {renderLivePreviewBody()}
            </div>
          )}
        </div>
      </div>

      {/* In-App Code Helper / FireScript (.fs), FSH (.fsh) & FSC (.fsc) Guideline Book Modal */}
      {showCodeHelperModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-5xl h-[88vh] rounded-2xl bg-[#0E131F] border border-amber-500/40 shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-3 sm:px-5 py-3 bg-gradient-to-r from-[#141B2D] via-[#191F32] to-[#141B2D] border-b border-[#263149] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                    <span>Code Helper — Unified (.fa), FireScript (.fs), FSH (.fsh) &amp; FSC (.fsc)</span>
                  </h2>
                  <p className="text-[11px] text-slate-400 hidden sm:block">
                    Tap &quot;Insert Example&quot; on any card to paste working code into your file.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-lg bg-[#090C12] border border-[#253047] p-0.5 text-[11px]">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'fa', label: '.fa (Unified)' },
                      { id: 'fs', label: '.fs' },
                      { id: 'fsh', label: '.fsh' },
                      { id: 'fsc', label: '.fsc' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setHelperLanguageFilter(tab.id);
                        const firstMatch = FIRESCRIPT_CODE_HELPER_GUIDE.find((cat) =>
                          tab.id === 'all' ? true : cat.languageTab === tab.id
                        );
                        if (firstMatch) setActiveHelperCategoryId(firstMatch.id);
                      }}
                      className={`px-2 py-1 rounded-md font-semibold transition ${
                        helperLanguageFilter === tab.id
                          ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative hidden md:block">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={helperSearch}
                    onChange={(e) => setHelperSearch(e.target.value)}
                    placeholder="Search topic..."
                    className="pl-8 pr-3 py-1 rounded-lg bg-[#090C12] border border-[#28334A] text-xs text-white outline-none focus:border-amber-400 w-48"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowCodeHelperModal(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
              {/* Left Category Chapters */}
              <div className="w-full md:w-64 shrink-0 bg-[#0B0F19] border-b md:border-b-0 md:border-r border-[#1F273B] overflow-x-auto md:overflow-y-auto p-2 flex md:flex-col gap-1.5 no-scrollbar">
                {filteredHelperCategories.map((cat, idx) => {
                  const active = cat.id === selectedHelperCategory?.id;
                  const badge =
                    cat.languageTab === 'fa'
                      ? '.FA'
                      : cat.languageTab === 'fsc'
                      ? '.FSC'
                      : cat.languageTab === 'fsh'
                      ? '.FSH'
                      : '.FS';
                  const badgeStyle =
                    cat.languageTab === 'fa'
                      ? 'bg-purple-500/25 text-purple-200 border-purple-500/45'
                      : cat.languageTab === 'fsc'
                      ? 'bg-pink-500/20 text-pink-300 border-pink-500/40'
                      : cat.languageTab === 'fsh'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40';
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveHelperCategoryId(cat.id)}
                      className={`w-auto md:w-full text-left px-3 py-2 rounded-xl text-xs transition flex items-start gap-2 shrink-0 ${
                        active
                          ? 'bg-amber-500/20 border border-amber-500/50 text-amber-200 font-semibold'
                          : 'text-slate-300 hover:bg-[#141B2B] border border-transparent'
                      }`}
                    >
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono shrink-0 mt-0.5 ${badgeStyle}`}
                      >
                        {badge}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate">
                          {idx + 1}. {cat.title}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Chapter Details & Examples */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
                {selectedHelperCategory && (
                  <>
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        {selectedHelperCategory.category}
                      </span>
                      <h3 className="text-base font-bold text-white">
                        {selectedHelperCategory.title}
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {selectedHelperCategory.simpleExplanation}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl bg-rose-950/35 border border-rose-500/35 p-3 space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300 block">
                          ✖ Not Allowed
                        </span>
                        <pre className="font-mono text-xs text-rose-200 whitespace-pre-wrap">
                          {selectedHelperCategory.notAllowedInFs}
                        </pre>
                      </div>
                      <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/35 p-3 space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">
                          ✓ Correct Syntax
                        </span>
                        <pre className="font-mono text-xs text-emerald-200 whitespace-pre-wrap">
                          {selectedHelperCategory.correctFsSyntax}
                        </pre>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#121827] border border-[#242F46] p-4 space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        Key Rules &amp; Tips
                      </h4>
                      <ul className="space-y-1.5 text-xs text-slate-200">
                        {selectedHelperCategory.bulletTips.map((rule, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl bg-[#0B0E17] border border-[#222C42] overflow-hidden">
                      <div className="px-3.5 py-2 bg-[#131A2B] border-b border-[#222C42] flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">
                          Copy-Ready Example ({selectedHelperCategory.badge})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleInsertHelperExample(
                              selectedHelperCategory.exampleCode,
                              selectedHelperCategory.languageTab
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[11px] font-semibold text-amber-200"
                        >
                          + Insert Example
                        </button>
                      </div>
                      <pre className="p-3.5 font-mono text-xs text-emerald-300 overflow-x-auto leading-relaxed">
                        {selectedHelperCategory.exampleCode}
                      </pre>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
