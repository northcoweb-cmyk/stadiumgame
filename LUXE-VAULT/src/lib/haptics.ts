/**
 * Haptic feedback. Android/Chromium supports navigator.vibrate. iOS Safari does
 * not, but iOS 18+ plays a system haptic when an <input type="checkbox" switch>
 * is toggled, so a hidden switch is used as a progressive enhancement.
 */
let enabled = true;
let iosSwitch: HTMLLabelElement | null = null;

export function setHapticsEnabled(v: boolean) {
  enabled = v;
}

function iosTick() {
  if (typeof document === 'undefined') return;
  if (!iosSwitch) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

export type HapticKind = 'tap' | 'select' | 'success' | 'heavy' | 'legendary' | 'error';

const patterns: Record<HapticKind, number[]> = {
  tap: [8],
  select: [12],
  success: [18, 40, 18],
  heavy: [30],
  legendary: [25, 60, 25, 60, 60],
  error: [40, 30, 40],
};

export function haptic(kind: HapticKind = 'tap') {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(patterns[kind]);
      return;
    }
    iosTick();
    if (kind === 'success' || kind === 'legendary' || kind === 'error') {
      setTimeout(iosTick, 90);
      if (kind === 'legendary') setTimeout(iosTick, 200);
    }
  } catch {
    /* haptics are best-effort */
  }
}
