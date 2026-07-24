/**
 * Vendor Onboarding Form Caching Utility
 * Persists form data locally and syncs with Supabase
 */

const CACHE_KEY = 'vendor_onboarding_draft';
const CACHE_VERSION = '1.0';

export interface OnboardingFormData {
  accountType: string;
  heardAboutUs: string;
  otherHeardAboutUs: string;
  businessName: string;
  brandName: string;
  logo: File | null;
  email: string;
  phone: string;
  businessType: string;
  otherBusinessType: string;
  description: string;
  websiteUrl: string;
  location: {
    county: string;
    constituency: string;
    ward: string;
  };
  documents: {
    idCard: File | null;
    businessCert: File | null;
    pinCert: File | null;
    bankName: string;
    accountNumber: string;
    accountHolderName: string;
  };
  supportRequest: {
    phone: string;
    message: string;
  };
  currentStep?: number;
  lastSaved?: string;
}

interface CachedData {
  version: string;
  userId: string;
  data: Omit<OnboardingFormData, 'logo' | 'documents'> & {
    documents: Omit<OnboardingFormData['documents'], 'idCard' | 'businessCert' | 'pinCert'>;
    fileKeys: {
      logo?: string;
      idCard?: string;
      businessCert?: string;
      pinCert?: string;
    };
  };
  lastSaved: string;
}

/**
 * Save form data to localStorage and IndexedDB for files
 */
export const saveFormCache = async (userId: string, formData: OnboardingFormData) => {
  try {
    const fileKeys: Record<string, string> = {};

    // Save files to IndexedDB
    if (formData.logo) {
      const logoKey = `${userId}_logo_${Date.now()}`;
      await saveFileToIndexedDB(logoKey, formData.logo);
      fileKeys.logo = logoKey;
    }

    if (formData.documents.idCard) {
      const idCardKey = `${userId}_idCard_${Date.now()}`;
      await saveFileToIndexedDB(idCardKey, formData.documents.idCard);
      fileKeys.idCard = idCardKey;
    }

    if (formData.documents.businessCert) {
      const certKey = `${userId}_businessCert_${Date.now()}`;
      await saveFileToIndexedDB(certKey, formData.documents.businessCert);
      fileKeys.businessCert = certKey;
    }

    if (formData.documents.pinCert) {
      const pinKey = `${userId}_pinCert_${Date.now()}`;
      await saveFileToIndexedDB(pinKey, formData.documents.pinCert);
      fileKeys.pinCert = pinKey;
    }

    // Save form data (without files) to localStorage
    const cacheData: CachedData = {
      version: CACHE_VERSION,
      userId,
      data: {
        accountType: formData.accountType,
        heardAboutUs: formData.heardAboutUs,
        otherHeardAboutUs: formData.otherHeardAboutUs,
        businessName: formData.businessName,
        brandName: formData.brandName,
        email: formData.email,
        phone: formData.phone,
        businessType: formData.businessType,
        otherBusinessType: formData.otherBusinessType,
        description: formData.description,
        websiteUrl: formData.websiteUrl,
        location: formData.location,
        documents: {
          bankName: formData.documents.bankName,
          accountNumber: formData.documents.accountNumber,
          accountHolderName: formData.documents.accountHolderName,
        },
        supportRequest: formData.supportRequest,
        currentStep: formData.currentStep,
        fileKeys,
      },
      lastSaved: new Date().toISOString(),
    };

    localStorage.setItem(CACHE_KEY, JSON.stringify(cacheData));
    return true;
  } catch (error) {
    console.error('Error saving form cache:', error);
    return false;
  }
};

/**
 * Retrieve cached form data from localStorage and IndexedDB
 */
export const getFormCache = async (userId: string): Promise<OnboardingFormData | null> => {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;

    const cacheData: CachedData = JSON.parse(cached);

    // Verify cache is for the same user
    if (cacheData.userId !== userId || cacheData.version !== CACHE_VERSION) {
      clearFormCache();
      return null;
    }

    // Retrieve files from IndexedDB
    const formData: OnboardingFormData = {
      accountType: cacheData.data.accountType,
      heardAboutUs: cacheData.data.heardAboutUs,
      otherHeardAboutUs: cacheData.data.otherHeardAboutUs,
      businessName: cacheData.data.businessName,
      brandName: cacheData.data.brandName,
      logo: cacheData.data.fileKeys.logo ? await getFileFromIndexedDB(cacheData.data.fileKeys.logo) : null,
      email: cacheData.data.email,
      phone: cacheData.data.phone,
      businessType: cacheData.data.businessType,
      otherBusinessType: cacheData.data.otherBusinessType,
      description: cacheData.data.description,
      websiteUrl: cacheData.data.websiteUrl,
      location: cacheData.data.location,
      documents: {
        idCard: cacheData.data.fileKeys.idCard ? await getFileFromIndexedDB(cacheData.data.fileKeys.idCard) : null,
        businessCert: cacheData.data.fileKeys.businessCert ? await getFileFromIndexedDB(cacheData.data.fileKeys.businessCert) : null,
        pinCert: cacheData.data.fileKeys.pinCert ? await getFileFromIndexedDB(cacheData.data.fileKeys.pinCert) : null,
        bankName: cacheData.data.documents.bankName,
        accountNumber: cacheData.data.documents.accountNumber,
        accountHolderName: cacheData.data.documents.accountHolderName,
      },
      supportRequest: cacheData.data.supportRequest,
      currentStep: cacheData.data.currentStep,
      lastSaved: cacheData.lastSaved,
    };

    return formData;
  } catch (error) {
    console.error('Error retrieving form cache:', error);
    return null;
  }
};

/**
 * Check if there's a cached draft
 */
export const hasCachedDraft = (userId: string): boolean => {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return false;

    const cacheData: CachedData = JSON.parse(cached);
    return cacheData.userId === userId && cacheData.version === CACHE_VERSION;
  } catch {
    return false;
  }
};

/**
 * Clear the cached form data
 */
export const clearFormCache = async () => {
  try {
    localStorage.removeItem(CACHE_KEY);
    // Clear IndexedDB
    const db = await openIndexedDB();
    const tx = db.transaction('files', 'readwrite');
    const objectStore = tx.objectStore('files');
    await new Promise((resolve, reject) => {
      const request = objectStore.clear();
      request.onsuccess = () => resolve(null);
      request.onerror = () => reject(request.error);
    });
    return true;
  } catch (error) {
    console.error('Error clearing form cache:', error);
    return false;
  }
};

/**
 * IndexedDB operations for file storage
 */
const DB_NAME = 'OnboardingDB';
const DB_VERSION = 1;
const STORE_NAME = 'files';

const openIndexedDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
};

const saveFileToIndexedDB = async (key: string, file: File): Promise<void> => {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const objectStore = tx.objectStore(STORE_NAME);
    const request = objectStore.put(file, key);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
};

const getFileFromIndexedDB = async (key: string): Promise<File | null> => {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const objectStore = tx.objectStore(STORE_NAME);
    const request = objectStore.get(key);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result || null);
  });
};

/**
 * Get cache info (for display purposes)
 */
export const getCacheInfo = (): { lastSaved: string | null; hasCache: boolean } => {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return { lastSaved: null, hasCache: false };

    const cacheData: CachedData = JSON.parse(cached);
    return { lastSaved: cacheData.lastSaved, hasCache: true };
  } catch {
    return { lastSaved: null, hasCache: false };
  }
};
