import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyUpdate, dismissUpdate, markUpdateReady, resetUpdateState, subscribeUpdate, updateReady } from '../src/lib/swUpdate';

afterEach(() => {
  resetUpdateState();
  vi.useRealTimers();
});

describe('new version banner state', () => {
  it('starts hidden and shows once a new version is waiting', () => {
    const calls: boolean[] = [];
    subscribeUpdate(() => calls.push(updateReady()));
    expect(updateReady()).toBe(false);
    markUpdateReady(() => {});
    expect(updateReady()).toBe(true);
    expect(calls).toEqual([true]);
  });

  it('"Reload" activates the waiting version and reloads', async () => {
    vi.useFakeTimers();
    const activate = vi.fn(async () => {});
    const reload = vi.fn();
    markUpdateReady(activate);
    await applyUpdate(reload);
    expect(activate).toHaveBeenCalledOnce();
    expect(updateReady()).toBe(false);
    vi.advanceTimersByTime(1600);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('"Later" hides the banner without updating', () => {
    const activate = vi.fn();
    markUpdateReady(activate);
    dismissUpdate();
    expect(updateReady()).toBe(false);
    expect(activate).not.toHaveBeenCalled();
  });
});
