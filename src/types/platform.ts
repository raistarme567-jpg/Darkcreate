import type { ProjectData, SceneType } from './scene';

export type AuthProviderId = 'email' | 'email_otp' | 'google' | 'facebook' | 'twitter' | 'github';

export interface CreatorProfile {
  name: string;
  email: string;
  userAppId?: string;
  bio: string;
  description: string;
  avatarUrl: string;
  profilePrivacy?: 'public' | 'private';
  authProvider?: AuthProviderId;
  emailVerified?: boolean;
  accountStatus?: 'active' | 'banned' | 'removed';
  banReason?: string;
  removedAt?: string;
}

export interface YouTubeAccountConfig {
  connected: boolean;
  channelName: string;
  channelHandle: string;
  email: string;
  lastStreamTitle: string;
  lastStreamDescription: string;
  lastStreamThumbnail: string;
  lastStreamHashtags: string;
  lastStreamLink: string;
}

export interface PublishedAppComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
  likes?: number;
  likedByUserKeys?: string[];
}

export type ProjectOrientation = 'horizontal' | 'vertical';

export type AppAgeRating = 'all_ages' | 'under_18' | '18_plus';

export interface AppSafetyAndDisclosureMeta {
  ageRating: AppAgeRating;
  hasAds: boolean;
  hasInAppPurchases: boolean;
  sharesData: boolean;
  sharedDataDetails: string;
  collectsData: boolean;
  collectedDataDetails: string;
  fileSizeBytes?: number;
  fileSizeLabel?: string;
  certificateId?: string;
  certificateNumber?: string;
  certificateIssuedAt?: string | number;
  certificateTermsAccepted?: boolean;
}

export interface StoreBannerAdItem {
  id: string;
  title: string;
  description: string;
  mediaType: 'photo' | 'video';
  mediaUrl: string;
  linkedAppId: string;
  linkedAppName: string;
  linkedAppLogoUrl: string;
  attachedStoreGameId?: string;
  attachedProjectId?: string;
  attachedAppName?: string;
  attachedAppLogoUrl?: string;
  attachedAppAuthor?: string;
  active: boolean;
  createdAt: string;
}

export interface PlatformProject {
  id: string;
  appName: string;
  gameName: string;
  description: string;
  mode: SceneType;
  orientation?: ProjectOrientation;
  visibility?: 'private' | 'public';
  submissionStatus?: 'draft' | 'testing' | 'approved' | 'declined';
  reviewEstimate?: '24 Hours' | '3 Days';
  submittedAt?: string;
  publishedAt?: string;
  declineReason?: string;
  logoUrl: string;
  screenshots: string[]; // up to 10 images
  safetyMeta?: AppSafetyAndDisclosureMeta;
  createdAt: string;
  updatedAt: string;
  publishedStoreId?: string;
  apkVersionCode?: number;
  apkVersionName?: string;
  isBanned?: boolean;
  banReason?: string;
  bannedAt?: string;
  unbanReason?: string;
  unbannedAt?: string;
  previousVisibilityBeforeBan?: 'private' | 'public';
  projectData: ProjectData;
}

export interface StoreGameItem {
  id: string;
  sourceProjectId?: string;
  appName: string;
  gameName: string;
  author: string;
  description: string;
  mode: SceneType;
  orientation?: ProjectOrientation;
  logoUrl: string;
  screenshots: string[];
  safetyMeta?: AppSafetyAndDisclosureMeta;
  downloads: number;
  adminDownloadsBoost?: number;
  likes?: number;
  adminLikesBoost?: number;
  likedByUserKeys?: string[];
  views?: number;
  comments?: PublishedAppComment[];
  version: string;
  versionCode?: number;
  updatedAt: string;
  projectData: ProjectData;
}

export interface ApkExportConfig {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  keystoreAlias: string;
  includeBackend: boolean;
  apiBaseUrl: string;
  logoUrl: string;
}

export interface ScopedCapabilityKey {
  id: string;
  label: string;
  token: string;
  scope: 'public_capabilities_readonly';
  createdAt: string;
  lastTestedAt?: string;
}

export interface UserAiProviderConfig {
  enabled: boolean;
  providerMode: 'flai_gemini' | 'custom_agent';
  agentName: string;
  endpointUrl: string;
  modelRole: string;
  scopeLock: 'own_profile_only';
  updatedAt: string;
}

export interface ScopedShareSession {
  id: string;
  url: string;
  sharedItems: {
    avatar: boolean;
    bio: boolean;
    capabilities: boolean;
    aiContext: boolean;
  };
  aiUsageSeconds: number;
  createdAt: string;
}

export interface DarkCreateColors {
  profileColor: string;
  nameColor: string;
  systemColor: string;
  appNameColor: string;
}

export interface HelpChatMessage {
  id: string;
  sender: 'creator' | 'admin';
  authorName: string;
  text: string;
  createdAt: string;
  pinned: boolean;
  checkedByAdmin?: boolean;
}

export interface ApprovalCheckResult {
  approved: boolean;
  checkedAt: string;
  checks: {
    label: string;
    passed: boolean;
    detail: string;
  }[];
}

export interface LockConfig {
  appLockEnabled: boolean;
  appPasswordHash: string;
  profileLockEnabled: boolean;
  profilePasswordHash: string;
  updatedAt: string;
}

export interface IdPhotoRecord {
  id: string;
  name: string;
  side: 'front' | 'back';
  dataUrl: string;
  uploadedAt: string;
}

export interface TwoFactorConfig {
  primaryEmailVerified: boolean;
  recoveryEmail: string;
  recoveryEmailVerified: boolean;
  recoveryVerifiedAt?: string;
  idVerificationStatus: 'unverified' | 'pending' | 'verified';
  idPhotos: IdPhotoRecord[];
}

export interface DeviceControlConfig {
  autoRotateDisplayName: boolean;
  ipAddress: string;
  mobileDeviceName: string;
  lastCapturedAt?: string;
}

export interface AiPreCheckReport {
  passed: boolean;
  score: number;
  summary: string;
  flaggedIssues: string[];
  workersUsed: number;
  checkedAt: string;
}

export interface AppSubmissionItem {
  id: string;
  projectId: string;
  appName: string;
  gameName: string;
  author: string;
  authorEmail: string;
  description: string;
  mode: SceneType;
  orientation?: ProjectOrientation;
  logoUrl: string;
  screenshots: string[];
  safetyMeta?: AppSafetyAndDisclosureMeta;
  status: 'testing' | 'approved' | 'declined' | 'auto_declined';
  reviewEstimate: '24 Hours' | '3 Days';
  aiPreCheck: AiPreCheckReport;
  submittedAt: string;
  reviewedAt?: string;
  declineReason?: string;
  projectData: ProjectData;
}

export interface AdminSupportConfig {
  supportGmail: string;
  socials: {
    instagram: string;
    youtube: string;
    facebook: string;
    twitter: string;
    fism: string;
  };
  updatedAt?: string;
}

export interface CreatorDirectoryAppEntry {
  id: string;
  appName: string;
  mode: SceneType;
  uploadedAt: string;
  publishedAt?: string;
  status: 'draft' | 'testing' | 'approved' | 'declined';
}

export interface CreatorDirectoryUser {
  id: string;
  userAppId?: string;
  name: string;
  email: string;
  authProvider: AuthProviderId;
  credentialVerified: boolean;
  bio: string;
  avatarUrl: string;
  recoveryEmail: string;
  recoveryEmailVerified: boolean;
  idVerificationStatus: 'unverified' | 'pending' | 'verified';
  idPhotos: IdPhotoRecord[];
  deviceName: string;
  ipAddress: string;
  joinedAt: string;
  accountStatus: 'active' | 'banned' | 'removed';
  banReason?: string;
  removedAt?: string;
  followerCount?: number;
  uploadedApps: CreatorDirectoryAppEntry[];
}

export interface ModerationNotification {
  id: string;
  recipientEmail: string;
  targetType: 'app' | 'profile' | 'payout' | 'welcome_otp' | 'premium';
  targetId: string;
  targetName: string;
  action:
    | 'banned'
    | 'unbanned'
    | 'removed'
    | 'recovered'
    | 'payout_approved'
    | 'payout_declined'
    | 'welcome_otp'
    | 'premium_approved'
    | 'premium_declined';
  reason: string;
  otpCode?: string;
  otpExpiresAt?: string;
  createdAt: string;
  read: boolean;
}

export interface ApiConnectorState {
  npmConverted: string;
  cdnConverted: string;
  configConverted: string;
  generalAuthDomainConverted?: string;
  googleAuthDomainConverted?: string;
  facebookAuthDomainConverted?: string;
  twitterAuthDomainConverted?: string;
  githubAuthDomainConverted?: string;
  generalAuthUrlConverted?: string;
  googleAuthUrlConverted?: string;
  facebookAuthUrlConverted?: string;
  twitterAuthUrlConverted?: string;
  githubAuthUrlConverted?: string;
  savedAt: string | null;
  formatVersion: 'DC_ENC_v1';
}

export interface AuthSessionState {
  signedIn: boolean;
  provider: AuthProviderId;
  accountName: string;
  email: string;
  emailVerified?: boolean;
  avatarUrl?: string;
  signedInAt: string;
}

export type AdTargetType = 'website' | 'app' | 'unity_app' | 'play_store_app';

export interface RegisteredAdTarget {
  id: string;
  projectId: string;
  userAppId: string;
  targetType: AdTargetType;
  name: string;
  linkUrl: string;
  verificationEmail: string;
  createdAt: string;
  blocked?: boolean;
  blockedReason?: string;
}

export interface BlockedAdRules {
  adIds: string[];
  appIds: string[];
  projectIds: string[];
  emails: string[];
}

export interface PlatformAdItem {
  id: string;
  adId20: string;
  userAppId: string;
  projectId: string;
  creatorEmail: string;
  sourceRole?: 'user' | 'admin';
  targetType?: AdTargetType;
  format?: import('./scene').AdFormatType;
  name: string;
  description: string;
  linkUrl: string;
  photoUrl?: string;
  videoUrl?: string;
  mediaType: 'photo' | 'video' | 'both' | 'none';
  active: boolean;
  blocked?: boolean;
  blockedReason?: string;
  blockedAt?: string;
  createdAt: string;
}

export type AdTrackingSource =
  | 'home_hero'
  | 'home_partner'
  | 'in_app_preview'
  | 'in_app_widget'
  | 'ads_code_embed';

export interface AdViewerLogEntry {
  id: string;
  adId20: string;
  adName: string;
  creatorEmail: string;
  userAppId: string;
  projectId: string;
  viewerName: string;
  viewerId: string;
  isGuest: boolean;
  timestamp: string;
  watchDurationSec: number;
  clicked: boolean;
  source: AdTrackingSource;
  isAdsCode: boolean;
}

export interface AdPerformanceMetrics {
  adId20: string;
  adName: string;
  creatorEmail: string;
  userAppId: string;
  projectId: string;
  format?: import('./scene').AdFormatType;
  targetType?: AdTargetType | 'studio_project';
  isAdsCode: boolean;
  views: number;
  impressions: number;
  watches: number;
  totalWatchSeconds: number;
  linkClicks: number;
  lastViewedAt: string;
}

export interface DailyGameAppEarningEntry {
  date: string; // YYYY-MM-DD local calendar key
  downloaders: number;
  activePlayers: string[];
  activeUsersCount: number;
  playSeconds: number;
  inAppImpressions: number;
  inAppClicks: number;
  updatedAt: string;
}

export type PayoutMethodType = 'phonepe' | 'paypal';

export interface PayoutInfoConfig {
  method: PayoutMethodType;
  phonePeFullName: string;
  phonePeNumber: string;
  phonePeUpiId: string;
  phonePeNote?: string;
  paypalHolderName: string;
  paypalEmail: string;
  saved: boolean;
  updatedAt?: string;
}

export interface ReferralInvitedMember {
  id: string;
  name: string;
  email: string;
  joinedAt: string;
  bonusCreditedUsd: number; // $0.008 instant bonus
  memberEarningsUsd: number;
  commissionEarnedUsd: number; // 0.01% of memberEarningsUsd
}

export interface ReferralState {
  inviteCode: string;
  referredByCode: string | null;
  invitedCount: number;
  bonusEarnedUsd: number;
  commissionEarnedUsd: number;
  invitedMembers: ReferralInvitedMember[];
}

export type WithdrawalStatus = 'pending' | 'approved' | 'declined';

export interface WithdrawalRequest {
  id: string;
  userName: string;
  userEmail: string;
  userAppId: string;
  amountUsd: number;
  method: PayoutMethodType;
  payoutDetailsSummary: string;
  payoutCopyValue: string; // UPI ID or PayPal Email for 1-click Admin Copy
  phonePeFullName?: string;
  phonePeNumber?: string;
  phonePeUpiId?: string;
  paypalHolderName?: string;
  paypalEmail?: string;
  status: WithdrawalStatus;
  createdAt: string;
  reviewedAt?: string;
  adminNote?: string;
}

export interface AdminNormalNotificationItem {
  id: string;
  title: string;
  message: string;
  category: 'studio' | 'account' | 'moderation' | 'report';
  createdAt: string;
  read: boolean;
}

export type AcquisitionSourceId =
  | 'google_browser'
  | 'play_store'
  | 'on_download'
  | 'invite'
  | 'unknown_download'
  | 'not_now_yet';

export interface UserSessionTelemetry {
  userKey: string;
  displayName: string;
  email: string;
  loginCount: number;
  totalSeconds: number;
  appOrGameSeconds: Record<string, number>;
  notificationsReceived: number;
  isOnline: boolean;
  lastHeartbeatAt: string;
  firstSeenAt: string;
  lastSeenAt: string;
  source: AcquisitionSourceId;
  uninstalled?: boolean;
}

export interface ActivePlayersTimePoint {
  timestamp: string;
  label: string;
  activePlayers: number;
}

export interface UserReportItem {
  id: string;
  targetType: 'user' | 'app';
  targetName: string;
  targetId?: string;
  reporterName: string;
  reporterEmail: string;
  reporterId: string;
  category: string;
  reason: string;
  createdAt: string;
  status: 'open' | 'reviewed' | 'resolved';
}

export interface AdminTelemetryState {
  usersByKey: Record<string, UserSessionTelemetry>;
  downloadSources: Record<AcquisitionSourceId, number>;
  totalDownloads: number;
  activePlayerSeries: ActivePlayersTimePoint[];
  lastUpdatedAt: string | null;
}

export type PremiumSectionKey =
  | 'menu_drawer'
  | 'my_projects'
  | 'install_hub'
  | 'api_connector'
  | 'flai_assistant'
  | 'security_guard'
  | 'firescript_editor'
  | 'create_game'
  | 'create_app'
  | 'models_3d'
  | 'quiz_builder'
  | 'asset_store'
  | 'apk_export'
  | 'user_profile'
  | 'settings_panel'
  | 'notifications_panel'
  | 'live_stream_translate'
  | 'ads_manager'
  | 'create_ads_id'
  | 'ads_dashboard'
  | 'earning_dashboard'
  | 'referral_program';

export interface PremiumSectionDefinition {
  key: PremiumSectionKey;
  label: string;
  category:
    | 'Navigation & Core'
    | 'Developer & Cloud'
    | 'Creation & Engines'
    | 'Build & Export'
    | 'Account & Social'
    | 'Monetization & Ads';
  description: string;
}

export interface PremiumPlanDefinition {
  id: string;
  months: number;
  days: number;
  standardPrice: number;
  offerPrice: number;
  discountPercent: number;
  badge: string;
  title: string;
  subtitle: string;
  isOffer: boolean;
}

export interface PremiumDurationCalculation {
  amount: number;
  months: number;
  days: number;
  totalDays: number;
  totalDurationMs: number;
  matchedPlanId: string | null;
  discountPercent: number;
  standardPrice: number;
  savings: number;
  summaryLabel: string;
}

export interface FreePremiumWindowConfig {
  enabled: boolean;
  mode: 'default_2_years' | 'admin_custom' | 'manual_off' | 'expired_locked';
  startAt: string;
  expiresAt: string;
  startAtMs: number;
  expiresAtMs: number;
  customDays: number;
  customMonths: number;
  customYears: number;
  totalDays: number;
  autoLockedAt?: string;
}

export interface AdminPremiumConfig {
  adminUpiId: string;
  adminQrImageUrl: string;
  sectionLocks: Record<PremiumSectionKey, boolean>;
  freeWindow: FreePremiumWindowConfig;
  updatedAt: string;
}

export type PremiumPaymentRequestStatus = 'pending' | 'accepted' | 'declined';

export interface PremiumPaymentRequest {
  id: string;
  userKey: string;
  userName: string;
  userEmail: string;
  userAppId: string;
  userUpiId: string;
  transactionNote?: string;
  amountPaid: number;
  calculatedMonths: number;
  calculatedDays: number;
  totalDays: number;
  totalDurationMs: number;
  matchedPlanId: string | null;
  discountPercent: number;
  status: PremiumPaymentRequestStatus;
  createdAt: string;
  reviewedAt?: string;
  declineReason?: string;
  activatedStartAt?: string;
  activatedExpiresAt?: string;
}

export interface UserPaidSubscription {
  userKey: string;
  userName: string;
  userEmail: string;
  active: boolean;
  amountPaid: number;
  months: number;
  days: number;
  totalDays: number;
  userUpiId: string;
  startAt: string;
  expiresAt: string;
  startAtMs: number;
  expiresAtMs: number;
  approvedRequestId: string;
  autoLockedAt?: string;
}



