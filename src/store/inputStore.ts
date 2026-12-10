import { create } from 'zustand';

export type WeaponFireMode = 'toggle' | 'hold';

export interface UnifiedInputState {
  keyboardAxes: { x: number; y: number };
  joystickAxes: { x: number; y: number };
  normalizedAxes: { x: number; y: number };
  jumpPressed: boolean;
  sprintPressed: boolean;
  scopePressed: boolean;
  scopeOpen: boolean;
  autoRunActive: boolean;
  autoFireActive: boolean;
  holdFireActive: boolean;
  fireMode: WeaponFireMode;
  skillActiveUntil: number;
  activeButtons: Record<string, boolean>;
  setKeyboardAxes: (x: number, y: number) => void;
  setJoystickAxes: (x: number, y: number) => void;
  setButtonState: (buttonName: string, pressed: boolean) => void;
  setJumpPressed: (pressed: boolean) => void;
  setSprintPressed: (pressed: boolean) => void;
  setScopePressed: (pressed: boolean) => void;
  setScopeOpen: (open: boolean) => void;
  setAutoRunActive: (active: boolean) => void;
  setAutoFireActive: (active: boolean) => void;
  setHoldFireActive: (active: boolean) => void;
  setFireMode: (mode: WeaponFireMode) => void;
  setSkillActiveUntil: (timestampMs: number) => void;
  resetAllInputs: () => void;
}

function combineNormalizedAxes(
  kb: { x: number; y: number },
  joy: { x: number; y: number }
): { x: number; y: number } {
  // Combine keyboard and joystick without exceeding unit magnitude (prevents duplicate speed)
  let x = Math.abs(joy.x) > 0.05 ? joy.x : kb.x;
  let y = Math.abs(joy.y) > 0.05 ? joy.y : kb.y;
  if (Math.abs(joy.x) > 0.05 && Math.abs(kb.x) > 0.05) {
    x = Math.max(-1, Math.min(1, joy.x + kb.x));
  }
  if (Math.abs(joy.y) > 0.05 && Math.abs(kb.y) > 0.05) {
    y = Math.max(-1, Math.min(1, joy.y + kb.y));
  }
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

export const useInputStore = create<UnifiedInputState>((set, get) => ({
  keyboardAxes: { x: 0, y: 0 },
  joystickAxes: { x: 0, y: 0 },
  normalizedAxes: { x: 0, y: 0 },
  jumpPressed: false,
  sprintPressed: false,
  scopePressed: false,
  scopeOpen: false,
  autoRunActive: false,
  autoFireActive: false,
  holdFireActive: false,
  fireMode: 'toggle',
  skillActiveUntil: 0,
  activeButtons: {},

  setKeyboardAxes: (x, y) => {
    const kb = { x, y };
    const normalizedAxes = combineNormalizedAxes(kb, get().joystickAxes);
    set({ keyboardAxes: kb, normalizedAxes });
  },

  setJoystickAxes: (x, y) => {
    const joy = { x, y };
    const normalizedAxes = combineNormalizedAxes(get().keyboardAxes, joy);
    set({ joystickAxes: joy, normalizedAxes });
  },

  setButtonState: (buttonName, pressed) => {
    set((state) => ({
      activeButtons: { ...state.activeButtons, [buttonName]: pressed },
    }));
  },

  setJumpPressed: (pressed) => set({ jumpPressed: pressed }),
  setSprintPressed: (pressed) => set({ sprintPressed: pressed }),
  setScopePressed: (pressed) => set({ scopePressed: pressed }),
  setScopeOpen: (open) => set({ scopeOpen: open, scopePressed: open }),
  setAutoRunActive: (active) => set({ autoRunActive: active, sprintPressed: active }),
  setAutoFireActive: (active) => set({ autoFireActive: active }),
  setHoldFireActive: (active) => set({ holdFireActive: active }),
  setFireMode: (mode) => set({ fireMode: mode, autoFireActive: false, holdFireActive: false }),
  setSkillActiveUntil: (timestampMs) => set({ skillActiveUntil: timestampMs }),

  resetAllInputs: () =>
    set({
      keyboardAxes: { x: 0, y: 0 },
      joystickAxes: { x: 0, y: 0 },
      normalizedAxes: { x: 0, y: 0 },
      jumpPressed: false,
      sprintPressed: false,
      scopePressed: false,
      scopeOpen: false,
      autoRunActive: false,
      autoFireActive: false,
      holdFireActive: false,
      skillActiveUntil: 0,
      activeButtons: {},
    }),
}));
