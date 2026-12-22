/**
 * Safe Storage Helper
 * Stores ONLY non-sensitive preferences (language, saved trip IDs, search prefs, preview references).
 * NEVER stores passwords, card details, government IDs, or sensitive PII in LocalStorage.
 */
window.BVStorage = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {}
  },
  // Session storage strictly for transient booking draft (no payment data!)
  getSession(key, fallback = null) {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  setSession(key, value) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  removeSession(key) {
    try {
      sessionStorage.removeItem(key);
    } catch {}
  },
  // Saved favorite package/destination IDs
  getSavedIds() {
    return this.get(window.BV_CONFIG.storageKeys.savedIds, []);
  },
  toggleSavedId(id) {
    const ids = new Set(this.getSavedIds());
    let added = false;
    if (ids.has(id)) {
      ids.delete(id);
    } else {
      ids.add(id);
      added = true;
    }
    this.set(window.BV_CONFIG.storageKeys.savedIds, Array.from(ids));
    window.dispatchEvent(new CustomEvent('bv:saved-changed', { detail: { id, added, count: ids.size } }));
    return { added, count: ids.size };
  },
  isSaved(id) {
    return this.getSavedIds().includes(id);
  }
};
