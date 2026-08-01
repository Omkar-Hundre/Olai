import { useState, useCallback, useRef, useEffect } from 'react';
import ReactFlow, {
  Node,
  Controls,
  Background,
  BackgroundVariant,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Panel,
  ReactFlowInstance,
} from 'reactflow';
import 'reactflow/dist/style.css';
import '@/styles/workflow.css';
import '@/styles/simple-mode.css';
import {
  Play,
  Trash2,
  Square,
  Radio,
  LayoutGrid,
  Monitor,
  Download,
  Loader2,
} from 'lucide-react';

import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';
import { useActivityStore } from '@/store/activityStore';
import { Navbar } from '@/components/dashboard/Navbar';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { StatusBar } from '@/components/dashboard/StatusBar';
import WorkflowNode, { WorkflowNodeData } from '@/components/workflow/WorkflowNode';
import { EnhancedNodeConfigPanel } from '@/components/workflow/EnhancedNodeConfigPanel';
import { NodePalette } from '@/components/workflow/NodePalette';
import { NODE_REGISTRY } from '@/config/nodeRegistry';
import { NODE_EXECUTORS } from '@/config/nodeExecutors';
import { api } from '@/lib/axios';
import { API_CONFIG } from '@/config/api';
import { WorkflowPromptBar } from '@/components/workflow/WorkflowPromptBar';
import { SimpleWorkflowView } from '@/components/workflow/SimpleWorkflowView';
import { useDynamicNodes } from '@/hooks/useDynamicNodes';
import { registerDynamicNode } from '@/config/nodeRegistry';
import { registerDynamicExecutor } from '@/config/nodeExecutors';

const nodeTypes = {
  workflowNode: WorkflowNode,
};

export const Playground = () => {
  const { user } = useAuthStore();
  const { theme } = useThemeStore();
  const { addActivity } = useActivityStore();

  const systemStatus = {
    status: 'online',
    version: '1.0.0',
    autoUpdate: true,
  };

  // Canvas State
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isPollingPaused, setIsPollingPaused] = useState(false);
  const [reactFlowInstance, setReactFlowInstance] = useState<ReactFlowInstance | null>(null);
  const [viewMode, setViewMode] = useState<'simple' | 'advanced'>('advanced');
  const [isDownloading, setIsDownloading] = useState(false);

  // Dynamic nodes hook
  const { refresh: refreshDynamicNodes } = useDynamicNodes();

  const shouldStopRef = useRef(false);
  const isInitializingRef = useRef(true);

  // Derive the active node so it constantly updates alongside the primary nodes state array
  const activeNode = nodes.find(n => n.id === selectedNodeId) || null;

  // ─── Auto-Save & Restore (Backend + LocalStorage Fallback) ────────────────

  const STORAGE_KEY = 'olai_playground_state';

  useEffect(() => {
    // 1. First try to load from backend
    api.get('/api/workflow/load')
      .then((res) => {
        if (res.data?.success && res.data?.data) {
          const parsed = res.data.data;
          if (parsed.nodes && parsed.edges) {
            setNodes(parsed.nodes);
            setEdges(parsed.edges);
            setIsStreaming(!!parsed.isStreaming);
            return; // Success, don't fall back
          }
        }
        throw new Error('No valid state from backend');
      })
      .catch((err) => {
        console.warn('Failed to load state from backend, attempting localStorage fallback:', err);
        // 2. Fallback to local storage
        const savedState = localStorage.getItem(STORAGE_KEY);
        if (savedState) {
          try {
            const parsed = JSON.parse(savedState);
            if (parsed.nodes && parsed.edges) {
              setNodes(parsed.nodes);
              setEdges(parsed.edges);
            }
          } catch (e) {
            console.error('Failed to parse saved playground state from local storage', e);
          }
        }
      })
      .finally(() => {
        // Allow auto-save to start running after initial load completes
        setTimeout(() => {
          isInitializingRef.current = false;
        }, 500);
      });
  }, [setNodes, setEdges]);

  useEffect(() => {
    // Auto-save whenever nodes or edges change
    if (isInitializingRef.current) return;

    // Create a lean copy of nodes (don't save running status, keep outputs)
    // Also strip non-serializable File objects and stale blob URLs from media
    const sanitizeFiles = (files?: any[]) => {
      if (!files || !Array.isArray(files)) return files;
      return files.map(f => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { file, File: _File, ...rest } = f;
        // Replace blob URLs with empty string (they won't survive a reload anyway)
        if (rest.url?.startsWith('blob:') && rest.serverUrl) {
          rest.url = rest.serverUrl;
        }
        return rest;
      });
    };

    const saveableNodes = nodes.map(n => ({
      ...n,
      data: {
        ...n.data,
        status: n.data.status === 'running' ? 'idle' : n.data.status, // reset running status on save
        input: n.data.input ? {
          ...n.data.input,
          files: sanitizeFiles(n.data.input.files),
        } : n.data.input,
        output: n.data.output ? {
          ...n.data.output,
          files: sanitizeFiles(n.data.output.files),
        } : n.data.output,
        settings: n.data.settings ? {
          ...n.data.settings,
          attachedFiles: sanitizeFiles(n.data.settings.attachedFiles),
          inputFiles: sanitizeFiles(n.data.settings.inputFiles),
        } : n.data.settings,
      }
    }));

    const stateObj = { nodes: saveableNodes, edges, isStreaming };

    // 1. Save to local storage for immediate fallback
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateObj));

    // 2. Debounced save to backend (prevent overwhelming the server during drags/typing)
    const timeoutId = setTimeout(() => {
      api.post('/api/workflow/save', stateObj)
        .catch(err => console.error('Failed to sync playground state to backend:', err));
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [nodes, edges]);

  // ─── Sync Workflow State to Backend Polling ────────────────────────────────
  useEffect(() => {
    if (isRunning) {
      api.post('/api/triggers/pause').catch(e => console.warn('Failed to pause polling:', e));
    } else {
      api.post('/api/triggers/resume').catch(e => console.warn('Failed to resume polling:', e));
    }
  }, [isRunning]);

  // ─── Callbacks ─────────────────────────────────────────────────────────────

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges]
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      if (!reactFlowInstance) return;

      const type = event.dataTransfer.getData('application/reactflow');
      const task = event.dataTransfer.getData('application/task');

      if (!type || !task) return;

      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const nodeDef = NODE_REGISTRY[task];
      if (!nodeDef) return;

      const newNode: Node<WorkflowNodeData> = {
        id: `${task}-${Date.now()}`,
        type: 'workflowNode',
        position,
        data: {
          label: nodeDef.label,
          task: nodeDef.id,
          type: nodeDef.category === 'AI' ? 'api' : 'local',
          status: 'idle',
          settings: {},
          modelId: '',
        },
      };

      setNodes((nds) => nds.concat(newNode));
    },
    [reactFlowInstance, setNodes]
  );

  const updateNodeData = useCallback(
    (nodeId: string, newData: Partial<WorkflowNodeData>) => {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === nodeId) {
            return { ...node, data: { ...node.data, ...newData } };
          }
          return node;
        })
      );
    },
    [setNodes]
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      if (isStreaming) {
        addActivity({
          type: 'activity',
          title: 'Action Blocked',
          description: 'Cannot delete nodes while streaming is active. Please stop the stream first.',
          status: 'error',
        });
        return;
      }
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNodeId === nodeId) setSelectedNodeId(null);

      addActivity({
        type: 'activity',
        title: 'Node Removed',
        description: 'Node and associated connections removed from canvas',
        status: 'info',
      });
    },
    [setNodes, setEdges, selectedNodeId, addActivity]
  );

  const clearCanvas = useCallback(() => {
    if (window.confirm('Clear all nodes and connections?')) {
      setNodes([]);
      setEdges([]);
      setSelectedNodeId(null);
    }
  }, [setNodes, setEdges]);

  const handleWorkflowGenerated = useCallback(async (workflow: { nodes: any[], edges: any[] }, newGeneratedNodes: any[] = []) => {
    if (!workflow || !Array.isArray(workflow.nodes)) return;

    // Refresh dynamic nodes first to ensure executors are registered
    await refreshDynamicNodes();

    // If newGeneratedNodes was passed explicitly, register them specifically too (double-safety)
    if (newGeneratedNodes && Array.isArray(newGeneratedNodes)) {
      newGeneratedNodes.forEach(node => {
        registerDynamicNode(node);
        registerDynamicExecutor(node.id);
      });
    }

    addActivity({
      type: 'activity',
      title: 'AI Architect',
      description: 'Generating workflow nodes and connections...',
      status: 'info',
    });

    const nodeIdMap: Record<string, string> = {};
    const newNodes: Node<WorkflowNodeData>[] = [];

    // 1. Prepare all nodes with unique IDs and initial "idle" state
    for (const aiNode of workflow.nodes) {
      if (!aiNode.task) continue;

      let nodeDef = NODE_REGISTRY[aiNode.task];
      
      // Fallback: If task ID is wrong, try to find node by standard label
      if (!nodeDef) {
        nodeDef = (Object.values(NODE_REGISTRY) as any[]).find(
          n => n.label.toLowerCase() === aiNode.label?.toLowerCase() || 
               n.label.toLowerCase() === aiNode.task?.toLowerCase()
        );
      }

      if (!nodeDef) {
        console.warn(`[AI Architect] Could not find node definition for: ${aiNode.task} (${aiNode.label})`);
        continue;
      }

      const tempId = aiNode.id || aiNode.task;
      const realId = `${nodeDef.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      nodeIdMap[tempId] = realId;

      newNodes.push({
        id: realId,
        type: 'workflowNode',
        position: aiNode.position || { x: Math.random() * 400, y: Math.random() * 400 },
        data: {
          label: nodeDef.label, // Force standard label
          task: nodeDef.id,     // Force standard ID
          type: nodeDef.category === 'AI' ? 'api' : 'local',
          status: 'idle',
          settings: aiNode.settings || {},
          receiveConfig: true, // Enable dynamic input merging by default
          modelId: '',
        },
      });
    }

    // 2. ID Resolution Pass: Replace hallucinated IDs in settings templates
    // AI often guesses IDs like {{arxiv_node.data}} based on the task name.
    // We map these to the real unique IDs we just generated.
    for (const node of newNodes) {
      if (!node.data.settings) continue;

      const settingsStr = JSON.stringify(node.data.settings);
      let updatedStr = settingsStr;

      // Replace each known hallucinated ID with its real counterpart
      for (const [hallucinatedId, realId] of Object.entries(nodeIdMap)) {
        // Use a regex to match the ID inside double braces, e.g. {{arxiv_node.data}}
        const regex = new RegExp(`\\{\\{${hallucinatedId}\\.`, 'g');
        updatedStr = updatedStr.replace(regex, `{{${realId}.`);
      }

      if (updatedStr !== settingsStr) {
        node.data.settings = JSON.parse(updatedStr);
      }
    }

    // 3. Animate adding nodes one by one
    for (let i = 0; i < newNodes.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 300));
      setNodes((nds) => nds.concat(newNodes[i]));
      
      // If we have reactFlowInstance, fit view occasionally
      if (reactFlowInstance) {
          reactFlowInstance.fitView({ duration: 800, padding: 0.2 });
      }
    }

    // 3. Prepare and add edges
     if (workflow.edges && Array.isArray(workflow.edges)) {
      // Count edges per source node to auto-assign sourceHandles for If/Else branches
      const edgesPerSource: Record<string, number> = {};

      const newEdges = workflow.edges
        .map(edge => {
          const mappedSource = nodeIdMap[edge.source] || edge.source;
          const mappedTarget = nodeIdMap[edge.target] || edge.target;

          // Auto-assign sourceHandle for If/Else & Elif nodes
          let sourceHandle = edge.sourceHandle || undefined;
          const sourceNode = newNodes.find(n => n.id === mappedSource);
          if (sourceNode && (sourceNode.data.task === 'logic.if-else' || sourceNode.data.task === 'logic.elif')) {
            if (!sourceHandle) {
              const count = edgesPerSource[mappedSource] || 0;
              sourceHandle = count === 0 ? 'true' : 'false';
              edgesPerSource[mappedSource] = count + 1;
            }
          }

          return {
            id: `e-${edge.source}-${edge.target}-${Date.now()}`,
            source: mappedSource,
            target: mappedTarget,
            sourceHandle,
            animated: true,
          };
        })
        .filter(e => e.source && e.target);

      await new Promise(resolve => setTimeout(resolve, 500));
      setEdges((eds) => [...eds, ...newEdges]);
    }

    addActivity({
      type: 'activity',
      title: 'AI Architect',
      description: 'Workflow generated successfully.',
      status: 'completed',
    });
  }, [setNodes, setEdges, addActivity, reactFlowInstance]);

  // ─── Execution Helpers ─────────────────────────────────────────────────────
  
  /**
   * Recursively searches for {{variable}} patterns in an object and replaces them
   * with values from a data source (e.g., input.data or current loop item).
   */
  const interpolateSettings = (settings: any, data: any): any => {
    if (!settings || !data || typeof data !== 'object') return settings;

    if (Array.isArray(settings)) {
      return settings.map(item => interpolateSettings(item, data));
    }

    if (settings && typeof settings === 'object') {
      const result: any = {};
      for (const [key, value] of Object.entries(settings)) {
        result[key] = interpolateSettings(value, data);
      }
      return result;
    }

    if (typeof settings === 'string') {
      return settings.replace(/\{\{(.+?)\}\}/g, (match: string, expression: string) => {
        const alternatives = expression.split('||').map((s: string) => s.trim());
        
        for (const varPath of alternatives) {
          const dotParts = varPath.split('.');

          // Strategy: try to find the longest matching key in data first.
          // Node IDs contain dots (e.g. "ai.chatgpt-xxx"), so we can't just
          // split on "." and walk. Try progressively longer prefixes.
          let val: any = undefined;
          let resolved = false;

          // Helper to get nested value handling array brackets like 'list[0]'
          const getNestedValue = (obj: any, keyPath: string) => {
            if (!obj || typeof obj !== 'object') return undefined;
            // Handle array indices e.g. "items[0]"
            const arrayMatch = keyPath.match(/^([^\[]+)\[(\d+)\]$/);
            if (arrayMatch) {
              const [_, arrKey, idx] = arrayMatch;
              return obj[arrKey] ? obj[arrKey][parseInt(idx, 10)] : undefined;
            }
            return obj[keyPath];
          };

          for (let prefixLen = dotParts.length; prefixLen >= 1; prefixLen--) {
            const candidateKey = dotParts.slice(0, prefixLen).join('.');
            if (data[candidateKey] !== undefined) {
              val = data[candidateKey];
              // Walk remaining parts
              const remainingParts = dotParts.slice(prefixLen);
              for (const part of remainingParts) {
                if (val && typeof val === 'object') {
                  val = getNestedValue(val, part);
                } else {
                  val = undefined;
                  break;
                }
              }
              resolved = true;
              break;
            }
          }

          // Fallback: walk purely by dot segments (original behavior)
          if (!resolved) {
            val = data;
            for (const part of dotParts) {
              if (val && typeof val === 'object') {
                val = getNestedValue(val, part);
              } else {
                val = undefined;
                break;
              }
            }
          }

          
          if (val !== undefined && val !== null && val !== '') {
            return typeof val === 'object' ? JSON.stringify(val) : String(val);
          }
        }
        
        return match;
      });
    }

    return settings;
  };

  // ─── Execution Engine ──────────────────────────────────────────────────────

  const handleRunNode = useCallback(async (nodeId: string, input: any = {}, settings: any = {}, allResults?: Map<string, any>): Promise<any> => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return null;

    // Use isRunning state to signal backend to pause polling
    setIsRunning(true);

    const task = node.data.task;
    const executor = (NODE_EXECUTORS as any)[task];

    if (!executor) {
      const errorMsg = `No executor found for task: ${task}`;
      updateNodeData(nodeId, { status: 'error', error: errorMsg });
      throw new Error(errorMsg);
    }

    // Persist the input so it's visible in the ConfigPanel
    updateNodeData(nodeId, { status: 'running', error: undefined, input: { ...node.data.input, ...input } });

    try {
      // --- Dynamic Config Override ("Receive Config" Feature) ---
      let effectiveSettings = { ...(node.data.settings || {}) };
      const nodeDef = NODE_REGISTRY[node.data.task];
      
      if (node.data.receiveConfig && input?.data && typeof input.data === 'object' && nodeDef?.settingsSchema) {
        // Create a map of available config keys for this node
        const validKeys = new Set(nodeDef.settingsSchema.map(s => s.key));
        
        // Merge input.data into settings if keys match, but PROTECT core settings
        const protectedKeys = new Set(['action', 'loopType', 'loopPath', 'requiresInput']);
        
        Object.keys(input.data).forEach(key => {
          if (validKeys.has(key) && !protectedKeys.has(key)) {
            effectiveSettings[key] = input.data[key];
          }
        });
        console.log(`[ReceiveConfig] Overrode settings for ${node.data.task}:`, effectiveSettings);
      }
      // -----------------------------------------------------------

      // Interpolate settings using values from data or input
      // Merge top-level input (text, files) with the data object so {{text}} works
      // Also include all previous node results keyed by node ID for cross-node references
      const dataForInterpolation: any = {
        ...input,
        ...(input?.data && typeof input.data === 'object' ? input.data : {})
      };

      // Add all node results to the interpolation context so {{nodeId.data}} resolves
      if (allResults) {
        allResults.forEach((result, resultNodeId) => {
          dataForInterpolation[resultNodeId] = result;
        });
      }

      const interpolatedSettings = interpolateSettings(effectiveSettings, dataForInterpolation);

      const result = await executor(input, { ...interpolatedSettings, ...settings }, node.data, {
        updateNodeData,
        addActivity,
        api,
        API_CONFIG,
      });

      // Special handling for success to include any custom data from executor (like isLoop)
      updateNodeData(nodeId, { status: 'success', output: result });
      return result;
    } catch (error: any) {
      console.error(`Execution failed for node ${nodeId}:`, error);
      const errorMsg = error.message || 'Unknown execution error';
      updateNodeData(nodeId, { status: 'error', error: errorMsg });
      addActivity({
        type: 'activity',
        title: 'Execution Error',
        description: `${node.data.label}: ${errorMsg}`,
        status: 'error',
      });
      throw error;
    } finally {
      setIsRunning(false);
    }
  }, [nodes, updateNodeData, addActivity]);

  const stopWorkflow = useCallback(() => {
    shouldStopRef.current = true;
    setIsRunning(false);
  }, []);

  /**
   * Recursive Execution Core: Executes a set of nodes and their downstream dependencies.
   * Supports nested loops by conditionally resetting sub-graph state.
   */
  const executeSubGraph = async (
    targetNodes: Node<WorkflowNodeData>[],
    externalResults: Map<string, any>,
    allEdges: any[]
  ) => {
    const executedInLevel = new Set<string>();
    const nodeResults = new Map<string, any>(externalResults);

    const getExecutableNodes = (currentNodes: Node<WorkflowNodeData>[]) => {
      return currentNodes.filter((node) => {
        if (executedInLevel.has(node.id)) return false;
        const incomingEdges = allEdges.filter((e) => e.target === node.id);
        
        // Check if all parents have completed
        const allParentsDone = incomingEdges.every((e) => executedInLevel.has(e.source) || externalResults.has(e.source));
        if (!allParentsDone) return false;

        // Branching check: if parent has selectedOutput, only let the correct branch through
        return incomingEdges.every((e) => {
          const parentResult = nodeResults.get(e.source);
          if (parentResult?.selectedOutput) {
            // If edge has sourceHandle, use it directly
            if (e.sourceHandle) {
              return e.sourceHandle === parentResult.selectedOutput;
            }
            // No sourceHandle (AI-generated edges): infer branch from edge order
            // Find ALL edges from this same parent and determine this edge's position
            const siblingsFromParent = allEdges.filter(se => se.source === e.source && se.source !== se.target);
            const edgeIndex = siblingsFromParent.indexOf(e);
            // First edge = 'true' branch, second = 'false' branch
            const inferredHandle = edgeIndex === 0 ? 'true' : 'false';
            return inferredHandle === parentResult.selectedOutput;
          }
          return true;
        });
      });
    };

    const collectMergedInput = (node: Node<WorkflowNodeData>) => {
      const incomingEdges = allEdges.filter((e) => e.target === node.id);
      const input: any = {};

      if (incomingEdges.length > 0) {
        incomingEdges.forEach((edge) => {
          const parentResult = nodeResults.get(edge.source);
          if (parentResult) {
            if (parentResult.text) {
              input.text = (input.text ? input.text + '\n' : '') + parentResult.text;
            }
            if (parentResult.data) {
              if (Array.isArray(parentResult.data)) {
                input.data = [...(Array.isArray(input.data) ? input.data : []), ...parentResult.data];
              } else if (typeof parentResult.data === 'object') {
                input.data = { ...(typeof input.data === 'object' && !Array.isArray(input.data) ? input.data : {}), ...parentResult.data };
              } else {
                input.data = parentResult.data;
              }
            }
            if (parentResult.files) {
              input.files = [...(input.files || []), ...(parentResult.files || [])];
            }
          }
        });
      } else {
        if (node.data.input?.text) input.text = node.data.input.text;
        if (node.data.input?.files) input.files = node.data.input.files;
      }
      return input;
    };

    let executable = getExecutableNodes(targetNodes);

    while (executable.length > 0 && !shouldStopRef.current) {
      const typeGroups: Record<string, Node<WorkflowNodeData>[]> = {};
      for (const node of executable) {
        const taskType = node.data.task;
        if (!typeGroups[taskType]) typeGroups[taskType] = [];
        typeGroups[taskType].push(node);
      }

      const groupPromises = Object.entries(typeGroups).map(async ([_type, group]) => {
        for (const node of group) {
          if (shouldStopRef.current) break;

          const input = collectMergedInput(node);

          // ─── State Persistence Check ───
          if (node.data.persistState && node.data.output && !node.data.output.isLoop) {
            nodeResults.set(node.id, node.data.output);
            executedInLevel.add(node.id);
            updateNodeData(node.id, { status: 'success' });
            continue;
          }

          const result = await handleRunNode(node.id, input, {}, nodeResults);
          nodeResults.set(node.id, result);
          executedInLevel.add(node.id);

          // ─── Loop Handling ───
          if (result && result.isLoop && Array.isArray(result.items)) {
            const items = result.items;
            const downstreamNodes = getDownstreamNodes(node.id);
            
            updateNodeData(node.id, { totalIterations: items.length });

            for (let i = 0; i < items.length; i++) {
              if (shouldStopRef.current) break;
              
              const item = items[i];
              const iterationContext = { 
                ...result, 
                item, 
                index: i + 1,
                // If we are looping over files, explicitly set the files array for downstream nodes
                files: result.loopType === 'files' ? [item] : result.files
              };

              updateNodeData(node.id, { 
                currentIndex: i + 1,
                output: iterationContext
              });

              // Prepare local results for this sub-iteration starting with the Loop node's current output
              const subLoopResults = new Map(nodeResults);
              const subResult: any = { 
                ...result, 
                data: item,
                files: result.loopType === 'files' ? [item] : result.files
              };

              if (result.loopType === 'files' && item && typeof item === 'object') {
                subResult.text = item.name || '';
              } else {
                subResult.text = typeof item === 'string' ? item : JSON.stringify(item);
              }

              subLoopResults.set(node.id, subResult);

            // Execute downstream sub-graph for this specific item
            const subGraphNodes = nodes.filter(n => downstreamNodes.has(n.id));
            await executeSubGraphIterative(subGraphNodes, subLoopResults, allEdges);
          }

          // ─── Post-Loop Cleanup ───
          // Mark all downstream nodes as executed in the current level
          // so the main orchestrator doesn't execute them again with final loop results
          downstreamNodes.forEach(id => executedInLevel.add(id));
        }
      }
    });

      await Promise.all(groupPromises);
      executable = getExecutableNodes(targetNodes);
    }
  };

  /**
   * Iterative sub-graph execution (used by Loop node to avoid infinite recursion stack)
   */
  const executeSubGraphIterative = async (
    targetNodes: Node<WorkflowNodeData>[],
    initialResults: Map<string, any>,
    allEdges: any[]
  ) => {
    const executedInLevel = new Set<string>();
    const results = new Map(initialResults);

    const getReady = () => targetNodes.filter(n => {
      if (executedInLevel.has(n.id)) return false;
      const incoming = allEdges.filter(e => e.target === n.id);
      
      // Check if all parents have completed
      const allParentsDone = incoming.every(e => executedInLevel.has(e.source) || initialResults.has(e.source));
      if (!allParentsDone) return false;

      // New: Branching check
      // If any incoming edge is from a parent that produced a 'selectedOutput',
      // only proceed if this edge's sourceHandle matches that output.
      return incoming.every(e => {
        const parentResult = results.get(e.source) || initialResults.get(e.source);
        if (parentResult?.selectedOutput) {
          if (e.sourceHandle) {
            return e.sourceHandle === parentResult.selectedOutput;
          }
          // No sourceHandle: infer from edge order
          const siblingsFromParent = allEdges.filter(se => se.source === e.source && se.source !== se.target);
          const edgeIndex = siblingsFromParent.indexOf(e);
          const inferredHandle = edgeIndex === 0 ? 'true' : 'false';
          return inferredHandle === parentResult.selectedOutput;
        }
        return true;
      });
    });

    let ready = getReady();
    while (ready.length > 0 && !shouldStopRef.current) {
      for (const node of ready) {
        if (shouldStopRef.current) break;
        
        // Merge inputs from original context + this sub-flow context
        const parents = allEdges.filter(e => e.target === node.id);
        const input: any = {};
        parents.forEach(e => {
          const res = results.get(e.source);
          if (res) {
            if (res.text) input.text = (input.text ? input.text + '\n' : '') + res.text;
            if (res.data) {
              if (Array.isArray(res.data)) {
                input.data = [...(Array.isArray(input.data) ? input.data : []), ...res.data];
              } else if (typeof res.data === 'object') {
                input.data = { ...(typeof input.data === 'object' && !Array.isArray(input.data) ? input.data : {}), ...res.data };
              } else {
                input.data = res.data;
              }
            }
            if (res.files) input.files = [...(input.files || []), ...(res.files || [])];
          }
        });

        const result = await handleRunNode(node.id, input, {}, results);
        results.set(node.id, result);
        executedInLevel.add(node.id);
      }
      ready = getReady();
    }
  };

  const getDownstreamNodes = (nodeId: string) => {
    const reachable = new Set<string>();
    const stack = [nodeId];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      const children = edges.filter(e => e.source === curr).map(e => e.target);
      for (const child of children) {
        if (!reachable.has(child)) {
          reachable.add(child);
          stack.push(child);
        }
      }
    }
    return reachable;
  };

  const reseedTriggers = useCallback(async () => {
    const triggerNodes = nodes.filter(n => {
      const def = NODE_REGISTRY[n.data.task];
      return def?.isTrigger;
    });
    for (const node of triggerNodes) {
      try {
        await api.post(`/api/triggers/reseed/${node.id}`);
      } catch (err) {
        console.warn(`Failed to reseed trigger ${node.id}:`, err);
      }
    }
  }, [nodes]);

  useEffect(() => {
    let interval: any = null;

    const pollTriggers = async () => {
      if (!isStreaming || isRunning || isPollingPaused) return;

      try {
        const res = await api.get('/api/triggers/poll');
        if (res.data?.triggered && res.data.events?.length > 0) {
          const events = res.data.events;
          
          for (const event of events) {
            const triggerNode = nodes.find(n => n.id === event.nodeId);
            if (!triggerNode) continue;

            console.log(`[Playground] Trigger fired:`, event.data.text);
            
            updateNodeData(event.nodeId, {
              status: 'success',
              output: {
                text: event.data.text || '',
                data: event.data,
                format: 'json',
              },
            });

            addActivity({
              type: 'activity',
              title: '⚡ Trigger Fired!',
              description: `${triggerNode.data.label} detected an event. Running workflow...`,
              status: 'pending',
            });

            try {
              setIsRunning(true);
              shouldStopRef.current = false;

              // PAUSE trigger polling during workflow execution to avoid WhatsApp contention
              await api.post('/api/triggers/pause').catch(() => {});

              const initialResults = new Map<string, any>();
              
              const payload = {
                text: event.data.text || '',
                files: event.data.files || [],
                data: event.data,
                format: 'json',
              };
              initialResults.set(event.nodeId, payload);

              const downstreamIds = getDownstreamNodes(event.nodeId);
              const downstreamNodesList = nodes.filter(n => downstreamIds.has(n.id));

              if (downstreamNodesList.length > 0) {
                await executeSubGraph(downstreamNodesList, initialResults, edges);
              }

              addActivity({
                type: 'activity',
                title: 'Triggered Workflow Completed',
                description: `Workflow finished. Cooling down for 10s...`,
                status: 'completed',
              });
            } catch (err: any) {
              console.error('[Playground] Trigger workflow error:', err);
            } finally {
              setIsRunning(false);
              await reseedTriggers();

              // RESUME trigger polling after workflow + cooldown
              await api.post('/api/triggers/resume').catch(() => {});
              
              setIsPollingPaused(true);
              setTimeout(() => {
                setIsPollingPaused(false);
                console.log('[Playground] 10s cooldown finished. Resuming polling.');
                
                // RESTORE UI STATUS: Set trigger node(s) back to "running"
                const eventsCopy = [...events];
                eventsCopy.forEach(ev => {
                  updateNodeData(ev.nodeId, { status: 'running' });
                });
              }, 10000);
            }
          }
        }
      } catch (err) {
        console.warn('Trigger poll failed:', err);
      }
    };

    if (isStreaming && !isRunning && !isPollingPaused) {
      interval = setInterval(pollTriggers, 5000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isStreaming, isRunning, isPollingPaused, nodes, edges, addActivity, updateNodeData, reseedTriggers]);

  const toggleStreaming = useCallback(async () => {
    if (isStreaming) {
      setIsStreaming(false);
      setIsPollingPaused(false);
      try { await api.delete('/api/triggers'); } catch (e) { console.warn('Failed to unregister triggers', e); }
      
      addActivity({
        type: 'activity',
        title: 'Stream Stopped',
        description: 'Trigger monitoring has been disabled.',
        status: 'completed',
      });
      return;
    }

    const triggerNodes = nodes.filter(n => {
      const def = NODE_REGISTRY[n.data.task];
      return def?.isTrigger;
    });

    if (triggerNodes.length === 0) {
      addActivity({
        type: 'activity',
        title: 'No Triggers Found',
        description: 'Add a trigger node to use streaming.',
        status: 'error',
      });
      return;
    }

    for (const tNode of triggerNodes) {
      try {
        await api.post('/api/triggers/register', {
          nodeId: tNode.id,
          type: tNode.data.task,
          settings: tNode.data.settings || {},
        });
        updateNodeData(tNode.id, { status: 'running' });
      } catch (err: any) {
        console.error(`Failed to register trigger ${tNode.id}:`, err);
      }
    }

    setIsStreaming(true);
    addActivity({
      type: 'activity',
      title: 'Stream Started',
      description: `Monitoring ${triggerNodes.length} trigger(s).`,
      status: 'pending',
    });
  }, [isStreaming, nodes, addActivity, setIsStreaming, updateNodeData]);

  const runWorkflow = async () => {
    if (nodes.length === 0) return;

    setIsRunning(true);
    shouldStopRef.current = false;

    // Reset status of all nodes
    setNodes((nds) => nds.map((n) => ({
      ...n,
      data: {
        ...n.data,
        status: n.data.persistState && n.data.output ? 'success' : 'idle',
        output: n.data.persistState ? n.data.output : undefined,
        currentIndex: 0,
        totalIterations: 0
      }
    })));

    try {
      await executeSubGraph(nodes, new Map(), edges);

      if (!shouldStopRef.current) {
        addActivity({
          type: 'activity',
          title: 'Workflow Completed',
          description: `All nodes and loops finished successfully`,
          status: 'completed',
        });
      }
    } catch (error: any) {
      addActivity({
        type: 'activity',
        title: 'Workflow Failed',
        description: error.message || 'An error occurred during workflow execution',
        status: 'error',
      });
    } finally {
      setIsRunning(false);
      await reseedTriggers();
    }
  };

  // ─── Render Helpers ────────────────────────────────────────────────────────

  return (
    <div className={`h-screen flex flex-col overflow-hidden ${theme === 'dark' ? 'bg-[#050608] text-white' : 'bg-gray-50 text-gray-900'}`}>
      <Navbar user={user} />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar activeTab="playground" />

        {/* Node Palette - Now Modular and Compact */}
        <NodePalette theme={theme} />

        {/* Canvas / Simple Mode Area */}
        <div className="flex-1 relative" onDrop={onDrop} onDragOver={onDragOver}>

          {/* View Mode Toggle — always visible */}
          <div className={`absolute top-3 left-3 z-20 view-toggle ${theme}`}>
            <button
              className={viewMode === 'simple' ? 'active' : ''}
              onClick={() => setViewMode('simple')}
            >
              <Monitor className="w-3.5 h-3.5" />
              Simple
            </button>
            <button
              className={viewMode === 'advanced' ? 'active' : ''}
              onClick={() => setViewMode('advanced')}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Advanced
            </button>
          </div>

          {viewMode === 'simple' ? (
            <SimpleWorkflowView
              nodes={nodes}
              edges={edges}
              onRun={runWorkflow}
              onStop={stopWorkflow}
              isRunning={isRunning}
              onUpdateSettings={(nodeId, settings) => {
                setNodes(nds => nds.map(n => n.id === nodeId
                  ? { ...n, data: { ...n.data, settings: { ...n.data.settings, ...settings } } }
                  : n
                ));
              }}
              theme={theme}
            />
          ) : (
            <>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            onInit={setReactFlowInstance}
            onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => setSelectedNodeId(null)}
            fitView
            fitViewOptions={{ maxZoom: 0.9 }} // <--- TWEAK THIS SCALE CONSTANT TO ADJUST DEFAULT ZOOM IN
            className={theme === 'dark' ? 'react-flow-dark' : ''}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
            <Controls />

            <Panel position="top-right" className="flex gap-2">
              <button
                onClick={toggleStreaming}
                disabled={nodes.length === 0}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium shadow-lg transition-all ${
                  isStreaming
                    ? 'bg-green-500 hover:bg-green-600 text-white animate-pulse'
                    : theme === 'dark'
                      ? 'bg-gray-800 border border-white/10 hover:bg-green-500/10 hover:border-green-500/50 text-gray-300'
                      : 'bg-white border border-gray-200 hover:bg-green-50 hover:border-green-200 text-gray-600'
                }`}
                title={isStreaming ? 'Stop monitoring triggers' : 'Start monitoring triggers'}
              >
                <Radio className={`w-4 h-4 ${isStreaming ? 'animate-spin' : ''}`} />
                {isStreaming ? 'Streaming' : 'Stream'}
              </button>
              <button
                onClick={async () => {
                  if (nodes.length === 0) return;
                  setIsDownloading(true);
                  try {
                    const resp = await api.post('/api/workflow/download', {
                      nodes: nodes.map(n => ({ ...n })),
                      edges: edges.map(e => ({ ...e })),
                      workflowName: 'olai-workflow',
                    }, { responseType: 'blob' });
                    const url = window.URL.createObjectURL(new Blob([resp.data]));
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'olai-workflow.zip';
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    window.URL.revokeObjectURL(url);
                    addActivity({ type: 'activity', title: 'Download', description: 'Workflow exported successfully.', status: 'completed' });
                  } catch (err: any) {
                    addActivity({ type: 'activity', title: 'Download Failed', description: err.message, status: 'error' });
                  } finally {
                    setIsDownloading(false);
                  }
                }}
                disabled={nodes.length === 0 || isDownloading}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium shadow-lg transition-all ${theme === 'dark'
                  ? 'bg-gray-800 border border-white/10 hover:bg-blue-500/10 hover:border-blue-500/50 text-gray-300'
                  : 'bg-white border border-gray-200 hover:bg-blue-50 hover:border-blue-200 text-gray-600'
                } ${isDownloading ? 'opacity-70 cursor-wait' : ''}`}
                title="Download workflow as standalone project"
              >
                {isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {isDownloading ? 'Exporting...' : 'Download'}
              </button>
              <button
                onClick={isRunning ? stopWorkflow : runWorkflow}
                disabled={nodes.length === 0}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium shadow-lg transition-all ${isRunning
                  ? 'bg-red-500 hover:bg-red-600 text-white'
                  : 'bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50'
                  }`}
              >
                {isRunning ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    Stop
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    Run Workflow
                  </>
                )}
              </button>
              <button
                onClick={clearCanvas}
                className={`p-2 rounded-lg border shadow-lg transition-all ${theme === 'dark'
                  ? 'bg-gray-800 border-white/10 hover:bg-red-500/10 hover:border-red-500/50 text-gray-400 hover:text-red-500'
                  : 'bg-white border-gray-200 hover:bg-red-50 hover:border-red-200 text-gray-500 hover:text-red-600'
                  }`}
                title="Clear Canvas"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </Panel>
          </ReactFlow>

          {/* Configuration Panel overlay */}
          {activeNode && (
            <EnhancedNodeConfigPanel
              node={activeNode}
              onClose={() => setSelectedNodeId(null)}
              onRun={(id, input, settings) => handleRunNode(id, input, settings)}
              onDelete={() => deleteNode(activeNode.id)}
              onUpdateNode={updateNodeData}
              isRunning={isRunning}
              hasIncomingConnections={edges.some(e => e.target === activeNode.id)}
            />
          )}

          {/* AI Prompt to Workflow Bar */}
          <WorkflowPromptBar 
            onWorkflowGenerated={handleWorkflowGenerated} 
            theme={theme as any} 
          />
          </>
          )}
        </div>
      </div>

      <StatusBar status={systemStatus} />
    </div>
  );
};
