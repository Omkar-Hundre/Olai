import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

export const metadata: NodeDefinition = {
  id: 'triggers.cron-trigger',
  label: 'Cron Trigger',
  category: 'Tools',
  icon: '⏰',
  description: `Automatically trigger a workflow on a time-based schedule.`,
  inputs: [],
  outputs: [
    { "name": "text", "type": "text", "description": "Human-readable schedule description" },
    { "name": "files", "type": "any", "description": "Empty files array" },
    { "name": "data", "type": "json", "description": "Detailed trigger event data" }
  ],
  settingsSchema: [
    {
      "key": "frequency",
      "label": "Frequency",
      "type": "select",
      "default": "every_5_minutes",
      "options": [
        { "label": "Every Minute", "value": "every_minute" },
        { "label": "Every 5 Minutes", "value": "every_5_minutes" },
        { "label": "Every 15 Minutes", "value": "every_15_minutes" },
        { "label": "Every 30 Minutes", "value": "every_30_minutes" },
        { "label": "Every Hour", "value": "every_hour" },
        { "label": "Daily", "value": "daily" },
        { "label": "Weekly", "value": "weekly" }
      ],
      "description": "How often should this workflow run?"
    },
    {
      "key": "specificHour",
      "label": "Hour (0-23)",
      "type": "number",
      "default": 9,
      "min": 0,
      "max": 23,
      "description": "Specific hour to run (for Daily/Weekly)."
    },
    {
      "key": "specificMinute",
      "label": "Minute (0-59)",
      "type": "number",
      "default": 0,
      "min": 0,
      "max": 59,
      "description": "Specific minute to run (for Hourly/Daily/Weekly)."
    },
    {
      "key": "dayOfWeek",
      "label": "Day of Week",
      "type": "select",
      "default": "1",
      "options": [
        { "label": "Monday", "value": "1" },
        { "label": "Tuesday", "value": "2" },
        { "label": "Wednesday", "value": "3" },
        { "label": "Thursday", "value": "4" },
        { "label": "Friday", "value": "5" },
        { "label": "Saturday", "value": "6" },
        { "label": "Sunday", "value": "0" }
      ],
      "description": "Which day to run (for Weekly)."
    }
  ],
  actionFieldMap: {
    "every_minute": [],
    "every_5_minutes": [],
    "every_15_minutes": [],
    "every_30_minutes": [],
    "every_hour": ["specificMinute"],
    "daily": ["specificHour", "specificMinute"],
    "weekly": ["dayOfWeek", "specificHour", "specificMinute"]
  },
  requiresInput: false,
  isTrigger: true
};

// Map frequency to a user-friendly description and internal cron-like settings
export const executor: ExecutionHandler = async (_input, settings, _nodeData, { addActivity }) => {
  const freq = settings?.frequency || 'every_5_minutes';
  let desc = freq.replace(/_/g, ' ');
  
  if (freq === 'every_hour') desc = `Every hour at minute ${settings?.specificMinute || 0}`;
  if (freq === 'daily') desc = `Daily at ${settings?.specificHour || 0}:${String(settings?.specificMinute || 0).padStart(2, '0')}`;
  if (freq === 'weekly') {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    desc = `Weekly on ${days[Number(settings?.dayOfWeek || 1)]} at ${settings?.specificHour || 0}:${String(settings?.specificMinute || 0).padStart(2, '0')}`;
  }

  addActivity({
    type: 'activity',
    title: 'Cron Trigger',
    description: `Schedule active: ${desc}`,
    status: 'pending',
  });

  return {
    text: `Cron Trigger active: ${desc}`,
    files: [],
    data: { status: 'listening', triggerType: 'triggers.cron-trigger', schedule: desc, frequency: freq },
  };
};
