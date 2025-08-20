/**
 * In-memory cache implementation with TTL support
 * For production, consider using Redis
 */

class CacheManager {
  constructor() {
    this.cache = new Map();
    this.timers = new Map();
  }

  /**
   * Get value from cache
   * @param {string} key - Cache key
   * @returns {any} Cached value or null
   */
  get(key) {
    const item = this.cache.get(key);
    if (!item) return null;
    
    if (item.expiry && Date.now() > item.expiry) {
      this.delete(key);
      return null;
    }
    
    return item.value;
  }

  /**
   * Set value in cache
   * @param {string} key - Cache key
   * @param {any} value - Value to cache
   * @param {number} ttl - Time to live in seconds (optional)
   */
  set(key, value, ttl = null) {
    // Clear existing timer if any
    if (this.timers.has(key)) {
      clearTimeout(this.timers.get(key));
      this.timers.delete(key);
    }

    const item = {
      value,
      expiry: ttl ? Date.now() + (ttl * 1000) : null,
    };

    this.cache.set(key, item);

    // Set auto-cleanup timer
    if (ttl) {
      const timer = setTimeout(() => {
        this.delete(key);
      }, ttl * 1000);
      this.timers.set(key, timer);
    }
  }

  /**
   * Delete value from cache
   * @param {string} key - Cache key
   */
  delete(key) {
    this.cache.delete(key);
    
    if (this.timers.has(key)) {
      clearTimeout(this.timers.get(key));
      this.timers.delete(key);
    }
  }

  /**
   * Clear all cache entries
   */
  clear() {
    this.cache.clear();
    this.timers.forEach(timer => clearTimeout(timer));
    this.timers.clear();
  }

  /**
   * Invalidate cache entries by pattern
   * @param {string} pattern - Pattern to match keys
   */
  invalidatePattern(pattern) {
    const regex = new RegExp(pattern);
    const keysToDelete = [];
    
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        keysToDelete.push(key);
      }
    }
    
    keysToDelete.forEach(key => this.delete(key));
  }

  /**
   * Get or set cache value
   * @param {string} key - Cache key
   * @param {Function} factory - Function to generate value if not cached
   * @param {number} ttl - Time to live in seconds
   * @returns {Promise<any>} Cached or generated value
   */
  async getOrSet(key, factory, ttl = 300) {
    const cached = this.get(key);
    if (cached !== null) {
      return cached;
    }

    const value = await factory();
    this.set(key, value, ttl);
    return value;
  }
}

// Create singleton instance
const cacheManager = new CacheManager();

/**
 * Cache key builders
 */
export const CacheKeys = {
  // List caches
  students: (filters = {}) => `students:list:${JSON.stringify(filters)}`,
  departments: () => 'departments:list',
  cheques: (filters = {}) => `cheques:list:${JSON.stringify(filters)}`,
  expenses: (filters = {}) => `expenses:list:${JSON.stringify(filters)}`,
  serviceProviders: () => 'service-providers:list',
  employees: (filters = {}) => `employees:list:${JSON.stringify(filters)}`,
  
  // Individual item caches
  student: (id) => `student:${id}`,
  department: (id) => `department:${id}`,
  cheque: (id) => `cheque:${id}`,
  expense: (id) => `expense:${id}`,
  serviceProvider: (id) => `service-provider:${id}`,
  employee: (id) => `employee:${id}`,
  
  // Stats caches
  dashboardStats: (filters = {}) => `dashboard:stats:${JSON.stringify(filters)}`,
  departmentStats: (id) => `department:stats:${id}`,
  studentStats: (id) => `student:stats:${id}`,
};

/**
 * Cache invalidation helpers
 */
export const CacheInvalidation = {
  student: (id = null) => {
    if (id) {
      cacheManager.delete(CacheKeys.student(id));
    }
    cacheManager.invalidatePattern('^students:list:');
    cacheManager.invalidatePattern('^dashboard:stats:');
  },
  
  department: (id = null) => {
    if (id) {
      cacheManager.delete(CacheKeys.department(id));
    }
    cacheManager.delete(CacheKeys.departments());
    cacheManager.invalidatePattern('^dashboard:stats:');
  },
  
  cheque: (id = null) => {
    if (id) {
      cacheManager.delete(CacheKeys.cheque(id));
    }
    cacheManager.invalidatePattern('^cheques:list:');
    cacheManager.invalidatePattern('^dashboard:stats:');
  },
  
  expense: (id = null) => {
    if (id) {
      cacheManager.delete(CacheKeys.expense(id));
    }
    cacheManager.invalidatePattern('^expenses:list:');
  },
  
  serviceProvider: (id = null) => {
    if (id) {
      cacheManager.delete(CacheKeys.serviceProvider(id));
    }
    cacheManager.delete(CacheKeys.serviceProviders());
    cacheManager.invalidatePattern('^dashboard:stats:');
  },
  
  employee: (id = null) => {
    if (id) {
      cacheManager.delete(CacheKeys.employee(id));
    }
    cacheManager.invalidatePattern('^employees:list:');
  },
};

/**
 * Response caching middleware
 */
export function withCache(handler, keyBuilder, ttl = 300) {
  return async (req, res) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return handler(req, res);
    }

    const key = typeof keyBuilder === 'function' ? keyBuilder(req) : keyBuilder;
    
    try {
      const cached = await cacheManager.getOrSet(
        key,
        () => handler(req, res, true), // true indicates this is for caching
        ttl
      );
      
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        return res.status(200).json(cached);
      }
    } catch (error) {
      // If caching fails, proceed without cache
      console.error('Cache error:', error);
    }

    return handler(req, res);
  };
}

export default cacheManager;