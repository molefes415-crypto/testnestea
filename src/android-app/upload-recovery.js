// Session-only recovery for Android's chart picker. Android may recreate a
// WebView while the system picker is open; no account or trading data is used.
window.AndroidUploadRecovery = (() => {
  const IMAGE_KEY = 'tn_android_chart_image';
  const OPEN_KEY = 'tn_android_chart_open';

  const readImage = (storage = window.sessionStorage) => {
    try {
      const value = storage.getItem(IMAGE_KEY);
      return typeof value === 'string' && value.startsWith('data:image/') ? value : null;
    } catch {
      return null;
    }
  };

  const saveImage = (value, storage = window.sessionStorage) => {
    try {
      if (value === null) {
        storage.removeItem(IMAGE_KEY);
        return true;
      }
      if (typeof value !== 'string' || !value.startsWith('data:image/')) return false;
      storage.setItem(IMAGE_KEY, value);
      return true;
    } catch {
      // Large images can exceed WebView storage quota. The in-memory preview
      // still works, so a quota failure must never interrupt the picker flow.
      return false;
    }
  };

  const isOpen = (storage = window.sessionStorage) => {
    try {
      return storage.getItem(OPEN_KEY) === '1';
    } catch {
      return false;
    }
  };

  const setOpen = (open, storage = window.sessionStorage) => {
    try {
      if (open) storage.setItem(OPEN_KEY, '1');
      else storage.removeItem(OPEN_KEY);
      return true;
    } catch {
      return false;
    }
  };

  return { readImage, saveImage, isOpen, setOpen };
})();
