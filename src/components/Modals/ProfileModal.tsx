import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  DollarSign,
  Eye,
  FolderOpen,
  Globe,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  User,
  UserX,
  X,
} from 'lucide-react';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';

const ProfileHeaderDisplayName: React.FC<{ fallbackName: string; color: string }> = React.memo(
  ({ fallbackName, color }) => {
    const displayNamePreview = useRuntimeStore((s) => s.displayNamePreview);
    return (
      <h2 className="text-sm font-display font-semibold truncate" style={{ color }}>
        {displayNamePreview || fallbackName}
      </h2>
    );
  }
);

export const ProfileModal: React.FC = React.memo(() => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const isOpen = useRuntimeStore((s) => s.isProfileOpen);
  const setOpen = useRuntimeStore((s) => s.setProfileOpen);
  const showToast = useRuntimeStore((s) => s.showToast);
  const setLoginSceneOpen = useRuntimeStore((s) => s.setLoginSceneOpen);
  const setNotificationsOpen = useRuntimeStore((s) => s.setNotificationsOpen);
  const setAdsManagerOpen = useRuntimeStore((s) => s.setAdsManagerOpen);

  const creatorProfile = usePlatformStore((s) => s.creatorProfile);
  const updateCreatorProfile = usePlatformStore((s) => s.updateCreatorProfile);
  const projects = usePlatformStore((s) => s.projects);
  const storeCatalog = usePlatformStore((s) => s.storeCatalog);
  const darkCreateColors = usePlatformStore((s) => s.darkCreateColors);
  const addStoreComment = usePlatformStore((s) => s.addStoreComment);
  const notifications = usePlatformStore((s) => s.notifications);
  const recoverUserProfile = usePlatformStore((s) => s.recoverUserProfile);
  const authSession = usePlatformStore((s) => s.authSession);
  const signOutSession = usePlatformStore((s) => s.signOutSession);

  const [tab, setTab] = useState<'published' | 'edit'>('published');
  const [showBanBreakdown, setShowBanBreakdown] = useState(false);
  const [name, setName] = useState(creatorProfile.name);
  const [email, setEmail] = useState(creatorProfile.email);
  const [bio, setBio] = useState(creatorProfile.bio);
  const [description, setDescription] = useState(creatorProfile.description);
  const [avatarUrl, setAvatarUrl] = useState(creatorProfile.avatarUrl);
  const [profilePrivacy, setProfilePrivacy] = useState<'public' | 'private'>(
    creatorProfile.profilePrivacy ?? 'public'
  );
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      setName(creatorProfile.name);
      setEmail(creatorProfile.email);
      setBio(creatorProfile.bio);
      setDescription(creatorProfile.description);
      setAvatarUrl(creatorProfile.avatarUrl);
      setProfilePrivacy(creatorProfile.profilePrivacy ?? 'public');
    }
  }, [isOpen, creatorProfile]);

  const publishedApps = useMemo(() => {
    const bannedIds = new Set(projects.filter((p) => p.isBanned).map((p) => p.id));
    const ownedProjectIds = new Set(projects.map((p) => p.id));
    const ownedPublishedIds = new Set(
      projects
        .filter((p) => p.publishedStoreId && !p.isBanned)
        .map((p) => p.publishedStoreId as string)
    );
    return storeCatalog.filter(
      (item) =>
        !(item.sourceProjectId && bannedIds.has(item.sourceProjectId)) &&
        (ownedPublishedIds.has(item.id) ||
          Boolean(item.sourceProjectId && ownedProjectIds.has(item.sourceProjectId)))
    );
  }, [projects, storeCatalog]);

  const bannedApps = useMemo(() => projects.filter((p) => p.isBanned), [projects]);
  const hasAnyRestriction =
    bannedApps.length > 0 || creatorProfile.accountStatus === 'banned';
  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const totals = useMemo(() => {
    return publishedApps.reduce(
      (acc, app) => {
        acc.likes += (app.likes ?? 0) + (app.adminLikesBoost ?? 0);
        acc.downloads += (app.downloads ?? 0) + (app.adminDownloadsBoost ?? 0);
        acc.views += app.views ?? 0;
        acc.comments += (app.comments ?? []).length;
        return acc;
      },
      { likes: 0, downloads: 0, views: 0, comments: 0 }
    );
  }, [publishedApps]);

  if (!isOpen) return null;

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCreatorProfile({
      name: name.trim() || 'Dark Create Creator',
      email: email.trim() || creatorProfile.email || authSession.email || '',
      bio: bio.trim(),
      description: description.trim(),
      avatarUrl,
      profilePrivacy,
    });
    showToast('Creator profile updated.');
    setTab('published');
  };

  const handlePostComment = (storeId: string) => {
    const text = (commentDrafts[storeId] || '').trim();
    if (!text) return;
    const posted = addStoreComment(storeId, text, creatorProfile.name);
    if (posted) {
      setCommentDrafts((prev) => ({ ...prev, [storeId]: '' }));
      showToast('Comment added to published app.');
    }
  };

  const isPrivate = profilePrivacy === 'private';

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-[#121622] border border-[#263047] shadow-2xl overflow-hidden flex flex-col">
        {/* Header Banner with Dark Create Colors */}
        <div
          className="px-5 py-3.5 border-b border-[#1E2537] flex items-center justify-between gap-3"
          style={{ backgroundColor: darkCreateColors.profileColor }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={creatorProfile.avatarUrl}
              alt={creatorProfile.name}
              className="w-10 h-10 rounded-xl object-cover border border-white/15 bg-[#0A0D14] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <ProfileHeaderDisplayName
                  fallbackName={creatorProfile.name}
                  color={darkCreateColors.nameColor}
                />
                {/* Single Profile Ban Badge (strictly ONE badge even if multiple apps are banned) */}
                {hasAnyRestriction && creatorProfile.accountStatus !== 'removed' && (
                  <button
                    type="button"
                    onClick={() => setShowBanBreakdown((v) => !v)}
                    className="px-2 py-0.5 rounded bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/60 text-[10px] font-semibold text-rose-200 flex items-center gap-1 whitespace-nowrap"
                  >
                    <ShieldAlert className="w-3 h-3 text-rose-300" />
                    <span>Banned / Restricted</span>
                  </button>
                )}
              </div>
              <div className="text-[11px] text-slate-300 flex items-center gap-1.5 truncate">
                {isPrivate ? (
                  <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                ) : (
                  <Globe className="w-3 h-3 text-emerald-300 shrink-0" />
                )}
                <span>{isPrivate ? 'Private Profile' : 'Public Profile'}</span>
                <span>·</span>
                <span style={{ color: darkCreateColors.appNameColor }}>Dark Create</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setAdsManagerOpen(true, 'earning_dashboard');
              }}
              title="Ads & Earning Dashboards"
              className="px-2.5 py-1 rounded-lg bg-[#0C101A]/80 hover:bg-[#192236] border border-[#D4AF37]/40 text-[11px] font-semibold text-[#F5C542] flex items-center gap-1 whitespace-nowrap"
            >
              <DollarSign className="w-3.5 h-3.5 text-[#F5C542]" />
              <span className="hidden sm:inline">Earnings</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setNotificationsOpen(true);
              }}
              title="Notifications"
              className="px-2 py-1 rounded-lg bg-[#0C101A]/80 hover:bg-[#192236] border border-[#28324A] text-[11px] text-slate-200 flex items-center gap-1 whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5 text-[#F5C542]" />
              {unreadNotifs > 0 && <span className="tabular-nums">{unreadNotifs}</span>}
            </button>

            {authSession.signedIn ? (
              <button
                type="button"
                onClick={() => {
                  signOutSession();
                  setOpen(false);
                  setLoginSceneOpen(true);
                  showToast('Logged out cleanly.');
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/45 text-[11px] font-semibold text-rose-200 flex items-center gap-1 whitespace-nowrap"
              >
                <LogOut className="w-3 h-3 text-rose-300" />
                <span>Logout</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setLoginSceneOpen(true);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#0C101A]/80 hover:bg-[#192236] border border-cyan-500/40 text-[11px] font-semibold text-cyan-200 flex items-center gap-1 whitespace-nowrap"
              >
                <LogIn className="w-3 h-3 text-cyan-300" />
                <span>Login</span>
              </button>
            )}

            <div className="flex bg-[#0C101A]/80 border border-[#28324A] rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab('published')}
                className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap ${
                  tab === 'published' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Published ({publishedApps.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('edit')}
                className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap ${
                  tab === 'edit' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Edit
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-black/25"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clickable Single Ban Badge Breakdown Drawer */}
        {showBanBreakdown && hasAnyRestriction && (
          <div className="px-5 py-3.5 bg-[#190D14] border-b border-rose-500/35 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-rose-200 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                <span>
                  Moderation Summary · Total Banned Apps: {bannedApps.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowBanBreakdown(false)}
                className="text-[11px] text-rose-300 hover:text-white"
              >
                Hide
              </button>
            </div>
            {creatorProfile.accountStatus === 'banned' && (
              <div className="p-2.5 rounded-lg bg-black/30 border border-rose-500/30 text-[11px] text-rose-100">
                <strong>Profile Ban Reason:</strong> {creatorProfile.banReason || 'Restricted by Admin.'}
              </div>
            )}
            {bannedApps.length > 0 && (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {bannedApps.map((b) => (
                  <div
                    key={b.id}
                    className="p-2.5 rounded-lg bg-black/30 border border-rose-500/25 text-[11px]"
                  >
                    <div className="font-semibold text-white">{b.appName}</div>
                    <div className="text-rose-200 mt-0.5">
                      Reason: {b.banReason || 'Moderated by Admin'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {creatorProfile.accountStatus === 'removed' ? (
          <div className="flex-1 p-8 flex flex-col items-center justify-center text-center space-y-4">
            <div className="inline-block -rotate-12 px-3 py-1 rounded-lg bg-rose-600/25 border-2 border-rose-500 text-xs font-extrabold text-rose-300 uppercase tracking-widest shadow-lg">
              Recover
            </div>
            <UserX className="w-8 h-8 text-rose-400" />
            <div className="space-y-1 max-w-sm">
              <h3 className="text-sm font-semibold text-white">Profile Removed from Public View</h3>
              <p className="text-xs text-slate-400">
                This creator profile is hidden while safely archived for Admin recovery. {creatorProfile.banReason ? `Note: ${creatorProfile.banReason}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                recoverUserProfile('creator_primary');
                showToast('Profile recovered and restored to active status.');
              }}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Recover Profile</span>
            </button>
          </div>
        ) : tab === 'published' ? (
          <div className="flex-1 overflow-y-auto gpu-scroll p-5 space-y-4 text-xs">
            {/* Personal Creator Metrics Grid (Strict 0 for brand-new users, grows naturally with real uploads & builds) */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 tabular-nums">
              <div className="p-2.5 rounded-xl bg-[#0D111A] border border-[#222A3D] text-center">
                <div className="text-[10px] uppercase text-slate-400">Total Likes</div>
                <div className="text-sm font-extrabold text-amber-300 mt-0.5">
                  {totals.likes.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0D111A] border border-[#222A3D] text-center">
                <div className="text-[10px] uppercase text-slate-400">Apps</div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {publishedApps.length}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0D111A] border border-[#222A3D] text-center">
                <div className="text-[10px] uppercase text-slate-400">Total Downloads</div>
                <div className="text-sm font-extrabold text-emerald-300 mt-0.5">
                  {totals.downloads.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0D111A] border border-[#222A3D] text-center">
                <div className="text-[10px] uppercase text-slate-400">Apps / Games Built</div>
                <div className="text-sm font-extrabold text-cyan-300 mt-0.5">
                  {projects.length}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0D111A] border border-[#222A3D] text-center col-span-2 sm:col-span-1">
                <div className="text-[10px] uppercase text-slate-400">My Uploads</div>
                <div className="text-sm font-extrabold text-purple-300 mt-0.5">
                  {projects.length}
                </div>
              </div>
            </div>

            {/* Summary Line */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#202739] text-slate-300 tabular-nums">
              <span className="text-[11px] text-slate-400">
                Showing <strong className="text-white">Published Apps Only</strong> · Unpublished drafts stay private
              </span>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs font-medium text-white">
                  {totals.likes.toLocaleString()} Likes · {totals.downloads.toLocaleString()} Downloads · {totals.views.toLocaleString()} Views · {totals.comments} Comments
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setAdsManagerOpen(true, 'ads_dashboard');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#161D2F] hover:bg-[#1E2740] border border-[#D4AF37]/40 text-[11px] font-semibold text-[#F5C542] flex items-center gap-1 whitespace-nowrap"
                >
                  <BarChart3 className="w-3 h-3" />
                  <span>Ads &amp; Revenue Suite</span>
                </button>
              </div>
            </div>

            {publishedApps.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#0D111A] border border-[#222A3D] text-center space-y-2">
                <User className="w-6 h-6 text-slate-500 mx-auto" />
                <div className="text-sm font-medium text-white">No Published Apps Yet</div>
                <p className="text-slate-400">
                  Publish a project from Home or Settings → Accessibility to show Downloads, Views, and Comments here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {publishedApps.map((app) => {
                  const comments = app.comments ?? [];
                  return (
                    <div
                      key={app.id}
                      className="rounded-xl bg-[#0E121B] border border-[#222A3D] p-4 space-y-3 perf-card"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={app.logoUrl}
                            alt={app.appName}
                            className="w-11 h-11 rounded-xl object-cover border border-[#2A334A] shrink-0"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-white truncate">
                              {app.appName}
                            </h3>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {app.mode.toUpperCase()} · v{app.version} · {app.downloads.toLocaleString()} Downloads · {(app.views ?? 0).toLocaleString()} Views
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] text-emerald-300 flex items-center gap-1 shrink-0">
                          <Eye className="w-3.5 h-3.5" />
                          <span>Published</span>
                        </span>
                      </div>

                      <p className="text-slate-300 leading-relaxed">{app.description}</p>

                      {/* Published App Comments Thread */}
                      <div className="pt-2 border-t border-[#1D2435] space-y-2">
                        <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Comments ({comments.length})</span>
                        </div>

                        {comments.length > 0 ? (
                          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                            {comments.map((c) => (
                              <div
                                key={c.id}
                                className="px-2.5 py-1.5 rounded-lg bg-[#141926] border border-[#222B3F] text-[11px]"
                              >
                                <span className="font-semibold text-white">{c.author}: </span>
                                <span className="text-slate-300">{c.text}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500">No comments yet.</p>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={commentDrafts[app.id] || ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({ ...prev, [app.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handlePostComment(app.id);
                              }
                            }}
                            placeholder="Write a comment on this published app..."
                            className="flex-1 bg-[#0A0E16] border border-[#252E44] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-blue-500"
                          />
                          <button
                            type="button"
                            onClick={() => handlePostComment(app.id)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1 whitespace-nowrap"
                          >
                            <Send className="w-3 h-3" />
                            <span>Post</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSave} className="flex-1 overflow-y-auto gpu-scroll p-5 space-y-4 text-xs">
            <div className="flex items-center gap-4">
              <img
                src={avatarUrl}
                alt={name}
                className="w-16 h-16 rounded-2xl object-cover bg-[#0A0D14] border border-[#283148] shrink-0"
              />
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-[#1A2132] hover:bg-[#232D44] border border-[#2C3752] text-slate-200 font-medium flex items-center gap-1.5"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
                  <span>Open File · Avatar</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <p className="text-[11px] text-slate-500">
                  Shown on published Store releases when Profile Privacy is Public
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-300">Creator Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#0C101A] border border-[#242D42] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-300">Creator Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#0C101A] border border-[#242D42] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-300">Profile Privacy</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setProfilePrivacy('public')}
                  className={`py-2 px-3 rounded-lg border font-medium flex items-center justify-center gap-1.5 ${
                    profilePrivacy === 'public'
                      ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200'
                      : 'bg-[#0C101A] border-[#242D42] text-slate-400'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Public</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProfilePrivacy('private')}
                  className={`py-2 px-3 rounded-lg border font-medium flex items-center justify-center gap-1.5 ${
                    profilePrivacy === 'private'
                      ? 'bg-amber-600/20 border-amber-500 text-amber-200'
                      : 'bg-[#0C101A] border-[#242D42] text-slate-400'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Private</span>
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-300">Short Bio</label>
              <input
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-[#0C101A] border border-[#242D42] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-300">Studio Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-[#0C101A] border border-[#242D42] rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-blue-500 resize-none"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setTab('published')}
                className="px-3.5 py-2 rounded-lg bg-[#1A202F] hover:bg-[#232B3F] text-slate-300 font-medium"
              >
                Back
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Profile</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
});
