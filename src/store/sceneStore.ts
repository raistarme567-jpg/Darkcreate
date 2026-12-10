import { create } from 'zustand';
import {
  createInitialProject,
  loadProjectFromLocal,
  saveProjectToLocal,
} from '../services/ProjectService';
import {
  createDefaultCodeEditorFiles,
  createStarterContentForFile,
  detectLanguageFromFilename,
} from '../services/AppQuizCodeAndFsService';
import { compileFireScript } from '../firescript';
import type {
  AnimationBoneTarget,
  AnimationClipData,
  AnimationProperty,
} from '../types/animation';
import type {
  GameObject,
  HudOrientationLayout,
  MaterialConfig,
  Vec3,
} from '../types/object';
import type {
  AspectRatioMode,
  CodeEditorFile,
  GameScene,
  LeaderboardEntry,
  ProjectData,
  QuizQuestion,
  SceneBackground2D,
  SceneLightingSettings,
  SceneType,
} from '../types/scene';

interface SceneStoreState {
  project: ProjectData;
  savedSnapshot: ProjectData;
  hasUnsavedChanges: boolean;
  selectedObjectId: string | null;
  historyPast: ProjectData[];
  historyFuture: ProjectData[];
  lastSavedAt: string | null;

  // Derived helpers
  getActiveScene: () => GameScene;
  getSelectedObject: () => GameObject | null;

  // Project actions
  setProjectName: (name: string) => void;
  saveProject: () => void;
  discardSessionChanges: () => void;
  loadSavedProject: () => boolean;
  importProject: (project: ProjectData) => void;
  updateEngineSettings: (patch: Partial<ProjectData['settings']>) => void;
  undo: () => void;
  redo: () => void;

  // Scene CRUD
  setActiveScene: (sceneId: string) => void;
  createScene: (type: SceneType, name?: string) => void;
  renameScene: (sceneId: string, name: string) => void;
  duplicateScene: (sceneId: string) => void;
  deleteScene: (sceneId: string) => void;
  setSceneAspectRatio: (mode: AspectRatioMode, custom?: [number, number]) => void;
  updateSceneLighting: (patch: Partial<SceneLightingSettings>) => void;
  updateSceneBackground2D: (patch: Partial<SceneBackground2D>) => void;

  // Object CRUD
  selectObject: (objectId: string | null) => void;
  addObject: (obj: GameObject) => void;
  updateObject: (objectId: string, patch: Partial<GameObject>, recordHistory?: boolean) => void;
  updateObjectTransform: (
    objectId: string,
    patch: { position?: Vec3; rotation?: Vec3; scale?: Vec3 },
    recordHistory?: boolean
  ) => void;
  updateObjectMaterial: (objectId: string, patch: Partial<MaterialConfig>) => void;
  updateObjectScript: (objectId: string, script: string) => void;
  renameObject: (objectId: string, name: string) => void;
  duplicateObject: (objectId: string) => void;
  deleteObject: (objectId: string) => void;
  toggleObjectVisibility: (objectId: string) => void;
  attachObject: (sourceId: string, targetId: string | null) => void;
  assignAnimationToObject: (objectId: string, animationId: string | null) => void;
  updateHudOrientationLayout: (
    objectId: string,
    orientation: 'portrait' | 'landscape',
    patch: Partial<HudOrientationLayout>
  ) => void;
  linkControlTo3dScene: (
    objectId: string,
    target3dSceneId: string | null,
    mode: 'none' | 'connect' | 'on_screen',
    targetCharacterId?: string | null
  ) => void;
  replaceImageWithTransparentSprite: (objectId: string, pngDataUrl: string) => void;
  connectObjectToTargetPage: (objectId: string, targetPageName: string | undefined) => void;

  // Code Editor file CRUD
  addCodeEditorFile: (fileName: string, initialContent?: string) => void;
  updateCodeEditorFile: (fileId: string, content: string) => void;
  renameCodeEditorFile: (fileId: string, newName: string) => void;
  deleteCodeEditorFile: (fileId: string) => void;
  setActiveCodeEditorFile: (fileId: string) => void;

  // Quiz, App Pages & Leaderboard actions
  addQuizLevel: (levelName: string) => void;
  setActiveQuizLevel: (levelName: string) => void;
  addQuizQuestion: (question: Omit<QuizQuestion, 'id'>) => void;
  updateQuizQuestion: (id: string, patch: Partial<QuizQuestion>) => void;
  deleteQuizQuestion: (id: string) => void;
  recordQuizLeaderboardScore: (entry: Omit<LeaderboardEntry, 'id' | 'updatedAt'>) => void;
  addAppSection: (title: string, targetPageName: string, createNewPage?: boolean) => void;
  createLeaderboardPage: () => void;

  // Prefabs
  saveObjectAsPrefab: (objectId: string) => void;
  instantiatePrefab: (prefabId: string) => void;
  deletePrefab: (prefabId: string) => void;

  // Animation clips
  addAnimationClip: (clip: AnimationClipData) => void;
  updateAnimationClip: (clipId: string, patch: Partial<AnimationClipData>) => void;
  upsertKeyframe: (
    clipId: string,
    bone: AnimationBoneTarget,
    property: AnimationProperty,
    time: number,
    value: [number, number, number]
  ) => void;
  deleteKeyframe: (clipId: string, trackId: string, keyframeId: string) => void;
}

const initialProject = loadProjectFromLocal() || createInitialProject();

function pushHistory(state: SceneStoreState): {
  historyPast: ProjectData[];
  historyFuture: ProjectData[];
  hasUnsavedChanges: boolean;
} {
  const snapshot = structuredClone(state.project);
  return {
    historyPast: [...state.historyPast.slice(-24), snapshot],
    historyFuture: [],
    hasUnsavedChanges: true,
  };
}

export const useSceneStore = create<SceneStoreState>((set, get) => ({
  project: initialProject,
  savedSnapshot: structuredClone(initialProject),
  hasUnsavedChanges: false,
  selectedObjectId: initialProject.scenes[0]?.objects[0]?.id ?? null,
  historyPast: [],
  historyFuture: [],
  lastSavedAt: null,

  getActiveScene: () => {
    const { project } = get();
    return (
      project.scenes.find((s) => s.id === project.activeSceneId) || project.scenes[0]
    );
  },

  getSelectedObject: () => {
    const { project, selectedObjectId: id } = get();
    if (!id) return null;
    const scene = get().getActiveScene();
    const inActive = scene?.objects.find((o) => o.id === id);
    if (inActive) return inActive;
    for (const sc of project.scenes) {
      const found = sc.objects.find((o) => o.id === id);
      if (found) return found;
    }
    return null;
  },

  setProjectName: (name) =>
    set((state) => ({
      ...pushHistory(state),
      project: { ...state.project, name },
    })),

  saveProject: () => {
    const { project } = get();
    saveProjectToLocal(project);
    set({
      savedSnapshot: structuredClone(project),
      hasUnsavedChanges: false,
      lastSavedAt: new Date().toLocaleTimeString(),
    });
  },

  discardSessionChanges: () => {
    const { savedSnapshot } = get();
    const restored = structuredClone(savedSnapshot);
    set({
      project: restored,
      hasUnsavedChanges: false,
      selectedObjectId: restored.scenes[0]?.objects[0]?.id ?? null,
      historyPast: [],
      historyFuture: [],
    });
  },

  loadSavedProject: () => {
    const loaded = loadProjectFromLocal();
    if (!loaded) return false;
    set({
      project: loaded,
      savedSnapshot: structuredClone(loaded),
      hasUnsavedChanges: false,
      selectedObjectId: loaded.scenes[0]?.objects[0]?.id ?? null,
      historyPast: [],
      historyFuture: [],
    });
    return true;
  },

  importProject: (project) => {
    const cloned = structuredClone(project);
    set({
      project: cloned,
      savedSnapshot: structuredClone(cloned),
      hasUnsavedChanges: false,
      selectedObjectId: cloned.scenes[0]?.objects[0]?.id ?? null,
      historyPast: [],
      historyFuture: [],
    });
    saveProjectToLocal(cloned);
  },

  updateEngineSettings: (patch) =>
    set((state) => ({
      hasUnsavedChanges: true,
      project: {
        ...state.project,
        settings: { ...state.project.settings, ...patch },
      },
    })),

  undo: () =>
    set((state) => {
      if (state.historyPast.length === 0) return state;
      const previous = state.historyPast[state.historyPast.length - 1];
      const nextPast = state.historyPast.slice(0, -1);
      return {
        project: previous,
        hasUnsavedChanges: true,
        historyPast: nextPast,
        historyFuture: [structuredClone(state.project), ...state.historyFuture.slice(0, 24)],
      };
    }),

  redo: () =>
    set((state) => {
      if (state.historyFuture.length === 0) return state;
      const next = state.historyFuture[0];
      const remainingFuture = state.historyFuture.slice(1);
      return {
        project: next,
        hasUnsavedChanges: true,
        historyPast: [...state.historyPast.slice(-24), structuredClone(state.project)],
        historyFuture: remainingFuture,
      };
    }),

  setActiveScene: (sceneId) => {
    set((state) => {
      const targetScene = state.project.scenes.find((s) => s.id === sceneId);
      if (!targetScene) return state;

      // Ensure code_editor scenes always have persisted codeFiles in store
      const updatedScenes = state.project.scenes.map((s) => {
        if (s.id === sceneId && s.type === 'code_editor' && (!s.codeFiles || s.codeFiles.length === 0)) {
          const files = createDefaultCodeEditorFiles(`${state.project.name} (${s.name})`);
          return {
            ...s,
            codeFiles: files,
            activeCodeFileId: files[0]?.id,
          };
        }
        return s;
      });

      return {
        project: {
          ...state.project,
          activeSceneId: sceneId,
          scenes: updatedScenes,
        },
        selectedObjectId: targetScene.objects[0]?.id ?? null,
      };
    });
  },

  createScene: (type, name) =>
    set((state) => {
      const count = state.project.scenes.filter((s) => s.type === type).length + 1;
      const defaultName =
        type === '3d'
          ? `Scene_3D_${count}`
          : type === '2d'
            ? `Scene_2D_${count}`
            : type === 'quiz_game'
              ? `Quiz_Page_${count}`
              : type === 'code_editor'
                ? `Workspace ${count}`
                : `App_Page_${count}`;
      const sceneName = name || defaultName;
      const defaultAspect: GameScene['aspectRatio'] =
        state.project.defaultOrientation === 'vertical'
          ? '9:16'
          : state.project.defaultOrientation === 'horizontal'
          ? '16:9'
          : type === 'quiz_game' || type === 'create_app'
          ? '9:16'
          : '16:9';
      const defaultCodeFiles =
        type === 'code_editor'
          ? createDefaultCodeEditorFiles(`${state.project.name} (${sceneName})`)
          : undefined;
      const newScene: GameScene = {
        id: `scene_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: sceneName,
        type,
        aspectRatio: defaultAspect,
        customAspect: defaultAspect === '9:16' ? [9, 16] : [16, 9],
        objects:
          type === '3d'
            ? [
                {
                  id: `cam_${Date.now().toString(36)}`,
                  name: 'Main_Camera',
                  type: 'camera_main',
                  position: { x: 0, y: 4, z: 9 },
                  rotation: { x: -18, y: 0, z: 0 },
                  scale: { x: 1, y: 1, z: 1 },
                  material: {
                    color: '#06B6D4',
                    roughness: 0.4,
                    metalness: 0.5,
                    opacity: 1,
                    emissive: '#06B6D4',
                    emissiveIntensity: 0.2,
                    smoothingAngle: 30,
                    segments: 12,
                    pivotMode: 'center',
                  },
                  fireScript: 'on start:\n  camera = Main_Camera',
                  attachedTo: null,
                  animationId: null,
                  visible: true,
                  zIndex: 4,
                  cameraConfig: {
                    fov: 50,
                    distance: 8,
                    height: 3.5,
                    zoom: 1,
                    followTargetId: null,
                    smoothness: 6,
                  },
                },
                {
                  id: `cube_${Date.now().toString(36)}`,
                  name: 'Cube',
                  type: 'cube',
                  position: { x: 0, y: 0, z: 0 },
                  rotation: { x: 0, y: 0, z: 0 },
                  scale: { x: 1, y: 1, z: 1 },
                  material: {
                    color: '#CBD5E1',
                    roughness: 0.4,
                    metalness: 0.3,
                    opacity: 1,
                    emissive: '#000000',
                    emissiveIntensity: 0,
                    smoothingAngle: 30,
                    segments: 8,
                    pivotMode: 'bottom',
                  },
                  fireScript: 'on start:\n  speed = 4p',
                  attachedTo: null,
                  animationId: null,
                  visible: true,
                  zIndex: 5,
                },
              ]
            : [],
        quizData:
          type === 'quiz_game'
            ? { levels: ['Level 1'], activeLevel: 'Level 1', questions: [] }
            : undefined,
        appSections: type === 'quiz_game' || type === 'create_app' ? [] : undefined,
        leaderboardEntries: type === 'quiz_game' ? [] : undefined,
        codeFiles: defaultCodeFiles,
        activeCodeFileId: defaultCodeFiles?.[0]?.id,
        cameraSettings: {
          activeCameraId: null,
          orbitTarget: [0, 0.5, 0],
          orbitPosition: [7, 5, 9],
          fov: 50,
          zoom2d: 1,
          pan2d: [0, 0],
        },
        lightingSettings: {
          skyColor: '#111622',
          fogColor: '#111622',
          fogDensity: 0.018,
          ambientIntensity: 0.75,
          sunIntensity: 2.0,
          sunColor: '#FFF2DC',
          exposure: 1.1,
          skyPreset: 'studio_slate',
        },
        background2D: {
          color: '#0D1320',
          gradientBottom: '#1B253A',
          gridVisible: type !== 'quiz_game' && type !== 'create_app' && type !== 'code_editor',
        },
      };

      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          activeSceneId: newScene.id,
          scenes: [...state.project.scenes, newScene],
        },
        selectedObjectId: newScene.objects[0]?.id ?? null,
      };
    }),

  renameScene: (sceneId, name) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) => (s.id === sceneId ? { ...s, name } : s)),
      },
    })),

  duplicateScene: (sceneId) =>
    set((state) => {
      const source = state.project.scenes.find((s) => s.id === sceneId);
      if (!source) return state;
      const wsCount = state.project.scenes.filter((s) => s.type === source.type).length + 1;
      const cloned = structuredClone(source);
      const copySalt = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const clonedFiles = cloned.codeFiles?.map((f, idx) => ({
        ...f,
        id: `codefile_${copySalt}_${idx + 1}`,
      }));
      const copy: GameScene = {
        ...cloned,
        id: `scene_${copySalt}`,
        name: source.type === 'code_editor' ? `Workspace ${wsCount}` : `${source.name}_Copy`,
        codeFiles: clonedFiles,
        activeCodeFileId: clonedFiles?.[0]?.id,
      };
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          activeSceneId: copy.id,
          scenes: [...state.project.scenes, copy],
        },
        selectedObjectId: copy.objects[0]?.id ?? null,
      };
    }),

  deleteScene: (sceneId) =>
    set((state) => {
      if (state.project.scenes.length <= 1) return state;
      const remaining = state.project.scenes.filter((s) => s.id !== sceneId);
      const nextActive =
        state.project.activeSceneId === sceneId ? remaining[0].id : state.project.activeSceneId;
      const activeObj = remaining.find((s) => s.id === nextActive)?.objects[0]?.id ?? null;
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          activeSceneId: nextActive,
          scenes: remaining,
        },
        selectedObjectId: activeObj,
      };
    }),

  setSceneAspectRatio: (aspectRatio, customAspect) =>
    set((state) => ({
      hasUnsavedChanges: true,
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId
            ? { ...s, aspectRatio, customAspect: customAspect ?? s.customAspect }
            : s
        ),
      },
    })),

  updateSceneLighting: (patch) =>
    set((state) => ({
      hasUnsavedChanges: true,
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId
            ? { ...s, lightingSettings: { ...s.lightingSettings, ...patch } }
            : s
        ),
      },
    })),

  updateSceneBackground2D: (patch) =>
    set((state) => ({
      hasUnsavedChanges: true,
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId
            ? { ...s, background2D: { ...s.background2D, ...patch } }
            : s
        ),
      },
    })),

  selectObject: (objectId) => set({ selectedObjectId: objectId }),

  addObject: (obj) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId
            ? { ...s, objects: [...s.objects, obj] }
            : s
        ),
      },
      selectedObjectId: obj.id,
    })),

  updateObject: (objectId, patch, recordHistory = false) =>
    set((state) => ({
      ...(recordHistory ? pushHistory(state) : { hasUnsavedChanges: true }),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId ||
          (s.isHudScene && s.linkedTarget3dId === state.project.activeSceneId) ||
          s.objects.some((o) => o.id === objectId)
            ? {
                ...s,
                objects: s.objects.map((o) => (o.id === objectId ? { ...o, ...patch } : o)),
              }
            : s
        ),
      },
    })),

  updateObjectTransform: (objectId, patch, recordHistory = false) =>
    set((state) => {
      const safeVec = (incoming: Vec3 | undefined, fallback: Vec3): Vec3 => {
        if (!incoming) return fallback;
        return {
          x: Number.isFinite(incoming.x) ? Math.max(-5000, Math.min(5000, incoming.x)) : fallback.x,
          y: Number.isFinite(incoming.y) ? Math.max(-5000, Math.min(5000, incoming.y)) : fallback.y,
          z: Number.isFinite(incoming.z) ? Math.max(-5000, Math.min(5000, incoming.z)) : fallback.z,
        };
      };
      return {
        ...(recordHistory ? pushHistory(state) : { hasUnsavedChanges: true }),
        project: {
          ...state.project,
          scenes: state.project.scenes.map((s) =>
            s.id === state.project.activeSceneId ||
            (s.isHudScene && s.linkedTarget3dId === state.project.activeSceneId)
              ? {
                  ...s,
                  objects: s.objects.map((o) =>
                    o.id === objectId
                      ? {
                          ...o,
                          position: safeVec(patch.position, o.position),
                          rotation: safeVec(patch.rotation, o.rotation),
                          scale: safeVec(patch.scale, o.scale),
                        }
                      : o
                  ),
                }
              : s
          ),
        },
      };
    }),

  updateObjectMaterial: (objectId, patch) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId ||
          (s.isHudScene && s.linkedTarget3dId === state.project.activeSceneId)
            ? {
                ...s,
                objects: s.objects.map((o) =>
                  o.id === objectId ? { ...o, material: { ...o.material, ...patch } } : o
                ),
              }
            : s
        ),
      },
    })),

  updateObjectScript: (objectId, script) => {
    try {
      compileFireScript(script);
    } catch {
      // safe non-blocking compile check for C++/C#/C/FireScript
    }
    set((state) => ({
      hasUnsavedChanges: true,
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId ||
          (s.isHudScene && s.linkedTarget3dId === state.project.activeSceneId) ||
          s.objects.some((o) => o.id === objectId)
            ? {
                ...s,
                objects: s.objects.map((o) =>
                  o.id === objectId ? { ...o, fireScript: script } : o
                ),
              }
            : s
        ),
      },
    }));
  },

  renameObject: (objectId, name) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId ||
          (s.isHudScene && s.linkedTarget3dId === state.project.activeSceneId)
            ? {
                ...s,
                objects: s.objects.map((o) => (o.id === objectId ? { ...o, name } : o)),
              }
            : s
        ),
      },
    })),

  duplicateObject: (objectId) =>
    set((state) => {
      const scene = state.project.scenes.find((s) => s.id === state.project.activeSceneId);
      const source = scene?.objects.find((o) => o.id === objectId);
      if (!source) return state;
      const cloned = structuredClone(source);
      if (cloned.hudLayout) {
        cloned.hudLayout = {
          ...cloned.hudLayout,
          portrait: {
            ...cloned.hudLayout.portrait,
            placed: true,
            xPct: Math.min(92, (cloned.hudLayout.portrait?.xPct ?? 50) + 6),
            yPct: Math.min(92, (cloned.hudLayout.portrait?.yPct ?? 50) + 6),
          },
          landscape: {
            ...cloned.hudLayout.landscape,
            placed: true,
            xPct: Math.min(92, (cloned.hudLayout.landscape?.xPct ?? 50) + 6),
            yPct: Math.min(92, (cloned.hudLayout.landscape?.yPct ?? 50) + 6),
          },
        };
      }
      const copy: GameObject = {
        ...cloned,
        id: `obj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: `${source.name}_Copy`,
        position: {
          x: (Number.isFinite(source.position.x) ? source.position.x : 0) + (source.type.endsWith('_2d') ? 44 : 1.5),
          y: (Number.isFinite(source.position.y) ? source.position.y : 0) + (source.type.endsWith('_2d') ? 24 : 0),
          z: (Number.isFinite(source.position.z) ? source.position.z : 0) + (source.type.endsWith('_2d') ? 0 : 1.5),
        },
      };
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          scenes: state.project.scenes.map((s) =>
            s.id === state.project.activeSceneId
              ? { ...s, objects: [...s.objects, copy] }
              : s
          ),
        },
        selectedObjectId: copy.id,
      };
    }),

  deleteObject: (objectId) =>
    set((state) => {
      const scene = state.project.scenes.find((s) => s.id === state.project.activeSceneId);
      if (!scene) return state;
      const remaining = scene.objects
        .filter((o) => o.id !== objectId)
        .map((o) => (o.attachedTo === objectId ? { ...o, attachedTo: null } : o));
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          scenes: state.project.scenes.map((s) =>
            s.id === state.project.activeSceneId ? { ...s, objects: remaining } : s
          ),
        },
        selectedObjectId:
          state.selectedObjectId === objectId ? remaining[0]?.id ?? null : state.selectedObjectId,
      };
    }),

  toggleObjectVisibility: (objectId) =>
    set((state) => ({
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId
            ? {
                ...s,
                objects: s.objects.map((o) =>
                  o.id === objectId ? { ...o, visible: !o.visible } : o
                ),
              }
            : s
        ),
      },
    })),

  attachObject: (sourceId, targetId) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId ||
          (s.isHudScene && s.linkedTarget3dId === state.project.activeSceneId) ||
          s.objects.some((o) => o.id === sourceId)
            ? {
                ...s,
                objects: s.objects.map((o) =>
                  o.id === sourceId ? { ...o, attachedTo: targetId } : o
                ),
              }
            : s
        ),
      },
    })),

  assignAnimationToObject: (objectId, animationId) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId
            ? {
                ...s,
                objects: s.objects.map((o) =>
                  o.id === objectId ? { ...o, animationId } : o
                ),
              }
            : s
        ),
      },
    })),

  updateHudOrientationLayout: (objectId, orientation, patch) =>
    set((state) => ({
      hasUnsavedChanges: true,
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId ||
          (s.isHudScene && s.linkedTarget3dId === state.project.activeSceneId)
            ? {
                ...s,
                objects: s.objects.map((o) => {
                  if (o.id !== objectId) return o;
                  const defaultOrient: HudOrientationLayout = {
                    placed: true,
                    xPct: 50,
                    yPct: 50,
                    sizePx: 88,
                    opacity: 0.96,
                    rotation: 0,
                  };
                  const existingHud = o.hudLayout ?? {
                    portrait: { ...defaultOrient },
                    landscape: { ...defaultOrient },
                    deadZone: 0.12,
                    label: o.textContent || o.name,
                  };
                  const prevOrient = existingHud[orientation] ?? defaultOrient;
                  const nextXPct =
                    patch.xPct !== undefined && Number.isFinite(patch.xPct)
                      ? Math.max(2, Math.min(98, patch.xPct))
                      : prevOrient.xPct;
                  const nextYPct =
                    patch.yPct !== undefined && Number.isFinite(patch.yPct)
                      ? Math.max(2, Math.min(98, patch.yPct))
                      : prevOrient.yPct;
                  const nextSizePx =
                    patch.sizePx !== undefined && Number.isFinite(patch.sizePx)
                      ? Math.max(28, Math.min(420, patch.sizePx))
                      : prevOrient.sizePx;
                  const nextOpacity =
                    patch.opacity !== undefined && Number.isFinite(patch.opacity)
                      ? Math.max(0.1, Math.min(1, patch.opacity))
                      : prevOrient.opacity;
                  const nextRotation =
                    patch.rotation !== undefined && Number.isFinite(patch.rotation)
                      ? patch.rotation
                      : prevOrient.rotation;
                  return {
                    ...o,
                    hudLayout: {
                      ...existingHud,
                      [orientation]: {
                        placed: patch.placed ?? prevOrient.placed ?? true,
                        xPct: nextXPct,
                        yPct: nextYPct,
                        sizePx: nextSizePx,
                        opacity: nextOpacity,
                        rotation: nextRotation,
                      },
                    },
                  };
                }),
              }
            : s
        ),
      },
    })),

  saveObjectAsPrefab: (objectId) =>
    set((state) => {
      const scene = state.project.scenes.find((s) => s.id === state.project.activeSceneId);
      const source = scene?.objects.find((o) => o.id === objectId);
      if (!source) return state;
      const existingPrefabs = state.project.prefabs || [];
      const prefab: GameObject = {
        ...structuredClone(source),
        id: `prefab_${Date.now().toString(36)}`,
        name: `${source.name}_Prefab`,
      };
      const cleanNameMatch = existingPrefabs.findIndex(
        (p) => p.name.toLowerCase() === source.name.toLowerCase()
      );
      let nextPrefabs: GameObject[];
      if (cleanNameMatch >= 0) {
        prefab.name = source.name;
        nextPrefabs = existingPrefabs.map((p, idx) => (idx === cleanNameMatch ? prefab : p));
      } else {
        prefab.name = source.name;
        nextPrefabs = [...existingPrefabs, prefab];
      }
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          prefabs: nextPrefabs,
        },
      };
    }),

  instantiatePrefab: (prefabId) =>
    set((state) => {
      const prefab = (state.project.prefabs || []).find((p) => p.id === prefabId);
      if (!prefab) return state;
      const instance: GameObject = {
        ...structuredClone(prefab),
        id: `obj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        prefabId: prefab.id,
        position: {
          x: Number((prefab.position.x + (Math.random() - 0.5) * 2).toFixed(2)),
          y: prefab.position.y,
          z: Number((prefab.position.z + (Math.random() - 0.5) * 2).toFixed(2)),
        },
      };
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          scenes: state.project.scenes.map((s) =>
            s.id === state.project.activeSceneId
              ? { ...s, objects: [...s.objects, instance] }
              : s
          ),
        },
        selectedObjectId: instance.id,
      };
    }),

  deletePrefab: (prefabId) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        prefabs: (state.project.prefabs || []).filter((p) => p.id !== prefabId),
      },
    })),

  addAnimationClip: (clip) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        animations: [...state.project.animations, clip],
      },
    })),

  updateAnimationClip: (clipId, patch) =>
    set((state) => ({
      hasUnsavedChanges: true,
      project: {
        ...state.project,
        animations: state.project.animations.map((a) =>
          a.id === clipId ? { ...a, ...patch } : a
        ),
      },
    })),

  upsertKeyframe: (clipId, bone, property, time, value) =>
    set((state) => {
      const roundedTime = Math.round(time * 20) / 20;
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          animations: state.project.animations.map((clip) => {
            if (clip.id !== clipId) return clip;
            const existingTrack = clip.tracks.find(
              (t) => t.bone === bone && t.property === property
            );
            if (existingTrack) {
              const filtered = existingTrack.keyframes.filter(
                (k) => Math.abs(k.time - roundedTime) > 0.03
              );
              const nextKfs = [
                ...filtered,
                {
                  id: `kf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 4)}`,
                  time: roundedTime,
                  value,
                },
              ].sort((a, b) => a.time - b.time);
              return {
                ...clip,
                tracks: clip.tracks.map((t) =>
                  t.id === existingTrack.id ? { ...t, keyframes: nextKfs } : t
                ),
              };
            }
            return {
              ...clip,
              tracks: [
                ...clip.tracks,
                {
                  id: `tr_${Date.now().toString(36)}`,
                  bone,
                  property,
                  keyframes: [
                    {
                      id: `kf_${Date.now().toString(36)}`,
                      time: roundedTime,
                      value,
                    },
                  ],
                },
              ],
            };
          }),
        },
      };
    }),

  linkControlTo3dScene: (objectId, target3dSceneId, mode, targetCharacterId) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) => {
          const updatedObjects = s.objects.map((o) => {
            if (o.id !== objectId) return o;
            return {
              ...o,
              linked3dSceneId: mode === 'none' ? null : target3dSceneId,
              linkMode: mode,
              attachedTo: targetCharacterId !== undefined ? targetCharacterId : o.attachedTo,
            };
          });
          const currentOverlays = (s.hudOverlayIds || []).filter((id) => id !== objectId);
          const nextOverlays =
            s.type === '3d' && s.id === target3dSceneId && mode === 'on_screen'
              ? [...currentOverlays, objectId]
              : currentOverlays;
          return {
            ...s,
            objects: updatedObjects,
            hudOverlayIds: nextOverlays,
          };
        }),
      },
    })),

  deleteKeyframe: (clipId, trackId, keyframeId) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        animations: state.project.animations.map((clip) =>
          clip.id === clipId
            ? {
                ...clip,
                tracks: clip.tracks.map((t) =>
                  t.id === trackId
                    ? { ...t, keyframes: t.keyframes.filter((k) => k.id !== keyframeId) }
                    : t
                ),
              }
            : clip
        ),
      },
    })),

  replaceImageWithTransparentSprite: (objectId, pngDataUrl) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId
            ? {
                ...s,
                objects: s.objects.map((o) =>
                  o.id === objectId
                    ? {
                        ...o,
                        spriteUrl: pngDataUrl,
                        material: { ...o.material, textureUrl: pngDataUrl },
                      }
                    : o
                ),
              }
            : s
        ),
      },
    })),

  connectObjectToTargetPage: (objectId, targetPageName) =>
    set((state) => {
      const cleanedTarget = targetPageName?.trim() || undefined;
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          scenes: state.project.scenes.map((s) =>
            s.id === state.project.activeSceneId
              ? {
                  ...s,
                  objects: s.objects.map((o) => {
                    if (o.id !== objectId) return o;
                    let nextScript = o.fireScript || '';
                    if (cleanedTarget) {
                      if (/shift\s+page\s*=\s*"[^"]*"/i.test(nextScript)) {
                        nextScript = nextScript.replace(
                          /shift\s+page\s*=\s*"[^"]*"/gi,
                          `shift page = "${cleanedTarget}"`
                        );
                      } else {
                        nextScript = `${nextScript.trim()}\n\nOn click :\n  shift page = "${cleanedTarget}"\n;`.trim();
                      }
                    }
                    return {
                      ...o,
                      targetPageName: cleanedTarget,
                      fireScript: nextScript,
                    };
                  }),
                }
              : s
          ),
        },
      };
    }),

  addCodeEditorFile: (fileName, initialContent) =>
    set((state) => {
      const cleaned = fileName.trim() || `script_${Date.now().toString(36)}.fs`;
      const finalName = cleaned.includes('.') ? cleaned : `${cleaned}.fs`;
      const meta = detectLanguageFromFilename(finalName);
      const newFile: CodeEditorFile = {
        id: `file_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: finalName,
        extension: meta.extension,
        language: meta.language,
        content: initialContent !== undefined ? initialContent : createStarterContentForFile(finalName),
        updatedAt: new Date().toISOString(),
      };
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          scenes: state.project.scenes.map((s) => {
            if (s.id !== state.project.activeSceneId) return s;
            const existing = s.codeFiles && s.codeFiles.length > 0
              ? s.codeFiles
              : createDefaultCodeEditorFiles(state.project.name);
            return {
              ...s,
              codeFiles: [...existing, newFile],
              activeCodeFileId: newFile.id,
            };
          }),
        },
      };
    }),

  updateCodeEditorFile: (fileId, content) =>
    set((state) => ({
      hasUnsavedChanges: true,
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) => {
          if (s.id !== state.project.activeSceneId) return s;
          const existing = s.codeFiles && s.codeFiles.length > 0
            ? s.codeFiles
            : createDefaultCodeEditorFiles(state.project.name);
          return {
            ...s,
            codeFiles: existing.map((f) =>
              f.id === fileId
                ? { ...f, content, updatedAt: new Date().toISOString() }
                : f
            ),
          };
        }),
      },
    })),

  renameCodeEditorFile: (fileId, newName) =>
    set((state) => {
      const cleaned = newName.trim();
      if (!cleaned) return state;
      const meta = detectLanguageFromFilename(cleaned);
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          scenes: state.project.scenes.map((s) => {
            if (s.id !== state.project.activeSceneId) return s;
            const existing = s.codeFiles && s.codeFiles.length > 0
              ? s.codeFiles
              : createDefaultCodeEditorFiles(state.project.name);
            return {
              ...s,
              codeFiles: existing.map((f) =>
                f.id === fileId
                  ? {
                      ...f,
                      name: cleaned,
                      extension: meta.extension,
                      language: meta.language,
                      updatedAt: new Date().toISOString(),
                    }
                  : f
              ),
            };
          }),
        },
      };
    }),

  deleteCodeEditorFile: (fileId) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) => {
          if (s.id !== state.project.activeSceneId) return s;
          const existing = s.codeFiles && s.codeFiles.length > 0
            ? s.codeFiles
            : createDefaultCodeEditorFiles(state.project.name);
          if (existing.length <= 1) return s;
          const remaining = existing.filter((f) => f.id !== fileId);
          return {
            ...s,
            codeFiles: remaining,
            activeCodeFileId:
              s.activeCodeFileId === fileId ? remaining[0]?.id : s.activeCodeFileId,
          };
        }),
      },
    })),

  setActiveCodeEditorFile: (fileId) =>
    set((state) => ({
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) =>
          s.id === state.project.activeSceneId ? { ...s, activeCodeFileId: fileId } : s
        ),
      },
    })),

  addQuizLevel: (levelName) =>
    set((state) => {
      const trimmed = levelName.trim();
      if (!trimmed) return state;
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          scenes: state.project.scenes.map((s) => {
            if (s.id !== state.project.activeSceneId) return s;
            const current = s.quizData || { levels: ['Level 1'], activeLevel: 'Level 1', questions: [] };
            if (current.levels.includes(trimmed)) {
              return { ...s, quizData: { ...current, activeLevel: trimmed } };
            }
            return {
              ...s,
              quizData: {
                ...current,
                levels: [...current.levels, trimmed],
                activeLevel: trimmed,
              },
            };
          }),
        },
      };
    }),

  setActiveQuizLevel: (levelName) =>
    set((state) => ({
      hasUnsavedChanges: true,
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) => {
          if (s.id !== state.project.activeSceneId) return s;
          const current = s.quizData || { levels: ['Level 1'], activeLevel: 'Level 1', questions: [] };
          return { ...s, quizData: { ...current, activeLevel: levelName } };
        }),
      },
    })),

  addQuizQuestion: (question) =>
    set((state) => {
      const q: QuizQuestion = {
        ...question,
        id: `quiz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      };
      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          scenes: state.project.scenes.map((s) => {
            if (s.id !== state.project.activeSceneId) return s;
            const current = s.quizData || { levels: ['Level 1'], activeLevel: 'Level 1', questions: [] };
            const nextLevels = current.levels.includes(q.level)
              ? current.levels
              : [...current.levels, q.level];
            return {
              ...s,
              quizData: {
                levels: nextLevels,
                activeLevel: q.level,
                questions: [...current.questions, q],
              },
            };
          }),
        },
      };
    }),

  updateQuizQuestion: (id, patch) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) => {
          if (s.id !== state.project.activeSceneId || !s.quizData) return s;
          return {
            ...s,
            quizData: {
              ...s.quizData,
              questions: s.quizData.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
            },
          };
        }),
      },
    })),

  deleteQuizQuestion: (id) =>
    set((state) => ({
      ...pushHistory(state),
      project: {
        ...state.project,
        scenes: state.project.scenes.map((s) => {
          if (s.id !== state.project.activeSceneId || !s.quizData) return s;
          return {
            ...s,
            quizData: {
              ...s.quizData,
              questions: s.quizData.questions.filter((q) => q.id !== id),
            },
          };
        }),
      },
    })),

  recordQuizLeaderboardScore: (entry) =>
    set((state) => {
      const record: LeaderboardEntry = {
        ...entry,
        id: `lb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        updatedAt: new Date().toISOString(),
      };
      return {
        hasUnsavedChanges: true,
        project: {
          ...state.project,
          scenes: state.project.scenes.map((s) => {
            if (s.id !== state.project.activeSceneId && s.name !== 'Leaderboard') return s;
            const existing = s.leaderboardEntries || [];
            const nextEntries = [...existing, record]
              .sort((a, b) => b.score - a.score)
              .slice(0, 50);
            return { ...s, leaderboardEntries: nextEntries };
          }),
        },
      };
    }),

  addAppSection: (title, targetPageName, createNewPage = true) =>
    set((state) => {
      const cleanTitle = title.trim() || 'Section';
      const cleanPage = targetPageName.trim() || cleanTitle.replace(/\s+/g, '_');
      let targetScene = state.project.scenes.find(
        (s) => s.name.toLowerCase() === cleanPage.toLowerCase()
      );
      const nextScenes = [...state.project.scenes];
      const activeScene = state.getActiveScene();

      if (!targetScene && createNewPage) {
        targetScene = {
          id: `scene_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name: cleanPage,
          type: activeScene?.type === 'quiz_game' ? 'quiz_game' : 'create_app',
          aspectRatio: '9:16',
          customAspect: [9, 16],
          objects: [],
          appSections: [],
          cameraSettings: structuredClone(activeScene.cameraSettings),
          lightingSettings: structuredClone(activeScene.lightingSettings),
          background2D: { ...structuredClone(activeScene.background2D), gridVisible: false },
        };
        nextScenes.push(targetScene);
      }

      const sectionItem = {
        id: `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 4)}`,
        title: cleanTitle,
        targetPageId: targetScene?.id || '',
        targetPageName: targetScene?.name || cleanPage,
      };

      const sectionBtn: GameObject = {
        id: `obj_sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 4)}`,
        name: cleanTitle.replace(/\s+/g, '_'),
        type: 'app_section',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        material: {
          color: '#1E293B',
          roughness: 0.4,
          metalness: 0.1,
          opacity: 1,
          emissive: '#000000',
          emissiveIntensity: 0,
          smoothingAngle: 30,
          segments: 4,
          pivotMode: 'center',
        },
        textContent: cleanTitle,
        textColor: '#F8FAFC',
        targetPageName: sectionItem.targetPageName,
        fireScript: `On click :\n  shift page = "${sectionItem.targetPageName}"\n;`,
        attachedTo: null,
        animationId: null,
        visible: true,
        zIndex: 25,
        hudLayout: {
          portrait: { placed: true, xPct: 50, yPct: 48, sizePx: 140, opacity: 1, rotation: 0 },
          landscape: { placed: true, xPct: 50, yPct: 48, sizePx: 150, opacity: 1, rotation: 0 },
          deadZone: 0,
          label: cleanTitle,
        },
      };

      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          scenes: nextScenes.map((s) =>
            s.id === state.project.activeSceneId
              ? {
                  ...s,
                  appSections: [...(s.appSections || []), sectionItem],
                  objects: [...s.objects, sectionBtn],
                }
              : s
          ),
        },
        selectedObjectId: sectionBtn.id,
      };
    }),

  createLeaderboardPage: () =>
    set((state) => {
      const activeScene = state.getActiveScene();
      const existingLb = state.project.scenes.find((s) => s.name === 'Leaderboard');
      const nextScenes = [...state.project.scenes];
      let lbScene = existingLb;

      const boardWidget: GameObject = {
        id: `lb_widget_${Date.now().toString(36)}`,
        name: 'Leaderboard_Board',
        type: 'leaderboard_widget',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        material: {
          color: '#0F172A',
          roughness: 0.4,
          metalness: 0.1,
          opacity: 0.96,
          emissive: '#F59E0B',
          emissiveIntensity: 0.15,
          smoothingAngle: 30,
          segments: 4,
          pivotMode: 'center',
        },
        textContent: 'Top Players Leaderboard',
        textColor: '#F8FAFC',
        fireScript: `On start :\n  Show on screen = "Leaderboard Ready"\n;`,
        attachedTo: null,
        animationId: null,
        visible: true,
        zIndex: 24,
        hudLayout: {
          portrait: { placed: true, xPct: 50, yPct: 52, sizePx: 260, opacity: 1, rotation: 0 },
          landscape: { placed: true, xPct: 50, yPct: 52, sizePx: 300, opacity: 1, rotation: 0 },
          deadZone: 0,
          label: 'Leaderboard',
        },
      };

      if (!lbScene) {
        lbScene = {
          id: `scene_lb_${Date.now().toString(36)}`,
          name: 'Leaderboard',
          type: 'create_app',
          aspectRatio: '9:16',
          customAspect: [9, 16],
          objects: [boardWidget],
          appSections: [],
          leaderboardEntries: [
            { id: 'lb_seed_1', playerName: 'DarkHero', score: 120, level: 'Level 1', updatedAt: new Date().toISOString() },
            { id: 'lb_seed_2', playerName: 'NovaQuiz', score: 90, level: 'Level 1', updatedAt: new Date().toISOString() },
          ],
          cameraSettings: structuredClone(activeScene.cameraSettings),
          lightingSettings: structuredClone(activeScene.lightingSettings),
          background2D: { ...structuredClone(activeScene.background2D), gridVisible: false },
        };
        nextScenes.push(lbScene);
      } else if (!lbScene.objects.some((o) => o.type === 'leaderboard_widget')) {
        lbScene = { ...lbScene, objects: [...lbScene.objects, boardWidget] };
      }

      const sectionEntry = {
        id: `sec_lb_${Date.now().toString(36)}`,
        title: 'Leaderboard',
        targetPageId: lbScene.id,
        targetPageName: 'Leaderboard',
      };

      return {
        ...pushHistory(state),
        project: {
          ...state.project,
          scenes: nextScenes.map((s) => {
            if (s.id === lbScene!.id) return lbScene!;
            if (s.id === state.project.activeSceneId) {
              const alreadyHasSection = (s.appSections || []).some(
                (sec) => sec.targetPageName === 'Leaderboard'
              );
              return {
                ...s,
                appSections: alreadyHasSection
                  ? s.appSections
                  : [...(s.appSections || []), sectionEntry],
              };
            }
            return s;
          }),
        },
      };
    }),
}));
