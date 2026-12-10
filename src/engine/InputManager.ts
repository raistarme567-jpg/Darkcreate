import { useInputStore } from '../store/inputStore';

export class InputManager {
  private pressedKeys = new Set<string>();
  private onJumpCallback?: () => void;
  private onRunCallback?: (active: boolean) => void;
  private active = false;

  start(handlers?: { onJump?: () => void; onRun?: (active: boolean) => void }) {
    if (this.active) return;
    this.active = true;
    this.onJumpCallback = handlers?.onJump;
    this.onRunCallback = handlers?.onRun;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  stop() {
    this.active = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.pressedKeys.clear();
    useInputStore.getState().resetAllInputs();
  }

  private handleBlur = () => {
    this.pressedKeys.clear();
    useInputStore.getState().resetAllInputs();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }

    const code = e.code;
    if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
        code
      )
    ) {
      e.preventDefault();
    }

    const wasDown = this.pressedKeys.has(code);
    this.pressedKeys.add(code);

    if (code === 'Space' && !wasDown) {
      useInputStore.getState().setJumpPressed(true);
      this.onJumpCallback?.();
    }
    if ((code === 'ShiftLeft' || code === 'ShiftRight') && !wasDown) {
      useInputStore.getState().setSprintPressed(true);
      this.onRunCallback?.(true);
    }

    this.recomputeAxes();
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    this.pressedKeys.delete(code);

    if (code === 'Space') {
      useInputStore.getState().setJumpPressed(false);
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      useInputStore.getState().setSprintPressed(false);
      this.onRunCallback?.(false);
    }

    this.recomputeAxes();
  };

  private recomputeAxes() {
    const up = this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp');
    const down = this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown');
    const left = this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft');
    const right = this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight');

    let x = (right ? 1 : 0) - (left ? 1 : 0);
    let y = (up ? 1 : 0) - (down ? 1 : 0);
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }

    useInputStore.getState().setKeyboardAxes(x, y);
  }
}

export const inputManager = new InputManager();
