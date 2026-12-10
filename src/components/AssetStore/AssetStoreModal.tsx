import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  FolderPlus,
  Layers,
  Music,
  PackagePlus,
  Plus,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ASSET_STORE_CATALOG,
  createGameObjectFromAsset,
  deleteCommunityStoreAsset,
  deleteCommunityTemplate,
  getCommunityStoreAssets,
  getCommunityTemplates,
  publishCommunityStoreAsset,
  publishCommunityTemplate,
} from '../../services/AssetService';
import type {
  AssetCatalogItem,
  CommunityStoreAssetItem,
  CommunityTemplateItem,
} from '../../services/AssetService';
import { FLAT_ENGINE_NODES } from '../../services/EngineNodeTreeService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import type { Custom3DModelCategory, GameObject, ObjectType } from '../../types/object';
import { AddNodeTreePicker } from './AddNodeTreePicker';
import { UploadTemplatePopupModal } from '../Modals/TemplatesAndCoinsModal';

const EMPTY_PREFABS: GameObject[] = [];

type StoreTabCategory =
  | 'NODE TREE'
  | AssetCatalogItem['category']
  | 'PREFABS'
  | 'TEMPLATES';

const CATEGORIES: StoreTabCategory[] = [
  'NODE TREE',
  '3D ASSETS',
  '2D ASSETS',
  'CONTROLS',
  'CAMERAS',
  'PREFABS',
  'TEMPLATES',
];

const STAGED_FIRST_TYPES = new Set<ObjectType>([
  'fps_counter',
  'logic_node',
  'sprite_2d',
  'cube_2d',
  'box_2d',
  'sphere_2d',
  'road_2d',
  'jump_pad_2d',
  'imported_image',
  'joystick',
  'button_run',
  'button_jump',
  'button_scope',
  'button_custom',
  'button_record',
  'button_live',
  'hud_element',
]);

const CUSTOM_3D_CATEGORY_MAP: Array<{
  id: Custom3DModelCategory;
  label: string;
  objectType: ObjectType;
  defaultColor: string;
}> = [
  { id: 'tree_plant', label: 'Tree / Plant (गाछ / पौधा)', objectType: 'tree_3d', defaultColor: '#16A34A' },
  { id: 'house', label: 'House / Building (घर)', objectType: 'house_3d', defaultColor: '#F59E0B' },
  { id: 'person', label: 'Person / Character (इंसान / हीरो)', objectType: 'character_3d', defaultColor: '#3B82F6' },
  { id: 'vehicle', label: 'Vehicle — Car / Bike (गाड़ी)', objectType: 'car_3d', defaultColor: '#EF4444' },
  { id: 'road_prop', label: 'Road / Jump / Prop (रोड / प्रॉप)', objectType: 'road_3d', defaultColor: '#334155' },
  { id: 'block', label: '3D Block / Box / Shape (ब्लॉक)', objectType: 'box_3d', defaultColor: '#8B5CF6' },
];

const CUSTOM_2D_TYPE_MAP: Array<{
  label: string;
  objectType: ObjectType;
  defaultColor: string;
}> = [
  { label: '2D Sprite (Character / Prop)', objectType: 'sprite_2d', defaultColor: '#3B82F6' },
  { label: '2D Cube Block', objectType: 'cube_2d', defaultColor: '#3B82F6' },
  { label: '2D Cargo Box', objectType: 'box_2d', defaultColor: '#F59E0B' },
  { label: '2D Sphere / Orb', objectType: 'sphere_2d', defaultColor: '#06B6D4' },
  { label: '2D Road Track', objectType: 'road_2d', defaultColor: '#334155' },
  { label: '2D Jump Pad', objectType: 'jump_pad_2d', defaultColor: '#10B981' },
];

const SHAPE_2D_TO_3D: Partial<Record<ObjectType, ObjectType>> = {
  cube_2d: 'cube',
  box_2d: 'box_3d',
  sphere_2d: 'sphere',
  road_2d: 'road_3d',
  jump_pad_2d: 'jump_pad_3d',
};

const SHAPE_3D_TO_2D: Partial<Record<ObjectType, ObjectType>> = {
  cube: 'cube_2d',
  box_3d: 'box_2d',
  sphere: 'sphere_2d',
  road_3d: 'road_2d',
  jump_pad_3d: 'jump_pad_2d',
};

export const AssetStoreModal: React.FC = React.memo(() => {
  const isStoreOpen = useRuntimeStore((s) => s.isStoreOpen);
  const setStoreOpen = useRuntimeStore((s) => s.setStoreOpen);
  const setAudioPickerOpen = useRuntimeStore((s) => s.setAudioPickerOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const project = useSceneStore((s) => s.project);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const rawPrefabs = useSceneStore((s) => s.project.prefabs);
  const prefabs = rawPrefabs ?? EMPTY_PREFABS;
  const addObject = useSceneStore((s) => s.addObject);
  const instantiatePrefab = useSceneStore((s) => s.instantiatePrefab);
  const deletePrefab = useSceneStore((s) => s.deletePrefab);
  const importProject = useSceneStore((s) => s.importProject);
  const authSession = usePlatformStore((s) => s.authSession);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);

  const [activeCategory, setActiveCategory] = useState<StoreTabCategory>(
    activeScene.type === '2d' ? '2D ASSETS' : '3D ASSETS'
  );
  const [customTextureUrl, setCustomTextureUrl] = useState<string | undefined>(undefined);
  const [communityAssets, setCommunityAssets] = useState<CommunityStoreAssetItem[]>(() =>
    getCommunityStoreAssets()
  );
  const [communityTemplates, setCommunityTemplates] = useState<CommunityTemplateItem[]>(() =>
    getCommunityTemplates()
  );

  // Upload 2D/3D Asset or Admin 3D Model Form state
  const [showUploadDrawer, setShowUploadDrawer] = useState(false);
  const [uploadScope, setUploadScope] = useState<'3d' | '2d'>('3d');
  const [uploadName, setUploadName] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [upload3DCategory, setUpload3DCategory] = useState<Custom3DModelCategory>('tree_plant');
  const [upload2DType, setUpload2DType] = useState<ObjectType>('sprite_2d');
  const [uploadColor, setUploadColor] = useState('#16A34A');
  const [uploadLeavesColor, setUploadLeavesColor] = useState('#16A34A');
  const [uploadTrunkColor, setUploadTrunkColor] = useState('#5C3A21');
  const [uploadRootsColor, setUploadRootsColor] = useState('#3E2714');
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadPreviewDataUrl, setUploadPreviewDataUrl] = useState<string | undefined>(undefined);
  const [uploadModelDataUrl, setUploadModelDataUrl] = useState<string | undefined>(undefined);
  const [uploadModelFormat, setUploadModelFormat] = useState<'glb' | 'gltf' | 'obj' | undefined>(
    undefined
  );

  // Publish Template Popup state (For Sale in Coins vs Free)
  const [showUploadTemplatePopup, setShowUploadTemplatePopup] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const modelFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isStoreOpen) {
      setCommunityAssets(getCommunityStoreAssets());
      setCommunityTemplates(getCommunityTemplates());
      setActiveCategory(activeScene.type === '2d' ? '2D ASSETS' : '3D ASSETS');
    }
  }, [isStoreOpen, activeScene.type]);

  if (!isStoreOpen) return null;

  const is3DScene = activeScene.type === '3d';
  const is2DScene = activeScene.type === '2d';

  // Always filter strictly by activeCategory so 3D ASSETS NEVER falls back to CONTROLS!
  const builtInItems = ASSET_STORE_CATALOG.filter((item) => item.category === activeCategory);
  const userItems = communityAssets.filter((item) => item.category === activeCategory);
  const allCategoryItems: Array<AssetCatalogItem & { isCommunity?: boolean; authorEmail?: string; sourceObject?: GameObject }> = [
    ...userItems.map((u) => ({ ...u, isCommunity: true })),
    ...builtInItems,
  ];

  const handleAdd = (
    item: AssetCatalogItem & { sourceObject?: GameObject },
    forceStaged?: boolean
  ) => {
    // Resolve target object type so shapes work in 2D as 2D and in 3D as true 3D
    let resolvedType: ObjectType = item.type;
    if (is3DScene && SHAPE_2D_TO_3D[item.type]) {
      resolvedType = SHAPE_2D_TO_3D[item.type]!;
    } else if (is2DScene && SHAPE_3D_TO_2D[item.type]) {
      resolvedType = SHAPE_3D_TO_2D[item.type]!;
    }

    const existingCount = activeScene.objects.filter((o) =>
      o.name.startsWith(item.name)
    ).length;
    const finalName = existingCount === 0 ? item.name : `${item.name}_${existingCount + 1}`;
    const shouldStage = forceStaged ?? STAGED_FIRST_TYPES.has(resolvedType);

    let obj: GameObject;
    if (item.sourceObject) {
      const cloned: GameObject = JSON.parse(JSON.stringify(item.sourceObject));
      obj = {
        ...cloned,
        id: `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: finalName,
        type: resolvedType,
        stagedOnly: shouldStage,
      };
    } else {
      obj = createGameObjectFromAsset(
        resolvedType,
        finalName,
        activeScene.objects.length,
        customTextureUrl || item.previewImageUrl,
        { stagedOnly: shouldStage }
      );
      if (item.previewColor) {
        obj.material.color = item.previewColor;
      }
      if (item.customModelCategory) {
        obj.natureConfig = {
          ...(obj.natureConfig ?? { windSway: true, windSpeed: 1.1, density: 40, tintColor: item.previewColor || '#16A34A' }),
          customModelCategory: item.customModelCategory,
        };
      }
    }

    addObject(obj);
    useRuntimeStore
      .getState()
      .addLog(
        'info',
        'Asset Store',
        shouldStage
          ? `Staged "${finalName}" in ${activeScene.name}. Long-press & drag onto screen to place.`
          : `Added "${finalName}" to ${activeScene.name}.`
      );
    showToast(
      shouldStage
        ? `Staged "${finalName}". Long-press & drag onto screen to place.`
        : `Added "${finalName}" (${resolvedType}) to ${activeScene.name}.`
    );
    setStoreOpen(false);
  };

  const handleTextureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCustomTextureUrl(String(reader.result));
      showToast(`Texture "${file.name}" ready to apply.`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleModelFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      const fileList = Array.from(files);
      const primary = fileList[0];
      setUploadFileName(
        fileList.length > 1 ? `${primary.name} (+${fileList.length - 1} files)` : primary.name
      );
      if (!uploadName.trim()) {
        const baseName = primary.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
        setUploadName(baseName || 'Custom_Model');
      }

      // Check for 3D mesh file (.glb, .gltf, .obj) and optional image texture file
      const modelFile = fileList.find((f) => /\.(glb|gltf|obj)$/i.test(f.name));
      const imageFile = fileList.find(
        (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(f.name)
      );

      if (modelFile) {
        const extMatch = modelFile.name.toLowerCase().match(/\.(glb|gltf|obj)$/);
        const format = (extMatch?.[1] as 'glb' | 'gltf' | 'obj' | undefined) || 'glb';
        const modelReader = new FileReader();
        modelReader.onload = () => {
          if (typeof modelReader.result === 'string') {
            setUploadModelDataUrl(modelReader.result);
            setUploadModelFormat(format);
            showToast(
              `3D Model "${modelFile.name}" (${format.toUpperCase()}) loaded with original UV & texture preservation.`
            );
          }
        };
        modelReader.onerror = () => {
          showToast('Could not read 3D model file; falling back to procedural mesh.');
        };
        modelReader.readAsDataURL(modelFile);
      }

      if (imageFile) {
        const imgReader = new FileReader();
        imgReader.onload = () => {
          if (typeof imgReader.result === 'string') {
            setUploadPreviewDataUrl(imgReader.result);
          }
        };
        imgReader.readAsDataURL(imageFile);
      }
    } catch (err) {
      console.warn('[AssetStoreModal] Safe model file selection error:', err);
      showToast('Failed to read model file.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePublishAssetToStore = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = uploadName.trim() || (uploadScope === '3d' ? 'Custom_3D_Model' : 'Custom_2D_Asset');
    const selected3D =
      CUSTOM_3D_CATEGORY_MAP.find((c) => c.id === upload3DCategory) || CUSTOM_3D_CATEGORY_MAP[0];
    const targetType: ObjectType =
      uploadScope === '3d' ? selected3D.objectType : upload2DType;

    const templateObj = createGameObjectFromAsset(
      targetType,
      cleanName,
      0,
      uploadPreviewDataUrl || customTextureUrl
    );
    templateObj.material.color = uploadColor;
    if (uploadScope === '3d') {
      templateObj.natureConfig = {
        windSway: upload3DCategory === 'tree_plant' && !uploadModelDataUrl,
        windSpeed: 1.15,
        density: 42,
        tintColor: uploadLeavesColor,
        leavesColor: uploadLeavesColor,
        trunkColor: uploadTrunkColor,
        rootsColor: uploadRootsColor,
        customModelCategory: upload3DCategory,
        customModelFileName: uploadFileName || undefined,
        customModelDataUrl: uploadModelDataUrl,
        customModelFormat: uploadModelFormat,
        preserveOriginalTextures: true,
      };
    }

    const created = publishCommunityStoreAsset({
      name: cleanName,
      type: targetType,
      category: uploadScope === '3d' ? '3D ASSETS' : '2D ASSETS',
      sceneScope: uploadScope === '3d' ? '3d' : '2d',
      description:
        uploadDesc.trim() ||
        `${uploadScope.toUpperCase()} Store Asset (${
          uploadScope === '3d' ? selected3D.label : targetType
        })${uploadFileName ? ` · File: ${uploadFileName}` : ''} · Free in Store`,
      previewColor: uploadScope === '3d' && upload3DCategory === 'tree_plant' ? uploadLeavesColor : uploadColor,
      previewImageUrl: uploadPreviewDataUrl,
      customModelCategory: uploadScope === '3d' ? upload3DCategory : undefined,
      authorEmail: authSession.email || creatorProfile.email || 'creator@darkcreate.io',
      authorName: creatorProfile.name || authSession.accountName || 'Creator',
      isFree: true,
      sourceObject: templateObj,
    });

    setCommunityAssets(getCommunityStoreAssets());
    setActiveCategory(created.category);
    setShowUploadDrawer(false);
    setUploadName('');
    setUploadDesc('');
    setUploadFileName('');
    setUploadPreviewDataUrl(undefined);
    setUploadModelDataUrl(undefined);
    setUploadModelFormat(undefined);
    showToast(`Published "${created.name}" to ${created.category} (Free in Store)!`);
  };

  const handleUseCommunityTemplate = (tpl: CommunityTemplateItem) => {
    const sourceData = tpl.projectData || tpl.projectSnapshot;
    if (!sourceData) return;
    const created = usePlatformStore.getState().createProject({
      appName: tpl.title,
      gameName: tpl.title,
      description: tpl.description || tpl.subtitle || 'Community Template',
      mode: tpl.mode,
      orientation: tpl.orientation || 'horizontal',
      logoUrl: tpl.logoUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
      screenshots: [],
    });
    const cloned = JSON.parse(JSON.stringify(sourceData));
    cloned.id = created.id;
    cloned.name = tpl.title;
    usePlatformStore.getState().saveProjectScenes(created.id, cloned);
    usePlatformStore.getState().setActiveProjectId(created.id);
    importProject(cloned);
    setStoreOpen(false);
    showToast(`Opened your own editable copy of template "${tpl.title}"!`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleTextureUpload}
      />
      <input
        ref={modelFileRef}
        type="file"
        multiple
        accept=".glb,.gltf,.obj,.fbx,.png,.jpg,.jpeg,.webp,.json"
        className="hidden"
        onChange={handleModelFileSelect}
      />

      <div className="w-full max-w-4xl rounded-2xl bg-[#121620] border border-[#273044] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#21283A] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <PackagePlus className="w-4 h-4 text-blue-400" />
              <span>Dark Create 3D / 2D Asset, Model &amp; Template Store</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              True 3D Models, 2D Assets, Controls, Cameras, Prefabs &amp; Free Community Store Publishing
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setUploadScope(activeCategory === '2D ASSETS' ? '2d' : '3d');
                setShowUploadDrawer((prev) => !prev);
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-xs font-semibold text-amber-300 flex items-center gap-1.5"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{showUploadDrawer ? 'Close Uploader' : '+ Upload 3D / 2D Asset (Free)'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStoreOpen(false);
                setAudioPickerOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-1.5"
            >
              <Music className="w-3.5 h-3.5" />
              <span>Add Audio</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-[#1A2130] hover:bg-[#232C40] border border-[#2D3850] text-xs text-slate-200 flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-purple-400" />
              <span>{customTextureUrl ? 'Texture Ready' : 'Upload PNG'}</span>
            </button>
            <button
              type="button"
              onClick={() => setStoreOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Upload 2D/3D Asset & Admin 3D Model Drawer */}
        {showUploadDrawer && (
          <form
            onSubmit={handlePublishAssetToStore}
            className="px-5 py-4 bg-[#161C2A] border-b border-[#263149] space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5" />
                <span>Add / Upload 3D Model or 2D Asset to Store (Free for All Users)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setUploadScope('3d')}
                  className={`px-2.5 py-1 rounded text-xs font-semibold ${
                    uploadScope === '3d'
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#1E2638] text-slate-300'
                  }`}
                >
                  3D Model / Block
                </button>
                <button
                  type="button"
                  onClick={() => setUploadScope('2d')}
                  className={`px-2.5 py-1 rounded text-xs font-semibold ${
                    uploadScope === '2d'
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#1E2638] text-slate-300'
                  }`}
                >
                  2D Asset / Shape
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">
                  Model / Asset Name (नाम) *
                </label>
                <input
                  type="text"
                  required
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                  placeholder={uploadScope === '3d' ? 'e.g., Banyan_Tree_3D / Racing_Car' : 'e.g., Neon_Box_2D'}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#0E131D] border border-[#2B354B] text-xs text-white"
                />
              </div>

              {uploadScope === '3d' ? (
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">
                    3D Model Category (किस चीज़ का 3D मॉडल है?) *
                  </label>
                  <select
                    value={upload3DCategory}
                    onChange={(e) => {
                      const cat = e.target.value as Custom3DModelCategory;
                      setUpload3DCategory(cat);
                      const found = CUSTOM_3D_CATEGORY_MAP.find((c) => c.id === cat);
                      if (found) setUploadColor(found.defaultColor);
                    }}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#0E131D] border border-[#2B354B] text-xs text-white"
                  >
                    {CUSTOM_3D_CATEGORY_MAP.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">
                    2D Shape / Sprite Type *
                  </label>
                  <select
                    value={upload2DType}
                    onChange={(e) => setUpload2DType(e.target.value as ObjectType)}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#0E131D] border border-[#2B354B] text-xs text-white"
                  >
                    {CUSTOM_2D_TYPE_MAP.map((c) => (
                      <option key={c.objectType} value={c.objectType}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] text-slate-300 mb-1">
                  3D Model File / Texture Folder (Optional)
                </label>
                <button
                  type="button"
                  onClick={() => modelFileRef.current?.click()}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#1E2638] hover:bg-[#27324A] border border-[#33415C] text-xs text-slate-200 flex items-center justify-center gap-1.5 truncate"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span className="truncate">
                    {uploadFileName || 'Choose Model File / Image'}
                  </span>
                </button>
              </div>
            </div>

            {uploadScope === '3d' && upload3DCategory === 'tree_plant' ? (
              <div className="grid grid-cols-3 gap-3 p-2.5 rounded-xl bg-[#0E131D] border border-[#263149]">
                <div>
                  <label className="block text-[11px] text-emerald-300 mb-1">
                    Leaves Color (पत्ता का रंग)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={uploadLeavesColor}
                      onChange={(e) => setUploadLeavesColor(e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer bg-transparent"
                    />
                    <span className="text-xs font-mono text-slate-300">{uploadLeavesColor}</span>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-amber-300 mb-1">
                    Trunk Color (तना का रंग)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={uploadTrunkColor}
                      onChange={(e) => setUploadTrunkColor(e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer bg-transparent"
                    />
                    <span className="text-xs font-mono text-slate-300">{uploadTrunkColor}</span>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-orange-300 mb-1">
                    Roots Color (जड़ का रंग)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={uploadRootsColor}
                      onChange={(e) => setUploadRootsColor(e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer bg-transparent"
                    />
                    <span className="text-xs font-mono text-slate-300">{uploadRootsColor}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-slate-300">Primary Color:</label>
                  <input
                    type="color"
                    value={uploadColor}
                    onChange={(e) => setUploadColor(e.target.value)}
                    className="w-7 h-7 rounded cursor-pointer bg-transparent"
                  />
                </div>
                <input
                  type="text"
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                  placeholder="Short description for Store listing (Free)"
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#0E131D] border border-[#2B354B] text-xs text-white"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUploadDrawer(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Publish Free to Store</span>
              </button>
            </div>
          </form>
        )}

        {/* Categories Bar */}
        <div className="px-5 py-2.5 border-b border-[#1D2334] flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-[#0E121A]">
          {CATEGORIES.map((cat) => {
            const countBadge =
              cat === 'NODE TREE'
                ? FLAT_ENGINE_NODES.length
                : cat === 'PREFABS'
                ? prefabs.length
                : cat === 'TEMPLATES'
                ? communityTemplates.length
                : ASSET_STORE_CATALOG.filter((i) => i.category === cat).length +
                  communityAssets.filter((i) => i.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
                  activeCategory === cat
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <span>{cat === 'NODE TREE' ? 'NODE TREE (2D / 3D / UI)' : cat}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] ${
                    activeCategory === cat
                      ? 'bg-blue-700 text-blue-100'
                      : 'bg-[#181F2E] text-slate-400'
                  }`}
                >
                  {countBadge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Main Content Grid */}
        {activeCategory === 'NODE TREE' ? (
          <AddNodeTreePicker
            parentObjectId={useSceneStore.getState().selectedObjectId}
            onAddedNode={() => setStoreOpen(false)}
            defaultDomainFilter="all"
          />
        ) : activeCategory === 'PREFABS' ? (
          <div className="p-5 overflow-y-auto gpu-scroll">
            {prefabs.length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-[#2A3348] text-center text-xs text-slate-400">
                No saved Prefabs yet. Select any object in Inspector and click &quot;Save as Prefab&quot; or &quot;Sell / Share to Store&quot;.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {prefabs.map((prefab) => (
                  <div
                    key={prefab.id}
                    className="rounded-xl border border-[#242C3F] bg-[#161B27] p-3.5 flex flex-col justify-between gap-3 perf-card"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-white truncate">
                          {prefab.name}
                        </div>
                        <button
                          type="button"
                          onClick={() => deletePrefab(prefab.id)}
                          title="Delete Prefab"
                          className="p-1 rounded text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {prefab.type} · Tag: {prefab.tag || 'Untagged'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        instantiatePrefab(prefab.id);
                        showToast(`Spawned prefab "${prefab.name}" into ${activeScene.name}.`);
                        setStoreOpen(false);
                      }}
                      className="w-full py-2 rounded-lg bg-indigo-600/25 hover:bg-indigo-600 border border-indigo-500/40 text-xs font-semibold text-indigo-200 hover:text-white"
                    >
                      Place Prefab
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeCategory === 'TEMPLATES' ? (
          <div className="p-5 space-y-4 overflow-y-auto gpu-scroll">
            <div className="p-4 rounded-xl bg-[#161C2A] border border-[#263149] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-white">
                  Upload Current Project ({project.name}) as a Store &amp; Home Template
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Choose whether to sell your template for Premium Coins (set your Coin Price) or publish it as a Free Template.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadTemplatePopup(true)}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-xs font-extrabold text-black whitespace-nowrap flex items-center justify-center gap-1.5 shadow"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Template (Sell / Free)</span>
              </button>
            </div>

            {communityTemplates.length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-[#2A3348] text-center text-xs text-slate-400">
                No Community Templates uploaded yet. Click &quot;Upload Template (Sell / Free)&quot; above or &quot;Publish Template&quot; when saving &amp; exiting!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {communityTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-xl border border-[#242C3F] bg-[#161B27] p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            tpl.isForSale && (tpl.coinPrice ?? 0) > 0
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {tpl.mode} Template ·{' '}
                          {tpl.isForSale && (tpl.coinPrice ?? 0) > 0
                            ? `${tpl.coinPrice} Coins`
                            : 'Free'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            deleteCommunityTemplate(tpl.id);
                            setCommunityTemplates(getCommunityTemplates());
                          }}
                          className="p-1 rounded text-slate-500 hover:text-rose-400"
                          title="Delete Template"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-sm font-semibold text-white mt-2">{tpl.title}</div>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">{tpl.description}</p>
                      <div className="text-[10px] text-slate-500 mt-1.5">
                        By {tpl.authorName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUseCommunityTemplate(tpl)}
                      className="w-full py-2 rounded-lg bg-emerald-600/25 hover:bg-emerald-600 border border-emerald-500/40 text-xs font-semibold text-emerald-200 hover:text-white flex items-center justify-center gap-1.5"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Use &amp; Edit Copy</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="p-5 space-y-4 overflow-y-auto gpu-scroll">
            <div className="p-3 rounded-xl bg-gradient-to-r from-[#131C30] via-[#17223B] to-[#131C30] border border-cyan-500/40 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-200">
                <span className="font-bold text-cyan-300">Complete Engine Node Tree ({FLAT_ENGINE_NODES.length} Nodes):</span>{' '}
                Add Node, Viewport, Window, SubViewport, Node3D (Skeleton/IK, CSG, PhysicsBody3D, Light3D, OpenXR), CanvasItem, Node2D, Control, Containers, Buttons, Range/Sliders/ScrollBars, VirtualJoystick &amp; HInspector/VInspector.
              </div>
              <button
                type="button"
                onClick={() => setActiveCategory('NODE TREE')}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white shrink-0 flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Open Full Node Tree</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {allCategoryItems.map((item) => {
              const staged = STAGED_FIRST_TYPES.has(item.type);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#242C3F] bg-[#161B27] p-3.5 flex flex-col justify-between gap-3 perf-card"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.previewImageUrl ? (
                          <img
                            src={item.previewImageUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover border border-[#2D374F] shrink-0"
                          />
                        ) : (
                          <div
                            style={{
                              backgroundColor: `${item.previewColor}28`,
                              borderColor: `${item.previewColor}66`,
                            }}
                            className="w-10 h-10 rounded-lg border flex items-center justify-center text-xs font-bold text-white shrink-0"
                          >
                            <Box className="w-4 h-4" style={{ color: item.previewColor }} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                            <span>{item.category}</span>
                            <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold">
                              FREE
                            </span>
                            {item.isCommunity && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 text-[10px]">
                                Community
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {item.isCommunity && (
                        <button
                          type="button"
                          onClick={() => {
                            deleteCommunityStoreAsset(item.id);
                            setCommunityAssets(getCommunityStoreAssets());
                          }}
                          title="Remove from Store"
                          className="p-1 rounded text-slate-500 hover:text-rose-400 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdd(item)}
                    className="w-full py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600 border border-blue-500/40 text-xs font-semibold text-blue-200 hover:text-white transition-colors"
                  >
                    {staged ? 'Add to Staging List' : 'Add to Scene (Free)'}
                  </button>
                </div>
              );
            })}
            </div>
          </div>
        )}
      </div>

      <UploadTemplatePopupModal
        isOpen={showUploadTemplatePopup}
        onClose={() => setShowUploadTemplatePopup(false)}
        defaultTitle={project.name}
        defaultMode={activeScene.type}
        overrideProjectSnapshot={project}
        onPublished={() => {
          setCommunityTemplates(getCommunityTemplates());
        }}
      />
    </div>
  );
});
