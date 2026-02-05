/**
 * Safe localStorage wrapper with fallback for environments where storage is blocked
 * Fixes Microsoft Edge and other browser localStorage access errors
 */

// In-memory fallback storage
const memoryStorage: Record<string, string> = {};

// Test if localStorage is available and working
const isLocalStorageAvailable = (): boolean => {
  try {
    const testKey = '__storage_test__';
    window.localStorage.setItem(testKey, testKey);
    window.localStorage.removeItem(testKey);
    return true;
  } catch (e) {
    return false;
  }
};

// Cache the result to avoid repeated tests
let storageAvailable: boolean | null = null;

const checkStorage = (): boolean => {
  if (storageAvailable === null) {
    storageAvailable = isLocalStorageAvailable();
  }
  return storageAvailable;
};

export const safeStorage = {
  getItem: (key: string): string | null => {
    try {
      if (checkStorage()) {
        return localStorage.getItem(key);
      }
      return memoryStorage[key] ?? null;
    } catch (e) {
      console.warn('localStorage.getItem failed, using memory fallback:', e);
      return memoryStorage[key] ?? null;
    }
  },

  setItem: (key: string, value: string): void => {
    try {
      if (checkStorage()) {
        localStorage.setItem(key, value);
      } else {
        memoryStorage[key] = value;
      }
    } catch (e) {
      console.warn('localStorage.setItem failed, using memory fallback:', e);
      memoryStorage[key] = value;
    }
  },

  removeItem: (key: string): void => {
    try {
      if (checkStorage()) {
        localStorage.removeItem(key);
      }
      delete memoryStorage[key];
    } catch (e) {
      console.warn('localStorage.removeItem failed:', e);
      delete memoryStorage[key];
    }
  },

  clear: (): void => {
    try {
      if (checkStorage()) {
        localStorage.clear();
      }
      Object.keys(memoryStorage).forEach(key => delete memoryStorage[key]);
    } catch (e) {
      console.warn('localStorage.clear failed:', e);
      Object.keys(memoryStorage).forEach(key => delete memoryStorage[key]);
    }
  },

  // Check if storage is available (useful for debugging)
  isAvailable: (): boolean => checkStorage()
};

export default safeStorage;
