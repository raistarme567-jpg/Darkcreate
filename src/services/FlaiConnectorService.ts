import { resolveApiUrl } from './BackendHandshakeAndTimerService';
import { securityGuardService } from './SecurityGuardService';
import type {
  AiPreCheckReport,
  CreatorProfile,
  ScopedCapabilityKey,
  StoreGameItem,
  UserAiProviderConfig,
} from '../types/platform';
import type { ProjectData } from '../types/scene';

export const FLAI_WORKER_COUNT = 120;

export type FlaiTaskType =
  | 'firescript_code'
  | 'game_architecture'
  | 'quiz_app_builder'
  | 'model_guidance';

export interface FlaiWorkerSlot {
  slotId: string;
  index: number;
  status: 'idle' | 'busy';
  currentTask: string | null;
}

export interface FlaiTaskRequest {
  taskType: FlaiTaskType;
  prompt: string;
  projectContext?: string;
  userAiProvider?: UserAiProviderConfig;
  profileName?: string;
}

export interface FlaiTaskResponse {
  workerId: string;
  taskType: FlaiTaskType;
  result: string;
  providerUsed: string;
  durationMs: number;
}

export interface FlaiPoolMetrics {
  totalWorkers: number;
  activeWorkers: number;
  idleWorkers: number;
  queuedTasks: number;
  completedTasks: number;
  totalActiveSeconds: number;
}

class FlaiConnectorController {
  private readonly workers: FlaiWorkerSlot[] = Array.from(
    { length: FLAI_WORKER_COUNT },
    (_, i) => ({
      slotId: `flai_w_${String(i + 1).padStart(3, '0')}`,
      index: i + 1,
      status: 'idle',
      currentTask: null,
    })
  );

  private waitQueue: Array<(slot: FlaiWorkerSlot) => void> = [];
  private completedTasks = 0;
  private totalActiveMs = 0;
  private listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const l of this.listeners) {
      l();
    }
  }

  getMetrics(): FlaiPoolMetrics {
    const activeWorkers = this.workers.filter((w) => w.status === 'busy').length;
    return {
      totalWorkers: this.workers.length,
      activeWorkers,
      idleWorkers: this.workers.length - activeWorkers,
      queuedTasks: this.waitQueue.length,
      completedTasks: this.completedTasks,
      totalActiveSeconds: Math.round(this.totalActiveMs / 1000),
    };
  }

  getWorkerSnapshot(): FlaiWorkerSlot[] {
    return this.workers.map((w) => ({ ...w }));
  }

  private acquireWorker(taskLabel: string): Promise<FlaiWorkerSlot> {
    const idle = this.workers.find((w) => w.status === 'idle');
    if (idle) {
      idle.status = 'busy';
      idle.currentTask = taskLabel.slice(0, 48);
      this.notify();
      return Promise.resolve(idle);
    }
    return new Promise((resolve) => {
      this.waitQueue.push((slot) => {
        slot.status = 'busy';
        slot.currentTask = taskLabel.slice(0, 48);
        this.notify();
        resolve(slot);
      });
      this.notify();
    });
  }

  private releaseWorker(slot: FlaiWorkerSlot, elapsedMs: number): void {
    this.completedTasks += 1;
    this.totalActiveMs += Math.max(0, elapsedMs);
    const nextWaiter = this.waitQueue.shift();
    if (nextWaiter) {
      nextWaiter(slot);
      return;
    }
    slot.status = 'idle';
    slot.currentTask = null;
    this.notify();
  }

  async askFlai(req: FlaiTaskRequest): Promise<FlaiTaskResponse> {
    const scopeCheck = securityGuardService.checkActionScope(`flai_${req.taskType}`, {
      prompt: req.prompt,
      context: req.projectContext ?? '',
    });
    if (!scopeCheck.allowed) {
      throw new Error(scopeCheck.reason || 'FLAI request rejected by boundary check.');
    }

    const cleanPrompt = securityGuardService.sanitizeTextInput(req.prompt, 2400).trim();
    if (!cleanPrompt) {
      throw new Error('Please enter a prompt for FLAI.');
    }

    const customProvider =
      req.userAiProvider &&
      req.userAiProvider.enabled &&
      req.userAiProvider.providerMode === 'custom_agent' &&
      req.userAiProvider.endpointUrl.trim()
        ? req.userAiProvider
        : null;

    if (customProvider) {
      const urlCheck = securityGuardService.validateExternalUrl(customProvider.endpointUrl);
      if (!urlCheck.allowed) {
        throw new Error(urlCheck.reason || 'Custom User AI Provider URL blocked.');
      }
    }

    const startedAt = performance.now();
    const slot = await this.acquireWorker(`${req.taskType}:${cleanPrompt}`);

    try {
      const res = await fetch(resolveApiUrl('/api/flai/ask'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workerId: slot.slotId,
          taskType: req.taskType,
          prompt: cleanPrompt,
          projectContext: securityGuardService.sanitizeTextInput(req.projectContext || '', 4000),
          profileScopeOnly: true,
          profileName: req.profileName || 'Creator',
          customProvider: customProvider
            ? {
                agentName: customProvider.agentName,
                endpointUrl: customProvider.endpointUrl.trim(),
                modelRole: customProvider.modelRole,
              }
            : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `FLAI request failed (HTTP ${res.status}).`);
      }

      const durationMs = Math.round(performance.now() - startedAt);
      return {
        workerId: String(data.workerId || slot.slotId),
        taskType: req.taskType,
        result: String(data.result || ''),
        providerUsed: String(data.providerUsed || 'FLAI Gemini Core'),
        durationMs,
      };
    } finally {
      this.releaseWorker(slot, performance.now() - startedAt);
    }
  }

  async runParallelTasks(requests: FlaiTaskRequest[]): Promise<FlaiTaskResponse[]> {
    return Promise.all(requests.map((r) => this.askFlai(r)));
  }

  /**
   * Produces a strictly read-only capability summary for scoped API key inspection.
   * Never exposes private drafts, FireScript source code, or private profile info.
   */
  getPublicCapabilities(
    key: ScopedCapabilityKey,
    profile: CreatorProfile,
    storeCatalog: StoreGameItem[]
  ): {
    keyId: string;
    scope: ScopedCapabilityKey['scope'];
    studioName: string;
    flaiWorkerPoolSize: number;
    supportedModes: string[];
    creatorVisibility: 'public' | 'private';
    creatorSummary: { name: string; bio: string } | null;
    publishedApps: { id: string; appName: string; mode: string; downloads: number; views: number }[];
    excludedData: string[];
  } {
    const isPrivateProfile = (profile.profilePrivacy ?? 'public') === 'private';
    const ownPublished = storeCatalog.filter(
      (item) => item.author === profile.name || item.author.includes('Dark Create')
    );

    return {
      keyId: key.id,
      scope: key.scope,
      studioName: 'Dark Create',
      flaiWorkerPoolSize: FLAI_WORKER_COUNT,
      supportedModes: ['2D Game', '3D Game', 'Create Quiz Game', 'Create App'],
      creatorVisibility: isPrivateProfile ? 'private' : 'public',
      creatorSummary: isPrivateProfile
        ? null
        : {
            name: profile.name,
            bio: profile.bio,
          },
      publishedApps: ownPublished.slice(0, 12).map((app) => ({
        id: app.id,
        appName: app.appName,
        mode: app.mode,
        downloads: app.downloads,
        views: app.views ?? 0,
      })),
      excludedData: [
        'private_draft_projects',
        'firescript_source_code',
        'server_secrets',
        'internal_security_guard_rules',
      ],
    };
  }

  /**
   * Pre-check inspection executed when a creator submits an App/Game for approval.
   * Rejects unsafe URLs, malicious script payloads, unknown resource types, or deceptive metadata.
   */
  async runAppPreCheckInspection(
    meta: { appName: string; gameName: string; description: string },
    projectData: ProjectData
  ): Promise<AiPreCheckReport> {
    const startedAt = performance.now();
    const slot = await this.acquireWorker(`precheck:${meta.appName || meta.gameName}`);
    try {
      const { summary, quarantined } = securityGuardService.scanProjectIntegrity(projectData);
      const flaggedIssues: string[] = [];

      if (!meta.appName.trim() || meta.appName.trim().length < 2) {
        flaggedIssues.push('App Name is missing or too short.');
      }

      for (const q of quarantined) {
        flaggedIssues.push(`${q.source}: ${q.reason}`);
      }

      const MALICIOUS_SCRIPT_RE =
        /\b(eval|Function|document\.cookie|localStorage|sessionStorage|XMLHttpRequest|window\.open|bypass_wall|admin_file)\b/i;

      for (const scene of projectData.scenes) {
        for (const obj of scene.objects) {
          if (obj.fireScript && MALICIOUS_SCRIPT_RE.test(obj.fireScript)) {
            flaggedIssues.push(
              `${obj.name}: Restricted/malicious script instruction blocked by AI Pre-Check.`
            );
          }
          if (obj.adConfig?.adCode && /<\s*script|onerror\s*=|javascript:/i.test(obj.adConfig.adCode)) {
            flaggedIssues.push(`${obj.name}: Unsafe ad injection markup detected.`);
          }
        }
      }

      const score = Math.max(0, summary.score - flaggedIssues.length * 18);
      const passed = flaggedIssues.length === 0 && quarantined.length === 0 && score >= 65;

      return {
        passed,
        score,
        summary: passed
          ? `FLAI Worker ${slot.slotId} verified ${summary.checkedObjects} object(s) cleanly. Safe for Admin testing queue.`
          : `AI Pre-Check blocked ${flaggedIssues.length} safety issue(s) before reaching public Store.`,
        flaggedIssues: flaggedIssues.slice(0, 8),
        workersUsed: 1,
        checkedAt: new Date().toISOString(),
      };
    } finally {
      this.releaseWorker(slot, Math.max(12, performance.now() - startedAt));
    }
  }
}

export const flaiConnectorService = new FlaiConnectorController();
