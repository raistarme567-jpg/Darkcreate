import React, { useRef, useState } from 'react';
import {
  Box,
  Code2,
  Copy,
  FileText,
  Layers,
  Link2,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

const SceneTabsBase: React.FC = () => {
  const [menuAnchor, setMenuAnchor] = useState<{
    sceneId: string;
    x: number;
    y: number;
  } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const longPressRef = useRef<number | null>(null);

  const scenes = useSceneStore((s) => s.project.scenes);
  const activeSceneId = useSceneStore((s) => s.project.activeSceneId);
  const setActiveScene = useSceneStore((s) => s.setActiveScene);
  const createScene = useSceneStore((s) => s.createScene);
  const renameScene = useSceneStore((s) => s.renameScene);
  const duplicateScene = useSceneStore((s) => s.duplicateScene);
  const deleteScene = useSceneStore((s) => s.deleteScene);

  const linkingTargetPageName = useRuntimeStore((s) => s.linkingTargetPageName);
  const setLinkingTargetPageName = useRuntimeStore((s) => s.setLinkingTargetPageName);
  const showToast = useRuntimeStore((s) => s.showToast);

  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];
  const isQuizOrApp =
    activeScene?.type === 'quiz_game' || activeScene?.type === 'create_app';
  const isCodeEditor = activeScene?.type === 'code_editor';
  const codeWorkspaceCount = scenes.filter((s) => s.type === 'code_editor').length;
  const activeMenuScene = menuAnchor
    ? scenes.find((s) => s.id === menuAnchor.sceneId) || null
    : null;

  return (
    <>
      <div className="h-9 shrink-0 bg-[#0D1017] border-b border-[#202636] px-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar z-20">
        {isQuizOrApp && (
          <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-bold uppercase tracking-wider text-cyan-300 shrink-0 mr-1">
            Pages (Long-Press Page to Link Element)
          </span>
        )}

        {isCodeEditor && (
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider text-emerald-300 shrink-0">
            Workspaces
          </span>
        )}

        {scenes.map((scene, idx) => {
          const active = scene.id === activeSceneId;
          const isLinkTarget = linkingTargetPageName === scene.name;
          const displayLabel =
            scene.type === 'code_editor' &&
            (/^Code_Workspace_\d+$/i.test(scene.name) || scene.name === 'Code_Workspace_1')
              ? `Workspace ${idx + 1}`
              : scene.name;

          return (
            <div
              key={scene.id}
              onClick={() => setActiveScene(scene.id)}
              onPointerDown={() => {
                longPressRef.current = window.setTimeout(() => {
                  if (isQuizOrApp) {
                    const nextTarget =
                      linkingTargetPageName === scene.name ? null : scene.name;
                    setLinkingTargetPageName(nextTarget);
                    if (nextTarget) {
                      showToast(
                        `Page "${scene.name}" selected for linking! Now tap any Button, Text, or Photo on the canvas to connect it.`
                      );
                    } else {
                      showToast('Cancelled Page Linking mode.');
                    }
                  } else {
                    setRenamingId(scene.id);
                    setRenameDraft(displayLabel);
                  }
                }, 480);
              }}
              onPointerUp={() => {
                if (longPressRef.current) clearTimeout(longPressRef.current);
              }}
              onPointerLeave={() => {
                if (longPressRef.current) clearTimeout(longPressRef.current);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                setMenuAnchor((prev) =>
                  prev?.sceneId === scene.id
                    ? null
                    : {
                        sceneId: scene.id,
                        x: Math.max(8, Math.min(rect.left, window.innerWidth - 190)),
                        y: rect.bottom + 4,
                      }
                );
              }}
              className={`relative group flex items-center gap-1.5 px-2.5 py-1 rounded-t-lg text-xs cursor-pointer border-t border-x shrink-0 transition-colors ${
                isLinkTarget
                  ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200 font-semibold ring-1 ring-emerald-400/50'
                  : active
                  ? 'bg-[#141925] border-[#293246] text-white font-semibold shadow-sm'
                  : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-[#131722]'
              }`}
            >
              {scene.type === '3d' ? (
                <Box className="w-3 h-3 text-blue-400 shrink-0" />
              ) : scene.type === '2d' ? (
                <Layers className="w-3 h-3 text-purple-400 shrink-0" />
              ) : scene.type === 'code_editor' ? (
                <Code2 className="w-3 h-3 text-emerald-400 shrink-0" />
              ) : (
                <FileText className="w-3 h-3 text-cyan-400 shrink-0" />
              )}

              {renamingId === scene.id ? (
                <input
                  autoFocus
                  value={renameDraft}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onBlur={() => {
                    if (renameDraft.trim()) renameScene(scene.id, renameDraft.trim());
                    setRenamingId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (renameDraft.trim()) renameScene(scene.id, renameDraft.trim());
                      setRenamingId(null);
                    }
                    if (e.key === 'Escape') {
                      setRenamingId(null);
                    }
                  }}
                  className="bg-[#0B0D12] border border-blue-500 rounded px-1 text-xs text-white w-28 outline-none"
                />
              ) : (
                <span className="whitespace-nowrap flex items-center gap-1.5">
                  <span>{displayLabel}</span>
                  {isLinkTarget && (
                    <span className="px-1.5 py-0.2 rounded bg-emerald-500/30 text-[9px] font-bold uppercase text-emerald-200 flex items-center gap-0.5">
                      <Link2 className="w-2.5 h-2.5" />
                      <span>Link Target</span>
                    </span>
                  )}
                  {scene.isHudScene && (
                    <span className="text-[9px] font-semibold uppercase tracking-wide text-cyan-300">
                      HUD → 3D
                    </span>
                  )}
                </span>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
                  setMenuAnchor((prev) =>
                    prev?.sceneId === scene.id
                      ? null
                      : {
                          sceneId: scene.id,
                          x: Math.max(8, Math.min(rect.left - 80, window.innerWidth - 190)),
                          y: rect.bottom + 6,
                        }
                  );
                }}
                className="p-0.5 rounded text-slate-500 hover:text-white"
              >
                <MoreVertical className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        {isQuizOrApp ? (
          <button
            type="button"
            onClick={() => createScene(activeScene.type)}
            title="Add New App / Quiz Page"
            className="px-2 py-1 rounded text-[11px] text-cyan-300 hover:text-white hover:bg-[#171C28] flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>Page</span>
          </button>
        ) : isCodeEditor ? (
          <>
            <button
              type="button"
              onClick={() => {
                const nextNum = codeWorkspaceCount + 1;
                createScene('code_editor', `Workspace ${nextNum}`);
                showToast(`Created Workspace ${nextNum}`);
              }}
              title="Add New Code Workspace (Workspace 2, Workspace 3...)"
              className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 hover:text-white flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>Workspace {codeWorkspaceCount + 1}</span>
            </button>
            <button
              type="button"
              onClick={() => createScene('3d')}
              title="New 3D Scene"
              className="px-2 py-1 rounded text-[11px] text-slate-400 hover:text-white hover:bg-[#171C28] flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => createScene('2d')}
              title="New 2D Scene"
              className="px-2 py-1 rounded text-[11px] text-slate-400 hover:text-white hover:bg-[#171C28] flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>2D</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => createScene('3d')}
              title="New 3D Scene"
              className="px-2 py-1 rounded text-[11px] text-slate-400 hover:text-white hover:bg-[#171C28] flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => createScene('2d')}
              title="New 2D Scene"
              className="px-2 py-1 rounded text-[11px] text-slate-400 hover:text-white hover:bg-[#171C28] flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>2D</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const nextNum = codeWorkspaceCount + 1;
                createScene('code_editor', `Workspace ${nextNum}`);
              }}
              title="New Code Editor Workspace (.fs, .fsh, .fsc, .html, .css, .js, .py, .cpp)"
              className="px-2 py-1 rounded text-[11px] text-emerald-400 hover:text-white hover:bg-[#171C28] flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>Code Editor</span>
            </button>
          </>
        )}
      </div>

      {/* Fixed-position Per-Tab Context Menu (never clipped by overflow-x-auto) */}
      {menuAnchor && activeMenuScene && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setMenuAnchor(null)}
          />
          <div
            style={{ left: menuAnchor.x, top: menuAnchor.y }}
            onClick={(e) => e.stopPropagation()}
            className="fixed w-48 rounded-xl bg-[#161B27] border border-[#2A3348] shadow-2xl p-1 z-50 text-xs"
          >
            {isQuizOrApp && (
              <button
                type="button"
                onClick={() => {
                  setLinkingTargetPageName(activeMenuScene.name);
                  setMenuAnchor(null);
                  showToast(
                    `Page "${activeMenuScene.name}" ready to link! Tap any element on the canvas to connect it.`
                  );
                }}
                className="w-full text-left px-2.5 py-1.5 rounded hover:bg-emerald-600/20 text-emerald-300 flex items-center gap-2"
              >
                <Link2 className="w-3 h-3" />
                <span>Link Element to Page</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setRenamingId(activeMenuScene.id);
                setRenameDraft(activeMenuScene.name);
                setMenuAnchor(null);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-200 flex items-center gap-2"
            >
              <Pencil className="w-3 h-3 text-blue-400" />
              <span>Rename Workspace</span>
            </button>
            <button
              type="button"
              onClick={() => {
                duplicateScene(activeMenuScene.id);
                setMenuAnchor(null);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-200 flex items-center gap-2"
            >
              <Copy className="w-3 h-3 text-purple-400" />
              <span>Duplicate Workspace</span>
            </button>
            {scenes.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteId(activeMenuScene.id);
                  setMenuAnchor(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded hover:bg-rose-500/20 text-rose-400 flex items-center gap-2"
              >
                <Trash2 className="w-3 h-3" />
                <span>Delete Workspace</span>
              </button>
            )}
          </div>
        </>
      )}

      {/* Delete Scene Confirmation */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#131722] border border-[#283146] p-5 shadow-2xl space-y-4">
            <h3 className="text-sm font-semibold text-white">Delete Workspace / Scene?</h3>
            <p className="text-xs text-slate-400">
              This will permanently remove this workspace and its files/objects.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3 py-1.5 rounded-lg bg-[#1D2332] text-xs text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteScene(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const SceneTabs = React.memo(SceneTabsBase);
