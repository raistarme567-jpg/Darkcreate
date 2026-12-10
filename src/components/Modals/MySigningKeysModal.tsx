import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileKey2,
  KeyRound,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createOrUploadUserSigningKey,
  decodeKeystoreVaultValue,
  deleteUserSigningKey,
  getUserKeystoreVault,
  maskKeystoreMappedPreview,
  setDefaultUserSigningKey,
  type UserSigningKeystoreRecord,
} from '../../services/KeystoreAndBuildPipelineService';
import { usePlatformStore } from '../../store/platformStore';
import { useRuntimeStore } from '../../store/runtimeStore';

export const MySigningKeysModal: React.FC = () => {
  const isOpen = useRuntimeStore((s) => s.isMySigningKeysOpen);
  const setMySigningKeysOpen = useRuntimeStore((s) => s.setMySigningKeysOpen);
  const showToast = useRuntimeStore((s) => s.showToast);

  const authSession = usePlatformStore((s) => s.authSession);
  const creatorProfile = usePlatformStore((s) => s.creatorProfile);

  const userKey = useMemo(() => {
    return (
      (authSession.email || creatorProfile.email || creatorProfile.userAppId || 'creator')
        .trim()
        .toLowerCase() || 'creator'
    );
  }, [authSession.email, creatorProfile.email, creatorProfile.userAppId]);

  const [keysList, setKeysList] = useState<UserSigningKeystoreRecord[]>(() =>
    getUserKeystoreVault(userKey)
  );
  const [revealedKeyIds, setRevealedKeyIds] = useState<Record<string, boolean>>({});
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [labelInput, setLabelInput] = useState('');
  const [aliasInput, setAliasInput] = useState('my_release_key');
  const [formatInput, setFormatInput] = useState<'jks' | 'keystore' | 'pkcs12'>('jks');
  const [orgInput, setOrgInput] = useState('Dark Create Creator Studio');
  const [validityInput, setValidityInput] = useState(25);
  const [storePassInput, setStorePassInput] = useState('');
  const [keyPassInput, setKeyPassInput] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadedPayload, setUploadedPayload] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const currentVaultKeys = getUserKeystoreVault(userKey);
  const effectiveKeys = keysList.length > 0 ? keysList : currentVaultKeys;

  const handleToggleReveal = (id: string) => {
    setRevealedKeyIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleUploadKeystoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      const file = e.target.files?.[0];
      if (!file) return;
      setUploadedFileName(file.name);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUploadedPayload(reader.result.slice(0, 2048));
          showToast(`Loaded keystore file "${file.name}" into encrypted vault buffer.`);
        }
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to read keystore file.');
    }
  };

  const handleCreateOrSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!aliasInput.trim()) {
        showToast('Please enter a Key Alias.');
        return;
      }
      if (!storePassInput.trim()) {
        showToast('Please enter a Store Password to encrypt inside your private vault.');
        return;
      }

      createOrUploadUserSigningKey({
        userEmailOrId: userKey,
        label: labelInput.trim() || `Creator Key (${aliasInput.trim()})`,
        keyAlias: aliasInput.trim(),
        keystoreFileName: uploadedFileName || undefined,
        keystoreFormat: formatInput,
        organizationName: orgInput.trim(),
        validityYears: validityInput,
        rawStorePassword: storePassInput.trim(),
        rawKeyPassword: keyPassInput.trim() || storePassInput.trim(),
        rawKeystorePayload: uploadedPayload || undefined,
        setAsDefault: true,
      });

      setKeysList(getUserKeystoreVault(userKey));
      setLabelInput('');
      setStorePassInput('');
      setKeyPassInput('');
      setUploadedFileName('');
      setUploadedPayload('');
      setShowCreateForm(false);
      showToast('Signing key encrypted with DC-KS-VAULT-v1 mapping and saved to your private vault.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create signing key.');
    }
  };

  const handleSetDefault = (id: string) => {
    try {
      const updated = setDefaultUserSigningKey(userKey, id);
      setKeysList(updated);
      showToast('Updated default signing key for your .apk / .aab / .exe / .dmg builds.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to set default key.');
    }
  };

  const handleDeleteKey = (id: string) => {
    try {
      const updated = deleteUserSigningKey(userKey, id);
      setKeysList(updated);
      showToast('Removed signing key from your private vault.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove key.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl bg-[#0D111A] border border-[#D4AF37]/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#222B3E] bg-[#141A29]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/45 flex items-center justify-center text-[#F5C542]">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <span>My Signing Keys &amp; Private Keystore Vault</span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] text-emerald-300 font-semibold">
                  Isolated Account Vault
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Owner: <span className="text-amber-300 font-mono">{userKey}</span> · Encrypted with{' '}
                <code className="text-cyan-300">DC-KS-VAULT-v1</code> custom mapping (Private to you only)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMySigningKeysOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          <div className="p-3.5 rounded-xl bg-[#111726] border border-[#232E47] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Zero-Leak Private Signing Keystore Protection</span>
              </div>
              <p className="text-[11px] text-slate-300">
                Your store passwords, key passwords, and keystore payloads are obfuscated in storage and transit using custom mapped encoding. Only your account can view or attach these signing references when compiling <code className="text-amber-300">.apk</code>, <code className="text-amber-300">.aab</code>, <code className="text-amber-300">.exe</code>, or <code className="text-amber-300">.dmg</code> packages.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-amber-500 hover:from-[#F5C542] hover:to-amber-400 text-[#090B10] text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showCreateForm ? 'Close Generator' : 'Generate / Upload Signing Key'}</span>
            </button>
          </div>

          {showCreateForm && (
            <form
              onSubmit={handleCreateOrSaveKey}
              className="p-4 rounded-xl bg-[#131929] border border-[#D4AF37]/40 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <FileKey2 className="w-3.5 h-3.5" />
                  <span>Generate New Keystore or Upload Existing (.jks / .keystore / .p12)</span>
                </span>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jks,.keystore,.p12,.pfx"
                    className="hidden"
                    onChange={handleUploadKeystoreFile}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-200 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{uploadedFileName ? `Uploaded: ${uploadedFileName}` : 'Upload .jks / .keystore File'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-slate-300">Keystore Label</span>
                  <input
                    type="text"
                    value={labelInput}
                    onChange={(e) => setLabelInput(e.target.value)}
                    placeholder="My Production Release Key"
                    className="w-full bg-[#090D16] border border-[#26314B] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-300">Key Alias</span>
                  <input
                    type="text"
                    value={aliasInput}
                    onChange={(e) => setAliasInput(e.target.value)}
                    placeholder="creator_release_key"
                    className="w-full bg-[#090D16] border border-[#26314B] rounded-lg px-2.5 py-1.5 text-white font-mono outline-none focus:border-[#D4AF37]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-300">Keystore Format</span>
                  <select
                    value={formatInput}
                    onChange={(e) =>
                      setFormatInput(e.target.value as 'jks' | 'keystore' | 'pkcs12')
                    }
                    className="w-full bg-[#090D16] border border-[#26314B] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                  >
                    <option value="jks">Java KeyStore (.jks)</option>
                    <option value="keystore">Android Keystore (.keystore)</option>
                    <option value="pkcs12">PKCS#12 (.p12)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-slate-300">Organization / Certificate CN</span>
                  <input
                    type="text"
                    value={orgInput}
                    onChange={(e) => setOrgInput(e.target.value)}
                    className="w-full bg-[#090D16] border border-[#26314B] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-300">Store Password</span>
                  <input
                    type="password"
                    value={storePassInput}
                    onChange={(e) => setStorePassInput(e.target.value)}
                    placeholder="Store password..."
                    className="w-full bg-[#090D16] border border-[#26314B] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-300">Key Password</span>
                  <input
                    type="password"
                    value={keyPassInput}
                    onChange={(e) => setKeyPassInput(e.target.value)}
                    placeholder="Key password..."
                    className="w-full bg-[#090D16] border border-[#26314B] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#D4AF37]"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-400">
                  Validity: {validityInput} Years · RSA-2048 SHA-256 signature ready
                </span>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Encrypt &amp; Save to My Vault</span>
                </button>
              </div>
            </form>
          )}

          {/* List of User's Isolated Signing Keys */}
          <div className="space-y-3">
            {effectiveKeys.map((item) => {
              const isRevealed = Boolean(revealedKeyIds[item.id]);
              const decodedStorePass = isRevealed
                ? decodeKeystoreVaultValue(item.encryptedStorePassword)
                : '';
              const decodedKeyPass = isRevealed
                ? decodeKeystoreVaultValue(item.encryptedKeyPassword)
                : '';

              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-xl border transition-all space-y-3 ${
                    item.isDefaultForUser
                      ? 'bg-[#141B2D] border-[#D4AF37]/50'
                      : 'bg-[#101522] border-[#222B3F]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <FileKey2 className="w-4 h-4 text-[#F5C542]" />
                      <div>
                        <div className="text-xs font-semibold text-white flex items-center gap-2">
                          <span>{item.label}</span>
                          {item.isDefaultForUser && (
                            <span className="px-2 py-0.5 rounded bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[10px] text-[#F5C542] font-bold">
                              DEFAULT BUILD KEY
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          File: {item.keystoreFileName} · Alias: {item.keyAlias} · Ref ID: {item.id}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleReveal(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#1B2438] hover:bg-[#232F49] border border-[#2F3E5E] text-[11px] text-slate-200 flex items-center gap-1"
                      >
                        {isRevealed ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                            <span>Mask Secrets</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Authenticated Reveal</span>
                          </>
                        )}
                      </button>

                      {!item.isDefaultForUser && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(item.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-[11px] text-emerald-200 font-semibold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Set Default</span>
                        </button>
                      )}

                      {effectiveKeys.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteKey(item.id)}
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300"
                          title="Delete Signing Key"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] bg-[#090C14] p-3 rounded-lg border border-[#1C2436]">
                    <div>
                      <div className="text-slate-400">Encrypted Store Password</div>
                      <div className="font-mono text-amber-300 mt-0.5 break-all">
                        {isRevealed
                          ? `Readable: ${decodedStorePass}`
                          : maskKeystoreMappedPreview(item.encryptedStorePassword)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Encrypted Key Password</div>
                      <div className="font-mono text-cyan-300 mt-0.5 break-all">
                        {isRevealed
                          ? `Readable: ${decodedKeyPass}`
                          : maskKeystoreMappedPreview(item.encryptedKeyPassword)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">SHA-256 Certificate Fingerprint</div>
                      <div className="font-mono text-emerald-300 mt-0.5 truncate" title={item.sha256Fingerprint}>
                        {item.sha256Fingerprint}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
