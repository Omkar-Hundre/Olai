import { logger } from '../utils/logger';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

// ─── Types ──────────────────────────────────────────────────────────────────

interface TriggerRegistration {
  nodeId: string;
  type: string;       // e.g. 'triggers.whatsapp-trigger'
  settings: any;
  lastCheckData?: any; // Store last known state to detect changes
  lastFireTime?: number;
}

interface TriggerEvent {
  nodeId: string;
  type: string;
  data: any;
}

// ─── Trigger Service ────────────────────────────────────────────────────────

class TriggerService {
  private activeTriggers = new Map<string, TriggerRegistration>();
  private webhookQueue = new Map<string, any[]>(); // endpointId → queue of payloads
  private eventQueue: TriggerEvent[] = []; // Queue for events discovered by background poll
  private nodeBusy = new Set<string>(); // nodeid → boolean
  private pollIntervalHandle: NodeJS.Timeout | null = null;
  private isPolling = false;
  private isGloballyPaused = false;
  private stateFilePath = path.join(process.cwd(), '.storage', 'trigger_states.json');
  private eventQueuePath = path.join(process.cwd(), '.storage', 'events_queue.json');

  constructor() {
    this.migrateLegacyData();
    this.ensureDataDir();
    this.loadEventQueue();
  }

  private migrateLegacyData() {
    const legacyDir = path.join(process.cwd(), 'data');
    const storageDir = path.join(process.cwd(), '.storage');
    
    if (!fs.existsSync(storageDir)) fs.mkdirSync(storageDir, { recursive: true });

    const filesToMigrate = ['trigger_states.json', 'events_queue.json', 'playground_state.json'];
    filesToMigrate.forEach(file => {
      const oldPath = path.join(legacyDir, file);
      const newPath = path.join(storageDir, file);
      if (fs.existsSync(oldPath)) {
        if (!fs.existsSync(newPath)) {
          logger.info(`[TriggerService] Migrating ${file} to .storage/ (Moving)`);
          fs.renameSync(oldPath, newPath);
        } else {
          // If both exist, just delete the old one to avoid confusion
          logger.info(`[TriggerService] Deleting legacy ${file} (already migrated)`);
          fs.unlinkSync(oldPath);
        }
      }
    });
  }

  private ensureDataDir() {
    const dir = path.dirname(this.stateFilePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }

  private loadStoredStates(): Record<string, any> {
    try {
      if (fs.existsSync(this.stateFilePath)) {
        return JSON.parse(fs.readFileSync(this.stateFilePath, 'utf-8'));
      }
    } catch (e: any) {
      logger.error(`[TriggerService] Failed to load trigger states: ${e.message}`);
    }
    return {};
  }

  private saveStoredState(nodeId: string, data: any) {
    try {
      const states = this.loadStoredStates();
      states[nodeId] = data;
      fs.writeFileSync(this.stateFilePath, JSON.stringify(states, null, 2));
    } catch (e: any) {
      logger.error(`[TriggerService] Failed to save trigger state for ${nodeId}: ${e.message}`);
    }
  }

  private loadEventQueue() {
    try {
      if (fs.existsSync(this.eventQueuePath)) {
        const data = fs.readFileSync(this.eventQueuePath, 'utf-8');
        if (data.trim()) {
          this.eventQueue = JSON.parse(data);
          if (this.eventQueue.length > 0) {
            logger.info(`[TriggerService] Recovered ${this.eventQueue.length} events from queue file.`);
          }
        }
      }
    } catch (e: any) {
      logger.warn(`[TriggerService] Failed to load event queue: ${e.message}`);
      this.eventQueue = [];
    }
  }

  private saveEventQueue() {
    try {
      fs.writeFileSync(this.eventQueuePath, JSON.stringify(this.eventQueue, null, 2));
    } catch (e: any) {
      logger.error(`[TriggerService] Failed to save event queue: ${e.message}`);
    }
  }

  // ─── Lifecycle ───────────────────────────────────────────────────────────

  startPolling(intervalMs: number = 5000): void {
    if (this.isPolling) return;
    this.isPolling = true;
    logger.info(`[TriggerService] Starting background polling loop (${intervalMs}ms)...`);
    
    this.pollIntervalHandle = setInterval(async () => {
      // 1. Skip if globally paused (e.g. by an active workflow)
      if (this.isGloballyPaused) return;

      // 2. Pause background polling if there are already pending events to be drained
      if (this.eventQueue.length > 0) {
        logger.info(`[TriggerService] Pausing background poll: ${this.eventQueue.length} events already in queue.`);
        return;
      }

      const events = await this.poll();
      if (events.length > 0) {
        this.eventQueue.push(...events);
        this.saveEventQueue();
        logger.info(`[TriggerService] Background poll found ${events.length} new events. Total in queue: ${this.eventQueue.length}`);
      }
    }, intervalMs);

    // Immediately flush streaming status to disk
    this.updatePersistedStreamingStatus(true);
  }

  stopPolling(): void {
    if (this.pollIntervalHandle) {
      clearInterval(this.pollIntervalHandle);
      this.pollIntervalHandle = null;
    }
    this.isPolling = false;
    this.eventQueue = [];
    logger.info(`[TriggerService] Background polling loop stopped.`);

    // Reset global pause if stopped
    this.isGloballyPaused = false;

    // Immediately flush streaming status to disk
    this.updatePersistedStreamingStatus(false);
  }

  pausePolling(): void {
    if (!this.isGloballyPaused) {
      this.isGloballyPaused = true;
      logger.info(`[TriggerService] Polling GLOBALLY PAUSED (Preventing collisions with active workflow).`);
    }
  }

  resumePolling(): void {
    if (this.isGloballyPaused) {
      this.isGloballyPaused = false;
      logger.info(`[TriggerService] Polling GLOBALLY RESUMED.`);
    }
  }

  /**
   * updatePersistedStreamingStatus — Immediately updates isStreaming in playground_state.json
   */
  private updatePersistedStreamingStatus(isStreaming: boolean) {
    try {
      const filePath = path.join(process.cwd(), '.storage', 'playground_state.json');
      if (fs.existsSync(filePath)) {
        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        
        // Smart Write: Only write if the value actually changed
        if (data.isStreaming === isStreaming) return;

        data.isStreaming = isStreaming;
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        logger.info(`[TriggerService] Persisted isStreaming=${isStreaming} to .storage/playground_state.json`);
      }
    } catch (err: any) {
      logger.error(`[TriggerService] Failed to update isStreaming in playground_state.json: ${err.message}`);
    }
  }

  /**
   * Returns and clears the event queue.
   */
  drainEvents(): TriggerEvent[] {
    if (this.eventQueue.length === 0) return [];
    
    const events = [...this.eventQueue];
    this.eventQueue = [];
    this.saveEventQueue(); // Clear the file as well
    logger.info(`[TriggerService] Drained ${events.length} events from queue.`);
    return events;
  }

  // ─── Registration ───────────────────────────────────────────────────────

  async register(nodeId: string, type: string, settings: any): Promise<void> {
    // Try to recover baseline from stored states
    const storedStates = this.loadStoredStates();
    const trigger: TriggerRegistration = {
      nodeId,
      type,
      settings,
      lastCheckData: storedStates[nodeId] || null,
      lastFireTime: Date.now(),
    };
    
    this.activeTriggers.set(nodeId, trigger);

    // If we have NO baseline (new trigger), seed it in the background
    if (trigger.lastCheckData === null && (type === 'triggers.whatsapp-trigger' || type === 'triggers.gmail-trigger')) {
      logger.info(`[TriggerService] No baseline for ${type} (${nodeId}). Background seeding...`);
      (async () => {
        try {
          const seedTimeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Seed timeout')), 15000));
          await Promise.race([this.checkTrigger(trigger), seedTimeout]);
          logger.info(`[TriggerService] Seeded: nodeId=${nodeId}, lastCheckData=${trigger.lastCheckData}`);
          this.saveStoredState(nodeId, trigger.lastCheckData);
        } catch (err: any) {
          logger.warn(`[TriggerService] Initial seed for ${nodeId} timed out/failed: ${err.message}.`);
        }
      })();
    } else if (trigger.lastCheckData !== null) {
      logger.info(`[TriggerService] Recovered baseline for ${nodeId}: ${trigger.lastCheckData}`);
    }

    // For webhook triggers, initialize the queue
    if (type === 'triggers.webhook-trigger') {
      const endpointId = settings.endpointId || nodeId;
      this.webhookQueue.set(endpointId, []);
    }

    logger.info(`[TriggerService] Registered trigger: ${type} (node: ${nodeId})`);
  }

  /**
   * Loads the playground state and registers all trigger nodes.
   * Also starts the polling loop if isStreaming is true.
   */
  async restoreTriggers(): Promise<void> {
    try {
      // Prioritize .storage, fallback to data for migration
      let filePath = path.join(process.cwd(), '.storage', 'playground_state.json');
      if (!fs.existsSync(filePath)) {
        filePath = path.join(process.cwd(), 'data', 'playground_state.json');
      }

      if (!fs.existsSync(filePath)) return;

      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (!data || !data.nodes) {
        logger.info(`[TriggerService] Empty playground state found at ${filePath}. No triggers to restore.`);
        return;
      }

      const isStreaming = !!data.isStreaming;
      const triggerNodes = data.nodes.filter((n: any) => n.data?.task?.startsWith('triggers.'));

      if (triggerNodes.length > 0) {
        logger.info(`[TriggerService] Found ${triggerNodes.length} trigger nodes. isStreaming=${isStreaming}`);
        for (const node of triggerNodes) {
          await this.register(node.id, node.data.task, node.data.settings || {});
        }

        if (isStreaming) {
          logger.info(`[TriggerService] Resuming background polling based on saved isStreaming=true.`);
          this.startPolling();
        } else {
          logger.info(`[TriggerService] Triggers registered but isStreaming=false. Background polling not started.`);
        }
      } else {
        logger.info(`[TriggerService] No trigger nodes found in playground state.`);
      }
    } catch (err: any) {
      logger.error(`[TriggerService] Failed to restore triggers: ${err.message}`);
    }
  }

  /**
   * Updates the baseline state for a trigger without firing events.
   * Useful for "ignoring" messages sent during workflow execution.
   */
  async reseed(nodeId: string): Promise<void> {
    const trigger = this.activeTriggers.get(nodeId);
    if (!trigger) return;

    if (trigger.type === 'triggers.whatsapp-trigger' || trigger.type === 'triggers.gmail-trigger') {
      try {
        logger.info(`[TriggerService] Reseeding trigger ${nodeId} to ignore workflow output...`);
        // Silence the busy check since we are doing a manual reseed
        await this.checkTrigger(trigger);
        logger.info(`[TriggerService] Reseeded: new baseline = ${trigger.lastCheckData}`);
      } catch (err: any) {
        logger.warn(`[TriggerService] Reseed failed for ${nodeId}: ${err.message}`);
      }
    }
  }


  unregister(nodeId: string): void {
    const trigger = this.activeTriggers.get(nodeId);
    if (trigger?.type === 'triggers.webhook-trigger') {
      const endpointId = trigger.settings.endpointId || nodeId;
      this.webhookQueue.delete(endpointId);
    }
    this.activeTriggers.delete(nodeId);
    logger.info(`[TriggerService] Unregistered trigger: ${nodeId}`);
  }

  unregisterAll(): void {
    this.activeTriggers.clear();
    this.webhookQueue.clear();
    logger.info(`[TriggerService] All triggers unregistered`);
  }

  // ─── Webhook Receiver ───────────────────────────────────────────────────

  pushWebhookEvent(endpointId: string, payload: any): boolean {
    const queue = this.webhookQueue.get(endpointId);
    if (!queue) return false;
    queue.push({ payload, receivedAt: new Date().toISOString() });
    return true;
  }

  getRegisteredEndpoints(): string[] {
    return Array.from(this.webhookQueue.keys());
  }

  // ─── Poll All Active Triggers ───────────────────────────────────────────

  async poll(): Promise<TriggerEvent[]> {
    const events: TriggerEvent[] = [];
    const activeCount = this.activeTriggers.size;
    
    if (activeCount > 0) {
      logger.info(`[TriggerService] Polling ${activeCount} active triggers...`);
    }

    for (const [nodeId, trigger] of this.activeTriggers) {
      // Prevent overlapping polls for the same node
      if (this.nodeBusy.has(nodeId)) continue;

      this.nodeBusy.add(nodeId);
      try {
        const triggerEvents = await this.checkTrigger(trigger);
        if (triggerEvents && triggerEvents.length > 0) {
          events.push(...triggerEvents);
          trigger.lastFireTime = Date.now();
        }
      } catch (err: any) {
        logger.error(`[TriggerService] Error checking trigger ${nodeId}: ${err.message}`);
      } finally {
        this.nodeBusy.delete(nodeId);
      }
    }

    return events;
  }

  // ─── Individual Trigger Checkers ────────────────────────────────────────

  private async checkTrigger(trigger: TriggerRegistration): Promise<TriggerEvent[] | null> {
    switch (trigger.type) {
      case 'triggers.whatsapp-trigger':
        return this.checkWhatsApp(trigger);
      case 'triggers.gmail-trigger':
        return this.checkGmail(trigger);
      case 'triggers.cron-trigger':
        const event = this.checkCron(trigger);
        return event ? [event] : null;
      case 'triggers.webhook-trigger':
        const whEvent = this.checkWebhook(trigger);
        return whEvent ? [whEvent] : null;
      default:
        return null;
    }
  }

  // ── WhatsApp: Check for new messages via LLM_NOAPI_Automation ──

  private async checkWhatsApp(trigger: TriggerRegistration): Promise<TriggerEvent[] | null> {
    const contact = trigger.settings.triggerContact;
    if (!contact) return null;

    try {
      // 1. Initialize or Parse State
      let state: { seen: string[], lastBotId?: string } = { seen: [] };
      if (typeof trigger.lastCheckData === 'string') {
        state.seen = [trigger.lastCheckData]; // Migration from old baseline format
      } else if (trigger.lastCheckData && typeof trigger.lastCheckData === 'object') {
        state = { ...state, ...trigger.lastCheckData };
      }

      // 2. Fetch messages from automation
      const response = await axios.post('http://localhost:6547/v1/execute', {
        automation: 'whatsapp',
        action: 'get_messages',
        payload: { contact, limit: 10 },
      }, { timeout: 100000 });

      const messages = response.data?.data?.messages || [];
      if (messages.length === 0) return null;

      // 3. Process messages chronologically (oldest to newest in the window)
      // Automation returns newest first, so we reverse to find "unseen" in order
      const windowMsgs = [...messages].reverse();
      const newTriggerMsgs: any[] = [];
      const updatedSeen = [...state.seen];
      logger.info(`[TriggerService] WhatsApp check for ${contact}: Found ${messages.length} messages. Checking sliding window...`);

      for (const msg of windowMsgs) {
        const msgId = String(msg.id || msg.timestamp || '');
        if (!msgId) continue;

        // Skip if already seen
        if (state.seen.includes(msgId)) continue;
        
        // Mark as seen
        updatedSeen.push(msgId);
        
        const isIncoming = msg.direction === 'in';
        const msgText = (msg.text || msg.body || '').trim();

        // Keyword filter is OPTIONAL. If triggerKeyword is set in settings, use it.
        // Otherwise, ALL incoming messages trigger the workflow.
        const keyword = trigger.settings.triggerKeyword || '';
        const hasKeyword = keyword ? msgText.toLowerCase().includes(keyword.toLowerCase()) : true;
        
        // Handle "Message yourself" - usually direction is 'out' for everything
        // We consider 'out' a valid trigger ONLY if it has the keyword AND isn't our last recorded bot reply
        let isSelfTrigger = false;
        if (!isIncoming && keyword && hasKeyword && msgId !== state.lastBotId) {
            isSelfTrigger = true;
        }

        // Incoming messages: trigger if keyword matches (or no keyword = always trigger)
        // Outgoing messages: only trigger as "self-trigger" if keyword is set and matches
        const isTrigger = isIncoming ? hasKeyword : isSelfTrigger;

        logger.info(`[TriggerService] Message ID: ${msgId} | In: ${isIncoming} | SelfTrigger: ${isSelfTrigger} | Keyword: ${hasKeyword} | Text: "${msgText.substring(0, 30)}..."`);

        if (isTrigger) {
          logger.info(`[TriggerService] -> BINGO! Trigger matched for "${msgText.substring(0, 20)}..."`);
          newTriggerMsgs.push(msg);
        }
      }

      // 4. Update State (Sliding window: keep last 50 IDs)
      const finalSeen = updatedSeen.slice(-50);
      const newState = { ...state, seen: finalSeen };
      
      trigger.lastCheckData = newState;
      this.saveStoredState(trigger.nodeId, newState);

      if (newTriggerMsgs.length === 0) return null;

      // 5. Convert to events
      return newTriggerMsgs.map(msg => {
        const extractedFiles = this.extractWhatsAppFiles(msg); 
        return {
          nodeId: trigger.nodeId,
          type: trigger.type,
          data: {
            text: msg.text || msg.body || (extractedFiles.length > 0 ? `Sent a ${extractedFiles[0].type.split('/')[0]}` : ''),
            messageText: msg.text || msg.body || '',
            prompt: msg.text || msg.body || '',
            messages: [msg], 
            files: extractedFiles,
            sender: msg.from || contact,
            timestamp: msg.timestamp || new Date().toISOString(),
          },
        };
      });
    } catch (err: any) {
      logger.warn(`[TriggerService] WhatsApp check failed for ${contact}: ${err.message}`);
      return null;
    }
  }

  /**
   * markAsBotReply — Call this when a node sends a WhatsApp message 
   * to ensure the trigger doesn't process its own response.
   */
  public markAsBotReply(nodeId: string, msgId: string) {
    const trigger = this.activeTriggers.get(nodeId);
    if (!trigger) return;

    let state: { seen: string[], lastBotId?: string } = { seen: [] };
    if (trigger.lastCheckData && typeof trigger.lastCheckData === 'object') {
      state = { ...trigger.lastCheckData };
    }

    state.lastBotId = msgId;
    if (!state.seen.includes(msgId)) {
      state.seen.push(msgId);
      state.seen = state.seen.slice(-50);
    }

    trigger.lastCheckData = state;
    this.saveStoredState(nodeId, state);
    logger.info(`[TriggerService] Marked msg ${msgId} as Bot Reply for node ${nodeId}.`);
  }

  /**
   * markBotReplyByContact — Find any WhatsApp trigger for this contact and mark a bot reply.
   */
  public markBotReplyByContact(contact: string, msgId: string) {
    const cleanedContact = contact.replace(/[^0-9]/g, '');
    for (const [nodeId, trigger] of this.activeTriggers.entries()) {
      if (trigger.type === 'triggers.whatsapp-trigger') {
        const triggerContact = String(trigger.settings.triggerContact || '').replace(/[^0-9]/g, '');
        if (triggerContact && (triggerContact.includes(cleanedContact) || cleanedContact.includes(triggerContact))) {
          this.markAsBotReply(nodeId, msgId);
        }
      }
    }
  }

  // ── Gmail: Check for new unread emails ──

  private async checkGmail(trigger: TriggerRegistration): Promise<TriggerEvent[] | null> {
    try {
      const response = await axios.post('http://localhost:6547/v1/execute', {
        automation: 'gmail',
        action: 'search_email',
        payload: { query: `is:unread ${trigger.settings.searchQuery || ''}`.trim(), limit: 1 },
      }, { timeout: 100000 });

      const emails = response.data?.data?.emails || [];
      if (emails.length === 0) return null;

      const latestEmail = emails[0];
      const latestKey = `${latestEmail.subject || ''}_${latestEmail.date || ''}`;

      if (trigger.lastCheckData === latestKey) return null;
      trigger.lastCheckData = latestKey;
      this.saveStoredState(trigger.nodeId, latestKey);

      return [{
        nodeId: trigger.nodeId,
        type: trigger.type,
        data: {
          text: `From: ${latestEmail.sender}\nSubject: ${latestEmail.subject}\n\n${latestEmail.snippet || ''}`,
          messageText: latestEmail.snippet || '', // Alias
          prompt: latestEmail.snippet || '',      // Alias
          email: latestEmail,
          emails,
          sender: latestEmail.sender,
        },
      }];
    } catch (err: any) {
      logger.warn(`[TriggerService] Gmail check failed: ${err.message}`);
      return null;
    }
  }

  // ── Cron: Time-based trigger ──

  private checkCron(trigger: TriggerRegistration): TriggerEvent | null {
    const now = new Date();
    const lastFire = trigger.lastFireTime || 0;
    const settings = trigger.settings;
    const freq = settings.frequency || 'every_5_minutes';

    const minute = now.getMinutes();
    const hour = now.getHours();
    const dayOfWeek = now.getDay();
    const timestamp = now.getTime();

    // Prevent multiple fires in the same minute
    if (timestamp - lastFire < 60000) return null;

    let shouldFire = false;

    switch (freq) {
      case 'every_minute':
        shouldFire = true;
        break;
      case 'every_5_minutes':
        shouldFire = minute % 5 === 0;
        break;
      case 'every_15_minutes':
        shouldFire = minute % 15 === 0;
        break;
      case 'every_30_minutes':
        shouldFire = minute % 30 === 0;
        break;
      case 'every_hour':
        shouldFire = minute === (settings.specificMinute || 0);
        break;
      case 'daily':
        shouldFire = hour === (settings.specificHour || 0) && minute === (settings.specificMinute || 0);
        break;
      case 'weekly':
        shouldFire = dayOfWeek === Number(settings.dayOfWeek || 1) && 
                     hour === (settings.specificHour || 0) && 
                     minute === (settings.specificMinute || 0);
        break;
    }

    if (shouldFire) {
      return {
        nodeId: trigger.nodeId,
        type: trigger.type,
        data: { text: '', timestamp: now.toISOString() },
      };
    }
    return null;
  }

  // ── Webhook: Check event queue ──

  private checkWebhook(trigger: TriggerRegistration): TriggerEvent | null {
    const endpointId = trigger.settings.endpointId || trigger.nodeId;
    const queue = this.webhookQueue.get(endpointId);
    if (!queue || queue.length === 0) return null;

    // Drain the queue (take the first event)
    const event = queue.shift()!;
    return {
      nodeId: trigger.nodeId,
      type: trigger.type,
      data: {
        text: JSON.stringify(event.payload, null, 2),
        payload: event.payload,
        receivedAt: event.receivedAt,
      },
    };
  }

  private extractWhatsAppFiles(msg: any): any[] {
    const extractedFiles: any[] = [];
    if (msg.mediaFile && typeof msg.mediaFile === 'string' && fs.existsSync(msg.mediaFile)) {
      try {
        const fileName = path.basename(msg.mediaFile);
        const ext = path.extname(fileName).toLowerCase();
        
        const mimeType = ext === '.ogg' ? 'audio/ogg' :
                        ext === '.mp3' ? 'audio/mpeg' :
                        ext === '.wav' ? 'audio/wav' :
                        ext === '.m4a' ? 'audio/mp4' :
                        ext === '.mp4' ? 'video/mp4' :
                        ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' :
                        ext === '.png' ? 'image/png' :
                        'application/octet-stream';

        const audioDir = path.join(process.cwd(), 'temp', 'audio');
        if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });
        
        const destPath = path.join(audioDir, fileName);
        if (!fs.existsSync(destPath)) {
          fs.copyFileSync(msg.mediaFile, destPath);
        }

        const fileStats = fs.statSync(destPath);
        const fileBuffer = fs.readFileSync(destPath);

        extractedFiles.push({
          name: fileName,
          type: mimeType,
          base64: fileBuffer.toString('base64'),
          size: fileStats.size,
          filePath: destPath,
          url: `/api/static/audio/${fileName}`
        });

        logger.info(`[TriggerService] WhatsApp extracted file: ${fileName}`);
      } catch (fileErr: any) {
        logger.error(`[TriggerService] Failed to process media file: ${fileErr.message}`);
      }
    }
    return extractedFiles;
  }
}

export const triggerService = new TriggerService();
