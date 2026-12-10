import { useRuntimeStore, type ThermalStatus } from '../store/runtimeStore';
import { useSceneStore } from '../store/sceneStore';

class ThermalMonitorService {
  private timerId: number | null = null;
  private highTempStrikes = 0;
  private coolStrikes = 0;

  start() {
    if (this.timerId !== null || typeof window === 'undefined') return;
    this.timerId = window.setInterval(() => {
      try {
        if (document.visibilityState === 'hidden') return;
        const rt = useRuntimeStore.getState();
        const sc = useSceneStore.getState();
        const isLite =
          rt.editionMode === 'mobile_lite' || sc.project.settings.editionMode === 'mobile_lite';
        if (!rt.isPlaying && !isLite && !rt.thermalMetrics.throttled) {
          return;
        }

        const fps = rt.isPlaying ? rt.liveFps || 60 : 60;
        const avgMs = rt.isPlaying ? rt.liveFrameMs || 16.6 : 16.6;

        const perfMem = (
          performance as Performance & {
            memory?: { usedJSHeapSize?: number };
          }
        ).memory;
        const heapMb = perfMem?.usedJSHeapSize
          ? Math.round(perfMem.usedJSHeapSize / (1024 * 1024))
          : 48;

        let status: ThermalStatus = 'cool';
        if (avgMs > 52 || heapMb > 650) {
          status = 'critical';
        } else if (avgMs > 36 || heapMb > 480) {
          status = 'hot';
        } else if (avgMs > 24 || heapMb > 320) {
          status = 'warm';
        }

        const thermalEnabled = sc.project.settings.thermalGuardEnabled !== false;
        let throttled = rt.thermalMetrics.throttled;
        let autoSavedAt = rt.thermalMetrics.autoSavedAt;

        if (thermalEnabled && isLite) {
          if (status === 'hot' || status === 'critical') {
            this.highTempStrikes += 1;
            this.coolStrikes = 0;

            if (this.highTempStrikes >= 3 && !throttled) {
              throttled = true;
              if (sc.project.settings.graphicsQuality !== 'low') {
                sc.updateEngineSettings({ graphicsQuality: 'low' });
              }
              sc.saveProject();
              autoSavedAt = new Date().toLocaleTimeString();
              rt.addLog(
                'warn',
                'Thermal Guard',
                'Mobile Lite Thermal Guard activated: reduced graphics load & auto-saved project.'
              );
              if (status === 'critical' && rt.isPlaying) {
                rt.setPlaying(false);
                rt.showToast('Thermal Guard paused Play Mode & safely saved your work.');
              }
            }
          } else if (status === 'cool') {
            this.coolStrikes += 1;
            if (this.coolStrikes >= 5) {
              this.highTempStrikes = 0;
              throttled = false;
            }
          }
        } else {
          throttled = false;
        }

        if (
          rt.thermalMetrics.status !== status ||
          rt.thermalMetrics.throttled !== throttled
        ) {
          rt.setThermalMetrics({
            fps,
            frameMs: Number(avgMs.toFixed(1)),
            heapMb,
            status,
            throttled,
            ...(autoSavedAt ? { autoSavedAt } : {}),
          });
        }
      } catch {
        // Non-blocking thermal monitor guard
      }
    }, 3000);
  }

  stop() {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}

export const thermalMonitorService = new ThermalMonitorService();
