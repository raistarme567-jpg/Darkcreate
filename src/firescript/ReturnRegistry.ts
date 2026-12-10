export type FireScriptRuntimeVal =
  | string
  | number
  | boolean
  | Record<string, unknown>;

export interface ReturnedValueEntry {
  key: string;
  originalKey: string;
  value: FireScriptRuntimeVal;
  sourceObject: string;
  sourceEvent: string;
  updatedAt: number;
}

export class FireScriptReturnRegistry {
  private entries = new Map<string, ReturnedValueEntry>();
  private lastApiResult: ReturnedValueEntry | undefined;
  private lastApiError: ReturnedValueEntry | undefined;

  publish(
    vars: Map<string, { originalKey: string; value: FireScriptRuntimeVal }>,
    sourceObject: string,
    sourceEvent: string
  ): ReturnedValueEntry[] {
    const published: ReturnedValueEntry[] = [];
    const now = Date.now();
    for (const [lowerKey, item] of vars.entries()) {
      const entry: ReturnedValueEntry = {
        key: lowerKey,
        originalKey: item.originalKey,
        value: item.value,
        sourceObject,
        sourceEvent,
        updatedAt: now,
      };
      this.entries.set(lowerKey, entry);
      published.push(entry);
    }
    return published;
  }

  publishValue(
    varName: string,
    value: FireScriptRuntimeVal,
    sourceObject: string,
    sourceEvent = 'System'
  ) {
    const lowerKey = varName.toLowerCase();
    this.entries.set(lowerKey, {
      key: lowerKey,
      originalKey: varName,
      value,
      sourceObject,
      sourceEvent,
      updatedAt: Date.now(),
    });
  }

  publishApiSuccess(
    data: FireScriptRuntimeVal,
    sourceObject: string,
    keyHint?: string
  ) {
    const now = Date.now();
    const entry: ReturnedValueEntry = {
      key: '__api_response__',
      originalKey: keyHint || 'Response',
      value: data,
      sourceObject,
      sourceEvent: 'On api',
      updatedAt: now,
    };
    this.lastApiResult = entry;
    this.entries.set('__api_response__', entry);
    if (keyHint) {
      this.entries.set(keyHint.toLowerCase(), {
        ...entry,
        key: keyHint.toLowerCase(),
        originalKey: keyHint,
      });
    }
  }

  publishApiError(errorMsg: string, sourceObject: string) {
    const now = Date.now();
    const entry: ReturnedValueEntry = {
      key: '__api_error__',
      originalKey: 'Err',
      value: errorMsg,
      sourceObject,
      sourceEvent: 'On api error',
      updatedAt: now,
    };
    this.lastApiError = entry;
    this.entries.set('__api_error__', entry);
  }

  retrieve(varName: string, blockContext?: string): ReturnedValueEntry | undefined {
    const exact = this.entries.get(varName.toLowerCase());
    if (exact) return exact;
    if (blockContext === 'api_success' && this.lastApiResult) {
      return {
        ...this.lastApiResult,
        originalKey: varName || this.lastApiResult.originalKey,
      };
    }
    if (blockContext === 'api_error' && this.lastApiError) {
      return {
        ...this.lastApiError,
        originalKey: varName || this.lastApiError.originalKey,
      };
    }
    return undefined;
  }

  hasAny(): boolean {
    return this.entries.size > 0;
  }

  getAll(): ReturnedValueEntry[] {
    return Array.from(this.entries.values());
  }

  clear() {
    this.entries.clear();
    this.lastApiResult = undefined;
    this.lastApiError = undefined;
  }
}
