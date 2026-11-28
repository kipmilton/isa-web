// @ts-nocheck
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { setPreviousLocation } from '@/lib/navigationHistory';

/**
 * This component tracks user navigation and saves their location
 * This allows us to restore their position after page refreshes during auth initialization
 */
const LocationTracker = () => {
  const location = useLocation();

  useEffect(() => {
    // Save current location, but skip auth-related paths
    const isAuthPath = 
      location.pathname === '/signin' ||
      location.pathname === '/auth' ||
      location.pathname === '/signup' ||
      location.pathname === '/callback' ||
      location.pathname.startsWith('/auth/') || 
      location.pathname === '/verify' ||
      location.pathname === '/verify-reset' ||
      location.pathname === '/set-new-password' ||
      location.pathname === '/auth/callback';

    if (!isAuthPath) {
      setPreviousLocation(location.pathname, location.search, location.hash);
    }
  }, [location.pathname, location.search, location.hash]);

  return null;
};

export default LocationTracker;
