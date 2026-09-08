/**
 * Utilities for persisting and restoring user's navigation location
 * This helps redirect users back to where they were after refresh/reload
 */

const PREVIOUS_LOCATION_KEY = 'myplug_previous_location';

export const setPreviousLocation = (pathname: string, search: string = '', hash: string = '') => {
  try {
    if (typeof window === 'undefined' || !localStorage) return;
    const location = {
      pathname,
      search,
      hash,
      timestamp: Date.now()
    };
    localStorage.setItem(PREVIOUS_LOCATION_KEY, JSON.stringify(location));
  } catch (error) {
    console.warn('Could not save previous location:', error);
  }
};

export const recordPreviousLocation = (loc?: Location | { pathname?: string; search?: string; hash?: string }) => {
  const target = loc || (typeof window !== 'undefined' ? window.location : null);
  if (!target) return;
  setPreviousLocation(target.pathname || '/', target.search || '', target.hash || '');
};

export const getPreviousLocation = () => {
  try {
    if (typeof window === 'undefined' || !localStorage) return null;
    const stored = localStorage.getItem(PREVIOUS_LOCATION_KEY);
    if (!stored) return null;
    
    const location = JSON.parse(stored);
    const now = Date.now();
    
    // Only restore location if it was saved within the last 5 minutes
    // This prevents lingering old locations from interfering
    if (now - location.timestamp > 5 * 60 * 1000) {
      clearPreviousLocation();
      return null;
    }
    
    return location;
  } catch (error) {
    console.warn('Could not restore previous location:', error);
    return null;
  }
};

export const clearPreviousLocation = () => {
  try {
    if (typeof window === 'undefined' || !localStorage) return;
    localStorage.removeItem(PREVIOUS_LOCATION_KEY);
  } catch (error) {
    console.warn('Could not clear previous location:', error);
  }
};

/**
 * Check if location should be restored after auth initialization
 * Handles refeshes on protected pages after auth is ready
 */
export const shouldRestorePreviousLocation = (isProtectedPath: boolean): boolean => {
  // Only restore if we're on a protected path and user just logged in
  return isProtectedPath && !!getPreviousLocation();
};
