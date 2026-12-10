import React from 'react';
import { Check, Link2, X } from 'lucide-react';
import { getValidAttachmentTargets } from '../../engine/AttachmentManager';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const AttachTargetModal: React.FC = () => {
  const modalObjId = useRuntimeStore((s) => s.attachModalObjectId);
  const setModalObjId = useRuntimeStore((s) => s.setAttachModalObjectId);
  const activeScene = useSceneStore((s) => s.getActiveScene());
  const attachObject = useSceneStore((s) => s.attachObject);

  if (!modalObjId) return null;
  const sourceObj = activeScene.objects.find((o) => o.id === modalObjId);
  if (!sourceObj) return null;

  const validTargets = getValidAttachmentTargets(sourceObj, activeScene.objects);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#131722] border border-[#283146] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#21283A] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Link2 className="w-4 h-4 text-emerald-400" />
              <span>Attach {sourceObj.name}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose a character, 3D model, or camera target
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalObjId(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2 max-h-80 overflow-y-auto">
          <button
            type="button"
            onClick={() => {
              attachObject(sourceObj.id, null);
              setModalObjId(null);
            }}
            className="w-full px-3 py-2.5 rounded-xl bg-[#181D2B] border border-[#262F44] text-left text-xs text-slate-300 hover:border-slate-500 flex items-center justify-between"
          >
            <span>Unattached</span>
            {!sourceObj.attachedTo && <Check className="w-3.5 h-3.5 text-blue-400" />}
          </button>

          {validTargets.map((target) => {
            const isSelected = sourceObj.attachedTo === target.id;
            return (
              <button
                key={target.id}
                type="button"
                onClick={() => {
                  attachObject(sourceObj.id, target.id);
                  useRuntimeStore
                    .getState()
                    .addLog('info', sourceObj.name, `Attached to ${target.name}`);
                  setModalObjId(null);
                }}
                className={`w-full px-3 py-2.5 rounded-xl border text-left text-xs flex items-center justify-between ${
                  isSelected
                    ? 'bg-emerald-600/15 border-emerald-500 text-emerald-200'
                    : 'bg-[#181D2B] border-[#262F44] text-slate-200 hover:border-blue-500/60'
                }`}
              >
                <div>
                  <div className="font-semibold">{target.name}</div>
                  <div className="text-[11px] text-slate-400">{target.type}</div>
                </div>
                {isSelected && <Check className="w-4 h-4 text-emerald-400" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
