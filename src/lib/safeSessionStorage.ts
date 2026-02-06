/**
 * Safe sessionStorage wrapper with fallback for environments where storage is blocked
 */

// In-memory fallback storage
const memoryStorage: Record<string, string> = {};

const isSessionStorageAvailable = (): boolean => {
  try {
    const testKey = '__storage_test__';
    window.sessionStorage.setItem(testKey, testKey);
    window.sessionStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
};

let storageAvailable: boolean | null = null;

const checkStorage = (): boolean => {
  if (storageAvailable === null) {
    storageAvailable = isSessionStorageAvailable();
  }
  return storageAvailable;
};

export const safeSessionStorage = {
  getItem: (key: string): string | null => {
    try {
      if (checkStorage()) {
        return sessionStorage.getItem(key);
      }
      return memoryStorage[key] ?? null;
    } catch (e) {
      console.warn('sessionStorage.getItem failed, using memory fallback:', e);
      return memoryStorage[key] ?? null;
    }
  },

  setItem: (key: string, value: string): void => {
    try {
      if (checkStorage()) {
        sessionStorage.setItem(key, value);
      } else {
        memoryStorage[key] = value;
      }
    } catch (e) {
      console.warn('sessionStorage.setItem failed, using memory fallback:', e);
      memoryStorage[key] = value;
    }
  },

  removeItem: (key: string): void => {
    try {
      if (checkStorage()) {
        sessionStorage.removeItem(key);
      }
      delete memoryStorage[key];
    } catch (e) {
      console.warn('sessionStorage.removeItem failed:', e);
      delete memoryStorage[key];
    }
  },

  clear: (): void => {
    try {
      if (checkStorage()) {
        sessionStorage.clear();
      }
      Object.keys(memoryStorage).forEach(key => delete memoryStorage[key]);
    } catch (e) {
      console.warn('sessionStorage.clear failed:', e);
      Object.keys(memoryStorage).forEach(key => delete memoryStorage[key]);
    }
  },

  isAvailable: (): boolean => checkStorage()
};

export default safeSessionStorage;
