import React, { useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Bot,
  Box,
  CloudFog,
  Cpu,
  Crown,
  Download,
  FileText,
  Film,
  FlipHorizontal,
  FolderOpen,
  Gamepad2,
  GitBranch,
  HelpCircle,
  Image as ImageIcon,
  Languages,
  Layers,
  LayoutGrid,
  Lightbulb,
  Megaphone,
  MousePointerClick,
  Music,
  PanelLeft,
  PanelRight,
  Play,
  Plus,
  Redo2,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Square,
  Store,
  Trees,
  Trophy,
  Undo2,
  Upload,
} from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import { createGameObjectFromAsset } from '../../services/AssetService';
import {
  exportProjectJson,
  parseImportedProjectJson,
} from '../../services/ProjectService';
import { isSectionLockedForUser } from '../../services/PremiumService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { ObjectType } from '../../types/object';
import type { PremiumSectionKey } from '../../types/platform';
import { DarkCreateLogo } from '../Brand/DarkCreateLogo';

interface TopToolbarProps {
  onToggleLeftDrawer: () => void;
  onToggleRightDrawer: () => void;
}

const TopToolbarBase: React.FC<TopToolbarProps> = ({
  onToggleLeftDrawer,
  onToggleRightDrawer,
}) => {
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const project = useSceneStore((s) => s.project);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const hasUnsavedChanges = useSceneStore((s) => s.hasUnsavedChanges);
  const setProjectName = useSceneStore((s) => s.setProjectName);
  const saveProject = useSceneStore((s) => s.saveProject);
  const loadSavedProject = useSceneStore((s) => s.loadSavedProject);
  const importProject = useSceneStore((s) => s.importProject);
  const createScene = useSceneStore((s) => s.createScene);
  const setActiveScene = useSceneStore((s) => s.setActiveScene);
  const undo = useSceneStore((s) => s.undo);
  const redo = useSceneStore((s) => s.redo);
  const historyPast = useSceneStore((s) => s.historyPast);
  const historyFuture = useSceneStore((s) => s.historyFuture);

  const activeProjectId = usePlatformStore((s) => s.activeProjectId);
  const saveProjectScenes = usePlatformStore((s) => s.saveProjectScenes);
  const darkCreateColors = usePlatformStore((s) => s.darkCreateColors);
  const premiumConfig = usePlatformStore((s) => s.premiumConfig);
  const userPaidSubscriptions = usePlatformStore((s) => s.userPaidSubscriptions);
  const authSession = usePlatformStore((s) => s.authSession);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);

  const isPlaying = useRuntimeStore((s) => s.isPlaying);
  const editorView = useRuntimeStore((s) => s.editorView);
  const setEditorView = useRuntimeStore((s) => s.setEditorView);
  const setStoreOpen = useRuntimeStore((s) => s.setStoreOpen);
  const setSettingsOpen = useRuntimeStore((s) => s.setSettingsOpen);
  const setTranslateOpen = useRuntimeStore((s) => s.setTranslateOpen);
  const setGuidelineOpen = useRuntimeStore((s) => s.setGuidelineOpen);
  const setExitConfirmOpen = useRuntimeStore((s) => s.setExitConfirmOpen);
  const setAudioPickerOpen = useRuntimeStore((s) => s.setAudioPickerOpen);
  const setAiAssistantOpen = useRuntimeStore((s) => s.setAiAssistantOpen);
  const openSecurityGuardModal = useRuntimeStore((s) => s.openSecurityGuardModal);
  const quarantinedCount = useRuntimeStore((s) => s.quarantinedItems.length);
  const setQuizBuilderOpen = useRuntimeStore((s) => s.setQuizBuilderOpen);
  const setAdBuilderOpen = useRuntimeStore((s) => s.setAdBuilderOpen);
  const setChainCurtainCreatorOpen = useRuntimeStore((s) => s.setChainCurtainCreatorOpen);
  const setScriptLanguagePickerOpen = useRuntimeStore((s) => s.setScriptLanguagePickerOpen);
  const selectedScriptLanguage = useRuntimeStore((s) => s.selectedScriptLanguage);
  const setPremiumModalOpen = useRuntimeStore((s) => s.setPremiumModalOpen);
  const setActiveScreen = useRuntimeStore((s) => s.setActiveScreen);
  const resetTransientWorkspace = useRuntimeStore((s) => s.resetTransientWorkspace);
  const showToast = useRuntimeStore((s) => s.showToast);
  const addLog = useRuntimeStore((s) => s.addLog);
  const addObject = useSceneStore((s) => s.addObject);
  const addAppSection = useSceneStore((s) => s.addAppSection);
  const createLeaderboardPage = useSceneStore((s) => s.createLeaderboardPage);

  const checkStudioPremiumGate = (sectionKey: PremiumSectionKey): boolean => {
    const email = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
    const appId = creatorProfile.userAppId || '';
    const sub =
      (email && userPaidSubscriptions[email]) ||
      (appId && userPaidSubscriptions[appId]) ||
      Object.values(userPaidSubscriptions)[0] ||
      null;
    const check = isSectionLockedForUser({
      sectionKey,
      premiumConfig,
      userSubscription: sub,
    });
    if (check.locked) {
      showToast(`"${check.sectionLabel}" requires active Dark Create Premium.`);
      setPremiumModalOpen(true, check.sectionLabel);
      return false;
    }
    return true;
  };

  const first3DScene = project.scenes.find((s) => s.type === '3d');
  const first2DScene = project.scenes.find((s) => s.type === '2d');
  const firstCodeScene = project.scenes.find((s) => s.type === 'code_editor');
  const isQuizOrAppProject =
    activeScene.type === 'quiz_game' || activeScene.type === 'create_app';
  const isCodeEditorProject = activeScene.type === 'code_editor';

  const handleStageAddable = (type: ObjectType, baseName: string, stagedOnly = true) => {
    const count = activeScene.objects.filter((o) =>
      o.name.toLowerCase().startsWith(baseName.toLowerCase())
    ).length;
    const finalName = count === 0 ? baseName : `${baseName}_${count + 1}`;
    const obj = createGameObjectFromAsset(
      type,
      finalName,
      activeScene.objects.length,
      undefined,
      { stagedOnly }
    );
    addObject(obj);
    setAddMenuOpen(false);
    showToast(
      stagedOnly
        ? `Added "${finalName}" to Staging List. Long-press & drag onto screen to place.`
        : `Added "${finalName}" to ${activeScene.name}.`
    );
  };

  const persistToPlatform = () => {
    saveProject();
    const currentProj = useSceneStore.getState().project;
    if (activeProjectId) {
      saveProjectScenes(activeProjectId, currentProj);
    }
    try {
      import('../../services/BackendHandshakeAndTimerService')
        .then(({ backendHandshakeStore }) => {
          showToast('Compiling, will compile shortly... Saving project chunks (60s window)');
          void backendHandshakeStore
            .saveProjectInChunksWith60sTimer({
              projectId: activeProjectId || currentProj.id || 'local-studio-project',
              appName: currentProj.name || 'Dark_Create_Project',
              projectPayloadJson: JSON.stringify(currentProj),
              chunkSizeMbTarget: 5,
            })
            .then((res) => {
              if (res.queuedInAutoDataSaver) {
                showToast(
                  `${res.statusMessage} · Auto Data Saver continuing background retry until confirmed saved.`
                );
              }
            })
            .catch(() => {
              // Auto Data Saver handles background retry automatically
            });
        })
        .catch(() => {
          // Local storage fallback already completed
        });
    } catch {
      // Safe fallback
    }
  };

  const handleBrandClickHome = () => {
    runtimeManager.stopPlayMode();
    setAddMenuOpen(false);
    setFileMenuOpen(false);
    resetTransientWorkspace();
    setActiveScreen('lobby');
    showToast('Returned to Dark Create Home.');
  };

  const handleBackHomeClick = () => {
    setAddMenuOpen(false);
    setFileMenuOpen(false);
    setExitConfirmOpen(true);
  };

  const handleExportProject = () => {
    const json = exportProjectJson(project);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name || 'Dark_Create_Project'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addLog('info', 'Project', 'Exported Dark Create project JSON.');
    setFileMenuOpen(false);
  };

  const handleImportProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseImportedProjectJson(String(reader.result));
        importProject(parsed);
        addLog('info', 'Project', `Imported project "${parsed.name}".`);
      } catch (err) {
        addLog(
          'error',
          'Project',
          err instanceof Error ? err.message : 'Invalid JSON file'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
    setFileMenuOpen(false);
  };

  return (
    <header className="h-12 shrink-0 bg-[#11141D] border-b border-[#22293A] px-2.5 flex items-center justify-between gap-2 z-30">
      <input
        ref={importInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleImportProject}
      />

      {/* Left: Mobile Hierarchy Toggle + Back/Home + Brand + Project Name */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onToggleLeftDrawer}
          title="Toggle Scene Hierarchy"
          className="lg:hidden p-1.5 rounded-lg bg-[#191E2B] text-slate-300 hover:text-white shrink-0"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        {/* Back / Home Navigation with Save or Unsave Choice */}
        <button
          type="button"
          onClick={handleBackHomeClick}
          title="Back to Home (Save, Publish Template, or Unsave options)"
          className="px-2 py-1.5 rounded-lg bg-[#181E2B] hover:bg-[#222A3C] border border-[#273147] text-xs font-medium text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-slate-300" />
          <span className="hidden sm:inline">Home</span>
        </button>

        {/* Brand Click -> Clean Refresh & Return to Home */}
        <button
          type="button"
          onClick={handleBrandClickHome}
          title="Dark Create — Refresh & Return to Home"
          className="flex items-center gap-1.5 shrink-0 group px-1 py-0.5 rounded-lg hover:bg-[#191E2B]"
        >
          <DarkCreateLogo size={28} accentColor={darkCreateColors.appNameColor} />
          <span
            className="font-display font-bold text-sm tracking-tight group-hover:opacity-85 transition-opacity whitespace-nowrap hidden sm:inline"
            style={{ color: darkCreateColors.appNameColor }}
          >
            Dark Create
          </span>
        </button>

        <span className="text-slate-600 hidden md:inline">/</span>

        {editingName ? (
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={() => {
              if (nameDraft.trim()) setProjectName(nameDraft.trim());
              setEditingName(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (nameDraft.trim()) setProjectName(nameDraft.trim());
                setEditingName(false);
              }
            }}
            className="bg-[#0B0D12] border border-blue-500 rounded px-2 py-0.5 text-xs text-white w-36 outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setNameDraft(project.name);
              setEditingName(true);
            }}
            title="Click to rename project"
            className="text-xs font-medium text-slate-300 hover:text-white truncate max-w-[140px] hidden md:inline"
          >
            {project.name}
            {hasUnsavedChanges ? ' *' : ''}
          </button>
        )}
      </div>

      {/* Center: Mode Switch + Add Scene/Object (+) + Workspace Mode */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <div className="flex items-center bg-[#0B0D12] border border-[#22293A] rounded-lg p-0.5 shrink-0">
          {isQuizOrAppProject ? (
            <button
              type="button"
              onClick={() => setEditorView('viewport')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                editorView === 'viewport'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{activeScene.type === 'quiz_game' ? 'Quiz' : 'App'}</span>
              <span className="text-[10px] opacity-80">· {project.scenes.length}p</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  if (!checkStudioPremiumGate('models_3d')) return;
                  setEditorView('viewport');
                  if (first3DScene) setActiveScene(first3DScene.id);
                  else createScene('3d');
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                  activeScene.type === '3d' && editorView === 'viewport'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>3D</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditorView('viewport');
                  if (first2DScene) setActiveScene(first2DScene.id);
                  else createScene('2d');
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                  activeScene.type === '2d' && editorView === 'viewport'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>2D</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditorView('viewport');
                  if (firstCodeScene) setActiveScene(firstCodeScene.id);
                  else createScene('code_editor', 'Code_Workspace');
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                  isCodeEditorProject && editorView === 'viewport'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Code (.fs)</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorView(editorView === 'animation' ? 'viewport' : 'animation')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                  editorView === 'animation'
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Anim</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setEditorView(editorView === 'node_graph' ? 'viewport' : 'node_graph')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
              editorView === 'node_graph'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Nodes</span>
          </button>
        </div>

        {/* + Add Scene / Mode-Scoped Elements Dropdown */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setAddMenuOpen((v) => !v)}
            title="Create Scene, Add Media/Layout, or Stage Node/Control"
            className="p-1.5 rounded-lg bg-[#191E2B] hover:bg-[#232A3C] border border-[#283044] text-slate-200"
          >
            <Plus className="w-4 h-4" />
          </button>
          {addMenuOpen && (
            <div className="absolute left-0 top-10 w-64 rounded-xl bg-[#151A26] border border-[#293247] shadow-2xl p-1.5 z-50 space-y-0.5 max-h-[75vh] overflow-y-auto gpu-scroll">
              {isQuizOrAppProject ? (
                <>
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {activeScene.type === 'quiz_game' ? 'Quiz & Page Tools' : 'App Builder Tools'}
                  </div>
                  {activeScene.type === 'quiz_game' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!checkStudioPremiumGate('quiz_builder')) return;
                        setAddMenuOpen(false);
                        setQuizBuilderOpen(true);
                      }}
                      className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-cyan-200 hover:bg-cyan-600/20 flex items-center gap-2"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Add Quiz Question</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleStageAddable('app_button', 'App_Button', false)}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-blue-600/20 flex items-center gap-2"
                  >
                    <MousePointerClick className="w-3.5 h-3.5 text-blue-400" />
                    <span>Add App Button</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStageAddable('app_video_player', 'Video_Player', false)}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-rose-200 hover:bg-rose-600/20 flex items-center gap-2"
                  >
                    <Film className="w-3.5 h-3.5 text-rose-400" />
                    <span>Add Video Player</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStageAddable('app_music_player', 'Music_Player', false)}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-violet-200 hover:bg-violet-600/20 flex items-center gap-2"
                  >
                    <Music className="w-3.5 h-3.5 text-violet-400" />
                    <span>Add Music Player</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStageAddable('app_navbar', 'Top_Navbar', false)}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-cyan-200 hover:bg-cyan-600/20 flex items-center gap-2"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Add Navbar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStageAddable('app_down_navbar', 'Down_Navbar', false)}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-teal-200 hover:bg-teal-600/20 flex items-center gap-2"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-teal-400" />
                    <span>Add Down Navbar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStageAddable('app_scrolling_page', 'Middle_Scrolling_Page', false)}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-amber-200 hover:bg-amber-600/20 flex items-center gap-2"
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-400" />
                    <span>Add Middle Scrolling Page</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = project.scenes.length + 1;
                      addAppSection(`Section_${nextIdx}`, `Page_${nextIdx}`, true);
                      setAddMenuOpen(false);
                      showToast(`Added Section_${nextIdx} linked to Page_${nextIdx}.`);
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-indigo-600/20 flex items-center gap-2"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Add Section &amp; New Page</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddMenuOpen(false);
                      setAdBuilderOpen(true);
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-amber-200 hover:bg-amber-600/20 flex items-center gap-2"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-amber-400" />
                    <span>Add Ads (In-App / AdMob / Code)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      createLeaderboardPage();
                      setAddMenuOpen(false);
                      showToast('Leaderboard page ready.');
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-emerald-200 hover:bg-emerald-600/20 flex items-center gap-2"
                  >
                    <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Add Leaderboard Page</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      createScene(activeScene.type);
                      setAddMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                  >
                    <FileText className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Create New Page</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Scenes &amp; Workspaces
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      createScene('3d');
                      setAddMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-blue-600/20 flex items-center gap-2"
                  >
                    <Box className="w-3.5 h-3.5 text-blue-400" />
                    <span>Create 3D Scene</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      createScene('2d');
                      setAddMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-purple-600/20 flex items-center gap-2"
                  >
                    <Layers className="w-3.5 h-3.5 text-purple-400" />
                    <span>Create 2D Scene</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      createScene('code_editor', 'Code_Workspace');
                      setAddMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-amber-200 hover:bg-amber-600/20 flex items-center gap-2"
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-400" />
                    <span>Open Code Editor (.fs / .fsh / .fsc)</span>
                  </button>

                  {activeScene.type === '3d' && (
                    <>
                      <div className="my-1 border-t border-[#242D42]" />
                      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        3D Models, Vehicles, Nature &amp; FX
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('capsule_3d', '3D_Capsule_Player', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-cyan-200 hover:bg-cyan-600/20 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Add 3D Capsule (Collider + Camera)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddMenuOpen(false);
                          setChainCurtainCreatorOpen(true);
                        }}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-purple-200 hover:bg-purple-600/20 flex items-center gap-2"
                      >
                        <Film className="w-3.5 h-3.5 text-purple-400" />
                        <span>Chain Curtain Animation Creator</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('tree_3d', '3D_Tree', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-emerald-600/20 flex items-center gap-2"
                      >
                        <Trees className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Add 3D Tree (Leaves/Trunk/Roots)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('house_3d', '3D_House', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-amber-600/20 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-amber-400" />
                        <span>Add 3D House</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('car_3d', '3D_Car', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-rose-600/20 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-rose-400" />
                        <span>Add 3D Sports Car</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('bike_3d', '3D_Bike', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-cyan-600/20 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Add 3D Cyber Bike</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('road_3d', '3D_Road', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-700/60 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-slate-300" />
                        <span>Add 3D Highway Road</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('jump_pad_3d', '3D_Jump_Pad', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-yellow-600/20 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Add 3D Jump Pad</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('light_directional', 'Directional_Light', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-amber-600/20 flex items-center gap-2"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                        <span>Add Directional Light</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('mirror_3d', 'Mirror_Surface', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-sky-600/20 flex items-center gap-2"
                      >
                        <FlipHorizontal className="w-3.5 h-3.5 text-sky-400" />
                        <span>Add 3D Mirror Surface</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('smoke_box', 'Smoke_Emitter_Box', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-700/60 flex items-center gap-2"
                      >
                        <CloudFog className="w-3.5 h-3.5 text-slate-300" />
                        <span>Add Smoke Emitter Box</span>
                      </button>
                    </>
                  )}

                  <div className="my-1 border-t border-[#242D42]" />
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Stage Addable (Drag to Screen)
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStageAddable('fps_counter', 'FPS_Monitor')}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-emerald-600/20 flex items-center gap-2"
                  >
                    <Activity className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Add FPS &amp; Frame Rate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStageAddable('logic_node', 'Logic_Node')}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-indigo-600/20 flex items-center gap-2"
                  >
                    <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Add Node</span>
                  </button>
                  {activeScene.type === '2d' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('capsule_2d', '2D_Capsule_Player', false)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-cyan-200 hover:bg-cyan-600/20 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Add 2D Capsule (Collider + Camera)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddMenuOpen(false);
                          setChainCurtainCreatorOpen(true);
                        }}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-purple-200 hover:bg-purple-600/20 flex items-center gap-2"
                      >
                        <Film className="w-3.5 h-3.5 text-purple-400" />
                        <span>Chain Curtain Animation Creator</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('sprite_2d', 'Sprite_2D')}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-sky-600/20 flex items-center gap-2"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                        <span>Add 2D Sprite</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('cube_2d', 'Cube_2D')}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-blue-600/20 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-blue-400" />
                        <span>Add 2D Cube</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('box_2d', 'Box_2D')}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-amber-600/20 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-amber-400" />
                        <span>Add 2D Box</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('road_2d', 'Road_2D')}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-600/20 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-slate-400" />
                        <span>Add 2D Road</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStageAddable('jump_pad_2d', 'Jump_Pad_2D')}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-yellow-600/20 flex items-center gap-2"
                      >
                        <Box className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Add 2D Jump Pad</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleStageAddable('button_custom', 'Action_Btn')}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-amber-600/20 flex items-center gap-2"
                  >
                    <MousePointerClick className="w-3.5 h-3.5 text-amber-400" />
                    <span>Add Button</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStageAddable('joystick', 'Main_Joystick')}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-blue-600/20 flex items-center gap-2"
                  >
                    <Gamepad2 className="w-3.5 h-3.5 text-blue-400" />
                    <span>Add Joystick</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddMenuOpen(false);
                      setAdBuilderOpen(true);
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-amber-200 hover:bg-amber-600/20 flex items-center gap-2"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-amber-400" />
                    <span>Add Ads (In-App / AdMob / Code)</span>
                  </button>
                </>
              )}

              <div className="my-1 border-t border-[#242D42]" />
              <button
                type="button"
                onClick={() => {
                  setAddMenuOpen(false);
                  setScriptLanguagePickerOpen(true);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs text-amber-200 hover:bg-amber-600/20 flex items-center gap-2 font-medium"
              >
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span>Script Language (C++ / C# / C / FireScript / FA)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddMenuOpen(false);
                  setAudioPickerOpen(true);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs text-emerald-300 hover:bg-emerald-600/20 flex items-center gap-2 font-medium"
              >
                <Music className="w-3.5 h-3.5 text-emerald-400" />
                <span>Add Audio (Open / Direct)</span>
              </button>
            </div>
          )}
        </div>

        {/* Direct Script Language Selection Popup Button */}
        <button
          type="button"
          onClick={() => setScriptLanguagePickerOpen(true)}
          title="Choose Script Language (C++, C#, C, FireScript, or FA 3-Section Split View)"
          className="px-2 py-1.5 rounded-lg bg-[#191E2B] hover:bg-[#232A3C] border border-amber-500/40 text-xs font-medium text-amber-200 flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <FileText className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden lg:inline">
            Script:{' '}
            {selectedScriptLanguage === 'cpp'
              ? 'C++'
              : selectedScriptLanguage === 'csharp'
              ? 'C#'
              : selectedScriptLanguage === 'c'
              ? 'C'
              : selectedScriptLanguage === 'fa'
              ? 'FA (Split)'
              : 'FireScript'}
          </span>
        </button>

        {/* Direct Restored Add Ads Button */}
        <button
          type="button"
          onClick={() => setAdBuilderOpen(true)}
          title="Add Ads (60s Backend Routed In-App / AdMob / Code)"
          className="px-2 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-medium text-amber-200 flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <Megaphone className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden xl:inline">Add Ads</span>
        </button>
      </div>

      {/* Right: Guide, Store, Save/Project, Undo/Redo, Play/Stop, Live Translate, Settings */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setPremiumModalOpen(true)}
          title="Dark Create Premium Plans & QR/UPI"
          className="px-2 py-1.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/45 text-xs font-semibold text-[#F5C542] flex items-center gap-1 whitespace-nowrap"
        >
          <Crown className="w-3.5 h-3.5 text-[#F5C542]" />
          <span className="hidden xl:inline">Premium</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!checkStudioPremiumGate('firescript_editor')) return;
            setGuidelineOpen(true);
          }}
          title="Open FireScript Code Guideline"
          className="px-2 py-1.5 rounded-lg bg-[#191E2B] hover:bg-[#232B3D] border border-[#283145] text-xs font-medium text-slate-200 flex items-center gap-1 whitespace-nowrap"
        >
          <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden xl:inline">Guide</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!checkStudioPremiumGate('asset_store')) return;
            setStoreOpen(true);
          }}
          className="px-2.5 py-1.5 rounded-lg bg-[#191E2B] hover:bg-[#232B3D] border border-[#283145] text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
        >
          <Store className="w-3.5 h-3.5 text-blue-400" />
          <span className="hidden md:inline">Store</span>
        </button>

        {/* Save / Project Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              persistToPlatform();
              addLog('info', 'Project', `Saved "${project.name}".`);
              setFileMenuOpen((v) => !v);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#191E2B] hover:bg-[#232B3D] border border-[#283145] text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">Save</span>
          </button>
          {fileMenuOpen && (
            <div className="absolute right-0 top-10 w-44 rounded-xl bg-[#151A26] border border-[#293247] shadow-2xl p-1.5 z-50 text-xs">
              <button
                type="button"
                onClick={() => {
                  persistToPlatform();
                  const fbConnected = usePlatformStore.getState().firebaseRuntime.connected;
                  showToast(
                    fbConnected
                      ? `Saved "${project.name.replace(/_/g, ' ')}" & syncing to Firebase.`
                      : `Saved "${project.name.replace(/_/g, ' ')}".`
                  );
                  setFileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 text-slate-200 flex items-center gap-2"
              >
                <Save className="w-3.5 h-3.5 text-emerald-400" />
                <span>Save Project</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = loadSavedProject();
                  addLog(
                    ok ? 'info' : 'warn',
                    'Project',
                    ok ? 'Loaded saved project.' : 'No saved local project found.'
                  );
                  setFileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 text-slate-200 flex items-center gap-2"
              >
                <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
                <span>Load Saved</span>
              </button>
              <button
                type="button"
                onClick={handleExportProject}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 text-slate-200 flex items-center gap-2"
              >
                <Download className="w-3.5 h-3.5 text-purple-400" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 text-slate-200 flex items-center gap-2"
              >
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                <span>Import JSON</span>
              </button>
            </div>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-0.5">
          <button
            type="button"
            disabled={historyPast.length === 0}
            onClick={undo}
            title="Undo"
            className="p-1.5 rounded-lg bg-[#181D29] text-slate-300 hover:text-white disabled:opacity-35"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={historyFuture.length === 0}
            onClick={redo}
            title="Redo"
            className="p-1.5 rounded-lg bg-[#181D29] text-slate-300 hover:text-white disabled:opacity-35"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Play / Stop */}
        <button
          type="button"
          onClick={() => {
            if (isPlaying) {
              runtimeManager.stopPlayMode();
            } else {
              setEditorView('viewport');
              runtimeManager.startPlayMode();
            }
          }}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            isPlaying
              ? 'bg-rose-600 hover:bg-rose-500 text-white'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
          }`}
        >
          {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPlaying ? 'Stop' : 'Play'}</span>
        </button>

        {/* Live Voice Translate */}
        <button
          type="button"
          onClick={() => {
            if (!checkStudioPremiumGate('live_stream_translate')) return;
            setTranslateOpen(true);
          }}
          title="Live Speech-to-Speech Translation"
          className="p-1.5 rounded-lg bg-[#191E2B] hover:bg-[#232B3D] border border-[#283145] text-cyan-300 hover:text-white"
        >
          <Languages className="w-4 h-4" />
        </button>

        {/* FLAI Connector */}
        <button
          type="button"
          onClick={() => {
            if (!checkStudioPremiumGate('flai_assistant')) return;
            setAiAssistantOpen(true);
          }}
          title="FLAI · 120-Worker AI Connector"
          className="px-2 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-500/40 text-xs font-medium text-indigo-200 flex items-center gap-1"
        >
          <Bot className="w-3.5 h-3.5 text-indigo-300" />
          <span className="hidden xl:inline">FLAI</span>
        </button>

        {/* In-App AI Security & Help Guard */}
        <button
          type="button"
          onClick={() => {
            if (!checkStudioPremiumGate('security_guard')) return;
            openSecurityGuardModal(null, null);
          }}
          title="In-App AI Security & Help Guard"
          className={`px-2 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 ${
            quarantinedCount > 0
              ? 'bg-amber-600/20 hover:bg-amber-600/35 border-amber-500/50 text-amber-200'
              : 'bg-emerald-600/15 hover:bg-emerald-600/30 border-emerald-500/40 text-emerald-200'
          }`}
        >
          {quarantinedCount > 0 ? (
            <ShieldAlert className="w-3.5 h-3.5 text-amber-300" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
          )}
          <span className="hidden xl:inline">Guard</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!checkStudioPremiumGate('settings_panel')) return;
            setSettingsOpen(true);
          }}
          title="Settings"
          className="p-1.5 rounded-lg bg-[#191E2B] hover:bg-[#232B3D] border border-[#283145] text-slate-300 hover:text-white"
        >
          <Settings className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleRightDrawer}
          title="Toggle FireScript Inspector"
          className="lg:hidden p-1.5 rounded-lg bg-[#191E2B] text-slate-300 hover:text-white"
        >
          <PanelRight className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

export const TopToolbar = React.memo(TopToolbarBase);

