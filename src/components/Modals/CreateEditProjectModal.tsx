import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  CheckCircle2,
  Code2,
  HardDrive,
  HelpCircle,
  ImagePlus,
  Layers,
  LayoutGrid,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import { GENERATED_2D_ASSETS } from '../../services/AssetService';
import { backendHandshakeStore } from '../../services/BackendHandshakeAndTimerService';
import { isSectionLockedForUser } from '../../services/PremiumService';
import {
  calculateProjectFileSize,
  createDefaultSafetyMeta,
  formatAgeRatingLabel,
  generateDarkCreateCertificateNumber,
} from '../../services/StoreSafetyAndRankingService';
import {
  getProjectCategory,
  PREDEFINED_APP_CATEGORIES,
  setProjectCategory,
} from '../../services/UploadApkAnalyticsTimerAndRecapService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type {
  AppAgeRating,
  AppSafetyAndDisclosureMeta,
  PremiumSectionKey,
  ProjectOrientation,
} from '../../types/platform';
import type { SceneType } from '../../types/scene';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export const CreateEditProjectModal: React.FC = () => {
  const isCreateOpen = useRuntimeStore((s) => s.isCreateProjectOpen);
  const editingProjectId = useRuntimeStore((s) => s.editingProjectId);
  const setCreateOpen = useRuntimeStore((s) => s.setCreateProjectOpen);
  const setEditingProjectId = useRuntimeStore((s) => s.setEditingProjectId);
  const setActiveScreen = useRuntimeStore((s) => s.setActiveScreen);
  const resetTransientWorkspace = useRuntimeStore((s) => s.resetTransientWorkspace);
  const setPremiumModalOpen = useRuntimeStore((s) => s.setPremiumModalOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const projects = usePlatformStore((s) => s.projects);
  const premiumConfig = usePlatformStore((s) => s.premiumConfig);
  const userPaidSubscriptions = usePlatformStore((s) => s.userPaidSubscriptions);
  const authSession = usePlatformStore((s) => s.authSession);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const createProject = usePlatformStore((s) => s.createProject);
  const updateProjectMeta = usePlatformStore((s) => s.updateProjectMeta);
  const publishProjectToStore = usePlatformStore((s) => s.publishProjectToStore);
  const importProject = useSceneStore((s) => s.importProject);

  const editingProject = editingProjectId
    ? projects.find((p) => p.id === editingProjectId) ?? null
    : null;

  const isOpen = isCreateOpen || Boolean(editingProject);

  const [mode, setMode] = useState<SceneType>('3d');
  const [orientation, setOrientation] = useState<ProjectOrientation>('horizontal');
  const [appName, setAppName] = useState('');
  const [gameName, setGameName] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState<string>(GENERATED_2D_ASSETS.heroSprite);
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [openImmediately, setOpenImmediately] = useState(true);
  const [publishToStoreNow, setPublishToStoreNow] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Store Upload Form: Age Rating, Ads, Purchases, Data Sharing & Data Collection
  const [ageRating, setAgeRating] = useState<AppAgeRating>('all_ages');
  const [hasAds, setHasAds] = useState<boolean>(false);
  const [hasInAppPurchases, setHasInAppPurchases] = useState<boolean>(false);
  const [sharesData, setSharesData] = useState<boolean>(false);
  const [sharedDataDetails, setSharedDataDetails] = useState<string>('');
  const [collectsData, setCollectsData] = useState<boolean>(false);
  const [collectedDataDetails, setCollectedDataDetails] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Action');
  const [customCategoryInput, setCustomCategoryInput] = useState<string>('');
  const [chunkSizeMbTarget, setChunkSizeMbTarget] = useState<5 | 6 | 7>(5);
  const [isSavingOrCompiling, setIsSavingOrCompiling] = useState<boolean>(false);
  const [chunkStatusText, setChunkStatusText] = useState<string | null>(null);
  const [isInternetError, setIsInternetError] = useState<boolean>(false);

  useEffect(() => {
    if (editingProject) {
      setMode(editingProject.mode);
      setOrientation(
        editingProject.orientation ??
          editingProject.projectData.defaultOrientation ??
          (editingProject.mode === 'quiz_game' || editingProject.mode === 'create_app'
            ? 'vertical'
            : 'horizontal')
      );
      setAppName(editingProject.appName);
      setGameName(editingProject.gameName);
      setDescription(editingProject.description);
      setLogoUrl(editingProject.logoUrl);
      setScreenshots(editingProject.screenshots);
      setPublishToStoreNow(editingProject.visibility === 'public');

      const existingSafety =
        editingProject.safetyMeta ??
        createDefaultSafetyMeta({
          projectData: editingProject.projectData,
          mode: editingProject.mode,
          logoUrl: editingProject.logoUrl,
          screenshots: editingProject.screenshots,
          projectId: editingProject.id,
        });
      setAgeRating(existingSafety.ageRating);
      setHasAds(existingSafety.hasAds);
      setHasInAppPurchases(existingSafety.hasInAppPurchases);
      setSharesData(existingSafety.sharesData);
      setSharedDataDetails(existingSafety.sharedDataDetails || '');
      setCollectsData(existingSafety.collectsData);
      setCollectedDataDetails(existingSafety.collectedDataDetails || '');
      const savedCat = getProjectCategory(editingProject.id, editingProject.mode);
      setSelectedCategory(savedCat);
      setCustomCategoryInput(
        (PREDEFINED_APP_CATEGORIES as readonly string[]).includes(savedCat) ? '' : savedCat
      );
      setErrorMsg(null);
    } else if (isCreateOpen) {
      setMode('3d');
      setOrientation('horizontal');
      setAppName('');
      setGameName('');
      setDescription('');
      setLogoUrl(GENERATED_2D_ASSETS.heroSprite);
      setScreenshots([]);
      setOpenImmediately(true);
      setPublishToStoreNow(true);
      setAgeRating('all_ages');
      setHasAds(false);
      setHasInAppPurchases(false);
      setSharesData(false);
      setSharedDataDetails('');
      setCollectsData(false);
      setCollectedDataDetails('');
      setSelectedCategory('Action');
      setCustomCategoryInput('');
      setErrorMsg(null);
    }
  }, [editingProject, isCreateOpen]);

  // Automatic File Size Detection (MB / GB)
  const autoDetectedFileSize = useMemo(
    () =>
      calculateProjectFileSize({
        projectData: editingProject?.projectData,
        mode,
        logoUrl,
        screenshots,
      }),
    [editingProject?.projectData, mode, logoUrl, screenshots]
  );

  if (!isOpen) return null;

  const handleClose = () => {
    setCreateOpen(false);
    setEditingProjectId(null);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setLogoUrl(dataUrl);
      setErrorMsg(null);
    } catch {
      setErrorMsg('Could not load selected logo image.');
    }
    e.target.value = '';
  };

  const handleScreenshotsUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const remainingSlots = Math.max(0, 10 - screenshots.length);
    if (remainingSlots === 0) {
      setErrorMsg('Maximum 10 screenshots reached. Remove one before adding more.');
      e.target.value = '';
      return;
    }
    try {
      const loaded = await Promise.all(
        files.slice(0, remainingSlots).map((f) => readFileAsDataUrl(f))
      );
      setScreenshots((prev) => [...prev, ...loaded].slice(0, 10));
      setErrorMsg(
        files.length > remainingSlots
          ? `Added ${remainingSlots} image(s). Store limit is 10 screenshots.`
          : null
      );
    } catch {
      setErrorMsg('Could not read one of the selected screenshot files.');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const finalGame = gameName.trim() || appName.trim();
      const finalApp = appName.trim() || gameName.trim();
      if (!finalGame) {
        setErrorMsg('Please enter a Game Name or App Name.');
        return;
      }

      if (sharesData && !sharedDataDetails.trim()) {
        setErrorMsg('Please specify what data is shared when Data Sharing is set to Yes.');
        return;
      }

      if (collectsData && !collectedDataDetails.trim()) {
        setErrorMsg('Please specify which data is collected when Data Collection is set to Yes.');
        return;
      }

      const targetSectionKey: PremiumSectionKey =
        mode === 'create_app'
          ? 'create_app'
          : mode === 'quiz_game'
            ? 'quiz_builder'
            : mode === '3d'
              ? 'models_3d'
              : 'create_game';

      const email = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
      const appId = creatorProfile.userAppId || '';
      const sub =
        (email && userPaidSubscriptions[email]) ||
        (appId && userPaidSubscriptions[appId]) ||
        Object.values(userPaidSubscriptions)[0] ||
        null;
      const gateCheck = isSectionLockedForUser({
        sectionKey: targetSectionKey,
        premiumConfig,
        userSubscription: sub,
      });
      if (gateCheck.locked) {
        handleClose();
        showToast(`"${gateCheck.sectionLabel}" requires active Dark Create Premium.`);
        setPremiumModalOpen(true, gateCheck.sectionLabel);
        return;
      }

      setIsSavingOrCompiling(true);
      setIsInternetError(false);
      setErrorMsg(null);
      setChunkStatusText('Compiling, will compile shortly...');

      const handshakeRes = await backendHandshakeStore.runActionWith60sBackendHandshake({
        actionName: editingProject
          ? `Update Project (${finalGame})`
          : `Create New Project (${finalGame})`,
        category: 'create_project',
        onInternetError: () => {
          setIsInternetError(true);
          setErrorMsg('Internet Error');
          showToast('Internet Error');
        },
      });

      if (!handshakeRes.ok) {
        setIsSavingOrCompiling(false);
        setChunkStatusText(null);
        return;
      }

      // Sequentially transmit project payload in ~5 MB / 6 MB / 7 MB chunks with Auto Data Saver protection
      const serializedProjectPayload = JSON.stringify({
        appName: finalApp,
        gameName: finalGame,
        mode,
        orientation,
        logoUrl,
        screenshots,
        projectData: editingProject?.projectData || null,
      });

      const chunkSaveRes = await backendHandshakeStore.saveProjectInChunksWith60sTimer({
        projectId: editingProject?.id || `proj_${Date.now().toString(36)}`,
        appName: finalGame,
        projectPayloadJson: serializedProjectPayload,
        chunkSizeMbTarget,
        onProgress: (p) => {
          setChunkStatusText(
            `Compiling, will compile shortly... (Chunk ${p.chunkIndex}/${p.totalChunks} · ${p.chunkSizeMbTarget}MB chunking)`
          );
        },
        onInternetError: () => {
          setIsInternetError(true);
          setErrorMsg('Internet Error');
          showToast('Internet Error');
        },
      });

      if (!chunkSaveRes.ok) {
        setIsSavingOrCompiling(false);
        setChunkStatusText(chunkSaveRes.statusMessage);
        return;
      }
      setIsSavingOrCompiling(false);
      setChunkStatusText(null);

      const certId =
        editingProject?.safetyMeta?.certificateNumber ||
        generateDarkCreateCertificateNumber(editingProject?.id || `${finalApp}_${Date.now()}`);

      const safetyMeta: AppSafetyAndDisclosureMeta = {
        ageRating,
        hasAds,
        hasInAppPurchases,
        sharesData,
        sharedDataDetails: sharesData ? sharedDataDetails.trim() : 'No user data shared with third parties.',
        collectsData,
        collectedDataDetails: collectsData
          ? collectedDataDetails.trim()
          : 'No personal user data collected.',
        fileSizeLabel: autoDetectedFileSize.fileSizeLabel,
        fileSizeBytes: autoDetectedFileSize.fileSizeBytes,
        certificateIssuedAt: editingProject?.safetyMeta?.certificateIssuedAt || Date.now(),
        certificateNumber: certId,
      };

      const resolvedCategory =
        (customCategoryInput.trim() || selectedCategory || 'Action').slice(0, 40);

      if (editingProject) {
        updateProjectMeta(editingProject.id, {
          appName: finalApp,
          gameName: finalGame,
          description: description.trim() || 'Built with Dark Create.',
          mode,
          orientation,
          logoUrl,
          screenshots,
          safetyMeta,
        });
        setProjectCategory(editingProject.id, resolvedCategory);
        if (publishToStoreNow) {
          publishProjectToStore(editingProject.id);
        }
        showToast(
          `Updated "${finalGame}" (${resolvedCategory} · ${autoDetectedFileSize.fileSizeLabel} · ${formatAgeRatingLabel(ageRating)}).`
        );
        handleClose();
        return;
      }

      const created = createProject({
        appName: finalApp,
        gameName: finalGame,
        description: description.trim() || 'Built with Dark Create 2D + 3D Studio.',
        mode,
        orientation,
        logoUrl,
        screenshots,
        safetyMeta,
      });
      setProjectCategory(created.id, resolvedCategory);

      if (publishToStoreNow) {
        publishProjectToStore(created.id);
      }

      handleClose();

      if (openImmediately) {
        runtimeManager.stopPlayMode();
        resetTransientWorkspace();
        useRuntimeStore
          .getState()
          .setViewportOrientation(orientation === 'vertical' ? 'portrait' : 'landscape');
        importProject(created.projectData);
        setActiveScreen('studio');
      } else {
        showToast(`Created "${created.gameName}" (${autoDetectedFileSize.fileSizeLabel}).`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save project.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-[#121622] border border-[#28324A] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#202739] flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">
              {editingProject
                ? `Edit & Store Upload Details · ${editingProject.gameName}`
                : 'Create & Upload New Dark Create App / Game'}
            </h3>
            <p className="text-[11px] text-slate-400">
              Includes Data Safety, Age Rating, 5–10 Preview Photos, Auto File Size ({autoDetectedFileSize.fileSizeLabel}) &amp; Dark Create Certificate
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B2233]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* 5 Engine Modes */}
          <div>
            <div className="text-[11px] font-medium text-slate-300 mb-1.5">Engine Mode</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMode('3d');
                  if (!editingProject) setOrientation('horizontal');
                }}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                  mode === '3d'
                    ? 'bg-blue-600/20 border-blue-500 text-white'
                    : 'bg-[#171C2B] border-[#263047] text-slate-400 hover:text-white'
                }`}
              >
                <Box className="w-4 h-4 text-blue-400 shrink-0" />
                <div>
                  <div className="font-semibold">3D Game</div>
                  <div className="text-[10px] text-slate-400">PBR Lights, Mirrors, Smoke &amp; Rigging</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('2d');
                  if (!editingProject) setOrientation('horizontal');
                }}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                  mode === '2d'
                    ? 'bg-purple-600/20 border-purple-500 text-white'
                    : 'bg-[#171C2B] border-[#263047] text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-4 h-4 text-purple-400 shrink-0" />
                <div>
                  <div className="font-semibold">2D Game</div>
                  <div className="text-[10px] text-slate-400">Sprites, Cutouts, Shadows &amp; Touch HUD</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('quiz_game');
                  if (!editingProject) setOrientation('vertical');
                }}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                  mode === 'quiz_game'
                    ? 'bg-cyan-600/20 border-cyan-500 text-white'
                    : 'bg-[#171C2B] border-[#263047] text-slate-400 hover:text-white'
                }`}
              >
                <HelpCircle className="w-4 h-4 text-cyan-400 shrink-0" />
                <div>
                  <div className="font-semibold">Create Quiz Game</div>
                  <div className="text-[10px] text-slate-400">Unlimited Questions, Levels, Options &amp; Ads</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('create_app');
                  if (!editingProject) setOrientation('vertical');
                }}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                  mode === 'create_app'
                    ? 'bg-emerald-600/20 border-emerald-500 text-white'
                    : 'bg-[#171C2B] border-[#263047] text-slate-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="font-semibold">Create App</div>
                  <div className="text-[10px] text-slate-400">Blank Canvas, Nav Drawer, Pages &amp; AdMob</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('code_editor');
                  if (!editingProject) setOrientation('horizontal');
                }}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 transition-colors sm:col-span-2 ${
                  mode === 'code_editor'
                    ? 'bg-amber-600/20 border-amber-500 text-white'
                    : 'bg-[#171C2B] border-[#263047] text-slate-400 hover:text-white'
                }`}
              >
                <Code2 className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="font-semibold">Code Editor (.fs / .fsh / .fsc / Multi-Language)</div>
                  <div className="text-[10px] text-slate-400">
                    FireScript (.fs), FlameFire HTML (.fsh), FireScript CSS (.fsc), HTML/CSS/JS/Python/C++ &amp; Terminal
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Screen Orientation Selector */}
          <div>
            <div className="text-[11px] font-medium text-slate-300 mb-1.5">
              Play &amp; Publish Orientation
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setOrientation('horizontal')}
                className={`px-3 py-2 rounded-xl border text-left transition-colors ${
                  orientation === 'horizontal'
                    ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                    : 'bg-[#171C2B] border-[#263047] text-slate-400 hover:text-white'
                }`}
              >
                <div className="font-semibold">Horizontal (16:9)</div>
                <div className="text-[10px] text-slate-400">Landscape gameplay &amp; wide viewports</div>
              </button>
              <button
                type="button"
                onClick={() => setOrientation('vertical')}
                className={`px-3 py-2 rounded-xl border text-left transition-colors ${
                  orientation === 'vertical'
                    ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                    : 'bg-[#171C2B] border-[#263047] text-slate-400 hover:text-white'
                }`}
              >
                <div className="font-semibold">Vertical (9:16)</div>
                <div className="text-[10px] text-slate-400">Portrait mobile games, quiz &amp; apps</div>
              </button>
            </div>
          </div>

          {/* Names */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300">Game Name</span>
              <input
                type="text"
                value={gameName}
                onChange={(e) => setGameName(e.target.value)}
                placeholder="e.g. Cyber Battle Arena"
                className="w-full bg-[#0D1018] border border-[#252E43] rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-500"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300">App Display Name</span>
              <input
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                placeholder="e.g. Dark Create Battle"
                className="w-full bg-[#0D1018] border border-[#252E43] rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-slate-300">Description</span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe gameplay, story, or Store summary..."
              className="w-full bg-[#0D1018] border border-[#252E43] rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-500 resize-none"
            />
          </label>

          {/* App / Game Category Selector (Comedy, Parkour, Battle Royale, Custom Category, etc.) */}
          <div className="p-3.5 rounded-xl bg-[#0E121B] border border-[#222A3E] space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="font-semibold text-white">
                  App / Game Category (Comedy, Parkour, Battle Royale &amp; More)
                </div>
                <div className="text-[11px] text-slate-400">
                  Select a category or type a custom category for Store discovery &amp; Annual Recap
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
                Active: {customCategoryInput.trim() || selectedCategory}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PREDEFINED_APP_CATEGORIES.map((cat) => {
                const active = !customCategoryInput.trim() && selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setCustomCategoryInput('');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                      active
                        ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                        : 'bg-[#141A29] border-[#26314A] text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={customCategoryInput}
              onChange={(e) => setCustomCategoryInput(e.target.value)}
              placeholder="Or enter a Custom Category (e.g. Anime RPG, Tower Defense, Study App)..."
              className="w-full bg-[#090C14] border border-[#252E43] rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-500"
            />
          </div>

          {/* Logo Picker + Auto File Size Badge */}
          <div className="p-3.5 rounded-xl bg-[#0E121B] border border-[#222A3E] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={logoUrl}
                alt="App Logo"
                className="w-12 h-12 rounded-xl object-cover bg-[#0A0D14] border border-[#2A334B]"
              />
              <div>
                <div className="font-semibold text-white flex items-center gap-2">
                  <span>App / Game Logo</span>
                  <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-[10px] font-mono text-cyan-300 flex items-center gap-1">
                    <HardDrive className="w-3 h-3" />
                    <span>Auto Size: {autoDetectedFileSize.fileSizeLabel}</span>
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Shown on Home Lobby cards, Store listing &amp; Android APK
                </div>
              </div>
            </div>
            <label className="px-3 py-1.5 rounded-lg bg-[#1A2133] hover:bg-[#242E46] border border-[#2C3650] text-slate-200 cursor-pointer flex items-center gap-1.5 shrink-0">
              <Upload className="w-3.5 h-3.5 text-blue-400" />
              <span>Pick Logo</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </label>
          </div>

          {/* Screenshots Picker (5-10 photos recommended, up to 10 photos) */}
          <div className="p-3.5 rounded-xl bg-[#0E121B] border border-[#222A3E] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-white flex items-center gap-2">
                  <span>Store Preview Screenshots ({screenshots.length}/10)</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      screenshots.length >= 5
                        ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                        : 'bg-amber-500/15 border border-amber-500/40 text-amber-300'
                    }`}
                  >
                    5–10 Photos Recommended
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Upload multiple preview photos (5–10 images supported) for the App Detail page
                </div>
              </div>
              <label
                className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 shrink-0 ${
                  screenshots.length >= 10
                    ? 'bg-[#141925] border-[#22293A] text-slate-500 cursor-not-allowed'
                    : 'bg-[#1A2133] hover:bg-[#242E46] border-[#2C3650] text-slate-200 cursor-pointer'
                }`}
              >
                <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
                <span>Add Photos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={screenshots.length >= 10}
                  onChange={handleScreenshotsUpload}
                  className="hidden"
                />
              </label>
            </div>

            {screenshots.length > 0 && (
              <div className="grid grid-cols-5 gap-2">
                {screenshots.map((shot, idx) => (
                  <div
                    key={idx}
                    className="relative group rounded-lg overflow-hidden border border-[#28324B] aspect-video bg-[#080A0F]"
                  >
                    <img src={shot} alt={`Screenshot ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setScreenshots((prev) => prev.filter((_, i) => i !== idx))
                      }
                      title="Remove photo"
                      className="absolute top-1 right-1 p-1 rounded bg-black/75 text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Store Upload Form: Age Rating, Ads, Purchases, Data Sharing & Data Collection */}
          <div className="p-4 rounded-xl bg-[#0E121B] border border-[#25304A] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#F5C542]" />
                <span className="font-semibold text-white">
                  Store Safety, Age Rating, Ads &amp; Data Disclosures
                </span>
              </div>
              <span className="text-[11px] text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Dark Create Certificate Eligible</span>
              </span>
            </div>

            {/* Age Rating Selector: All Ages, Under 18, 18+ */}
            <div>
              <div className="text-[11px] font-medium text-slate-300 mb-1.5">
                Age Rating (Displayed on App Card &amp; Detail Page)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'all_ages' as AppAgeRating,
                      title: 'All Ages (Everyone)',
                      sub: 'Safe for all players & families',
                    },
                    {
                      id: 'under_18' as AppAgeRating,
                      title: 'Under 18 (Teen)',
                      sub: 'Suitable for teens & under 18',
                    },
                    {
                      id: '18_plus' as AppAgeRating,
                      title: '18+ (Adults Only)',
                      sub: 'Mature content / 18+ rating',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAgeRating(opt.id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                      ageRating === opt.id
                        ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                        : 'bg-[#151B29] border-[#263047] text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="font-semibold text-xs">{opt.title}</div>
                    <div className="text-[10px] text-slate-400">{opt.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Ads (Yes / No) & In-App Purchases (Yes / No) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#131826] border border-[#222C42] flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">Contains Ads</div>
                  <div className="text-[10px] text-slate-400">Does this app show ads?</div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setHasAds(true)}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      hasAds
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0B0F18] text-slate-400 border border-[#252E44]'
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasAds(false)}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      !hasAds
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#0B0F18] text-slate-400 border border-[#252E44]'
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#131826] border border-[#222C42] flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">In-App Purchases</div>
                  <div className="text-[10px] text-slate-400">Offers paid items or upgrades?</div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setHasInAppPurchases(true)}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      hasInAppPurchases
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0B0F18] text-slate-400 border border-[#252E44]'
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasInAppPurchases(false)}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      !hasInAppPurchases
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#0B0F18] text-slate-400 border border-[#252E44]'
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>
            </div>

            {/* Data Sharing (Yes / No + Conditional Input) */}
            <div className="p-3 rounded-xl bg-[#131826] border border-[#222C42] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">Data Sharing (Yes / No)</div>
                  <div className="text-[10px] text-slate-400">
                    Does this app share user data with third parties or external services?
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSharesData(true)}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      sharesData
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0B0F18] text-slate-400 border border-[#252E44]'
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setSharesData(false)}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      !sharesData
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#0B0F18] text-slate-400 border border-[#252E44]'
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>
              {sharesData && (
                <label className="block space-y-1 pt-1">
                  <span className="text-[11px] font-medium text-amber-300">
                    What data is shared? (Required when Yes)
                  </span>
                  <input
                    type="text"
                    value={sharedDataDetails}
                    onChange={(e) => setSharedDataDetails(e.target.value)}
                    placeholder="e.g. Public leaderboard score, username, or analytics events..."
                    className="w-full bg-[#090C12] border border-amber-500/40 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                </label>
              )}
            </div>

            {/* Data Collection (Yes / No + Conditional Input) */}
            <div className="p-3 rounded-xl bg-[#131826] border border-[#222C42] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">Data Collection (Yes / No)</div>
                  <div className="text-[10px] text-slate-400">
                    Does this app collect user profile, email, gameplay, or device data?
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCollectsData(true)}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      collectsData
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0B0F18] text-slate-400 border border-[#252E44]'
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollectsData(false)}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      !collectsData
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#0B0F18] text-slate-400 border border-[#252E44]'
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>
              {collectsData && (
                <label className="block space-y-1 pt-1">
                  <span className="text-[11px] font-medium text-amber-300">
                    Which data is collected? (Required when Yes)
                  </span>
                  <input
                    type="text"
                    value={collectedDataDetails}
                    onChange={(e) => setCollectedDataDetails(e.target.value)}
                    placeholder="e.g. Player nickname, cloud save progress, high score..."
                    className="w-full bg-[#090C12] border border-amber-500/40 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                </label>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={publishToStoreNow}
                onChange={(e) => setPublishToStoreNow(e.target.checked)}
                className="accent-emerald-500 w-4 h-4"
              />
              <Store className="w-3.5 h-3.5 text-emerald-400" />
              <span>Upload / List on Dark Create Store with Certificate</span>
            </label>

            {!editingProject && (
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={openImmediately}
                  onChange={(e) => setOpenImmediately(e.target.checked)}
                  className="accent-blue-500 w-4 h-4"
                />
                <span>Open in Dark Create Studio right after creating</span>
              </label>
            )}
          </div>

          {/* Chunked Project Saving (5MB / 6MB / 7MB Chunks) & Auto Data Saver */}
          <div className="p-3 rounded-xl bg-[#0D121D] border border-[#232D44] flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold text-white">
                Chunked Project Saver &amp; Auto Data Saver (Render-Safe)
              </div>
              <div className="text-[10px] text-slate-400">
                Splits heavy 2D/3D/media saves into sequential chunks with 60s timer &amp; background retry queue
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {([5, 6, 7] as const).map((mb) => (
                <button
                  key={mb}
                  type="button"
                  onClick={() => setChunkSizeMbTarget(mb)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    chunkSizeMbTarget === mb
                      ? 'bg-[#D4AF37] text-[#090B10]'
                      : 'bg-[#171E2E] text-slate-300 hover:text-white'
                  }`}
                >
                  ~{mb} MB / Chunk
                </button>
              ))}
            </div>
          </div>

          {chunkStatusText && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/45 text-amber-200 text-xs font-medium flex items-center justify-between gap-2">
              <span>{chunkStatusText}</span>
              <span className="text-[10px] font-mono text-amber-300">Auto Data Saver Active</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/45 text-rose-100 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-white">
                  {isInternetError ? 'Internet Error' : 'Validation Notice'}
                </div>
                <div className="text-rose-200/90 text-[11px] mt-0.5">{errorMsg}</div>
              </div>
              {isInternetError && (
                <button
                  type="button"
                  onClick={(ev) => {
                    void handleSubmit(ev as unknown as React.FormEvent);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-semibold"
                >
                  Retry Backend Request
                </button>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-[#1F2739] flex justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-lg bg-[#1A202F] hover:bg-[#242C40] text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingOrCompiling}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold"
            >
              {isSavingOrCompiling
                ? 'Compiling, will compile shortly...'
                : editingProject
                  ? 'Save & Update Store Listing'
                  : 'Create & Upload Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
