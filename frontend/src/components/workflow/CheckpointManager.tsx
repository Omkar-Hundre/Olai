/**
 * Checkpoint Manager Component
 * UI for managing workflow checkpoints and resuming execution
 */

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Save,
  Play,
  Trash2,
  Download,
  Upload,
  Clock,
  CheckCircle,
  AlertCircle,
  Loader2,
  Tag,
  FileText
} from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { WorkflowCheckpointService, WorkflowCheckpoint } from '@/services/workflowCheckpoint.service';
import { Node, Edge } from 'reactflow';
import { WorkflowNodeData } from './WorkflowNode';

interface CheckpointManagerProps {
  nodes: Node<WorkflowNodeData>[];
  edges: Edge[];
  executionState?: {
    completedNodes: Set<string>;
    runningNodes: Set<string>;
    failedNodes: Set<string>;
    currentStep: number;
    totalSteps: number;
    startTime: Date;
    lastUpdateTime: Date;
  };
  onRestoreCheckpoint?: (checkpoint: {
    nodes: Node<WorkflowNodeData>[];
    edges: Edge[];
    executionState: WorkflowCheckpoint['executionState'];
  }) => void;
  onSaveCheckpoint?: (checkpoint: WorkflowCheckpoint) => void;
  className?: string;
  showAutoSave?: boolean;
}

export const CheckpointManager = ({
  nodes,
  edges,
  executionState,
  onRestoreCheckpoint,
  onSaveCheckpoint,
  className = '',
  showAutoSave = true,
}: CheckpointManagerProps) => {
  const { theme } = useThemeStore();
  const [checkpoints, setCheckpoints] = useState<WorkflowCheckpoint[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [newCheckpointName, setNewCheckpointName] = useState('');
  const [newCheckpointDescription, setNewCheckpointDescription] = useState('');
  const [newCheckpointTags, setNewCheckpointTags] = useState('');
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<string | null>(null);
  const [importData, setImportData] = useState('');
  const [isAutoSaveEnabled, setIsAutoSaveEnabled] = useState(false);

  const checkpointService = WorkflowCheckpointService.getInstance();

  // Load checkpoints on mount
  useEffect(() => {
    loadCheckpoints();
  }, []);

  // Setup auto-save
  useEffect(() => {
    if (showAutoSave && isAutoSaveEnabled) {
      checkpointService.startAutoSave(
        'current-workflow',
        () => ({ nodes, edges }),
        () => executionState || {
          completedNodes: new Set(),
          runningNodes: new Set(),
          failedNodes: new Set(),
          currentStep: 0,
          totalSteps: 0,
          startTime: new Date(),
          lastUpdateTime: new Date(),
        }
      );
    } else {
      checkpointService.stopAutoSave();
    }

    return () => {
      checkpointService.stopAutoSave();
    };
  }, [isAutoSaveEnabled, nodes, edges, executionState, showAutoSave]);

  const loadCheckpoints = useCallback(async () => {
    setIsLoading(true);
    try {
      const loadedCheckpoints = await checkpointService.getAllCheckpoints();
      setCheckpoints(loadedCheckpoints);
    } catch (error) {
      console.error('Failed to load checkpoints:', error);
    } finally {
      setIsLoading(false);
    }
  }, [checkpointService]);

  const createCheckpoint = useCallback(async () => {
    if (!newCheckpointName.trim()) return;

    try {
      const checkpoint = await checkpointService.createCheckpoint(
        newCheckpointName,
        nodes,
        edges,
        executionState,
        {
          description: newCheckpointDescription,
          tags: newCheckpointTags.split(',').map(t => t.trim()).filter(Boolean),
        }
      );

      setCheckpoints(prev => [checkpoint, ...prev]);
      setShowCreateDialog(false);
      setNewCheckpointName('');
      setNewCheckpointDescription('');
      setNewCheckpointTags('');

      onSaveCheckpoint?.(checkpoint);
    } catch (error) {
      console.error('Failed to create checkpoint:', error);
    }
  }, [newCheckpointName, newCheckpointDescription, newCheckpointTags, nodes, edges, executionState, checkpointService, onSaveCheckpoint]);

  const restoreCheckpoint = useCallback(async (checkpointId: string) => {
    try {
      const restored = await checkpointService.restoreCheckpoint(checkpointId);
      if (restored) {
        onRestoreCheckpoint?.(restored);
        setSelectedCheckpoint(null);
      }
    } catch (error) {
      console.error('Failed to restore checkpoint:', error);
    }
  }, [checkpointService, onRestoreCheckpoint]);

  const deleteCheckpoint = useCallback(async (checkpointId: string) => {
    try {
      await checkpointService.deleteCheckpoint(checkpointId);
      setCheckpoints(prev => prev.filter(c => c.id !== checkpointId));
    } catch (error) {
      console.error('Failed to delete checkpoint:', error);
    }
  }, [checkpointService]);

  const exportCheckpoint = useCallback(async (checkpointId: string) => {
    try {
      const data = await checkpointService.exportCheckpoint(checkpointId);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `checkpoint-${checkpointId}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export checkpoint:', error);
    }
  }, [checkpointService]);

  const importCheckpoint = useCallback(async () => {
    if (!importData.trim()) return;

    try {
      const checkpoint = await checkpointService.importCheckpoint(importData);
      setCheckpoints(prev => [checkpoint, ...prev]);
      setShowImportDialog(false);
      setImportData('');
    } catch (error) {
      console.error('Failed to import checkpoint:', error);
    }
  }, [importData, checkpointService]);

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(date));
  };

  const getExecutionStatus = (checkpoint: WorkflowCheckpoint) => {
    const { completedNodes, runningNodes, failedNodes, currentStep, totalSteps } = checkpoint.executionState;

    if (runningNodes.size > 0) {
      return { status: 'running', label: 'Running', color: 'text-blue-500' };
    }

    if (failedNodes.size > 0) {
      return { status: 'error', label: 'Failed', color: 'text-red-500' };
    }

    if (completedNodes.size === totalSteps && totalSteps > 0) {
      return { status: 'completed', label: 'Completed', color: 'text-green-500' };
    }

    if (currentStep > 0) {
      return { status: 'partial', label: `${currentStep}/${totalSteps}`, color: 'text-yellow-500' };
    }

    return { status: 'idle', label: 'Not Started', color: 'text-gray-500' };
  };

  return (
    <div className={`${className} space-y-4`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className={`text-lg font-semibold ${theme === 'light' ? 'text-gray-900' : 'text-white'
          }`}>
          Workflow Checkpoints
        </h3>

        <div className="flex items-center gap-2">
          {showAutoSave && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isAutoSaveEnabled}
                onChange={(e) => setIsAutoSaveEnabled(e.target.checked)}
                className="rounded"
              />
              Auto-save
            </label>
          )}

          <button
            onClick={() => setShowCreateDialog(true)}
            className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 ${theme === 'light'
              ? 'bg-purple-600 text-white hover:bg-purple-700'
              : 'bg-purple-500 text-white hover:bg-purple-600'
              }`}
          >
            <Save className="w-4 h-4" />
            Save Checkpoint
          </button>
        </div>
      </div>

      {/* Checkpoints List */}
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : checkpoints.length === 0 ? (
          <div className={`text-center py-8 ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'
            }`}>
            <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>No checkpoints saved yet</p>
            <p className="text-sm">Save your workflow state to resume later</p>
          </div>
        ) : (
          checkpoints.map((checkpoint) => {
            const executionStatus = getExecutionStatus(checkpoint);
            const isSelected = selectedCheckpoint === checkpoint.id;

            return (
              <motion.div
                key={checkpoint.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${isSelected
                  ? theme === 'light'
                    ? 'bg-purple-50 border-purple-200'
                    : 'bg-purple-900/20 border-purple-800'
                  : theme === 'light'
                    ? 'bg-white border-gray-200 hover:bg-gray-50'
                    : 'bg-gray-800 border-white/10 hover:bg-gray-700'
                  }`}
                onClick={() => setSelectedCheckpoint(isSelected ? null : checkpoint.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className={`font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'
                        }`}>
                        {checkpoint.name}
                      </h4>
                      {checkpoint.metadata?.isAutoSave && (
                        <span className={`text-xs px-2 py-1 rounded ${theme === 'light' ? 'bg-gray-100 text-gray-600' : 'bg-gray-700 text-gray-300'
                          }`}>
                          Auto-save
                        </span>
                      )}
                    </div>

                    {checkpoint.description && (
                      <p className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                        }`}>
                        {checkpoint.description}
                      </p>
                    )}

                    <div className="flex items-center gap-4 mt-2 text-xs">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(checkpoint.timestamp)}
                      </div>

                      <div className={`flex items-center gap-1 ${executionStatus.color}`}>
                        {executionStatus.status === 'running' && <Loader2 className="w-3 h-3 animate-spin" />}
                        {executionStatus.status === 'completed' && <CheckCircle className="w-3 h-3" />}
                        {executionStatus.status === 'error' && <AlertCircle className="w-3 h-3" />}
                        {executionStatus.label}
                      </div>

                      <div className="flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                        {checkpoint.nodes.length} nodes
                      </div>
                    </div>

                    {checkpoint.metadata.tags.length > 0 && (
                      <div className="flex items-center gap-1 mt-2">
                        <Tag className="w-3 h-3" />
                        {checkpoint.metadata.tags.map((tag, index) => (
                          <span
                            key={index}
                            className={`text-xs px-1 py-0.5 rounded ${theme === 'light' ? 'bg-gray-100 text-gray-600' : 'bg-gray-700 text-gray-300'
                              }`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 ml-4">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        restoreCheckpoint(checkpoint.id);
                      }}
                      className={`p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                        }`}
                      title="Restore checkpoint"
                    >
                      <Play className="w-4 h-4" />
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        exportCheckpoint(checkpoint.id);
                      }}
                      className={`p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                        }`}
                      title="Export checkpoint"
                    >
                      <Download className="w-4 h-4" />
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteCheckpoint(checkpoint.id);
                      }}
                      className={`p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 ${theme === 'light' ? 'text-red-600' : 'text-red-400'
                        }`}
                      title="Delete checkpoint"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Create Checkpoint Dialog */}
      <AnimatePresence>
        {showCreateDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
            onClick={() => setShowCreateDialog(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className={`p-6 rounded-lg w-full max-w-md ${theme === 'light' ? 'bg-white' : 'bg-gray-800'
                }`}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className={`text-lg font-semibold mb-4 ${theme === 'light' ? 'text-gray-900' : 'text-white'
                }`}>
                Save Checkpoint
              </h3>

              <div className="space-y-4">
                <div>
                  <label className={`block text-sm font-medium mb-1 ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                    }`}>
                    Name *
                  </label>
                  <input
                    type="text"
                    value={newCheckpointName}
                    onChange={(e) => setNewCheckpointName(e.target.value)}
                    className={`w-full px-3 py-2 rounded border ${theme === 'light' ? 'bg-white border-gray-300' : 'bg-gray-700 border-white/20'
                      }`}
                    placeholder="Enter checkpoint name"
                  />
                </div>

                <div>
                  <label className={`block text-sm font-medium mb-1 ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                    }`}>
                    Description
                  </label>
                  <textarea
                    value={newCheckpointDescription}
                    onChange={(e) => setNewCheckpointDescription(e.target.value)}
                    className={`w-full px-3 py-2 rounded border ${theme === 'light' ? 'bg-white border-gray-300' : 'bg-gray-700 border-white/20'
                      }`}
                    placeholder="Optional description"
                    rows={3}
                  />
                </div>

                <div>
                  <label className={`block text-sm font-medium mb-1 ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                    }`}>
                    Tags
                  </label>
                  <input
                    type="text"
                    value={newCheckpointTags}
                    onChange={(e) => setNewCheckpointTags(e.target.value)}
                    className={`w-full px-3 py-2 rounded border ${theme === 'light' ? 'bg-white border-gray-300' : 'bg-gray-700 border-white/20'
                      }`}
                    placeholder="tag1, tag2, tag3"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-6">
                <button
                  onClick={() => setShowCreateDialog(false)}
                  className={`px-4 py-2 rounded text-sm ${theme === 'light' ? 'text-gray-600 hover:bg-gray-100' : 'text-gray-400 hover:bg-gray-700'
                    }`}
                >
                  Cancel
                </button>
                <button
                  onClick={createCheckpoint}
                  disabled={!newCheckpointName.trim()}
                  className={`px-4 py-2 rounded text-sm font-medium ${newCheckpointName.trim()
                    ? theme === 'light'
                      ? 'bg-purple-600 text-white hover:bg-purple-700'
                      : 'bg-purple-500 text-white hover:bg-purple-600'
                    : theme === 'light'
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-gray-600 text-gray-400 cursor-not-allowed'
                    }`}
                >
                  Save
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Import Dialog */}
      <AnimatePresence>
        {showImportDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
            onClick={() => setShowImportDialog(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className={`p-6 rounded-lg w-full max-w-md ${theme === 'light' ? 'bg-white' : 'bg-gray-800'
                }`}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className={`text-lg font-semibold mb-4 ${theme === 'light' ? 'text-gray-900' : 'text-white'
                }`}>
                Import Checkpoint
              </h3>

              <div className="space-y-4">
                <div>
                  <label className={`block text-sm font-medium mb-1 ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                    }`}>
                    Checkpoint Data
                  </label>
                  <textarea
                    value={importData}
                    onChange={(e) => setImportData(e.target.value)}
                    className={`w-full px-3 py-2 rounded border font-mono text-xs ${theme === 'light' ? 'bg-white border-gray-300' : 'bg-gray-700 border-white/20'
                      }`}
                    placeholder="Paste checkpoint JSON data here"
                    rows={8}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-6">
                <button
                  onClick={() => setShowImportDialog(false)}
                  className={`px-4 py-2 rounded text-sm ${theme === 'light' ? 'text-gray-600 hover:bg-gray-100' : 'text-gray-400 hover:bg-gray-700'
                    }`}
                >
                  Cancel
                </button>
                <button
                  onClick={importCheckpoint}
                  disabled={!importData.trim()}
                  className={`px-4 py-2 rounded text-sm font-medium ${importData.trim()
                    ? theme === 'light'
                      ? 'bg-purple-600 text-white hover:bg-purple-700'
                      : 'bg-purple-500 text-white hover:bg-purple-600'
                    : theme === 'light'
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-gray-600 text-gray-400 cursor-not-allowed'
                    }`}
                >
                  Import
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Import Button */}
      <div className="flex justify-center">
        <button
          onClick={() => setShowImportDialog(true)}
          className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 ${theme === 'light'
            ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
        >
          <Upload className="w-4 h-4" />
          Import Checkpoint
        </button>
      </div>
    </div>
  );
};

export default CheckpointManager;
