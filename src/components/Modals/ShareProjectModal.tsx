import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Globe,
  Lock,
  Share2,
  UploadCloud,
  X,
} from 'lucide-react';
import { exportProjectJson } from '../../services/ProjectService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';

export const ShareProjectModal: React.FC = () => {
  const shareProjectId = useRuntimeStore((s) => s.shareProjectId);
  const setShareProjectId = useRuntimeStore((s) => s.setShareProjectId);
  const showToast = useRuntimeStore((s) => s.showToast);

  const projects = usePlatformStore((s) => s.projects);
  const publishProjectToStore = usePlatformStore((s) => s.publishProjectToStore);
  const setProjectVisibility = usePlatformStore((s) => s.setProjectVisibility);

  const [copiedLink, setCopiedLink] = useState(false);
  const [includeSourceExport, setIncludeSourceExport] = useState(false);

  if (!shareProjectId) return null;
  const proj = projects.find((p) => p.id === shareProjectId);
  if (!proj) return null;

  const storeId = proj.publishedStoreId;
  const playUrl = storeId
    ? `${window.location.origin}/?play=${encodeURIComponent(storeId)}`
    : '';

  const shareText = `Play "${proj.gameName}" built with Dark Create!`;

  const handlePublishAndLink = () => {
    const entry = publishProjectToStore(proj.id);
    if (entry) {
      showToast(`Published "${entry.gameName}" — playable link ready.`);
    }
  };

  const handleCopyPlayLink = async () => {
    if (!playUrl) return;
    try {
      await navigator.clipboard.writeText(playUrl);
      setCopiedLink(true);
      showToast('Playable game link copied (source scripts remain protected).');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast('Could not copy link automatically. Copy from the input box.');
    }
  };

  const handleCopySourceJson = async () => {
    try {
      const json = exportProjectJson(proj.projectData);
      await navigator.clipboard.writeText(json);
      showToast('Full project JSON (with FireScript) copied.');
    } catch {
      showToast('Could not copy project JSON.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#121622] border border-[#263047] shadow-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#1E2537] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-blue-400" />
            <h2 className="text-sm font-display font-semibold text-white">
              Share Game · {proj.gameName}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShareProjectId(null)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#1C2335]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Visibility Status */}
          <div className="p-3 rounded-xl bg-[#0D111B] border border-[#222B40] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {proj.visibility === 'public' ? (
                <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <div>
                <div className="font-semibold text-white">
                  Visibility: {proj.visibility === 'public' ? 'Public' : 'Private'}
                </div>
                <div className="text-[11px] text-slate-400">
                  Play links launch directly in Play Mode without exposing FireScript code.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setProjectVisibility(
                  proj.id,
                  proj.visibility === 'public' ? 'private' : 'public'
                )
              }
              className="px-2.5 py-1.5 rounded-lg bg-[#1A2132] hover:bg-[#232D44] border border-[#2C3752] text-slate-200 font-medium shrink-0"
            >
              Make {proj.visibility === 'public' ? 'Private' : 'Public'}
            </button>
          </div>

          {/* Playable URL Section */}
          {!storeId ? (
            <div className="p-4 rounded-xl bg-[#0F1524] border border-blue-500/30 space-y-2.5">
              <div className="text-slate-200 font-medium">
                Publish to generate a safe Play Link
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Publishing lists a playable build of "{proj.gameName}" on the Dark Create Store and unlocks a shareable URL for friends.
              </p>
              <button
                type="button"
                onClick={handlePublishAndLink}
                className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Publish &amp; Generate Play Link</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-300">
                  Playable Game Link (Safe Play-Only URL)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={playUrl}
                    className="flex-1 bg-[#0C101A] border border-[#242D42] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono-code outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyPlayLink}
                    className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5 shrink-0"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400">
                  Share Play Link to Social
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${playUrl}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/35 text-emerald-300 font-semibold text-center"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(playUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/35 text-blue-300 font-semibold text-center"
                  >
                    Facebook
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(playUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-lg bg-sky-600/15 hover:bg-sky-600/25 border border-sky-500/35 text-sky-300 font-semibold text-center"
                  >
                    Twitter / X
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Explicit Opt-In Source JSON Export */}
          <div className="pt-2 border-t border-[#1E2537] space-y-2">
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={includeSourceExport}
                onChange={(e) => setIncludeSourceExport(e.target.checked)}
                className="rounded border-[#2D3852] bg-[#0C101A]"
              />
              <span>Export Project Share Code (JSON · includes FireScript source)</span>
            </label>

            {includeSourceExport && (
              <div className="p-3 rounded-xl bg-[#0C101A] border border-amber-500/30 space-y-2">
                <p className="text-[11px] text-amber-200/90">
                  Warning: Exporting Project JSON includes all scenes, objects, and FireScript scripts for collaborator import.
                </p>
                <button
                  type="button"
                  onClick={handleCopySourceJson}
                  className="px-3 py-1.5 rounded-lg bg-[#1A2132] hover:bg-[#232D44] border border-[#2C3752] text-slate-200 font-medium flex items-center gap-1.5"
                >
                  <Code2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Copy Full Project JSON</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
