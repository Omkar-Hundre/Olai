import { useEffect } from 'react';
import { useAuthStore } from '@/store/authStore';
import { DownloadService } from '@/services/download.service';

/**
 * Hook to restore active downloads on app startup
 */
export const useDownloadRestore = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    if (isAuthenticated) {
      // Restore active downloads when user is authenticated
      DownloadService.restoreActiveDownloads().catch((error) => {
        console.error('Failed to restore downloads:', error);
      });
    }
  }, [isAuthenticated]);
};
