import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Activity {
  id: string;
  type: 'workflow' | 'model' | 'system' | 'download' | 'activity';
  title: string;
  description?: string;
  time: string;
  progress?: number;
  status?: 'pending' | 'downloading' | 'installing' | 'completed' | 'error' | 'info';
  metadata?: any;
}

export interface NotificationSettings {
  modelDownloads?: boolean;
  modelUpdates?: boolean;
  systemAlerts?: boolean;
  activityUpdates?: boolean;
}

interface ActivityState {
  activities: Activity[];
  notificationSettings: NotificationSettings;
  addActivity: (activity: Omit<Activity, 'id' | 'time'>) => string;
  updateActivity: (id: string, updates: Partial<Activity>) => void;
  removeActivity: (id: string) => void;
  clearActivities: () => void;
  setNotificationSettings: (settings: NotificationSettings) => void;
  shouldShowNotification: (type: Activity['type']) => boolean;
}

export const useActivityStore = create<ActivityState>()(
  persist(
    (set, get) => ({
      activities: [],
      notificationSettings: {
        modelDownloads: true,
        modelUpdates: true,
        systemAlerts: true,
        activityUpdates: true,
      },

      shouldShowNotification: (type) => {
        const settings = get().notificationSettings;
        switch (type) {
          case 'download':
            return settings.modelDownloads ?? true;
          case 'model':
            return settings.modelUpdates ?? true;
          case 'system':
            return settings.systemAlerts ?? true;
          case 'activity':
            return settings.activityUpdates ?? true;
          case 'workflow':
            return true; // Always show workflow notifications
          default:
            return true;
        }
      },

      addActivity: (activity) => {
        // Check if this type of notification should be shown
        if (!get().shouldShowNotification(activity.type)) {
          return ''; // Don't add activity if notifications are disabled
        }

        const newActivity: Activity = {
          ...activity,
          id: `activity-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        };

        set((state) => ({
          activities: [newActivity, ...state.activities].slice(0, 50), // Keep only last 50 activities
        }));

        return newActivity.id;
      },

      setNotificationSettings: (settings) => {
        set((state) => ({
          notificationSettings: { ...state.notificationSettings, ...settings },
        }));
      },

      updateActivity: (id, updates) => {
        set((state) => ({
          activities: state.activities.map((activity) =>
            activity.id === id ? { ...activity, ...updates } : activity
          ),
        }));
      },

      removeActivity: (id) => {
        set((state) => ({
          activities: state.activities.filter((activity) => activity.id !== id),
        }));
      },

      clearActivities: () => {
        set((state) => ({
          // Keep download activities that are still in progress
          activities: state.activities.filter(
            (activity) =>
              activity.type === 'download' &&
              (activity.status === 'pending' ||
                activity.status === 'downloading' ||
                activity.status === 'installing')
          ),
        }));
      },
    }),
    {
      name: 'activity-storage',
      partialize: (state) => ({
        activities: state.activities,
        notificationSettings: state.notificationSettings,
      }),
    }
  )
);
