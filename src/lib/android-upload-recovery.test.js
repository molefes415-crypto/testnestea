import { beforeEach, describe, expect, it } from 'bun:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../android-app/upload-recovery.js', import.meta.url), 'utf8');

function storage() {
  const values = new Map();
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
}

function api(sessionStorage) {
  const window = { sessionStorage };
  vm.runInNewContext(source, { window });
  return window.AndroidUploadRecovery;
}

describe('Android chart upload recovery', () => {
  let sessionStorage;
  beforeEach(() => { sessionStorage = storage(); });

  it('restores the selected chart and open scanner after a WebView page reload', () => {
    const firstPage = api(sessionStorage);
    const chart = 'data:image/jpeg;base64,chart-screenshot';
    expect(firstPage.setOpen(true)).toBe(true);
    expect(firstPage.saveImage(chart)).toBe(true);

    const restoredPage = api(sessionStorage);
    expect(restoredPage.isOpen()).toBe(true);
    expect(restoredPage.readImage()).toBe(chart);
  });

  it('clears the screenshot for New Analysis and the open marker when closed', () => {
    const recovery = api(sessionStorage);
    recovery.setOpen(true);
    recovery.saveImage('data:image/png;base64,old-chart');
    recovery.saveImage(null);
    recovery.setOpen(false);

    expect(recovery.readImage()).toBeNull();
    expect(recovery.isOpen()).toBe(false);
  });

  it('keeps upload usable when WebView session storage is full or unavailable', () => {
    const brokenStorage = {
      getItem() { throw new Error('unavailable'); },
      setItem() { throw new Error('quota'); },
      removeItem() { throw new Error('unavailable'); },
    };
    const recovery = api(brokenStorage);
    expect(recovery.saveImage('data:image/png;base64,large-chart')).toBe(false);
    expect(recovery.readImage()).toBeNull();
    expect(recovery.setOpen(true)).toBe(false);
    expect(recovery.isOpen()).toBe(false);
  });

  it('rejects non-image values instead of restoring them as charts', () => {
    const recovery = api(sessionStorage);
    expect(recovery.saveImage('data:text/html;base64,not-a-chart')).toBe(false);
    expect(recovery.readImage()).toBeNull();
  });
});
