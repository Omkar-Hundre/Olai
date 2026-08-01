/**
 * Performance Service
 * Comprehensive caching, memoization, and performance optimizations
 */


export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number; // Time to live in milliseconds
  accessCount: number;
  lastAccessed: number;
}

export interface PerformanceMetrics {
  cacheHits: number;
  cacheMisses: number;
  averageResponseTime: number;
  memoryUsage: number;
  activeConnections: number;
  lastUpdated: Date;
}

export interface CacheConfig {
  maxSize: number;
  defaultTTL: number;
  cleanupInterval: number;
  enableCompression: boolean;
  enablePersistence: boolean;
  // Per-cache-type size limits
  cacheTypeLimits?: Record<string, number>;
}

export class PerformanceService {
  private static instance: PerformanceService;
  private caches = new Map<string, Map<string, CacheEntry<any>>>();
  private metrics: PerformanceMetrics = {
    cacheHits: 0,
    cacheMisses: 0,
    averageResponseTime: 0,
    memoryUsage: 0,
    activeConnections: 0,
    lastUpdated: new Date(),
  };
  private config: CacheConfig;
  private cleanupInterval: any = null;
  private performanceObserver: PerformanceObserver | null = null;

  // Per-cache-type size limits (more restrictive than global)
  private readonly cacheTypeLimits: Record<string, number> = {
    'model-responses': 200,
    'file-processing': 150,
    'workflow-executions': 100,
    'default': 250,
  };

  constructor(config?: Partial<CacheConfig>) {
    this.config = {
      maxSize: 250, // Reduced from 1000 to 250
      defaultTTL: 5 * 60 * 1000, // 5 minutes
      cleanupInterval: 60 * 1000, // 1 minute
      enableCompression: false, // Disabled - minimal benefit, adds overhead
      enablePersistence: false, // Disabled - no localStorage persistence
      cacheTypeLimits: this.cacheTypeLimits,
      ...config,
    };

    this.initializePerformanceMonitoring();
    this.startCleanupInterval();
  }

  static getInstance(config?: Partial<CacheConfig>): PerformanceService {
    if (!PerformanceService.instance) {
      PerformanceService.instance = new PerformanceService(config);
    }
    return PerformanceService.instance;
  }

  // Generic cache operations
  set<T>(cacheName: string, key: string, data: T, ttl?: number): void {
    if (!this.caches.has(cacheName)) {
      this.caches.set(cacheName, new Map());
    }

    const cache = this.caches.get(cacheName)!;
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      ttl: ttl || this.config.defaultTTL,
      accessCount: 0,
      lastAccessed: Date.now(),
    };

    // Compression disabled for performance - minimal benefit
    // Data is stored as-is to reduce CPU overhead

    cache.set(key, entry);
    this.enforceMaxSize(cacheName);
    this.updateMetrics();
  }

  get<T>(cacheName: string, key: string): T | null {
    const cache = this.caches.get(cacheName);
    if (!cache) return null;

    const entry = cache.get(key);
    if (!entry) {
      this.metrics.cacheMisses++;
      return null;
    }

    // Check if expired
    if (Date.now() - entry.timestamp > entry.ttl) {
      cache.delete(key);
      this.metrics.cacheMisses++;
      return null;
    }

    // Update access statistics
    entry.accessCount++;
    entry.lastAccessed = Date.now();
    this.metrics.cacheHits++;

    // No decompression needed (compression disabled)
    return entry.data;
  }

  has(cacheName: string, key: string): boolean {
    const cache = this.caches.get(cacheName);
    if (!cache) return false;

    const entry = cache.get(key);
    if (!entry) return false;

    // Check if expired
    if (Date.now() - entry.timestamp > entry.ttl) {
      cache.delete(key);
      return false;
    }

    return true;
  }

  delete(cacheName: string, key: string): boolean {
    const cache = this.caches.get(cacheName);
    if (!cache) return false;

    return cache.delete(key);
  }

  clear(cacheName: string): void {
    const cache = this.caches.get(cacheName);
    if (cache) {
      cache.clear();
    }
  }

  clearAll(): void {
    this.caches.clear();
  }

  // Specialized caches for different data types
  cacheModelResponse(modelId: string, input: any, response: any, ttl?: number): void {
    const key = this.generateCacheKey('model', modelId, input);
    this.set('model-responses', key, response, ttl);
  }

  getCachedModelResponse(modelId: string, input: any): any | null {
    const key = this.generateCacheKey('model', modelId, input);
    return this.get('model-responses', key);
  }

  cacheFileProcessing(fileId: string, processType: string, result: any, ttl?: number): void {
    const key = `${fileId}-${processType}`;
    this.set('file-processing', key, result, ttl);
  }

  getCachedFileProcessing(fileId: string, processType: string): any | null {
    const key = `${fileId}-${processType}`;
    return this.get('file-processing', key);
  }

  cacheWorkflowExecution(_workflowId: string, nodes: any[], edges: any[], result: any, ttl?: number): void {
    const key = this.generateWorkflowKey(nodes, edges);
    this.set('workflow-executions', key, result, ttl);
  }

  getCachedWorkflowExecution(_workflowId: string, nodes: any[], edges: any[]): any | null {
    const key = this.generateWorkflowKey(nodes, edges);
    return this.get('workflow-executions', key);
  }

  // Memoization utilities
  memoize<T extends (...args: any[]) => any>(
    fn: T,
    keyGenerator?: (...args: Parameters<T>) => string,
    ttl?: number
  ): T {
    const cache = new Map<string, CacheEntry<ReturnType<T>>>();

    return ((...args: Parameters<T>) => {
      const key = keyGenerator ? keyGenerator(...args) : JSON.stringify(args);
      const entry = cache.get(key);

      if (entry && Date.now() - entry.timestamp < entry.ttl) {
        entry.accessCount++;
        entry.lastAccessed = Date.now();
        this.metrics.cacheHits++;
        return entry.data;
      }

      this.metrics.cacheMisses++;
      const result = fn(...args);

      cache.set(key, {
        data: result,
        timestamp: Date.now(),
        ttl: ttl || this.config.defaultTTL,
        accessCount: 1,
        lastAccessed: Date.now(),
      });

      return result;
    }) as T;
  }

  // Debouncing and throttling
  debounce<T extends (...args: any[]) => any>(
    fn: T,
    delay: number
  ): (...args: Parameters<T>) => void {
    let timeoutId: any;

    return (...args: Parameters<T>) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => fn(...args), delay);
    };
  }

  throttle<T extends (...args: any[]) => any>(
    fn: T,
    delay: number
  ): (...args: Parameters<T>) => void {
    let lastCall = 0;

    return (...args: Parameters<T>) => {
      const now = Date.now();
      if (now - lastCall >= delay) {
        lastCall = now;
        fn(...args);
      }
    };
  }

  // Performance monitoring
  getMetrics(): PerformanceMetrics {
    this.updateMetrics();
    return { ...this.metrics };
  }

  getCacheStats(cacheName: string): {
    size: number;
    hitRate: number;
    averageAccessTime: number;
    memoryUsage: number;
  } {
    const cache = this.caches.get(cacheName);
    if (!cache) {
      return { size: 0, hitRate: 0, averageAccessTime: 0, memoryUsage: 0 };
    }

    const entries = Array.from(cache.values());
    const averageAccessTime = entries.reduce((sum, entry) =>
      sum + (Date.now() - entry.lastAccessed), 0) / entries.length;

    return {
      size: cache.size,
      hitRate: this.metrics.cacheHits / (this.metrics.cacheHits + this.metrics.cacheMisses) || 0,
      averageAccessTime,
      memoryUsage: this.estimateMemoryUsage(cache),
    };
  }

  // Batch operations for better performance
  batchGet<T>(cacheName: string, keys: string[]): Map<string, T | null> {
    const results = new Map<string, T | null>();
    const cache = this.caches.get(cacheName);

    if (!cache) {
      keys.forEach(key => results.set(key, null));
      return results;
    }

    keys.forEach(key => {
      const entry = cache.get(key);
      if (entry && Date.now() - entry.timestamp <= entry.ttl) {
        entry.accessCount++;
        entry.lastAccessed = Date.now();
        this.metrics.cacheHits++;
        results.set(key, entry.data);
      } else {
        if (entry) cache.delete(key);
        this.metrics.cacheMisses++;
        results.set(key, null);
      }
    });

    return results;
  }

  batchSet<T>(cacheName: string, entries: Map<string, T>, ttl?: number): void {
    if (!this.caches.has(cacheName)) {
      this.caches.set(cacheName, new Map());
    }

    const cache = this.caches.get(cacheName)!;
    const now = Date.now();

    entries.forEach((data, key) => {
      const entry: CacheEntry<T> = {
        data,
        timestamp: now,
        ttl: ttl || this.config.defaultTTL,
        accessCount: 0,
        lastAccessed: now,
      };

      // Compression disabled - store data as-is
      cache.set(key, entry);
    });

    this.enforceMaxSize(cacheName);
  }

  // Memory management - aggressive LRU eviction with per-cache-type limits
  private enforceMaxSize(cacheName: string): void {
    const cache = this.caches.get(cacheName);
    if (!cache) return;

    // Get size limit for this cache type, fallback to global maxSize
    const cacheLimit = this.cacheTypeLimits[cacheName] || this.config.maxSize;

    if (cache.size <= cacheLimit) return;

    // Remove least recently used entries (aggressive eviction)
    // Sort by lastAccessed time (oldest first)
    const entries = Array.from(cache.entries())
      .sort((a, b) => {
        // First sort by lastAccessed (LRU)
        const timeDiff = a[1].lastAccessed - b[1].lastAccessed;
        if (timeDiff !== 0) return timeDiff;
        // Then by accessCount (least used first)
        return a[1].accessCount - b[1].accessCount;
      });

    // Remove oldest/least-used entries
    const toRemove = entries.slice(0, cache.size - cacheLimit);
    toRemove.forEach(([key]) => cache.delete(key));

    // Update metrics after cleanup
    this.updateMetrics();
  }

  private startCleanupInterval(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredEntries();
      this.updateMetrics();
    }, this.config.cleanupInterval);
  }

  private cleanupExpiredEntries(): void {
    const now = Date.now();

    this.caches.forEach((cache) => {
      const expiredKeys: string[] = [];

      cache.forEach((entry, key) => {
        if (now - entry.timestamp > entry.ttl) {
          expiredKeys.push(key);
        }
      });

      expiredKeys.forEach(key => cache.delete(key));
    });
  }

  private updateMetrics(): void {
    this.metrics.memoryUsage = this.estimateTotalMemoryUsage();
    this.metrics.lastUpdated = new Date();
  }

  private estimateMemoryUsage(cache: Map<string, CacheEntry<any>>): number {
    let totalSize = 0;

    cache.forEach((entry) => {
      totalSize += JSON.stringify(entry.data).length * 2; // Rough estimate
      totalSize += 100; // Overhead for metadata
    });

    return totalSize;
  }

  private estimateTotalMemoryUsage(): number {
    let totalSize = 0;

    this.caches.forEach((cache) => {
      totalSize += this.estimateMemoryUsage(cache);
    });

    return totalSize;
  }

  private initializePerformanceMonitoring(): void {
    if (typeof window !== 'undefined' && 'PerformanceObserver' in window) {
      this.performanceObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach((entry) => {
          if (entry.entryType === 'measure') {
            this.metrics.averageResponseTime =
              (this.metrics.averageResponseTime + entry.duration) / 2;
          }
        });
      });

      this.performanceObserver.observe({ entryTypes: ['measure'] });
    }
  }

  private generateCacheKey(prefix: string, ...parts: any[]): string {
    return `${prefix}:${parts.map(p =>
      typeof p === 'object' ? JSON.stringify(p) : String(p)
    ).join(':')}`;
  }

  private generateWorkflowKey(nodes: any[], edges: any[]): string {
    const nodeIds = nodes.map(n => n.id).sort();
    const edgeIds = edges.map(e => `${e.source}-${e.target}`).sort();
    return `workflow:${nodeIds.join(',')}:${edgeIds.join(',')}`;
  }

  // Compression methods removed - disabled for performance
  // Data is stored as-is to reduce CPU overhead and simplify code

  // Cleanup
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    if (this.performanceObserver) {
      this.performanceObserver.disconnect();
    }

    this.clearAll();
  }
}

export default PerformanceService;
