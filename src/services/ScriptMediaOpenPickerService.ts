import { useRuntimeStore } from '../store/runtimeStore';
import { useSceneStore } from '../store/sceneStore';
import type { UploadedMediaItem } from '../types/object';

export type ScriptMediaPickerKind = 'video' | 'photo' | 'audio';

export interface BundledScriptMediaRecord {
  id: string;
  name: string;
  fileName?: string;
  mediaType: ScriptMediaPickerKind;
  url: string;
  targetObjectId?: string;
  targetObjectName?: string;
  selectedAt: string;
}

const BUNDLED_SCRIPT_MEDIA_STORAGE_KEY = 'dc_bundled_script_media_v1';

export function getBundledScriptMediaFiles(): BundledScriptMediaRecord[] {
  try {
    const raw = localStorage.getItem(BUNDLED_SCRIPT_MEDIA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBundledScriptMediaFiles(items: BundledScriptMediaRecord[]): void {
  try {
    localStorage.setItem(BUNDLED_SCRIPT_MEDIA_STORAGE_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // ignore localStorage quota overflow for large data URLs
  }
}

function readFileAsDataUrlSafe(file: File): Promise<string> {
  return new Promise((resolve) => {
    try {
      // If file is very large (> 3.5MB), use an Object URL so browser memory and localStorage stay fast
      if (file.size > 3.5 * 1024 * 1024) {
        resolve(URL.createObjectURL(file));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        resolve(typeof reader.result === 'string' ? reader.result : URL.createObjectURL(file));
      };
      reader.onerror = () => {
        resolve(URL.createObjectURL(file));
      };
      reader.readAsDataURL(file);
    } catch {
      resolve('');
    }
  });
}

/**
 * Triggers a native multi-file media picker when FireScript executes:
 * - `video = open` (restricted to video files)
 * - `photo = open` (restricted to photo/image files)
 * - `audio = open` (restricted to audio files)
 *
 * Displays all selected file names separated by commas (`file1.mp4, file2.mp4, ...`),
 * attaches the selected media items to the target element/scene, and persists them
 * so they are bundled into the compiled App / APK.
 */
export function triggerScriptMultiMediaPicker(
  mediaKind: ScriptMediaPickerKind,
  targetObjectId?: string,
  onFilesSelected?: (commaSeparatedNames: string, items: UploadedMediaItem[]) => void
): void {
  try {
    if (typeof document === 'undefined') return;

    const acceptAttr =
      mediaKind === 'video'
        ? 'video/*,.mp4,.webm,.mov,.mkv'
        : mediaKind === 'photo'
        ? 'image/*,.png,.jpg,.jpeg,.webp,.gif,.svg'
        : 'audio/*,.mp3,.wav,.ogg,.m4a,.aac';

    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = acceptAttr;
    input.style.display = 'none';
    document.body.appendChild(input);

    input.onchange = async () => {
      try {
        const files = Array.from(input.files || []);
        if (files.length === 0) {
          input.remove();
          return;
        }

        const createdItems: UploadedMediaItem[] = [];
        const bundledRecords: BundledScriptMediaRecord[] = [];
        const fileNames: string[] = [];

        const sceneStore = useSceneStore.getState();
        const activeScene = sceneStore.getActiveScene();
        const targetObj =
          (targetObjectId ? activeScene.objects.find((o) => o.id === targetObjectId) : undefined) ||
          activeScene.objects.find((o) =>
            mediaKind === 'video'
              ? o.type === 'app_video_player' || o.type === 'app_upload_video'
              : mediaKind === 'photo'
              ? o.type === 'app_image' || o.type === 'app_upload_photo' || o.type === 'sprite_2d'
              : o.type === 'app_music_player' || o.type === 'app_upload_audio' || o.type === 'audio_sfx'
          ) ||
          activeScene.objects[0];

        for (const file of files) {
          const dataUrl = await readFileAsDataUrlSafe(file);
          const id = `media_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
          const nowIso = new Date().toISOString();
          fileNames.push(file.name);

          createdItems.push({
            id,
            name: file.name,
            url: dataUrl,
            mediaType: mediaKind,
            createdAt: nowIso,
          });

          bundledRecords.push({
            id,
            name: file.name,
            mediaType: mediaKind,
            url: dataUrl,
            targetObjectId: targetObj?.id,
            targetObjectName: targetObj?.name,
            selectedAt: nowIso,
          });
        }

        const commaSeparatedNames = fileNames.join(', ');

        // 1. Save to bundled script media list for APK compilation & packaging
        const existingBundled = getBundledScriptMediaFiles();
        saveBundledScriptMediaFiles([...bundledRecords, ...existingBundled]);

        // 2. Attach selected media files to the target object & compatible player in the scene
        if (targetObj) {
          const prevUploaded = targetObj.uploadedItems || [];
          const mergedUploaded = [...createdItems, ...prevUploaded];
          const firstItem = createdItems[0];

          const patch: Partial<typeof targetObj> = {
            uploadedItems: mergedUploaded,
            selectedMediaFileNames: commaSeparatedNames,
            openFileName: commaSeparatedNames,
          };

          if (targetObj.mediaConfig && firstItem) {
            patch.mediaConfig = {
              ...targetObj.mediaConfig,
              sourceUrl: firstItem.url,
              fileName: commaSeparatedNames,
              title: firstItem.name,
              uploadedItems: mergedUploaded,
            };
          } else if (
            (targetObj.type === 'app_image' ||
              targetObj.type === 'sprite_2d' ||
              targetObj.type === 'imported_image') &&
            mediaKind === 'photo' &&
            firstItem
          ) {
            patch.spriteUrl = firstItem.url;
            patch.material = {
              ...targetObj.material,
              textureUrl: firstItem.url,
            };
          }

          sceneStore.updateObject(targetObj.id, patch, false);

          // If targetObj is an upload button or script node connected to a player, also sync the player
          if (targetObj.connectedTargetId) {
            const connectedObj = activeScene.objects.find(
              (o) => o.id === targetObj.connectedTargetId
            );
            if (connectedObj && firstItem) {
              const connUploaded = [...createdItems, ...(connectedObj.uploadedItems || [])];
              sceneStore.updateObject(
                connectedObj.id,
                {
                  uploadedItems: connUploaded,
                  selectedMediaFileNames: commaSeparatedNames,
                  spriteUrl: mediaKind === 'photo' ? firstItem.url : connectedObj.spriteUrl,
                  mediaConfig: connectedObj.mediaConfig
                    ? {
                        ...connectedObj.mediaConfig,
                        sourceUrl: firstItem.url,
                        fileName: commaSeparatedNames,
                        title: firstItem.name,
                        uploadedItems: connUploaded,
                      }
                    : undefined,
                },
                false
              );
            }
          }
        }

        // 3. Show comma-separated file names on the runtime screen HUD & console
        const rt = useRuntimeStore.getState();
        const labelKey =
          mediaKind === 'video' ? 'video' : mediaKind === 'photo' ? 'photo' : 'audio';
        rt.setScreenDisplay(
          labelKey,
          commaSeparatedNames,
          targetObj?.name || 'FireScript Media Picker',
          true
        );
        rt.addConsoleEntry({
          tag: 'OPEN',
          source: targetObj?.name || 'FireScript',
          message: `${labelKey} = open -> Selected ${files.length} file(s): ${commaSeparatedNames} (Bundled for App/APK)`,
        });

        onFilesSelected?.(commaSeparatedNames, createdItems);
      } catch (err) {
        useRuntimeStore.getState().addConsoleEntry({
          tag: 'ERROR',
          source: 'MediaPicker',
          message:
            err instanceof Error
              ? `Media picker error: ${err.message}`
              : 'Failed to load selected media files.',
        });
      } finally {
        input.remove();
      }
    };

    input.click();
  } catch (err) {
    useRuntimeStore.getState().addConsoleEntry({
      tag: 'ERROR',
      source: 'MediaPicker',
      message:
        err instanceof Error ? err.message : 'Unable to open multi-file media picker.',
    });
  }
}
