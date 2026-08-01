import { api } from '@/lib/axios';
import { useActivityStore } from '@/store/activityStore';

export interface DownloadProgress {
  downloadId: string;
  modelId: string;
  modelName: string;
  progress: number;
  status: 'pending' | 'downloading' | 'installing' | 'completed' | 'error';
  error?: string;
  downloadedSize?: number;
  totalSize?: number;
}

class DownloadServiceClass {
  private activeDownloads: Map<string, string> = new Map();
  private pollingTimers: Map<string, any> = new Map(); // Track polling timers by downloadId
  private shouldStopPolling: Map<string, boolean> = new Map(); // Flag to stop polling
  private downloadIdMap: Map<string, string> = new Map(); // Track downloadId by modelId

  async downloadModel(
    modelId: string,
    modelName: string,
    estimatedSize: number,
    task: string
  ): Promise<void> {
    // Check if already downloading
    if (this.activeDownloads.has(modelId)) {
      console.warn('[DownloadService] Model already being downloaded:', modelId);
      throw new Error('Model is already being downloaded');
    }

    // Check if activity already exists for this model
    const activityStore = useActivityStore.getState();
    const existingActivity = activityStore.activities.find(a =>
      a.type === 'download' &&
      a.metadata?.modelId === modelId &&
      (a.status === 'pending' || a.status === 'downloading' || a.status === 'installing')
    );

    let activityId: string;

    if (existingActivity) {
      // Reuse existing activity
      activityId = existingActivity.id;
      activityStore.updateActivity(activityId, {
        progress: 0,
        status: 'pending',
        description: 'Starting download...',
        metadata: {
          ...existingActivity.metadata,
          modelName,
          task,
          estimatedSize,
        },
      });
      console.log('[DownloadService] Reusing existing activity:', activityId, 'for model:', modelId);
    } else {
      // Create new activity
      activityId = activityStore.addActivity({
        type: 'download',
        title: `Downloading ${modelName}`,
        description: `Starting download...`,
        progress: 0,
        status: 'pending',
        metadata: { modelId, modelName, task, estimatedSize },
      });
      console.log('[DownloadService] Created new activity:', activityId, 'for model:', modelId);
    }

    this.activeDownloads.set(modelId, activityId);

    try {
      console.log('[DownloadService] Starting download request to backend...');
      const response = await api.post('/api/models/download', {
        modelId,
        modelName,
        task,
        estimatedSize,
      });

      const { downloadId } = response.data.data || response.data;
      console.log('[DownloadService] Download started with ID:', downloadId);

      // Track downloadId for this model
      this.downloadIdMap.set(modelId, downloadId);

      // Update activity with downloadId
      activityStore.updateActivity(activityId, {
        metadata: {
          ...activityStore.activities.find(a => a.id === activityId)?.metadata,
          downloadId,
        },
      });

      await this.pollDownloadProgress(downloadId, activityId, modelId, modelName);
    } catch (error: any) {
      console.error('[DownloadService] Download failed:', error);

      activityStore.updateActivity(activityId, {
        status: 'error',
        description: error.response?.data?.message || error.message || 'Download failed',
        progress: 0,
      });

      this.activeDownloads.delete(modelId);
      this.downloadIdMap.delete(modelId);
      throw error;
    }
  }

  private async pollDownloadProgress(
    downloadId: string,
    activityId: string,
    modelId: string,
    modelName: string
  ): Promise<void> {
    const activityStore = useActivityStore.getState();

    // Reset stop flag for this download
    this.shouldStopPolling.set(modelId, false);

    const poll = async () => {
      // Check if polling should stop (download was cancelled)
      if (this.shouldStopPolling.get(modelId) || !this.activeDownloads.has(modelId)) {
        const timer = this.pollingTimers.get(modelId);
        if (timer) {
          clearTimeout(timer);
          this.pollingTimers.delete(modelId);
        }
        this.shouldStopPolling.delete(modelId);
        this.downloadIdMap.delete(modelId);
        console.log('[DownloadService] Stopped polling for cancelled download:', downloadId);
        return;
      }

      try {
        // FIX: Include downloadId in the URL path
        const response = await api.get(`/api/models/download/${downloadId}/progress`);
        const progress: DownloadProgress = response.data.data || response.data;

        activityStore.updateActivity(activityId, {
          progress: progress.progress,
          status: progress.status as any, // Cast to handle 'installing' status
          description: this.getStatusDescription(progress.status, progress.progress),
        });

        if (progress.status === 'completed') {
          activityStore.updateActivity(activityId, {
            title: `âœ“ ${modelName} downloaded`,
            description: 'Model ready to use',
            progress: 100,
          });
          this.activeDownloads.delete(modelId);
          return;
        }

        if (progress.status === 'error') {
          activityStore.updateActivity(activityId, {
            title: `âœ— ${modelName} failed`,
            description: progress.error || 'Download failed',
            progress: 0,
          });
          this.activeDownloads.delete(modelId);
          const timer = this.pollingTimers.get(modelId);
          if (timer) {
            clearTimeout(timer);
            this.pollingTimers.delete(modelId);
          }
          this.shouldStopPolling.delete(modelId);
          this.downloadIdMap.delete(modelId);
          return;
        }

        // Only continue polling if download hasn't been cancelled
        if (!this.shouldStopPolling.get(modelId) && this.activeDownloads.has(modelId)) {
          const timer = setTimeout(poll, 1000);
          this.pollingTimers.set(modelId, timer);
        } else {
          const existingTimer = this.pollingTimers.get(modelId);
          if (existingTimer) {
            clearTimeout(existingTimer);
            this.pollingTimers.delete(modelId);
          }
          this.shouldStopPolling.delete(modelId);
          this.downloadIdMap.delete(modelId);
        }
      } catch (error: any) {
        console.error('[DownloadService] Failed to poll progress:', error);

        // Check if polling should stop (download was cancelled)
        if (this.shouldStopPolling.get(modelId) || !this.activeDownloads.has(modelId)) {
          const timer = this.pollingTimers.get(modelId);
          if (timer) {
            clearTimeout(timer);
            this.pollingTimers.delete(modelId);
          }
          this.shouldStopPolling.delete(modelId);
          this.downloadIdMap.delete(modelId);
          return; // Stop polling
        }

        // Check if it's a 404 (download not found - likely cancelled or removed)
        if (error?.response?.status === 404 || error?.status === 404) {
          // Download doesn't exist anymore - stop polling
          activityStore.updateActivity(activityId, {
            status: 'error',
            description: 'Download was cancelled or removed.',
          });
          this.activeDownloads.delete(modelId);
          const timer = this.pollingTimers.get(modelId);
          if (timer) {
            clearTimeout(timer);
            this.pollingTimers.delete(modelId);
          }
          this.shouldStopPolling.delete(modelId);
          this.downloadIdMap.delete(modelId);
          return; // Stop polling
        }

        // Check if it's a network error (backend crashed or connection refused)
        if (error?.code === 'ERR_NETWORK' || error?.code === 'ERR_CONNECTION_REFUSED' || error?.message?.includes('Network Error') || error?.message?.includes('Connection refused')) {
          // Backend is down or connection refused - stop polling
          activityStore.updateActivity(activityId, {
            status: 'error',
            description: 'Connection lost. Backend may have stopped.',
          });
          this.activeDownloads.delete(modelId);
          const timer = this.pollingTimers.get(modelId);
          if (timer) {
            clearTimeout(timer);
            this.pollingTimers.delete(modelId);
          }
          this.shouldStopPolling.delete(modelId);
          this.downloadIdMap.delete(modelId);
          return; // Stop polling
        }

        // For other errors (not network errors), log and continue polling with delay
        activityStore.updateActivity(activityId, {
          status: 'error',
          description: 'Failed to track progress. Retrying...',
        });

        // Retry after a delay for non-network errors (only if not cancelled)
        if (!this.shouldStopPolling.get(modelId) && this.activeDownloads.has(modelId)) {
          const timer = setTimeout(poll, 2000);
          this.pollingTimers.set(modelId, timer);
        } else {
          const existingTimer = this.pollingTimers.get(modelId);
          if (existingTimer) {
            clearTimeout(existingTimer);
            this.pollingTimers.delete(modelId);
          }
          this.shouldStopPolling.delete(modelId);
          this.downloadIdMap.delete(modelId);
        }
      }
    };

    poll();
  }



  async cancelDownload(modelId: string): Promise<void> {
    const activityId = this.activeDownloads.get(modelId);

    // If not in activeDownloads, try to find it in activity store
    let foundActivityId = activityId;
    if (!foundActivityId) {
      const activityStore = useActivityStore.getState();
      const activity = activityStore.activities.find(a =>
        a.type === 'download' &&
        a.metadata?.modelId === modelId &&
        (a.status === 'pending' || a.status === 'downloading' || a.status === 'installing')
      );
      if (activity) {
        foundActivityId = activity.id;
        // Add to activeDownloads for cleanup
        this.activeDownloads.set(modelId, foundActivityId);
      }
    }

    if (!foundActivityId) {
      console.warn('[DownloadService] No active download found for model:', modelId);
      throw new Error('No active download for this model');
    }

    try {
      console.log('[DownloadService] Cancelling download for model:', modelId, 'activityId:', foundActivityId);

      // Stop polling immediately BEFORE making API call
      this.shouldStopPolling.set(modelId, true);

      // Clear any active polling timer for this model
      const timer = this.pollingTimers.get(modelId);
      if (timer) {
        clearTimeout(timer);
        this.pollingTimers.delete(modelId);
      }

      // Remove from active downloads immediately to stop polling
      this.activeDownloads.delete(modelId);

      try {
        await api.post(`/api/models/download/cancel`, { modelId });
      } catch (apiError: any) {
        // If API call fails but error is "No active download", it might already be cleaned up
        // Don't throw if the backend says there's no active download (might already be cancelled)
        if (apiError.response?.status === 404 && apiError.response?.data?.message?.includes('No active download')) {
          console.warn('[DownloadService] Download not found on backend (may already be cancelled)');
        } else {
          throw apiError;
        }
      }

      const activityStore = useActivityStore.getState();
      activityStore.updateActivity(foundActivityId, {
        status: 'error',
        title: 'Download cancelled',
        description: 'Download was cancelled by user',
        progress: 0,
      });

      // Clean up tracking maps
      this.shouldStopPolling.delete(modelId);
      this.downloadIdMap.delete(modelId);
      console.log('[DownloadService] Download cancelled successfully');
    } catch (error) {
      console.error('[DownloadService] Failed to cancel download:', error);
      // Still clean up local state even if API call fails
      this.activeDownloads.delete(modelId);
      this.shouldStopPolling.delete(modelId);
      this.downloadIdMap.delete(modelId);
      const timer = this.pollingTimers.get(modelId);
      if (timer) {
        clearTimeout(timer);
        this.pollingTimers.delete(modelId);
      }
      throw error;
    }
  }

  isDownloading(modelId: string): boolean {
    return this.activeDownloads.has(modelId);
  }

  getActiveDownloads(): string[] {
    return Array.from(this.activeDownloads.keys());
  }

  /**
   * Get active downloads for the current user
   */
  async getActiveDownloadsFromServer(): Promise<DownloadProgress[]> {
    try {
      const response = await api.get('/api/models/download/active/user');
      return response.data.data || [];
    } catch (error: any) {
      console.error('Failed to get active downloads:', error);
      return [];
    }
  }

  /**
   * Restore active downloads on page load
   */
  async restoreActiveDownloads(): Promise<void> {
    try {
      // Clear any existing tracked downloads to prevent duplicates
      this.activeDownloads.clear();

      const activeDownloads = await this.getActiveDownloadsFromServer();
      const activityStore = useActivityStore.getState();

      // Get existing activities to avoid duplicates
      const existingActivities = activityStore.activities.filter(a => a.type === 'download');

      for (const download of activeDownloads) {
        // Check if we already have this download tracked in memory
        if (this.activeDownloads.has(download.modelId)) {
          console.log(`[DownloadService] Download ${download.modelId} already tracked, skipping`);
          continue;
        }

        // Check if activity already exists for this modelId
        const existingActivity = existingActivities.find(a =>
          a.metadata?.modelId === download.modelId &&
          (a.status === 'pending' || a.status === 'downloading' || a.status === 'installing')
        );

        let activityId: string;

        if (existingActivity) {
          // Update existing activity instead of creating new one
          activityId = existingActivity.id;
          activityStore.updateActivity(activityId, {
            progress: download.progress,
            status: download.status as any,
            description: this.getStatusDescription(download.status, download.progress),
            metadata: {
              ...existingActivity.metadata,
              downloadId: download.downloadId,
              downloadedSize: download.downloadedSize,
              totalSize: download.totalSize,
            },
          });
          console.log(`[DownloadService] Updated existing activity for ${download.modelId}`);
        } else {
          // Create new activity
          activityId = activityStore.addActivity({
            type: 'download',
            title: `Downloading ${download.modelName}`,
            description: this.getStatusDescription(download.status, download.progress),
            progress: download.progress,
            status: download.status as any,
            metadata: {
              modelId: download.modelId,
              modelName: download.modelName,
              downloadId: download.downloadId,
              downloadedSize: download.downloadedSize,
              totalSize: download.totalSize,
            },
          });
          console.log(`[DownloadService] Created new activity for ${download.modelId}`);
        }

        // Track the download
        this.activeDownloads.set(download.modelId, activityId);

        // Start polling for progress if still active
        if (download.status === 'pending' || download.status === 'downloading' || download.status === 'installing') {
          this.pollDownloadProgress(download.downloadId, activityId, download.modelId, download.modelName);
        }
      }

      console.log(`[DownloadService] Restored ${activeDownloads.length} active downloads`);
    } catch (error) {
      console.error('[DownloadService] Failed to restore active downloads:', error);
    }
  }

  /**
   * Get status description for display
   */
  private getStatusDescription(status: string, progress: number): string {
    switch (status) {
      case 'pending':
        return 'Waiting in queue...';
      case 'installing':
        return 'Installing dependencies...';
      case 'downloading':
        return `Downloading... ${progress}%`;
      case 'completed':
        return 'Download completed';
      case 'error':
        return 'Download failed';
      default:
        return 'Processing...';
    }
  }
}

export const DownloadService = new DownloadServiceClass();


