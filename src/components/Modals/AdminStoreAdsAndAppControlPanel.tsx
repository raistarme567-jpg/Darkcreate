import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Flame,
  Heart,
  Image as ImageIcon,
  Megaphone,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  formatAgeRatingBadgeShort,
  getTotalStoreAppDownloads,
  getTotalStoreAppLikes,
} from '../../services/StoreSafetyAndRankingService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';

function readMediaFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file'));
    reader.readAsDataURL(file);
  });
}

export const AdminAppControlBoostPanel: React.FC = () => {
  const storeCatalog = usePlatformStore((s) => s.storeCatalog);
  const projects = usePlatformStore((s) => s.projects);
  const setAdminStoreAppBoost = usePlatformStore((s) => s.setAdminStoreAppBoost);
  const publishProjectToStore = usePlatformStore((s) => s.publishProjectToStore);
  const showToast = useRuntimeStore((s) => s.showToast);

  const [searchQuery, setSearchQuery] = useState('');
  const [draftBoosts, setDraftBoosts] = useState<
    Record<string, { likesBoost: string; downloadsBoost: string }>
  >({});

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return storeCatalog;
    return storeCatalog.filter(
      (a) =>
        a.appName.toLowerCase().includes(q) ||
        a.gameName.toLowerCase().includes(q) ||
        a.author.toLowerCase().includes(q)
    );
  }, [storeCatalog, searchQuery]);

  const unpublishedProjects = useMemo(() => {
    const storeProjectIds = new Set(
      storeCatalog.map((s) => s.sourceProjectId).filter(Boolean) as string[]
    );
    return projects.filter((p) => !p.isBanned && !storeProjectIds.has(p.id));
  }, [projects, storeCatalog]);

  const getDraft = (id: string, currentLikesBoost: number, currentDownloadsBoost: number) => {
    return (
      draftBoosts[id] || {
        likesBoost: String(currentLikesBoost),
        downloadsBoost: String(currentDownloadsBoost),
      }
    );
  };

  const handleApplyBoost = (
    appId: string,
    appName: string,
    likesBoostVal: number,
    downloadsBoostVal: number
  ) => {
    const cleanLikes = Number.isFinite(likesBoostVal) ? Math.max(0, Math.floor(likesBoostVal)) : 0;
    const cleanDownloads = Number.isFinite(downloadsBoostVal)
      ? Math.max(0, Math.floor(downloadsBoostVal))
      : 0;
    setAdminStoreAppBoost(appId, {
      adminLikesBoost: cleanLikes,
      adminDownloadsBoost: cleanDownloads,
    });
    setDraftBoosts((prev) => ({
      ...prev,
      [appId]: {
        likesBoost: String(cleanLikes),
        downloadsBoost: String(cleanDownloads),
      },
    }));
    showToast(
      `Updated "${appName}" Admin Boost (+${cleanLikes.toLocaleString()} Likes, +${cleanDownloads.toLocaleString()} Downloads). Real-time counts continue adding on top!`
    );
  };

  return (
    <div className="p-4 rounded-xl bg-[#0B0E16] border border-[#D4AF37]/35 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#F5C542]" />
            <h4 className="text-xs sm:text-sm font-semibold text-white">
              Admin App Control · Custom Boost Offset + Real-Time Likes &amp; Downloads
            </h4>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Total Shown = <strong className="text-emerald-300">Admin Boost/Offset + Real-Time Count</strong>. When Boost is 0, exact real-time counts are shown. New user likes &amp; downloads keep adding (+) in real time on top of your boost. Apps with <strong className="text-amber-300">1,000+ Likes</strong> are prioritized in the Store Popular/Recommended shelf.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search store apps..."
            className="w-full bg-[#07090F] border border-[#252E44] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white outline-none focus:border-[#D4AF37]"
          />
        </div>
      </div>

      {unpublishedProjects.length > 0 && (
        <div className="p-3 rounded-lg bg-[#111624] border border-[#242E46] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-300">
            {unpublishedProjects.length} created project(s) not yet listed in Store Catalog:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {unpublishedProjects.slice(0, 4).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  publishProjectToStore(p.id);
                  showToast(`Listed "${p.gameName}" in Store Catalog for Admin App Control.`);
                }}
                className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 font-semibold"
              >
                + List {p.gameName}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="divide-y divide-[#1D2436] rounded-xl bg-[#070A11] border border-[#1E263A]">
        {filteredApps.map((app) => {
          const realLikes = Math.max(0, app.likes ?? 0);
          const boostLikes = Math.max(0, app.adminLikesBoost ?? 0);
          const totalLikes = getTotalStoreAppLikes(app);

          const realDownloads = Math.max(0, app.downloads ?? 0);
          const boostDownloads = Math.max(0, app.adminDownloadsBoost ?? 0);
          const totalDownloads = getTotalStoreAppDownloads(app);

          const draft = getDraft(app.id, boostLikes, boostDownloads);
          const isRecommended1000 = totalLikes >= 1000;

          return (
            <div key={app.id} className="p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={app.logoUrl}
                    alt={app.gameName}
                    className="w-11 h-11 rounded-xl object-cover bg-[#0A0D14] border border-[#27314A] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-white truncate">
                        {app.gameName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#161D2E] border border-[#28334E] text-[10px] text-slate-300">
                        {formatAgeRatingBadgeShort(app.safetyMeta?.ageRating)}
                      </span>
                      <span className="text-[10px] text-cyan-300 font-mono">
                        {app.safetyMeta?.fileSizeLabel || '18.4 MB'}
                      </span>
                      {isRecommended1000 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-[10px] font-bold text-amber-300 flex items-center gap-1">
                          <Flame className="w-3 h-3 text-amber-400" />
                          <span>1,000+ Likes · Top Recommended</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                      by {app.author} · {app.mode.toUpperCase()} · Views: {(app.views ?? 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleApplyBoost(app.id, app.gameName, boostLikes + 1000, boostDownloads)
                    }
                    className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-[11px] font-semibold flex items-center gap-1"
                    title="Add +1,000 Likes boost so this app is highlighted in Popular / Recommended"
                  >
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    <span>+1,000 Likes Boost</span>
                  </button>
                  {(boostLikes > 0 || boostDownloads > 0) && (
                    <button
                      type="button"
                      onClick={() => handleApplyBoost(app.id, app.gameName, 0, 0)}
                      className="px-2.5 py-1 rounded-lg bg-[#161D2E] hover:bg-[#1E273D] border border-[#2C3752] text-slate-300 text-[11px] flex items-center gap-1"
                      title="Reset custom boost to 0 (show pure real-time counts)"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Boost (0)</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Editable Likes & Downloads Boost + Live Sum Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {/* Likes Control */}
                <div className="p-2.5 rounded-lg bg-[#0D121E] border border-[#1E273D] space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-rose-300 flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 fill-rose-500/30 text-rose-400" />
                      <span>Likes Control (Real-Time + Boost)</span>
                    </span>
                    <span className="font-mono text-slate-300 tabular-nums">
                      Real-Time: <strong className="text-white">{realLikes.toLocaleString()}</strong> + Boost:{' '}
                      <strong className="text-amber-300">{boostLikes.toLocaleString()}</strong> ={' '}
                      <strong className="text-emerald-300">{totalLikes.toLocaleString()} Total</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] text-slate-400 shrink-0">Admin Likes Boost:</label>
                    <input
                      type="number"
                      min={0}
                      value={draft.likesBoost}
                      onChange={(e) =>
                        setDraftBoosts((prev) => ({
                          ...prev,
                          [app.id]: {
                            ...draft,
                            likesBoost: e.target.value,
                          },
                        }))
                      }
                      className="flex-1 bg-[#07090F] border border-[#26314A] rounded-lg px-2.5 py-1 text-white font-mono outline-none focus:border-[#D4AF37]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleApplyBoost(
                          app.id,
                          app.gameName,
                          parseInt(draft.likesBoost || '0', 10) || 0,
                          parseInt(draft.downloadsBoost || '0', 10) || 0
                        )
                      }
                      className="px-3 py-1 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/45 text-rose-200 font-semibold"
                    >
                      Save Likes
                    </button>
                  </div>
                </div>

                {/* Downloads Control */}
                <div className="p-2.5 rounded-lg bg-[#0D121E] border border-[#1E273D] space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-emerald-300 flex items-center gap-1">
                      <Download className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Downloads Control (Real-Time + Boost)</span>
                    </span>
                    <span className="font-mono text-slate-300 tabular-nums">
                      Real-Time: <strong className="text-white">{realDownloads.toLocaleString()}</strong> + Boost:{' '}
                      <strong className="text-amber-300">{boostDownloads.toLocaleString()}</strong> ={' '}
                      <strong className="text-emerald-300">{totalDownloads.toLocaleString()} Total</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] text-slate-400 shrink-0">Admin Downloads Boost:</label>
                    <input
                      type="number"
                      min={0}
                      value={draft.downloadsBoost}
                      onChange={(e) =>
                        setDraftBoosts((prev) => ({
                          ...prev,
                          [app.id]: {
                            ...draft,
                            downloadsBoost: e.target.value,
                          },
                        }))
                      }
                      className="flex-1 bg-[#07090F] border border-[#26314A] rounded-lg px-2.5 py-1 text-white font-mono outline-none focus:border-[#D4AF37]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleApplyBoost(
                          app.id,
                          app.gameName,
                          parseInt(draft.likesBoost || '0', 10) || 0,
                          parseInt(draft.downloadsBoost || '0', 10) || 0
                        )
                      }
                      className="px-3 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/45 text-emerald-200 font-semibold"
                    >
                      Save Downloads
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AdminStoreBannerAdsManagerPanel: React.FC = () => {
  const storeBannerAds = usePlatformStore((s) => s.storeBannerAds);
  const storeCatalog = usePlatformStore((s) => s.storeCatalog);
  const projects = usePlatformStore((s) => s.projects);
  const addStoreBannerAd = usePlatformStore((s) => s.addStoreBannerAd);
  const deleteStoreBannerAd = usePlatformStore((s) => s.deleteStoreBannerAd);
  const publishProjectToStore = usePlatformStore((s) => s.publishProjectToStore);
  const showToast = useRuntimeStore((s) => s.showToast);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mediaType, setMediaType] = useState<'photo' | 'video'>('photo');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaFileName, setMediaFileName] = useState('');
  const [appSearch, setAppSearch] = useState('');
  const [selectedAppId, setSelectedAppId] = useState<string>(storeCatalog[0]?.id || '');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Merge storeCatalog + user projects so Admin can search and attach any uploaded/created app
  const selectableApps = useMemo(() => {
    const list: Array<{
      id: string;
      appName: string;
      author: string;
      logoUrl: string;
      isProjectOnly?: boolean;
      projectId?: string;
    }> = storeCatalog.map((s) => ({
      id: s.id,
      appName: s.gameName || s.appName,
      author: s.author,
      logoUrl: s.logoUrl,
    }));

    const coveredProjectIds = new Set(
      storeCatalog.map((s) => s.sourceProjectId).filter(Boolean) as string[]
    );
    for (const p of projects) {
      if (!p.isBanned && !coveredProjectIds.has(p.id)) {
        list.push({
          id: p.publishedStoreId || `proj_only_${p.id}`,
          appName: p.gameName || p.appName,
          author: 'Creator Project',
          logoUrl: p.logoUrl,
          isProjectOnly: true,
          projectId: p.id,
        });
      }
    }

    const q = appSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (a) => a.appName.toLowerCase().includes(q) || a.author.toLowerCase().includes(q)
    );
  }, [storeCatalog, projects, appSearch]);

  const handleSelectMediaFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const isVideo = file.type.startsWith('video/');
      const dataUrl = await readMediaFileAsDataUrl(file);
      setMediaType(isVideo ? 'video' : 'photo');
      setMediaUrl(dataUrl);
      setMediaFileName(file.name);
      showToast(`Loaded ${isVideo ? 'Video' : 'Photo'} "${file.name}" for Store Ad.`);
    } catch {
      showToast('Could not read the selected video or photo file.');
    }
  };

  const handleCreateStoreAd = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen =
      selectableApps.find((a) => a.id === selectedAppId) || selectableApps[0] || null;
    if (!chosen) {
      showToast('Please select an app to attach to this Store Ad.');
      return;
    }

    let targetStoreId = chosen.id;
    if (chosen.isProjectOnly && chosen.projectId) {
      const published = publishProjectToStore(chosen.projectId);
      if (published) {
        targetStoreId = published.id;
      }
    }

    const finalMediaUrl = mediaUrl.trim() || chosen.logoUrl;
    const created = addStoreBannerAd({
      title: title.trim() || `${chosen.appName} — Featured on Dark Create Store`,
      description:
        description.trim() ||
        `Play and download ${chosen.appName} on the Dark Create Store with verified certificate.`,
      mediaType,
      mediaUrl: finalMediaUrl,
      linkedAppId: targetStoreId,
      linkedAppName: chosen.appName,
      linkedAppLogoUrl: chosen.logoUrl,
    });

    setTitle('');
    setDescription('');
    setMediaUrl('');
    setMediaFileName('');
    showToast(`Added Store Ad "${created.title}" linked to "${chosen.appName}".`);
  };

  return (
    <div className="p-4 rounded-xl bg-[#0B0E16] border border-cyan-500/35 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-cyan-400" />
            <h4 className="text-xs sm:text-sm font-semibold text-white">
              Admin "Store Ads" Manager (Auto-Rotating Store Carousel)
            </h4>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Select a Video or Photo file, enter a Title &amp; Description, search &amp; attach an uploaded app, and manage Store Ads that auto-rotate at the top of the Store screen.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-[11px] font-semibold text-cyan-200">
          {storeBannerAds.length} Active Store Ad(s)
        </span>
      </div>

      <form
        onSubmit={handleCreateStoreAd}
        className="p-3.5 rounded-xl bg-[#070A12] border border-[#1E263B] space-y-3 text-xs"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={handleSelectMediaFile}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Step 1: Open File -> Select Video / Photo */}
          <div className="p-3 rounded-lg bg-[#0D121F] border border-[#222C44] space-y-2">
            <div className="font-semibold text-white flex items-center justify-between">
              <span>1. Open File &rarr; Select Video or Photo</span>
              <span className="text-[10px] text-cyan-300 uppercase font-mono">
                {mediaUrl ? `${mediaType.toUpperCase()} READY` : 'Select Media'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-cyan-600/25 hover:bg-cyan-600/40 border border-cyan-500/45 text-cyan-200 font-semibold flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Open File (Video / Photo)</span>
              </button>
              {mediaFileName && (
                <span className="text-[11px] text-emerald-300 truncate max-w-[180px]">
                  {mediaFileName}
                </span>
              )}
            </div>
            {mediaUrl && (
              <div className="rounded-lg overflow-hidden border border-[#28334E] bg-black max-h-28 flex items-center justify-center">
                {mediaType === 'video' ? (
                  <video
                    src={mediaUrl}
                    className="max-h-28 w-full object-cover"
                    muted
                    playsInline
                    controls
                  />
                ) : (
                  <img src={mediaUrl} alt="Ad Preview" className="max-h-28 w-full object-cover" />
                )}
              </div>
            )}
          </div>

          {/* Step 2: Search and Select App to Link */}
          <div className="p-3 rounded-lg bg-[#0D121F] border border-[#222C44] space-y-2">
            <div className="font-semibold text-white">
              2. Search &amp; Select App to Attach to Store Ad
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder="Search app name or creator..."
                className="w-full bg-[#07090F] border border-[#242F48] rounded-lg pl-8 pr-2.5 py-1.5 text-white outline-none focus:border-cyan-400"
              />
            </div>
            <select
              value={selectedAppId}
              onChange={(e) => setSelectedAppId(e.target.value)}
              className="w-full bg-[#07090F] border border-[#242F48] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-cyan-400"
            >
              {selectableApps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.appName} — by {a.author}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Step 3: Title & Description */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-slate-300 font-medium">3. Store Ad Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Cyber Arena 3D — Official Store Launch"
              className="w-full bg-[#0D121F] border border-[#222C44] rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-400"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-slate-300 font-medium">4. Store Ad Description</span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe why players should check out this app..."
              className="w-full bg-[#0D121F] border border-[#222C44] rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-400"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Store Ad to Rotating Carousel</span>
          </button>
        </div>
      </form>

      {/* Active Store Ads List with Delete button */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-300">
          Active Store Ads (Auto-Rotating on Store Screen):
        </div>
        {storeBannerAds.length === 0 ? (
          <div className="p-3 rounded-lg bg-[#070A12] border border-[#1E263B] text-slate-400 text-xs">
            No Store Ads configured yet. Add one above to display in the Store rotating carousel.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {storeBannerAds.map((ad, idx) => (
              <div
                key={ad.id}
                className="p-3 rounded-xl bg-[#070A12] border border-[#1E263B] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-14 h-12 rounded-lg overflow-hidden bg-black border border-[#27314A] shrink-0 flex items-center justify-center">
                    {ad.mediaType === 'video' ? (
                      <Film className="w-5 h-5 text-cyan-400" />
                    ) : (
                      <img src={ad.mediaUrl} alt={ad.title} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-bold uppercase">
                        #{idx + 1} · {ad.mediaType}
                      </span>
                      <span className="text-xs font-semibold text-white truncate">{ad.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      Linked App: <strong className="text-amber-300">{ad.linkedAppName}</strong>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    deleteStoreBannerAd(ad.id);
                    showToast(`Removed Store Ad "${ad.title}".`);
                  }}
                  className="p-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 shrink-0"
                  title="Delete Store Ad"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
