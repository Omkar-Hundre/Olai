/**
 * Performance Optimization Hook
 * Provides React-specific performance optimizations
 */

import { useCallback, useMemo, useRef, useEffect, useState } from 'react';
import { PerformanceService } from '@/services/performance.service';

export interface PerformanceConfig {
  enableMemoization: boolean;
  enableDebouncing: boolean;
  enableVirtualization: boolean;
  enableLazyLoading: boolean;
  cacheTimeout: number;
  debounceDelay: number;
}

export const usePerformanceOptimization = (config?: Partial<PerformanceConfig>) => {
  const performanceService = useRef(PerformanceService.getInstance());
  const [metrics, setMetrics] = useState(performanceService.current.getMetrics());

  const defaultConfig: PerformanceConfig = {
    enableMemoization: true,
    enableDebouncing: true,
    enableVirtualization: true,
    enableLazyLoading: true,
    cacheTimeout: 5 * 60 * 1000, // 5 minutes
    debounceDelay: 300,
    ...config,
  };

  // Memoized functions
  const memoizedCallback = useCallback(
    <T extends (...args: any[]) => any>(
      fn: T,
      _deps: React.DependencyList,
      cacheKey?: string
    ): T => {
      if (!defaultConfig.enableMemoization) return fn;

      return performanceService.current.memoize(
        fn,
        cacheKey ? () => cacheKey : undefined,
        defaultConfig.cacheTimeout
      );
    },
    [defaultConfig.enableMemoization, defaultConfig.cacheTimeout]
  );

  // Debounced functions
  const debouncedCallback = useCallback(
    <T extends (...args: any[]) => any>(
      fn: T,
      delay?: number
    ): T => {
      if (!defaultConfig.enableDebouncing) return fn;

      return performanceService.current.debounce(
        fn,
        delay || defaultConfig.debounceDelay
      ) as T;
    },
    [defaultConfig.enableDebouncing, defaultConfig.debounceDelay]
  );

  // Throttled functions
  const throttledCallback = useCallback(
    <T extends (...args: any[]) => any>(
      fn: T,
      delay?: number
    ): T => {
      return performanceService.current.throttle(
        fn,
        delay || defaultConfig.debounceDelay
      ) as T;
    },
    [defaultConfig.debounceDelay]
  );

  // Cached values
  const cachedValue = useCallback(
    <T>(key: string, factory: () => T, ttl?: number): T => {
      const cached = performanceService.current.get<T>('values', key);
      if (cached !== null) return cached;

      const value = factory();
      performanceService.current.set('values', key, value, ttl);
      return value;
    },
    []
  );

  // Batch operations
  const batchUpdate = useCallback(
    (updates: (() => void)[]): void => {
      // Use React's automatic batching in React 18+
      if (typeof window !== 'undefined' && (window as any).React?.unstable_batchedUpdates) {
        (window as any).React.unstable_batchedUpdates(() => {
          updates.forEach(update => update());
        });
      } else {
        updates.forEach(update => update());
      }
    },
    []
  );

  // Virtual scrolling hook
  const useVirtualScrolling = useCallback(
    <T>(
      items: T[],
      itemHeight: number,
      containerHeight: number,
      overscan: number = 5
    ) => {
      const [scrollTop, setScrollTop] = useState(0);

      const visibleRange = useMemo(() => {
        const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
        const endIndex = Math.min(
          items.length - 1,
          Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
        );

        return { startIndex, endIndex };
      }, [scrollTop, itemHeight, containerHeight, items.length, overscan]);

      const visibleItems = useMemo(() => {
        return items.slice(visibleRange.startIndex, visibleRange.endIndex + 1);
      }, [items, visibleRange]);

      const totalHeight = items.length * itemHeight;
      const offsetY = visibleRange.startIndex * itemHeight;

      return {
        visibleItems,
        totalHeight,
        offsetY,
        setScrollTop,
        visibleRange,
      };
    },
    []
  );

  // Lazy loading hook
  const useLazyLoading = useCallback(
    <T>(
      loadFunction: () => Promise<T>,
      dependencies: React.DependencyList = []
    ) => {
      const [data, setData] = useState<T | null>(null);
      const [loading, setLoading] = useState(false);
      const [error, setError] = useState<Error | null>(null);
      const loadedRef = useRef(false);

      const load = useCallback(async () => {
        if (loadedRef.current || loading) return;

        setLoading(true);
        setError(null);

        try {
          const result = await loadFunction();
          setData(result);
          loadedRef.current = true;
        } catch (err) {
          setError(err instanceof Error ? err : new Error('Unknown error'));
        } finally {
          setLoading(false);
        }
      }, dependencies);

      useEffect(() => {
        if (defaultConfig.enableLazyLoading) {
          load();
        }
      }, [load]);

      return { data, loading, error, reload: load };
    },
    [defaultConfig.enableLazyLoading]
  );

  // Intersection observer hook for lazy loading
  const useIntersectionObserver = useCallback(
    (
      callback: (isIntersecting: boolean) => void,
      options?: IntersectionObserverInit
    ) => {
      const elementRef = useRef<HTMLElement | null>(null);
      const observerRef = useRef<IntersectionObserver | null>(null);

      useEffect(() => {
        if (!elementRef.current) return;

        observerRef.current = new IntersectionObserver(
          ([entry]) => callback(entry.isIntersecting),
          options
        );

        observerRef.current.observe(elementRef.current);

        return () => {
          if (observerRef.current) {
            observerRef.current.disconnect();
          }
        };
      }, [callback, options]);

      return elementRef;
    },
    []
  );

  // Performance monitoring
  useEffect(() => {
    const interval = setInterval(() => {
      setMetrics(performanceService.current.getMetrics());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Memory optimization
  const optimizeMemory = useCallback(() => {
    performanceService.current.clearAll();
    if (typeof window !== 'undefined' && 'gc' in window) {
      (window as any).gc();
    }
  }, []);

  // Cache management
  const clearCache = useCallback((cacheName?: string) => {
    if (cacheName) {
      performanceService.current.clear(cacheName);
    } else {
      performanceService.current.clearAll();
    }
  }, []);

  const getCacheStats = useCallback((cacheName: string) => {
    return performanceService.current.getCacheStats(cacheName);
  }, []);

  // Preloading utilities
  const preloadData = useCallback(
    async <T>(key: string, loader: () => Promise<T>, ttl?: number): Promise<void> => {
      try {
        const data = await loader();
        performanceService.current.set('preload', key, data, ttl);
      } catch (error) {
        console.warn('Preload failed:', error);
      }
    },
    []
  );

  const preloadImage = useCallback((src: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = src;
    });
  }, []);

  const preloadModule = useCallback(async (modulePath: string): Promise<any> => {
    try {
      const module = await import(/* @vite-ignore */ modulePath);
      return module;
    } catch (error) {
      console.warn('Module preload failed:', error);
      return null;
    }
  }, []);

  return {
    // Core performance functions
    memoizedCallback,
    debouncedCallback,
    throttledCallback,
    cachedValue,
    batchUpdate,

    // Specialized hooks
    useVirtualScrolling,
    useLazyLoading,
    useIntersectionObserver,

    // Cache management
    clearCache,
    getCacheStats,
    optimizeMemory,

    // Preloading
    preloadData,
    preloadImage,
    preloadModule,

    // Metrics
    metrics,

    // Configuration
    config: defaultConfig,
  };
};

export default usePerformanceOptimization;
