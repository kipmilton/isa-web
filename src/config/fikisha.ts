// Fikisha Integration Configuration
export const FIKISHA_CONFIG = {
  // API URL for Fikisha delivery website
  API_URL: import.meta.env?.VITE_FIKISHA_API_URL || '',
  
  // API Key for authentication (optional)
  API_KEY: import.meta.env?.VITE_FIKISHA_API_KEY || '',
  
  // Enable/disable integration (defaults to false unless explicitly enabled)
  ENABLED: import.meta.env?.VITE_FIKISHA_ENABLED === 'true',
  
  // Retry configuration
  MAX_RETRIES: 3,
  RETRY_DELAY: 1000, // milliseconds
};
