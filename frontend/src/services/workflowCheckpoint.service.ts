/**
 * Workflow Checkpoint Service
 * Handles saving and restoring workflow execution states
 */

import { Node, Edge } from 'reactflow';
import { WorkflowNodeData, MediaFile } from '@/components/workflow/WorkflowNode';

export interface WorkflowCheckpoint {
  id: string;
  name: string;
  description?: string;
  timestamp: Date;
  nodes: Node<WorkflowNodeData>[];
  edges: Edge[];
  executionState: {
    completedNodes: Set<string>;
    runningNodes: Set<string>;
    failedNodes: Set<string>;
    currentStep: number;
    totalSteps: number;
    startTime: Date;
    lastUpdateTime: Date;
  };
  metadata: {
    version: string;
    workflowId: string;
    userId?: string;
    tags: string[];
    isAutoSave: boolean;
  };
}

export interface CheckpointOptions {
  autoSave: boolean;
  maxCheckpoints: number;
  saveInterval: number; // milliseconds
  includeExecutionState: boolean;
  compression: boolean;
}

export class WorkflowCheckpointService {
  private static instance: WorkflowCheckpointService;
  private checkpoints = new Map<string, WorkflowCheckpoint>();
  private autoSaveTimeout: any = null;
  private options: CheckpointOptions;

  constructor(options?: Partial<CheckpointOptions>) {
    this.options = {
      autoSave: true,
      maxCheckpoints: 5, // Reduced from 10 to 5
      saveInterval: 120000, // Increased from 30 seconds to 120 seconds (2 minutes)
      includeExecutionState: false, // Disabled by default - only for manual saves
      compression: true,
      ...options,
    };
  }

  static getInstance(options?: Partial<CheckpointOptions>): WorkflowCheckpointService {
    if (!WorkflowCheckpointService.instance) {
      WorkflowCheckpointService.instance = new WorkflowCheckpointService(options);
    }
    return WorkflowCheckpointService.instance;
  }

  async createCheckpoint(
    name: string,
    nodes: Node<WorkflowNodeData>[],
    edges: Edge[],
    executionState?: {
      completedNodes: Set<string>;
      runningNodes: Set<string>;
      failedNodes: Set<string>;
      currentStep: number;
      totalSteps: number;
      startTime: Date;
      lastUpdateTime: Date;
    },
    metadata?: {
      description?: string;
      tags?: string[];
      isAutoSave?: boolean;
    }
  ): Promise<WorkflowCheckpoint> {
    const checkpoint: WorkflowCheckpoint = {
      id: this.generateCheckpointId(),
      name,
      description: metadata?.description,
      timestamp: new Date(),
      nodes: this.sanitizeNodes(nodes),
      edges: this.sanitizeEdges(edges),
      executionState: executionState || {
        completedNodes: new Set(),
        runningNodes: new Set(),
        failedNodes: new Set(),
        currentStep: 0,
        totalSteps: 0,
        startTime: new Date(),
        lastUpdateTime: new Date(),
      },
      metadata: {
        version: '1.0.0',
        workflowId: this.generateWorkflowId(),
        userId: this.getCurrentUserId(),
        tags: metadata?.tags || [],
        isAutoSave: metadata?.isAutoSave || false,
      },
    };

    // Store checkpoint
    this.checkpoints.set(checkpoint.id, checkpoint);

    // Persist to localStorage
    await this.persistCheckpoint(checkpoint);

    // Cleanup old checkpoints
    await this.cleanupOldCheckpoints();

    return checkpoint;
  }

  async getCheckpoint(checkpointId: string): Promise<WorkflowCheckpoint | null | undefined> {
    // Try memory first
    let checkpoint = this.checkpoints.get(checkpointId);

    if (!checkpoint) {
      // Try localStorage
      const found = await this.loadCheckpointFromStorage(checkpointId);
      if (found) {
        checkpoint = found;
        this.checkpoints.set(checkpointId, checkpoint);
      }
    }

    return checkpoint;
  }

  async getAllCheckpoints(): Promise<WorkflowCheckpoint[]> {
    // Load all checkpoints from localStorage if not in memory
    if (this.checkpoints.size === 0) {
      await this.loadAllCheckpointsFromStorage();
    }

    return Array.from(this.checkpoints.values()).sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
    );
  }

  async deleteCheckpoint(checkpointId: string): Promise<boolean> {
    const deleted = this.checkpoints.delete(checkpointId);

    if (deleted) {
      // Remove from localStorage
      const stored = localStorage.getItem('workflow-checkpoints');
      if (stored) {
        const checkpoints = JSON.parse(stored);
        const filtered = checkpoints.filter((c: any) => c.id !== checkpointId);
        localStorage.setItem('workflow-checkpoints', JSON.stringify(filtered));
      }
    }

    return deleted;
  }

  async restoreCheckpoint(checkpointId: string): Promise<{
    nodes: Node<WorkflowNodeData>[];
    edges: Edge[];
    executionState: WorkflowCheckpoint['executionState'];
  } | null> {
    const checkpoint = await this.getCheckpoint(checkpointId);
    if (!checkpoint) return null;

    return {
      nodes: checkpoint.nodes,
      edges: checkpoint.edges,
      executionState: checkpoint.executionState,
    };
  }

  async updateExecutionState(
    checkpointId: string,
    executionState: Partial<WorkflowCheckpoint['executionState']>
  ): Promise<boolean> {
    const checkpoint = await this.getCheckpoint(checkpointId);
    if (!checkpoint) return false;

    checkpoint.executionState = {
      ...checkpoint.executionState,
      ...executionState,
      lastUpdateTime: new Date(),
    };

    // Update in memory
    this.checkpoints.set(checkpointId, checkpoint);

    // Persist changes
    await this.persistCheckpoint(checkpoint);

    return true;
  }

  startAutoSave(
    _workflowId: string,
    getCurrentState: () => { nodes: Node<WorkflowNodeData>[]; edges: Edge[] },
    _getExecutionState: () => WorkflowCheckpoint['executionState']
  ): void {
    if (this.autoSaveTimeout) {
      clearInterval(this.autoSaveTimeout);
    }

    this.autoSaveTimeout = setInterval(async () => {
      try {
        const state = getCurrentState();
        // Don't include execution state for auto-saves to reduce storage
        // Execution state is only saved on manual checkpoints

        await this.createCheckpoint(
          `Auto-save ${new Date().toLocaleTimeString()}`,
          state.nodes,
          state.edges,
          undefined, // No execution state for auto-saves
          {
            isAutoSave: true,
            tags: ['auto-save'],
          }
        );
      } catch (error) {
        console.error('Auto-save failed:', error);
      }
    }, this.options.saveInterval);
  }

  stopAutoSave(): void {
    if (this.autoSaveTimeout) {
      clearInterval(this.autoSaveTimeout);
      this.autoSaveTimeout = null;
    }
  }

  async exportCheckpoint(checkpointId: string): Promise<string> {
    const checkpoint = await this.getCheckpoint(checkpointId);
    if (!checkpoint) throw new Error('Checkpoint not found');

    const exportData = {
      ...checkpoint,
      // Convert Sets to Arrays for JSON serialization
      executionState: {
        ...checkpoint.executionState,
        completedNodes: Array.from(checkpoint.executionState.completedNodes),
        runningNodes: Array.from(checkpoint.executionState.runningNodes),
        failedNodes: Array.from(checkpoint.executionState.failedNodes),
      },
    };

    return JSON.stringify(exportData, null, 2);
  }

  async importCheckpoint(checkpointData: string): Promise<WorkflowCheckpoint> {
    const data = JSON.parse(checkpointData);

    // Convert Arrays back to Sets
    data.executionState.completedNodes = new Set(data.executionState.completedNodes);
    data.executionState.runningNodes = new Set(data.executionState.runningNodes);
    data.executionState.failedNodes = new Set(data.executionState.failedNodes);

    // Generate new ID to avoid conflicts
    data.id = this.generateCheckpointId();
    data.timestamp = new Date();

    const checkpoint = data as WorkflowCheckpoint;
    this.checkpoints.set(checkpoint.id, checkpoint);
    await this.persistCheckpoint(checkpoint);

    return checkpoint;
  }

  private sanitizeNodes(nodes: Node<WorkflowNodeData>[]): Node<WorkflowNodeData>[] {
    // Save minimal node data to reduce storage
    return nodes.map(node => ({
      id: node.id,
      type: node.type,
      position: node.position,
      data: {
        label: node.data.label,
        type: node.data.type,
        task: node.data.task,
        modelId: node.data.modelId,
        provider: node.data.provider,
        // Only save essential input/output (remove large files)
        input: node.data.input ? {
          text: node.data.input.text || '',
          files: node.data.input.files?.map((f: MediaFile) => ({
            id: f.id,
            name: f.name,
            type: f.type,
            url: f.url,
            size: f.size,
            mimeType: f.mimeType,
          })) || [],
        } : undefined,
        // Only save output text/data, not large files
        output: node.data.output ? {
          text: node.data.output.text,
          data: node.data.output.data,
          format: node.data.output.format,
        } : undefined,
        settings: node.data.settings || {},
      },
    }));
  }

  private sanitizeEdges(edges: Edge[]): Edge[] {
    return edges.map(edge => ({
      ...edge,
      // Ensure edge data is serializable
      data: edge.data || {},
    }));
  }

  private async persistCheckpoint(checkpoint: WorkflowCheckpoint): Promise<void> {
    try {
      const stored = localStorage.getItem('workflow-checkpoints');
      const checkpoints = stored ? JSON.parse(stored) : [];

      // Convert Sets to Arrays for JSON serialization
      const serializableCheckpoint = {
        ...checkpoint,
        executionState: checkpoint.executionState ? {
          ...checkpoint.executionState,
          completedNodes: Array.from(checkpoint.executionState.completedNodes),
          runningNodes: Array.from(checkpoint.executionState.runningNodes),
          failedNodes: Array.from(checkpoint.executionState.failedNodes),
        } : undefined,
      };

      // Compress checkpoint data if enabled
      let dataToStore = serializableCheckpoint;
      if (this.options.compression) {
        // Remove whitespace and minimize JSON
        const compressed = JSON.stringify(serializableCheckpoint);
        // For better compression, we could use a compression library
        // But for now, just minimize whitespace
        dataToStore = JSON.parse(compressed);
      }

      // Update or add checkpoint
      const existingIndex = checkpoints.findIndex((c: any) => c.id === checkpoint.id);
      if (existingIndex >= 0) {
        checkpoints[existingIndex] = dataToStore;
      } else {
        checkpoints.push(dataToStore);
      }

      // Use compact JSON stringify (no spacing)
      localStorage.setItem('workflow-checkpoints', JSON.stringify(checkpoints));
    } catch (error) {
      console.error('Failed to persist checkpoint:', error);
      // If storage is full, try to cleanup old checkpoints
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        await this.forceCleanup();
        // Retry once after cleanup
        try {
          const stored = localStorage.getItem('workflow-checkpoints');
          const checkpoints = stored ? JSON.parse(stored) : [];
          const serializableCheckpoint = {
            ...checkpoint,
            executionState: checkpoint.executionState ? {
              ...checkpoint.executionState,
              completedNodes: Array.from(checkpoint.executionState.completedNodes),
              runningNodes: Array.from(checkpoint.executionState.runningNodes),
              failedNodes: Array.from(checkpoint.executionState.failedNodes),
            } : undefined,
          };
          checkpoints.push(serializableCheckpoint);
          // Keep only last 3 checkpoints if storage is still full
          const limited = checkpoints.slice(-3);
          localStorage.setItem('workflow-checkpoints', JSON.stringify(limited));
        } catch (retryError) {
          console.error('Failed to persist checkpoint after cleanup:', retryError);
        }
      }
    }
  }

  private async loadCheckpointFromStorage(checkpointId: string): Promise<WorkflowCheckpoint | null> {
    try {
      const stored = localStorage.getItem('workflow-checkpoints');
      if (!stored) return null;

      const checkpoints = JSON.parse(stored);
      const checkpointData = checkpoints.find((c: any) => c.id === checkpointId);

      if (!checkpointData) return null;

      // Convert Arrays back to Sets
      checkpointData.executionState.completedNodes = new Set(checkpointData.executionState.completedNodes);
      checkpointData.executionState.runningNodes = new Set(checkpointData.executionState.runningNodes);
      checkpointData.executionState.failedNodes = new Set(checkpointData.executionState.failedNodes);

      return checkpointData as WorkflowCheckpoint;
    } catch (error) {
      console.error('Failed to load checkpoint from storage:', error);
      return null;
    }
  }

  private async loadAllCheckpointsFromStorage(): Promise<void> {
    try {
      const stored = localStorage.getItem('workflow-checkpoints');
      if (!stored) return;

      const checkpoints = JSON.parse(stored);

      for (const checkpointData of checkpoints) {
        // Convert Arrays back to Sets
        checkpointData.executionState.completedNodes = new Set(checkpointData.executionState.completedNodes);
        checkpointData.executionState.runningNodes = new Set(checkpointData.executionState.runningNodes);
        checkpointData.executionState.failedNodes = new Set(checkpointData.executionState.failedNodes);

        this.checkpoints.set(checkpointData.id, checkpointData as WorkflowCheckpoint);
      }
    } catch (error) {
      console.error('Failed to load checkpoints from storage:', error);
    }
  }

  private async cleanupOldCheckpoints(): Promise<void> {
    // Clean up in-memory checkpoints
    const allCheckpoints = Array.from(this.checkpoints.values())
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    if (allCheckpoints.length > this.options.maxCheckpoints) {
      const toDelete = allCheckpoints.slice(this.options.maxCheckpoints);

      for (const checkpoint of toDelete) {
        await this.deleteCheckpoint(checkpoint.id);
      }
    }

    // Also cleanup localStorage directly
    try {
      const stored = localStorage.getItem('workflow-checkpoints');
      if (stored) {
        const checkpoints = JSON.parse(stored);
        if (checkpoints.length > this.options.maxCheckpoints) {
          // Sort by timestamp and keep only latest
          const sorted = checkpoints.sort((a: any, b: any) => {
            const timeA = new Date(a.timestamp).getTime();
            const timeB = new Date(b.timestamp).getTime();
            return timeB - timeA;
          });
          const limited = sorted.slice(0, this.options.maxCheckpoints);
          localStorage.setItem('workflow-checkpoints', JSON.stringify(limited));
        }
      }
    } catch (error) {
      console.error('Failed to cleanup checkpoints from storage:', error);
    }
  }

  private async forceCleanup(): Promise<void> {
    // Force cleanup - keep only the latest 2 checkpoints
    try {
      const stored = localStorage.getItem('workflow-checkpoints');
      if (stored) {
        const checkpoints = JSON.parse(stored);
        const sorted = checkpoints.sort((a: any, b: any) => {
          const timeA = new Date(a.timestamp).getTime();
          const timeB = new Date(b.timestamp).getTime();
          return timeB - timeA;
        });
        const limited = sorted.slice(0, 2);
        localStorage.setItem('workflow-checkpoints', JSON.stringify(limited));

        // Also update in-memory
        this.checkpoints.clear();
        for (const checkpointData of limited) {
          // Convert Arrays back to Sets if executionState exists
          if (checkpointData.executionState) {
            checkpointData.executionState.completedNodes = new Set(checkpointData.executionState.completedNodes || []);
            checkpointData.executionState.runningNodes = new Set(checkpointData.executionState.runningNodes || []);
            checkpointData.executionState.failedNodes = new Set(checkpointData.executionState.failedNodes || []);
          }
          this.checkpoints.set(checkpointData.id, checkpointData as WorkflowCheckpoint);
        }
      }
    } catch (error) {
      console.error('Failed to force cleanup checkpoints:', error);
    }
  }

  private generateCheckpointId(): string {
    return 'checkpoint_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
  }

  private generateWorkflowId(): string {
    return 'workflow_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
  }

  private getCurrentUserId(): string | undefined {
    // This would integrate with your auth system
    const user = localStorage.getItem('olai_user');
    return user ? JSON.parse(user).id : undefined;
  }
}

export default WorkflowCheckpointService;
