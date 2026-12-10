import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { sendEmailVerification } from 'firebase/auth';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
  uploadString,
  type FirebaseStorage,
} from 'firebase/storage';
import type {
  AdminTelemetryState,
  AdPerformanceMetrics,
  AdViewerLogEntry,
  AuthSessionState,
  CreatorProfile,
  DailyGameAppEarningEntry,
  ModerationNotification,
  PayoutInfoConfig,
  PlatformAdItem,
  PlatformProject,
  ReferralState,
  RegisteredAdTarget,
  UserReportItem,
  WithdrawalRequest,
} from '../types/platform';
import type { FirebaseWebConfig } from './ConnectorCodecService';
import {
  getActiveConnectorFirebaseUser,
  getOrInitConnectorFirebaseApp,
} from './FirebaseClientAuthService';

export interface FirebaseConnectionCheckResult {
  connected: boolean;
  projectId: string;
  authDomain: string;
  firestoreReady: boolean;
  storageReady: boolean;
  authRequiredForRules: boolean;
  signedInUid: string | null;
  message: string;
}

export interface FirebaseStoredFileRecord {
  id: string;
  name: string;
  size: number;
  contentType: string;
  downloadUrl: string;
  storagePath?: string;
  inlineDataUrl?: string;
  storageMode: 'firebase_storage' | 'firestore_inline';
  ownerId: string;
  ownerEmail: string;
  createdAt: string;
}

function sanitizeDocId(raw?: string | null): string {
  const str = typeof raw === 'string' ? raw.trim() : '';
  return str.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'default_doc';
}

/**
 * Recursively strips `undefined` properties from objects and replaces `undefined` array items
 * so Firebase Firestore `setDoc()` never throws `Unsupported field value: undefined`.
 */
export function sanitizeForFirestore<T>(value: T): T {
  if (value === undefined) {
    return null as unknown as T;
  }
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      return 0 as unknown as T;
    }
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString() as unknown as T;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  const cleanObj: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (val === undefined || typeof val === 'function') continue;
    cleanObj[key] = sanitizeForFirestore(val);
  }
  return cleanObj as T;
}

export function resolveFirebaseOwnerId(
  creatorProfile: Pick<CreatorProfile, 'userAppId' | 'email'>,
  authSession: Pick<AuthSessionState, 'email'>
): string {
  const uid = getActiveConnectorFirebaseUser()?.uid;
  if (uid) return sanitizeDocId(uid);
  const email = (authSession.email || creatorProfile.email || '').trim().toLowerCase();
  if (email) return sanitizeDocId(email);
  if (creatorProfile.userAppId) return sanitizeDocId(creatorProfile.userAppId);
  return 'creator_primary';
}

async function getFirestoreAndStorage(config: FirebaseWebConfig): Promise<{
  db: Firestore;
  storage: FirebaseStorage | null;
}> {
  const app = await getOrInitConnectorFirebaseApp(config);
  const customDbId = (config.firestoreDatabaseId || '').trim();
  let db: Firestore;
  try {
    db =
      customDbId && customDbId !== '(default)'
        ? getFirestore(app, customDbId)
        : getFirestore(app);
  } catch {
    db = getFirestore(app);
  }
  let storage: FirebaseStorage | null = null;
  if (config.storageBucket) {
    try {
      storage = getStorage(app);
    } catch {
      storage = null;
    }
  }
  return { db, storage };
}

export async function testFirebaseConnection(
  config: FirebaseWebConfig
): Promise<FirebaseConnectionCheckResult> {
  const { db, storage } = await getFirestoreAndStorage(config);
  const uid = getActiveConnectorFirebaseUser()?.uid || null;
  const projectId = config.projectId || config.authDomain.split('.')[0] || 'firebase-project';

  try {
    await getDocFromServer(doc(db, 'dark_create_meta', 'connection_probe'));
    return {
      connected: true,
      projectId,
      authDomain: config.authDomain,
      firestoreReady: true,
      storageReady: Boolean(storage),
      authRequiredForRules: false,
      signedInUid: uid,
      message: `Connected to Firebase project "${projectId}" (${config.authDomain}). Firestore & Auth are active.`,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : String(err);

    if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
      return {
        connected: true,
        projectId,
        authDomain: config.authDomain,
        firestoreReady: true,
        storageReady: Boolean(storage),
        authRequiredForRules: !uid,
        signedInUid: uid,
        message: uid
          ? `Connected to "${projectId}", but Firestore Rules denied access to dark_create_meta. Update your Firestore Rules to allow authenticated reads/writes.`
          : `Reached Firebase project "${projectId}" (${config.authDomain}). Sign in via Login or allow Firestore access in your rules to sync data.`,
      };
    }

    if (code === 'unavailable' || msg.toLowerCase().includes('offline')) {
      return {
        connected: false,
        projectId,
        authDomain: config.authDomain,
        firestoreReady: false,
        storageReady: Boolean(storage),
        authRequiredForRules: false,
        signedInUid: uid,
        message: `Could not reach Firestore for "${projectId}". Verify Firestore Database is created in Firebase Console and your network is online.`,
      };
    }

    return {
      connected: false,
      projectId,
      authDomain: config.authDomain,
      firestoreReady: false,
      storageReady: Boolean(storage),
      authRequiredForRules: false,
      signedInUid: uid,
      message: msg || 'Firebase connection test failed.',
    };
  }
}

async function uploadDataUrlIfNeeded(
  storage: FirebaseStorage | null,
  storagePath: string,
  value: string
): Promise<{ url: string; uploaded: boolean }> {
  if (!value || !value.startsWith('data:') || !storage) {
    return { url: value, uploaded: false };
  }
  try {
    const storageRef = ref(storage, storagePath);
    await uploadString(storageRef, value, 'data_url');
    const url = await getDownloadURL(storageRef);
    return { url, uploaded: true };
  } catch {
    return { url: value, uploaded: false };
  }
}

function compactProjectForFirestore(project: PlatformProject): PlatformProject {
  const clone = structuredClone(project);
  // Ensure Firestore 1 MiB document size limit is never breached by huge inline data URLs
  if (clone.logoUrl && clone.logoUrl.startsWith('data:') && clone.logoUrl.length > 180_000) {
    clone.logoUrl = '';
  }
  clone.screenshots = (clone.screenshots || [])
    .filter((s) => typeof s === 'string' && !(s.startsWith('data:') && s.length > 180_000))
    .slice(0, 6);

  const serializedLen = JSON.stringify(clone).length;
  if (serializedLen > 850_000) {
    for (const sc of clone.projectData.scenes) {
      if (sc.background2D?.imageUrl?.startsWith('data:') && sc.background2D.imageUrl.length > 40_000) {
        delete sc.background2D.imageUrl;
      }
      if (
        sc.lightingSettings?.skyCustomImageUrl?.startsWith('data:') &&
        sc.lightingSettings.skyCustomImageUrl.length > 40_000
      ) {
        delete sc.lightingSettings.skyCustomImageUrl;
      }
      for (const obj of sc.objects) {
        if (obj.spriteUrl?.startsWith('data:') && obj.spriteUrl.length > 40_000) {
          delete obj.spriteUrl;
        }
        if (
          obj.material?.textureUrl?.startsWith('data:') &&
          obj.material.textureUrl.length > 40_000
        ) {
          delete obj.material.textureUrl;
        }
        if (obj.audioDataUrl?.startsWith('data:') && obj.audioDataUrl.length > 40_000) {
          delete obj.audioDataUrl;
        }
      }
    }
  }
  return sanitizeForFirestore(clone);
}

export async function saveProjectToFirebase(
  config: FirebaseWebConfig,
  project: PlatformProject,
  ownerId: string,
  ownerEmail: string
): Promise<{ ok: boolean; docId: string; storageUploads: number }> {
  const { db, storage } = await getFirestoreAndStorage(config);
  let storageUploads = 0;
  const safeOwnerId = sanitizeDocId(ownerId || ownerEmail || 'creator_primary');
  const safeProjectId = sanitizeDocId(project.id || project.appName || 'project_default');

  let logoUrl = project.logoUrl || '';
  if (logoUrl.startsWith('data:') && storage) {
    const res = await uploadDataUrlIfNeeded(
      storage,
      `dark_create/${safeOwnerId}/projects/${safeProjectId}/logo`,
      logoUrl
    );
    logoUrl = res.url;
    if (res.uploaded) storageUploads += 1;
  }

  const nextScreenshots: string[] = [];
  for (let i = 0; i < (project.screenshots || []).length; i += 1) {
    const shot = project.screenshots[i];
    if (!shot) continue;
    if (shot.startsWith('data:') && storage) {
      const res = await uploadDataUrlIfNeeded(
        storage,
        `dark_create/${safeOwnerId}/projects/${safeProjectId}/shot_${i}`,
        shot
      );
      nextScreenshots.push(res.url);
      if (res.uploaded) storageUploads += 1;
    } else {
      nextScreenshots.push(shot);
    }
  }

  const compacted = compactProjectForFirestore({
    ...project,
    id: project.id || safeProjectId,
    logoUrl,
    screenshots: nextScreenshots,
  });

  const docId = `${safeOwnerId}__${safeProjectId}`;
  const refDoc = doc(db, 'dark_create_projects', docId);
  const cleanPayload = sanitizeForFirestore({
    ...compacted,
    ownerId: safeOwnerId,
    ownerEmail: ownerEmail || '',
    firebaseSyncedAt: new Date().toISOString(),
  });
  await setDoc(refDoc, cleanPayload, { merge: true });

  return { ok: true, docId, storageUploads };
}

export async function loadProjectsFromFirebase(
  config: FirebaseWebConfig,
  ownerId: string
): Promise<PlatformProject[]> {
  const { db } = await getFirestoreAndStorage(config);
  const colRef = collection(db, 'dark_create_projects');
  const q = query(colRef, where('ownerId', '==', ownerId), limit(50));
  const snap = await getDocs(q);
  const loaded: PlatformProject[] = [];
  snap.forEach((docSnap) => {
    const data = docSnap.data() as PlatformProject & { ownerId?: string };
    if (data && data.id && data.projectData && Array.isArray(data.projectData.scenes)) {
      loaded.push({
        id: data.id,
        appName: data.appName || 'Untitled App',
        gameName: data.gameName || data.appName || 'Untitled Game',
        description: data.description || '',
        mode: data.mode || '3d',
        orientation: data.orientation || 'horizontal',
        visibility: data.visibility || 'private',
        submissionStatus: data.submissionStatus,
        reviewEstimate: data.reviewEstimate,
        submittedAt: data.submittedAt,
        publishedAt: data.publishedAt,
        declineReason: data.declineReason,
        logoUrl: data.logoUrl || '',
        screenshots: Array.isArray(data.screenshots) ? data.screenshots : [],
        createdAt: data.createdAt || new Date().toISOString(),
        updatedAt: data.updatedAt || new Date().toISOString(),
        publishedStoreId: data.publishedStoreId,
        apkVersionCode: data.apkVersionCode,
        apkVersionName: data.apkVersionName,
        isBanned: data.isBanned,
        banReason: data.banReason,
        projectData: data.projectData,
      });
    }
  });
  return loaded;
}

export async function deleteProjectFromFirebase(
  config: FirebaseWebConfig,
  projectId: string,
  ownerId: string
): Promise<void> {
  const { db } = await getFirestoreAndStorage(config);
  const docId = `${sanitizeDocId(ownerId)}__${sanitizeDocId(projectId)}`;
  await deleteDoc(doc(db, 'dark_create_projects', docId));
}

export async function saveUserProfileToFirebase(
  config: FirebaseWebConfig,
  profile: CreatorProfile,
  authSession: AuthSessionState,
  ownerId: string
): Promise<void> {
  const { db } = await getFirestoreAndStorage(config);
  const profileRef = doc(db, 'dark_create_profiles', sanitizeDocId(ownerId));
  await setDoc(
    profileRef,
    {
      ownerId,
      name: profile.name,
      email: authSession.email || profile.email || '',
      userAppId: profile.userAppId || '',
      bio: profile.bio || '',
      description: profile.description || '',
      authProvider: authSession.provider || profile.authProvider || 'email',
      signedIn: Boolean(authSession.signedIn),
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read local file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadFileToFirebase(
  config: FirebaseWebConfig,
  file: File,
  ownerId: string,
  ownerEmail: string
): Promise<FirebaseStoredFileRecord> {
  const { db, storage } = await getFirestoreAndStorage(config);
  const fileId = `dcf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `dark_create/${sanitizeDocId(ownerId)}/files/${fileId}_${safeFileName}`;

  let downloadUrl = '';
  let inlineDataUrl: string | undefined;
  let storageMode: FirebaseStoredFileRecord['storageMode'] = 'firebase_storage';

  if (storage) {
    try {
      const storageRef = ref(storage, storagePath);
      const buffer = await file.arrayBuffer();
      await uploadBytes(storageRef, buffer, {
        contentType: file.type || 'application/octet-stream',
      });
      downloadUrl = await getDownloadURL(storageRef);
    } catch (storageErr) {
      // If Firebase Storage is not enabled/blocked, allow <= 650 KB files in Firestore fallback
      if (file.size <= 650_000) {
        inlineDataUrl = await readFileAsDataUrl(file);
        downloadUrl = inlineDataUrl;
        storageMode = 'firestore_inline';
      } else {
        throw storageErr;
      }
    }
  } else if (file.size <= 650_000) {
    inlineDataUrl = await readFileAsDataUrl(file);
    downloadUrl = inlineDataUrl;
    storageMode = 'firestore_inline';
  } else {
    throw new Error(
      'Firebase Storage bucket is not configured for files over 650 KB. Add storageBucket in your Firebase Config.'
    );
  }

  const record: FirebaseStoredFileRecord = {
    id: fileId,
    name: file.name,
    size: file.size,
    contentType: file.type || 'application/octet-stream',
    downloadUrl,
    ...(storageMode === 'firebase_storage' ? { storagePath } : {}),
    ...(inlineDataUrl ? { inlineDataUrl } : {}),
    storageMode,
    ownerId,
    ownerEmail: ownerEmail || '',
    createdAt: new Date().toISOString(),
  };

  await setDoc(doc(db, 'dark_create_files', fileId), record);
  return record;
}

export async function listFirebaseFiles(
  config: FirebaseWebConfig,
  ownerId: string
): Promise<FirebaseStoredFileRecord[]> {
  const { db } = await getFirestoreAndStorage(config);
  const q = query(
    collection(db, 'dark_create_files'),
    where('ownerId', '==', ownerId),
    limit(50)
  );
  const snap = await getDocs(q);
  const items: FirebaseStoredFileRecord[] = [];
  snap.forEach((docSnap) => {
    const data = docSnap.data() as FirebaseStoredFileRecord;
    if (data && data.id && data.name) {
      items.push(data);
    }
  });
  return items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function deleteFirebaseFile(
  config: FirebaseWebConfig,
  record: FirebaseStoredFileRecord
): Promise<void> {
  const { db, storage } = await getFirestoreAndStorage(config);
  if (record.storageMode === 'firebase_storage' && record.storagePath && storage) {
    try {
      await deleteObject(ref(storage, record.storagePath));
    } catch {
      // Proceed to delete metadata doc even if object was already removed
    }
  }
  await deleteDoc(doc(db, 'dark_create_files', record.id));
}

export interface FirebaseUserWorkspaceSnapshot {
  ownerId: string;
  email: string;
  creatorProfile?: Partial<CreatorProfile>;
  projects?: PlatformProject[];
  platformAds?: PlatformAdItem[];
  registeredAdTargets?: RegisteredAdTarget[];
  adViewerLogs?: AdViewerLogEntry[];
  adStatsById?: Record<string, AdPerformanceMetrics>;
  dailyGameAppEarnings?: Record<string, DailyGameAppEarningEntry>;
  payoutInfo?: PayoutInfoConfig;
  referralState?: ReferralState;
  withdrawalRequests?: WithdrawalRequest[];
  walletDeductedUsd?: number;
  notifications?: ModerationNotification[];
  updatedAt: string;
  clientWriteId?: string;
}

function stripOversizedInlineData(obj: FirebaseUserWorkspaceSnapshot): FirebaseUserWorkspaceSnapshot {
  try {
    const clone = structuredClone(obj);
    if (Array.isArray(clone.platformAds)) {
      clone.platformAds = clone.platformAds.slice(0, 40).map((ad) => {
        const nextAd = { ...ad };
        if (nextAd.videoUrl && nextAd.videoUrl.length > 100_000) delete nextAd.videoUrl;
        if (nextAd.photoUrl && nextAd.photoUrl.length > 100_000) delete nextAd.photoUrl;
        return nextAd;
      });
    }
    if (Array.isArray(clone.projects)) {
      clone.projects = clone.projects.slice(0, 30).map((p) => compactProjectForFirestore(p));
    }
    if (Array.isArray(clone.adViewerLogs)) {
      clone.adViewerLogs = clone.adViewerLogs.slice(0, 200);
    }
    if (Array.isArray(clone.notifications)) {
      clone.notifications = clone.notifications
        .filter((n) => n.targetType !== 'welcome_otp')
        .slice(0, 60);
    }
    return sanitizeForFirestore(clone);
  } catch {
    return sanitizeForFirestore(obj);
  }
}

export async function saveUserWorkspaceToFirebase(
  config: FirebaseWebConfig,
  ownerId: string,
  snapshot: FirebaseUserWorkspaceSnapshot
): Promise<void> {
  try {
    const { db } = await getFirestoreAndStorage(config);
    const refDoc = doc(db, 'dark_create_user_states', sanitizeDocId(ownerId));
    const safePayload = sanitizeForFirestore(
      stripOversizedInlineData({
        ...snapshot,
        ownerId: sanitizeDocId(ownerId),
        updatedAt: new Date().toISOString(),
      })
    );
    await setDoc(refDoc, safePayload, { merge: true });
  } catch {
    // Non-fatal: keep local store responsive even if rules/network temporarily block background sync
  }
}

export async function loadUserWorkspaceFromFirebase(
  config: FirebaseWebConfig,
  ownerId: string
): Promise<FirebaseUserWorkspaceSnapshot | null> {
  try {
    const { db } = await getFirestoreAndStorage(config);
    const snap = await getDoc(doc(db, 'dark_create_user_states', sanitizeDocId(ownerId)));
    if (!snap.exists()) return null;
    return snap.data() as FirebaseUserWorkspaceSnapshot;
  } catch {
    return null;
  }
}

export function subscribeUserWorkspaceFirebase(
  config: FirebaseWebConfig,
  ownerId: string,
  onUpdate: (data: FirebaseUserWorkspaceSnapshot) => void
): () => void {
  let active = true;
  let unsubscribe: Unsubscribe | null = null;

  void (async () => {
    try {
      const { db } = await getFirestoreAndStorage(config);
      if (!active) return;
      const refDoc = doc(db, 'dark_create_user_states', sanitizeDocId(ownerId));
      unsubscribe = onSnapshot(
        refDoc,
        (docSnap) => {
          if (!active || !docSnap.exists()) return;
          onUpdate(docSnap.data() as FirebaseUserWorkspaceSnapshot);
        },
        () => {
          // Safe fallback if Firestore rules deny snapshot subscription
        }
      );
    } catch {
      // Ignore initialization errors safely
    }
  })();

  return () => {
    active = false;
    if (unsubscribe) {
      try {
        unsubscribe();
      } catch {
        // Ignore cleanup errors
      }
      unsubscribe = null;
    }
  };
}

export async function saveWithdrawalRequestToFirebase(
  config: FirebaseWebConfig,
  request: WithdrawalRequest,
  ownerId: string
): Promise<void> {
  try {
    const { db } = await getFirestoreAndStorage(config);
    await setDoc(
      doc(db, 'dark_create_withdrawals', sanitizeDocId(request.id)),
      sanitizeForFirestore({
        ...request,
        ownerId: sanitizeDocId(ownerId),
        syncedAt: new Date().toISOString(),
      }),
      { merge: true }
    );
  } catch {
    // Safe fallback
  }
}

async function sha256Hex(value: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const bytes = new TextEncoder().encode(value);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below
  }
  return value;
}

export async function createFirebaseOtpSession(
  config: FirebaseWebConfig,
  params: {
    email: string;
    uid?: string;
    otpCode: string;
    purpose: string;
    createdAt: string;
    expiresAtMs: number;
  }
): Promise<void> {
  try {
    const { db } = await getFirestoreAndStorage(config);
    const normalizedEmail = params.email.trim().toLowerCase();
    const docId = sanitizeDocId(`${params.purpose}_${normalizedEmail}`);
    const codeHash = await sha256Hex(`${normalizedEmail}:${params.otpCode}`);
    await setDoc(
      doc(db, 'dark_create_otp_sessions', docId),
      sanitizeForFirestore({
        uid: params.uid || getActiveConnectorFirebaseUser()?.uid || sanitizeDocId(normalizedEmail),
        email: normalizedEmail,
        purpose: params.purpose,
        codeHash,
        createdAt: params.createdAt,
        expiresAtMs: params.expiresAtMs,
        attempts: 0,
        emailVerified: false,
      }),
      { merge: true }
    );
  } catch {
    // Safe fallback if Firestore rules require auth before writing OTP metadata
  }
}

export async function markFirebaseEmailVerified(
  config: FirebaseWebConfig,
  params: {
    ownerId: string;
    email: string;
    purpose: string;
  }
): Promise<void> {
  try {
    const { db } = await getFirestoreAndStorage(config);
    const normalizedEmail = params.email.trim().toLowerCase();
    const otpDocId = sanitizeDocId(`${params.purpose}_${normalizedEmail}`);
    const verifiedAt = new Date().toISOString();
    await Promise.allSettled([
      setDoc(
        doc(db, 'dark_create_otp_sessions', otpDocId),
        {
          email: normalizedEmail,
          emailVerified: true,
          verifiedAt,
        },
        { merge: true }
      ),
      setDoc(
        doc(db, 'dark_create_profiles', sanitizeDocId(params.ownerId)),
        {
          ownerId: sanitizeDocId(params.ownerId),
          email: normalizedEmail,
          emailVerified: true,
          emailVerifiedAt: verifiedAt,
          updatedAt: verifiedAt,
        },
        { merge: true }
      ),
    ]);
  } catch {
    // Safe fallback
  }
}

export async function triggerFirebaseEmailVerificationIfSignedIn(
  config: FirebaseWebConfig
): Promise<boolean> {
  try {
    await getOrInitConnectorFirebaseApp(config);
    const user = getActiveConnectorFirebaseUser();
    if (user && !user.emailVerified && user.email) {
      await sendEmailVerification(user);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function saveUserReportToFirebase(
  config: FirebaseWebConfig,
  report: UserReportItem
): Promise<void> {
  try {
    const { db } = await getFirestoreAndStorage(config);
    await setDoc(
      doc(db, 'dark_create_reports', sanitizeDocId(report.id)),
      sanitizeForFirestore({
        ...report,
        syncedAt: new Date().toISOString(),
      }),
      { merge: true }
    );
  } catch {
    // Non-fatal fallback
  }
}

export async function updateReportStatusInFirebase(
  config: FirebaseWebConfig,
  reportId: string,
  status: UserReportItem['status']
): Promise<void> {
  try {
    const { db } = await getFirestoreAndStorage(config);
    await setDoc(
      doc(db, 'dark_create_reports', sanitizeDocId(reportId)),
      sanitizeForFirestore({
        id: reportId,
        status,
        updatedAt: new Date().toISOString(),
      }),
      { merge: true }
    );
  } catch {
    // Non-fatal fallback
  }
}

export function subscribeReportsFirebase(
  config: FirebaseWebConfig,
  onUpdate: (reports: UserReportItem[]) => void
): () => void {
  let active = true;
  let unsubscribe: Unsubscribe | null = null;

  void (async () => {
    try {
      const { db } = await getFirestoreAndStorage(config);
      if (!active) return;
      const q = query(collection(db, 'dark_create_reports'), limit(150));
      unsubscribe = onSnapshot(
        q,
        (snap) => {
          if (!active) return;
          const items: UserReportItem[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data() as UserReportItem;
            if (d && d.id && d.reason) {
              items.push(d);
            }
          });
          items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
          onUpdate(items);
        },
        () => {
          // Ignore snapshot permission error safely
        }
      );
    } catch {
      // Safe fallback
    }
  })();

  return () => {
    active = false;
    if (unsubscribe) {
      try {
        unsubscribe();
      } catch {
        // Ignore cleanup errors
      }
      unsubscribe = null;
    }
  };
}

export async function saveAdminTelemetryToFirebase(
  config: FirebaseWebConfig,
  telemetry: AdminTelemetryState,
  clientWriteId?: string
): Promise<void> {
  try {
    const { db } = await getFirestoreAndStorage(config);
    const entries = Object.entries(telemetry.usersByKey || {}).slice(0, 120);
    const trimmedUsers = Object.fromEntries(entries);
    await setDoc(
      doc(db, 'dark_create_admin_telemetry', 'global_metrics'),
      sanitizeForFirestore({
        usersByKey: trimmedUsers,
        downloadSources: telemetry.downloadSources,
        totalDownloads: telemetry.totalDownloads,
        activePlayerSeries: (telemetry.activePlayerSeries || []).slice(-40),
        lastUpdatedAt: telemetry.lastUpdatedAt || new Date().toISOString(),
        ...(clientWriteId ? { clientWriteId } : {}),
      }),
      { merge: true }
    );
  } catch {
    // Non-fatal fallback
  }
}

export function subscribeAdminTelemetryFirebase(
  config: FirebaseWebConfig,
  onUpdate: (data: AdminTelemetryState & { clientWriteId?: string }) => void
): () => void {
  let active = true;
  let unsubscribe: Unsubscribe | null = null;

  void (async () => {
    try {
      const { db } = await getFirestoreAndStorage(config);
      if (!active) return;
      const refDoc = doc(db, 'dark_create_admin_telemetry', 'global_metrics');
      unsubscribe = onSnapshot(
        refDoc,
        (docSnap) => {
          if (!active || !docSnap.exists()) return;
          onUpdate(docSnap.data() as AdminTelemetryState & { clientWriteId?: string });
        },
        () => {
          // Safe fallback
        }
      );
    } catch {
      // Safe fallback
    }
  })();

  return () => {
    active = false;
    if (unsubscribe) {
      try {
        unsubscribe();
      } catch {
        // Ignore cleanup errors
      }
      unsubscribe = null;
    }
  };
}

/**
 * Persists account & signing keystore vault metadata to Firebase (`dark_create_secure_vaults`)
 * using our deterministic mapped/coded representation (`DC-MAP-v1:...` / `DC-KS-VAULT-v1:...`)
 * so raw private keys or credentials are never stored in plaintext.
 * Strictly returns `realFirebaseSyncConfirmed: true` ONLY after Firestore `setDoc` succeeds.
 */
export async function syncMappedAccountAndSigningVaultToFirebase(
  config: FirebaseWebConfig | null | undefined,
  params: {
    ownerId: string;
    email: string;
    mappedCredentialToken?: string;
    mappedSigningKeys?: Array<{
      id: string;
      keyAlias: string;
      sha256Fingerprint: string;
      encryptedStorePassword: string;
      encryptedKeyPassword: string;
    }>;
  }
): Promise<{
  ok: boolean;
  realFirebaseSyncConfirmed: boolean;
  statusMessage: string;
  syncedAt?: string;
}> {
  if (!config || !config.projectId) {
    return {
      ok: false,
      realFirebaseSyncConfirmed: false,
      statusMessage:
        'Firebase connector is not configured yet — sync is pending real Firebase confirmation.',
    };
  }
  try {
    const { db } = await getFirestoreAndStorage(config);
    const syncedAt = new Date().toISOString();
    const docId = sanitizeDocId(params.ownerId || params.email || 'creator_primary');
    await setDoc(
      doc(db, 'dark_create_secure_vaults', docId),
      {
        ownerId: docId,
        email: params.email.trim().toLowerCase(),
        credentialCodecVersion: 'DC-MAP-v1',
        mappedCredentialToken: params.mappedCredentialToken || 'DC-MAP-v1:PROTECTED',
        mappedSigningKeys: (params.mappedSigningKeys || []).slice(0, 20),
        realFirebaseSyncConfirmed: true,
        syncedAt,
      },
      { merge: true }
    );
    return {
      ok: true,
      realFirebaseSyncConfirmed: true,
      statusMessage: `Confirmed saved on Firebase (${config.projectId} / dark_create_secure_vaults/${docId}).`,
      syncedAt,
    };
  } catch (err) {
    return {
      ok: false,
      realFirebaseSyncConfirmed: false,
      statusMessage:
        err instanceof Error
          ? `Firebase sync not confirmed yet: ${err.message}`
          : 'Firebase sync could not be confirmed.',
    };
  }
}



