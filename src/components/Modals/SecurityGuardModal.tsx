import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  HelpCircle,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  securityGuardService,
  type VerificationPhotoEntry,
} from '../../services/SecurityGuardService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';
import { useSceneStore } from '../../store/sceneStore';

export const SecurityGuardModal: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photos, setPhotos] = useState<VerificationPhotoEntry[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'guard' | 'verify' | 'help'>('guard');

  const authSession = usePlatformStore((s) => s.authSession);
  const isOpen = useRuntimeStore((s) => s.isSecurityModalOpen);
  const triggerReason = useRuntimeStore((s) => s.securityTriggerReason);
  const pendingActionLabel = useRuntimeStore((s) => s.pendingGuardActionLabel);
  const guardEnabled = useRuntimeStore((s) => s.guardEnabled);
  const securityVerified = useRuntimeStore((s) => s.securityVerified);
  const quarantinedItems = useRuntimeStore((s) => s.quarantinedItems);
  const lastScanSummary = useRuntimeStore((s) => s.lastScanSummary);

  const closeModal = useRuntimeStore((s) => s.closeSecurityGuardModal);
  const setGuardEnabled = useRuntimeStore((s) => s.setGuardEnabled);
  const setScanSummary = useRuntimeStore((s) => s.setScanSummary);
  const removeQuarantinedItem = useRuntimeStore((s) => s.removeQuarantinedItem);
  const clearQuarantinedItems = useRuntimeStore((s) => s.clearQuarantinedItems);
  const confirmSecurityVerification = useRuntimeStore((s) => s.confirmSecurityVerification);
  const setLoginSceneOpen = useRuntimeStore((s) => s.setLoginSceneOpen);
  const setAuthRequiredMessage = useRuntimeStore((s) => s.setAuthRequiredMessage);
  const showToast = useRuntimeStore((s) => s.showToast);

  const project = useSceneStore((s) => s.project);
  const deleteObject = useSceneStore((s) => s.deleteObject);
  const updateObject = useSceneStore((s) => s.updateObject);
  const updateSceneLighting = useSceneStore((s) => s.updateSceneLighting);
  const updateSceneBackground2D = useSceneStore((s) => s.updateSceneBackground2D);

  if (!isOpen) return null;

  const isSignedIn = authSession.signedIn;
  const effectiveTab = !isSignedIn
    ? 'help'
    : triggerReason && !securityVerified && activeTab === 'guard'
    ? 'verify'
    : activeTab;

  const handleRunManualScan = () => {
    const res = securityGuardService.scanProjectIntegrity(project);
    setScanSummary(res.summary, res.quarantined);
    showToast(
      res.quarantined.length === 0
        ? `Security scan passed (${res.summary.score}/100 · ${res.summary.checkedObjects} objects checked).`
        : `Guard isolated ${res.quarantined.length} suspicious item(s).`
    );
  };

  const handlePhotoFilesPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setPhotoError(null);
    const remainingSlots = 2 - photos.length;
    if (remainingSlots <= 0) {
      setPhotoError('Maximum 2 photos allowed. Remove one before selecting another.');
      return;
    }

    const slice = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      setPhotoError('Maximum 2 photos allowed — only the first slots were filled.');
    }

    slice.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        setPhotoError(`"${file.name}" is not a photo file.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const safeCheck = securityGuardService.validateImageSource(dataUrl);
        if (!safeCheck.allowed) {
          setPhotoError(safeCheck.reason || 'Selected photo failed safety check.');
          return;
        }
        setPhotos((prev) => {
          if (prev.length >= 2) return prev;
          return [
            ...prev,
            {
              id: `vp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              type: file.type,
              size: file.size,
              dataUrl,
            },
          ];
        });
      };
      reader.readAsDataURL(file);
    });
  };

  const handleConfirmOk = () => {
    const check = securityGuardService.validateVerificationPhotos(photos);
    if (!check.valid) {
      setPhotoError(check.message);
      return;
    }
    setPhotoError(null);
    confirmSecurityVerification(2);
    setActiveTab('verify');
    showToast('Verification complete! Safe creator access confirmed inside Dark Create.');
  };

  const handleCleanQuarantined = (itemId: string, objectId?: string, source?: string) => {
    if (objectId) {
      if (source?.includes('Sprite') || source?.includes('Material') || source?.includes('HUD')) {
        updateObject(objectId, { spriteUrl: undefined });
      } else if (source?.includes('Audio')) {
        updateObject(objectId, { audioDataUrl: undefined });
      } else {
        deleteObject(objectId);
      }
    } else if (source?.includes('Custom Sky')) {
      updateSceneLighting({ skyCustomImageUrl: undefined });
    } else if (source?.includes('2D Background')) {
      updateSceneBackground2D({ imageUrl: undefined });
    }
    removeQuarantinedItem(itemId);
    showToast('Quarantined resource cleaned safely.');
  };

  const visibleTabs = isSignedIn
    ? ([
        { id: 'guard', label: 'Security Wall & Checker', icon: ShieldCheck },
        { id: 'verify', label: '2-Photo Verification', icon: Lock },
        { id: 'help', label: 'Creator Help Guard', icon: HelpCircle },
      ] as const)
    : ([{ id: 'help', label: 'Creator Help Guard', icon: HelpCircle }] as const);

  return (
    <div className="fixed inset-0 z-[55] bg-black/75 flex items-center justify-center p-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handlePhotoFilesPick}
      />

      <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-[#111520] border border-[#273149] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#1E2538] bg-[#141927] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${
                lastScanSummary.status === 'guarded'
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              }`}
            >
              {lastScanSummary.status === 'guarded' ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-display font-semibold text-white truncate">
                {isSignedIn
                  ? 'Dark Create · In-App AI Security & Help Guard'
                  : 'Dark Create · Creator Help Guard (Guidelines & Policies)'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {isSignedIn
                  ? 'Inner Security Wall · Continuous Resource & Script Checker · Built-in Help'
                  : 'Creator guidelines, studio tips & safety policies'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E2538]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-nav Tabs */}
        <div className="px-5 pt-2.5 border-b border-[#1E2538] bg-[#0E121B] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {visibleTabs.map((t) => {
              const Icon = t.icon;
              const isAct = effectiveTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-2 text-xs font-medium border-b-2 flex items-center gap-1.5 transition-colors ${
                    isAct
                      ? 'border-emerald-400 text-emerald-300'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {isSignedIn && (
            <label className="flex items-center gap-1.5 text-[11px] text-slate-300 pb-1.5">
              <input
                type="checkbox"
                checked={guardEnabled}
                onChange={(e) => setGuardEnabled(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>Guard Active</span>
            </label>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {!isSignedIn && (
            <div className="p-3 rounded-xl bg-[#151B2B] border border-[#28334E] text-slate-300 flex flex-wrap items-center justify-between gap-2.5">
              <div className="text-[11px] leading-relaxed">
                <strong className="text-white">Creator Help Guard:</strong> Guidelines and studio help are open to guests. Sign in to unlock Security Wall, Photo Verification &amp; Guard controls.
              </div>
              <button
                type="button"
                onClick={() => {
                  closeModal();
                  setAuthRequiredMessage('Sign in required to access Security Wall & Guard verification tools.');
                  setLoginSceneOpen(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C542] text-[#090B10] font-semibold shrink-0"
              >
                Sign In
              </button>
            </div>
          )}
          {triggerReason && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-semibold">Guard Boundary Notice</div>
                <p className="text-[11px] text-amber-200/85 leading-relaxed">
                  {triggerReason}
                  {pendingActionLabel ? ` (${pendingActionLabel})` : ''}
                </p>
              </div>
            </div>
          )}

          {effectiveTab === 'guard' && (
            <div className="space-y-4">
              {/* Integrity Metrics Grid */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-[#151B2B] border border-[#25304A]">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Health Score
                  </div>
                  <div className="text-lg font-display font-bold text-emerald-300 mt-0.5 tabular-nums">
                    {lastScanSummary.score}/100
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Checked {lastScanSummary.checkedObjects} objects
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#151B2B] border border-[#25304A]">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Inner Security Wall
                  </div>
                  <div className="text-sm font-semibold text-white mt-1">
                    {guardEnabled ? 'Protected Boundary' : 'Paused'}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    URL, Payload &amp; Scope Guard
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#151B2B] border border-[#25304A]">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Quarantined
                  </div>
                  <div className="text-lg font-display font-bold text-amber-300 mt-0.5 tabular-nums">
                    {quarantinedItems.length}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Last check: {lastScanSummary.lastCheckedAt}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-200">
                  Continuous Resource &amp; FireScript Checker
                </span>
                <button
                  type="button"
                  onClick={handleRunManualScan}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Scan Project Now</span>
                </button>
              </div>

              {/* Script Warnings */}
              {lastScanSummary.warnings.length > 0 && (
                <div className="rounded-xl bg-[#161923] border border-amber-500/30 p-3 space-y-1.5">
                  <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>FireScript Issues Detected ({lastScanSummary.warnings.length})</span>
                  </div>
                  {lastScanSummary.warnings.map((w, i) => (
                    <div key={i} className="text-[11px] text-slate-300 font-mono-code">
                      • {w}
                    </div>
                  ))}
                </div>
              )}

              {/* Quarantined List */}
              <div className="rounded-xl bg-[#0E121B] border border-[#21293E] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">
                    Blocked / Quarantined Unknown Resources
                  </span>
                  {quarantinedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={clearQuarantinedItems}
                      className="text-[11px] text-slate-400 hover:text-white"
                    >
                      Dismiss All
                    </button>
                  )}
                </div>

                {quarantinedItems.length === 0 ? (
                  <div className="py-4 text-center text-emerald-300/90 flex flex-col items-center gap-1.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <span>
                      No unknown resources, unsafe URLs, or malformed payloads detected.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {quarantinedItems.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-lg bg-[#161B29] border border-rose-500/30 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-rose-200 truncate">
                            {item.source}{' '}
                            <span className="text-[10px] text-slate-400 font-normal">
                              · {item.category.toUpperCase()} · {item.blockedAt}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300 mt-0.5">{item.reason}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleCleanQuarantined(item.id, item.objectId, item.source)
                          }
                          className="px-2.5 py-1 rounded bg-rose-600/25 hover:bg-rose-600/40 text-rose-200 text-[11px] font-medium flex items-center gap-1 shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Clean</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {effectiveTab === 'verify' && (
            <div className="space-y-4">
              {securityVerified ? (
                <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/45 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <span>Verification Complete — Safe Creator Access Active</span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    Your 2-photo verification inside Dark Create has been confirmed. All 2D &amp;
                    3D Game Studio features, FireScript, and project tools remain free and safe to
                    create with.
                  </p>
                  <div className="p-3 rounded-lg bg-[#0D131D] border border-[#233247] text-[11px] text-slate-300 space-y-1">
                    <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Dark Create Protection Notice</span>
                    </div>
                    <p className="leading-relaxed">
                      Unauthorized inspection, extraction, or tampering with Dark Create&apos;s
                      internal application code or protected runtime boundaries is prohibited. Build
                      your scenes, assets, and FireScript cleanly inside the studio.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#151B2B] border border-[#26324E] space-y-1.5">
                    <div className="font-semibold text-white">
                      Upload 2 Verification Photos (Min 2 · Max 2)
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Select exactly 2 photo files using Open File → Select Photo, then press{' '}
                      <strong className="text-slate-200">OK</strong> to complete verification and
                      view your Security &amp; Help Notice.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={photos.length >= 2}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white font-semibold flex items-center gap-2"
                    >
                      <FolderOpen className="w-4 h-4" />
                      <span>Open File → Select Photo ({photos.length}/2)</span>
                    </button>

                    <button
                      type="button"
                      disabled={photos.length !== 2}
                      onClick={handleConfirmOk}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold"
                    >
                      OK
                    </button>
                  </div>

                  {photoError && (
                    <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 text-[11px]">
                      {photoError}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    {[0, 1].map((slot) => {
                      const entry = photos[slot];
                      return (
                        <div
                          key={slot}
                          className="h-32 rounded-xl border border-dashed border-[#2C3754] bg-[#0D111A] flex items-center justify-center relative overflow-hidden"
                        >
                          {entry ? (
                            <>
                              <img
                                src={entry.dataUrl}
                                alt={entry.name}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setPhotos((prev) => prev.filter((p) => p.id !== entry.id))
                                }
                                title="Remove photo"
                                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-rose-600"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                              <div className="absolute bottom-0 inset-x-0 bg-black/70 px-2 py-1 text-[10px] text-slate-200 truncate">
                                Photo {slot + 1}: {entry.name}
                              </div>
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-500">
                              Photo Slot {slot + 1} (Required)
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {effectiveTab === 'help' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  title: 'Moving 3D Objects & Gizmos',
                  body: 'Tap any 3D model to attach the Move / Rotate / Scale gizmo handles. Drag smoothly along arrows or rings—the scene stays locked until you release so edits never lag.',
                },
                {
                  title: '3D Sky, Sun, Moon & Custom Photo',
                  body: 'Open Sky in the bottom bar for Day (Sun), Night (Moon + Stars), Evening (Warm Sunset), Rainy Sky, or tap + to upload your own Sky photo.',
                },
                {
                  title: 'HUD Controls & Long-Press',
                  body: 'Drag Joysticks or Buttons to reposition cleanly. Hold still (long-press) or tap the 3-dot icon to apply custom images, colors, or labels.',
                },
                {
                  title: 'Safe FireScript & Free Studio Access',
                  body: 'The Inner Security Wall automatically guards external API URLs, project imports, and uploaded textures so your workspace stays fast and protected.',
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="p-3.5 rounded-xl bg-[#151B2B] border border-[#25304A] space-y-1"
                >
                  <div className="font-semibold text-blue-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{card.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{card.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#1E2538] bg-[#0E121B] flex items-center justify-between text-[11px] text-slate-400">
          <span>Self-contained inside Dark Create · Local Rule Engine</span>
          <button
            type="button"
            onClick={closeModal}
            className="px-4 py-1.5 rounded-lg bg-[#1D2436] hover:bg-[#27314A] text-white font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
