import React, { useState } from 'react';
import { AlertTriangle, Home, Save, Share2, Trash2, X } from 'lucide-react';
import { runtimeManager } from '../../engine/RuntimeManager';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';
import { UploadTemplatePopupModal } from './TemplatesAndCoinsModal';

export const ExitStudioModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isExitConfirmOpen);
  const setOpen = useRuntimeStore((s) => s.setExitConfirmOpen);
  const setActiveScreen = useRuntimeStore((s) => s.setActiveScreen);
  const resetTransientWorkspace = useRuntimeStore((s) => s.resetTransientWorkspace);
  const showToast = useRuntimeStore((s) => s.showToast);

  const project = useSceneStore((s) => s.project);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const hasUnsavedChanges = useSceneStore((s) => s.hasUnsavedChanges);
  const saveProject = useSceneStore((s) => s.saveProject);
  const discardSessionChanges = useSceneStore((s) => s.discardSessionChanges);

  const activeProjectId = usePlatformStore((s) => s.activeProjectId);
  const saveProjectScenes = usePlatformStore((s) => s.saveProjectScenes);

  const [showPublishPopup, setShowPublishPopup] = useState(false);

  if (!isOpen) return null;

  const stopAndCleanRuntime = () => {
    runtimeManager.stopPlayMode();
    resetTransientWorkspace();
    setShowPublishPopup(false);
    setOpen(false);
    setActiveScreen('lobby');
  };

  const handleSaveAndExit = () => {
    saveProject();
    if (activeProjectId) {
      saveProjectScenes(activeProjectId, useSceneStore.getState().project);
    }
    stopAndCleanRuntime();
    showToast(`Saved "${project.name.replace(/_/g, ' ')}" and returned to Dark Create Home.`);
  };

  const handlePublishTemplateAndExit = () => {
    saveProject();
    const latestProject = useSceneStore.getState().project;
    if (activeProjectId) {
      saveProjectScenes(activeProjectId, latestProject);
    }
    setShowPublishPopup(true);
  };

  const handleUnsaveAndExit = () => {
    discardSessionChanges();
    stopAndCleanRuntime();
    showToast('Unsaved session changes discarded. Returned to Dark Create Home.');
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-[#121622] border border-[#28324A] shadow-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#202739] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Home className="w-4 h-4 text-blue-400" />
              <span>Return to Dark Create Home</span>
            </h3>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1B2233]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 text-xs">
            <div className="space-y-1">
              <div className="font-semibold text-white">
                Active Project: {project.name.replace(/_/g, ' ')}
              </div>
              <p className="text-slate-300 leading-relaxed">
                {hasUnsavedChanges
                  ? 'Choose whether to save your latest scenes, publish as a Community Template (For Sale in Coins or Free), or exit without saving.'
                  : 'Your project has no pending edits. You can save, publish as a Template (Sell or Free), or return directly to Home.'}
              </p>
            </div>

            {hasUnsavedChanges && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Warning: Selecting <strong>Unsave</strong> discards all edits made in this session and will not save them to your project.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleSaveAndExit}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>Save &amp; Exit</span>
              </button>

              <button
                type="button"
                onClick={handleUnsaveAndExit}
                className="px-4 py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-200 font-semibold flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>Unsave &amp; Exit</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handlePublishTemplateAndExit}
              className="w-full px-4 py-2.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600 border border-emerald-500/45 text-emerald-200 hover:text-white font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>Save, Publish as Store Template (Sell / Free) &amp; Exit</span>
            </button>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full py-2 rounded-lg bg-[#1A202F] hover:bg-[#232B3E] text-slate-300 font-medium"
            >
              Cancel — Keep Editing
            </button>
          </div>
        </div>
      </div>

      <UploadTemplatePopupModal
        isOpen={showPublishPopup}
        onClose={() => setShowPublishPopup(false)}
        defaultTitle={project.name.replace(/_/g, ' ')}
        defaultMode={activeScene.type}
        overrideProjectSnapshot={useSceneStore.getState().project}
        onPublished={() => {
          stopAndCleanRuntime();
        }}
      />
    </>
  );
};

