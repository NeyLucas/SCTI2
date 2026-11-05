import NodeCache from 'node-cache';

// Global cache instance for the backend
// stdTTL: Default time-to-live in seconds (1 hour)
// checkperiod: How often to clear expired keys in seconds (10 mins)
export const globalCache = new NodeCache({ stdTTL: 3600, checkperiod: 600 });
