import { useState, useCallback, useEffect, useRef } from 'react';
import ReactFlow, {
  Node,
  Controls,
  Background,
  BackgroundVariant,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  ReactFlowInstance,
  Panel,
} from 'reactflow';
import 'reactflow/dist/style.css';
import '@/styles/workflow.css';
import {
  Send, Loader2,
  Maximize2, Play, Square, Paperclip, X, ArrowLeft,
  Radio, Trash2
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';
import { useActivityStore } from '@/store/activityStore';
import { NODE_REGISTRY } from '@/config/nodeRegistry';
import { NODE_EXECUTORS } from '@/config/nodeExecutors';
import { API_CONFIG } from '@/config/api';
import { Navbar } from '@/components/dashboard/Navbar';
import WorkflowNode, { WorkflowNodeData as NodeData } from '@/components/workflow/WorkflowNode';
export type WorkflowNodeData = NodeData;
import { EnhancedNodeConfigPanel } from '@/components/workflow/EnhancedNodeConfigPanel';
import { api } from '@/lib/axios';
import { DynamicWorkflowUI } from './DynamicWorkflowUI';

const nodeTypes = {
  workflowNode: WorkflowNode,
};

interface ProjectStudioProps {
  project: any;
  onBack: () => void;
}

export const ProjectStudio = ({ project, onBack }: ProjectStudioProps) => {
  const { user } = useAuthStore();
  const { theme } = useThemeStore();
  const { addActivity } = useActivityStore();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isPollingPaused, setIsPollingPaused] = useState(false);
  const [reactFlowInstance, setReactFlowInstance] = useState<ReactFlowInstance | null>(null);

  const shouldStopRef = useRef(false);

  // Layout State
  const [leftWidth, setLeftWidth] = useState(340);
  const [rightWidth, setRightWidth] = useState(320);
  const isResizingLeft = useRef(false);
  const isResizingRight = useRef(false);

  // Derive the active node
  const activeNode = nodes.find(n => n.id === selectedNodeId) || null;

  // Chat State
  const [messages, setMessages] = useState<any[]>([
    { role: 'assistant', text: `Welcome to the Studio! I've generated the "${project.title}" workflow for you. How can I help you refine it?` }
  ]);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isUpdating, setIsUpdating] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (project?.workflow) {
      // Standardize nodes to use 'workflowNode' type and match Playground's data structure
      const standardizedNodes = (project.workflow.nodes || []).map((node: any) => {
        const nodeDef = NODE_REGISTRY[node.type] || NODE_REGISTRY[node.data?.task] || (Object.values(NODE_REGISTRY) as any[]).find(n => n.label === node.data?.label);

        return {
          ...node,
          type: 'workflowNode', // Force custom node type
          data: {
            ...node.data,
            label: nodeDef?.label || node.data?.label || 'Unknown Node',
            task: nodeDef?.id || node.type || node.data?.task,
            type: nodeDef?.category === 'AI' ? 'api' : 'local',
            status: node.data?.status || 'idle',
            settings: node.data?.settings || {}
          }
        };
      });

      setNodes(standardizedNodes);
      setEdges(project.workflow.edges || []);

      // Auto-fit view after a small delay
      setTimeout(() => {
        reactFlowInstance?.fitView({ padding: 0.2, duration: 800 });
      }, 500);
    }
  }, [project, setNodes, setEdges, reactFlowInstance]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Resizing Logic
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isResizingLeft.current) {
        setLeftWidth(Math.max(250, Math.min(600, e.clientX)));
        reactFlowInstance?.fitView({ duration: 0 });
      }
      if (isResizingRight.current) {
        setRightWidth(Math.max(250, Math.min(600, window.innerWidth - e.clientX)));
        reactFlowInstance?.fitView({ duration: 0 });
      }
    };

    const handleMouseUp = () => {
      isResizingLeft.current = false;
      isResizingRight.current = false;
      document.body.style.cursor = 'default';
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [reactFlowInstance]);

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

  const interpolateSettings = (settings: any, data: any): any => {
    if (!settings || !data || typeof data !== 'object') return settings;
    if (Array.isArray(settings)) return settings.map(item => interpolateSettings(item, data));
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
        for (const path of alternatives) {
          const parts = path.split('.');
          let val = data;
          for (const part of parts) {
            if (val && typeof val === 'object') val = val[part];
            else { val = undefined; break; }
          }
          if (val !== undefined && val !== null && val !== '') return String(val);
        }
        return match;
      });
    }
    return settings;
  };

  const handleRunNode = useCallback(async (nodeId: string, input: any = {}, settings: any = {}): Promise<any> => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return null;

    setIsRunning(true);
    const task = node.data.task;
    const executor = (NODE_EXECUTORS as any)[task];

    if (!executor) {
      updateNodeData(nodeId, { status: 'error', error: `No executor for ${task}` });
      throw new Error(`No executor for ${task}`);
    }

    updateNodeData(nodeId, { status: 'running', error: undefined, input: { ...node.data.input, ...input } });

    try {
      let effectiveSettings = { ...(node.data.settings || {}) };
      const nodeDef = NODE_REGISTRY[node.data.task];
      if (node.data.receiveConfig && input?.data && typeof input.data === 'object' && nodeDef?.settingsSchema) {
        const validKeys = new Set(nodeDef.settingsSchema.map(s => s.key));
        const protectedKeys = new Set(['action', 'loopType', 'loopPath', 'requiresInput']);
        Object.keys(input.data).forEach(key => {
          if (validKeys.has(key) && !protectedKeys.has(key)) effectiveSettings[key] = input.data[key];
        });
      }

      const dataForInterpolation = {
        ...input,
        ...(input?.data && typeof input.data === 'object' ? input.data : {})
      };
      const interpolatedSettings = interpolateSettings(effectiveSettings, dataForInterpolation);

      const result = await executor(input, { ...interpolatedSettings, ...settings }, node.data, {
        updateNodeData,
        addActivity,
        api,
        API_CONFIG,
      });

      updateNodeData(nodeId, { status: 'success', output: result });
      return result;
    } catch (error: any) {
      updateNodeData(nodeId, { status: 'error', error: error.message });
      throw error;
    } finally {
      setIsRunning(false);
    }
  }, [nodes, updateNodeData, addActivity]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true, style: { strokeWidth: 2 } }, eds)),
    [setEdges]
  );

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

  const executeSubGraphIterative = async (targetNodes: Node<WorkflowNodeData>[], initialResults: Map<string, any>, allEdges: any[]) => {
    const executedInLevel = new Set<string>();
    const results = new Map(initialResults);
    const getReady = () => targetNodes.filter(n => {
      if (executedInLevel.has(n.id)) return false;
      const incoming = allEdges.filter(e => e.target === n.id);
      
      // Check if all parents have completed
      const allParentsDone = incoming.every(e => executedInLevel.has(e.source) || initialResults.has(e.source));
      if (!allParentsDone) return false;

      // Branching check
      return incoming.every(e => {
        const parentResult = results.get(e.source) || initialResults.get(e.source);
        if (parentResult?.selectedOutput) {
          return e.sourceHandle === parentResult.selectedOutput;
        }
        return true;
      });
    });

    let ready = getReady();
    while (ready.length > 0 && !shouldStopRef.current) {
      for (const node of ready) {
        if (shouldStopRef.current) break;
        const parents = allEdges.filter(e => e.target === node.id);
        const input: any = {};
        parents.forEach(e => {
          const res = results.get(e.source);
          if (res) {
            if (res.text) input.text = (input.text ? input.text + '\n' : '') + res.text;
            if (res.data) {
              if (Array.isArray(res.data)) input.data = [...(Array.isArray(input.data) ? input.data : []), ...res.data];
              else if (typeof res.data === 'object') input.data = { ...(typeof input.data === 'object' && !Array.isArray(input.data) ? input.data : {}), ...res.data };
              else input.data = res.data;
            }
            if (res.files) input.files = [...(input.files || []), ...(res.files || [])];
          }
        });
        const result = await handleRunNode(node.id, input);
        results.set(node.id, result);
        executedInLevel.add(node.id);
      }
      ready = getReady();
    }
  };

  const executeSubGraph = async (targetNodes: Node<WorkflowNodeData>[], externalResults: Map<string, any>, allEdges: any[]) => {
    const executedInLevel = new Set<string>();
    const nodeResults = new Map<string, any>(externalResults);
    const getExecutableNodes = (currentNodes: Node<WorkflowNodeData>[]) =>
      currentNodes.filter(node => {
        if (executedInLevel.has(node.id)) return false;
        const incoming = allEdges.filter(e => e.target === node.id);
        
        // Check if all parents have completed
        const allParentsDone = incoming.every(e => executedInLevel.has(e.source) || externalResults.has(e.source));
        if (!allParentsDone) return false;

        // Branching check
        return incoming.every(e => {
          const parentResult = nodeResults.get(e.source);
          if (parentResult?.selectedOutput) {
            return e.sourceHandle === parentResult.selectedOutput;
          }
          return true;
        });
      });

    const collectMergedInput = (node: Node<WorkflowNodeData>) => {
      const incoming = allEdges.filter(e => e.target === node.id);
      const input: any = {};
      if (incoming.length > 0) {
        incoming.forEach(edge => {
          const res = nodeResults.get(edge.source);
          if (res) {
            if (res.text) input.text = (input.text ? input.text + '\n' : '') + res.text;
            if (res.data) {
              if (Array.isArray(res.data)) input.data = [...(Array.isArray(input.data) ? input.data : []), ...res.data];
              else if (typeof res.data === 'object') input.data = { ...(typeof input.data === 'object' && !Array.isArray(input.data) ? input.data : {}), ...res.data };
              else input.data = res.data;
            }
            if (res.files) input.files = [...(input.files || []), ...(res.files || [])];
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
      for (const node of executable) {
        if (shouldStopRef.current) break;
        const input = collectMergedInput(node);
        if (node.data.persistState && node.data.output && !node.data.output.isLoop) {
          nodeResults.set(node.id, node.data.output);
          executedInLevel.add(node.id);
          updateNodeData(node.id, { status: 'success' });
          continue;
        }
        const result = await handleRunNode(node.id, input);
        nodeResults.set(node.id, result);
        executedInLevel.add(node.id);

        if (result && result.isLoop && Array.isArray(result.items)) {
          const items = result.items;
          const downstreamIds = getDownstreamNodes(node.id);
          updateNodeData(node.id, { totalIterations: items.length });
          for (let i = 0; i < items.length; i++) {
            if (shouldStopRef.current) break;
            const item = items[i];
            const iterationContext = { ...result, item, index: i + 1, files: result.loopType === 'files' ? [item] : result.files };
            updateNodeData(node.id, { currentIndex: i + 1, output: iterationContext });
            const subLoopResults = new Map(nodeResults);
            const subResult = { ...result, data: item, files: result.loopType === 'files' ? [item] : result.files };
            subResult.text = (result.loopType === 'files' && item?.name) ? item.name : (typeof item === 'string' ? item : JSON.stringify(item));
            subLoopResults.set(node.id, subResult);
            const subGraphNodes = nodes.filter(n => downstreamIds.has(n.id));
            await executeSubGraphIterative(subGraphNodes, subLoopResults, allEdges);
          }
          downstreamIds.forEach(id => executedInLevel.add(id));
        }
      }
      executable = getExecutableNodes(targetNodes);
    }
  };

  const reseedTriggers = useCallback(async () => {
    const triggers = nodes.filter(n => NODE_REGISTRY[n.data.task]?.isTrigger);
    for (const t of triggers) await api.post(`/api/triggers/reseed/${t.id}`).catch(() => { });
  }, [nodes]);

  const toggleStreaming = useCallback(async () => {
    if (isStreaming) {
      setIsStreaming(false);
      setIsPollingPaused(false);
      try { await api.delete('/api/triggers'); } catch (e) { console.warn('Failed to unregister triggers', e); }
      addActivity({
        type: 'activity',
        title: 'Streaming Stopped',
        description: 'Passive trigger monitoring deactivated',
        status: 'info',
      });
    } else {
      setIsStreaming(true);
      setIsPollingPaused(false);
      const triggerNodes = nodes.filter(n => NODE_REGISTRY[n.data.task]?.isTrigger);

      if (triggerNodes.length === 0) {
        addActivity({
          type: 'activity',
          title: 'No Triggers Found',
          description: 'Add a trigger node (WhatsApp, Gmail, Cron) to start streaming.',
          status: 'error',
        });
        setIsStreaming(false);
        return;
      }

      addActivity({
        type: 'activity',
        title: 'Streaming Active',
        description: 'Waiting for live events...',
        status: 'pending',
      });

      // Register triggers in backend
      for (const node of triggerNodes) {
        try {
          await api.post('/api/triggers/register', {
            nodeId: node.id,
            task: node.data.task,
            settings: node.data.settings
          });
        } catch (err) {
          console.warn(`Failed to register trigger ${node.id}:`, err);
        }
      }
    }
  }, [isStreaming, nodes, addActivity]);

  const clearCanvas = useCallback(() => {
    if (window.confirm('Clear all nodes and connections?')) {
      setNodes([]);
      setEdges([]);
      setSelectedNodeId(null);
    }
  }, [setNodes, setEdges]);

  const stopWorkflow = () => { shouldStopRef.current = true; setIsRunning(false); };

  const runWorkflow = async () => {
    if (nodes.length === 0) return;
    setIsRunning(true);
    shouldStopRef.current = false;
    setNodes(nds => nds.map(n => ({ ...n, data: { ...n.data, status: n.data.persistState && n.data.output ? 'success' : 'idle', output: n.data.persistState ? n.data.output : undefined, currentIndex: 0, totalIterations: 0 } })));
    try {
      await executeSubGraph(nodes, new Map(), edges);
      addActivity({ type: 'activity', title: 'Workflow Finished', description: 'Studio execution completed.', status: 'completed' });
    } catch (err: any) {
      addActivity({ type: 'activity', title: 'Workflow Error', description: err.message, status: 'error' });
    } finally {
      setIsRunning(false);
      await reseedTriggers();
    }
  };

  const handleSendMessage = async () => {
    if (!input.trim() && attachments.length === 0) return;
    if (isUpdating) return;

    const userMessage = { role: 'user', text: input, files: attachments.map(f => f.name) };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setAttachments([]);
    setIsUpdating(true);

    try {
      const response = await api.post(`/api/projects/${project.id}/update-workflow`, {
        prompt: input,
        currentWorkflow: { nodes, edges },
        nodeRegistry: NODE_REGISTRY
      });

      if (response.data.success && response.data.workflow) {
        const { workflow } = response.data;
        setNodes(workflow.nodes);
        setEdges(workflow.edges);
        setMessages(prev => [...prev, {
          role: 'assistant',
          text: "I've updated the workflow based on your request. Take a look at the canvas!"
        }]);

        // Visual feedback - fit view to changes
        reactFlowInstance?.fitView({ padding: 0.2, duration: 800 });
      }
    } catch (error) {
      console.error('Failed to update workflow:', error);
      setMessages(prev => [...prev, {
        role: 'assistant',
        text: "I encountered an error while trying to update the workflow. Please try again."
      }]);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setAttachments(prev => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <Navbar user={user} />
      <div className={`flex-1 flex overflow-hidden ${theme === 'light' ? 'bg-gray-50' : 'bg-[#050608]'}`}>

        {/* LEFT SIDEBAR: AI CHAT */}
        <div
          style={{ width: `${leftWidth}px` }}
          className={`flex flex-col border-r transition-colors duration-500 relative backdrop-blur-3xl ${theme === 'light' ? 'bg-white/80 border-gray-200 shadow-xl' : 'bg-[#050608]/80 border-white/10 shadow-2xl shadow-black/50'
            }`}
        >
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar pt-20">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} group animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                <div className={`max-w-[92%] p-4 rounded-2xl space-grotesk leading-relaxed shadow-lg ${msg.role === 'user'
                  ? 'bg-indigo-600 text-white rounded-tr-none shadow-indigo-600/20'
                  : theme === 'light' ? 'bg-white text-gray-800 rounded-tl-none border border-gray-200' : 'bg-white/5 text-gray-300 rounded-tl-none border border-white/10 backdrop-blur-md'
                  }`}>
                  <p className="text-[13px] font-medium leading-relaxed">
                    {msg.text}
                  </p>
                  {msg.files && msg.files.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                      {msg.files.map((f: string, i: number) => (
                        <span key={i} className="px-2 py-0.5 rounded bg-white/10 text-[9px] michroma uppercase tracking-wider">
                          {f}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {isUpdating && (
              <div className="flex justify-start pb-4">
                <div className="p-3.5 rounded-2xl rounded-tl-none border bg-white/5 border-white/5 flex items-center gap-3">
                  <Loader2 size={14} className="animate-spin text-indigo-500" />
                  <span className="text-[10px] michroma opacity-40">Architecting...</span>
                </div>
              </div>
            )}
          </div>

          <div className={`p-4 pb-10 transition-all duration-500 border-t ${theme === 'light' ? 'bg-white/80 border-gray-100' : 'bg-[#050608]/80 border-white/5'
            }`}>
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-1">
                {attachments.map((file, i) => (
                  <div key={i} className={`flex items-center gap-2 px-2 py-1 rounded-lg border text-[10px] space-grotesk ${theme === 'light' ? 'bg-gray-100 border-gray-200' : 'bg-white/5 border-white/10'
                    }`}>
                    <span className="truncate max-w-[100px]">{file.name}</span>
                    <button onClick={() => removeAttachment(i)} className="hover:text-red-500">
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className={`flex items-start gap-2 p-2.5 rounded-2xl border transition-all ${theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-white/5 border-white/10 focus-within:border-indigo-500/50'
              }`}>
              <div className="flex flex-col gap-1.5 pt-0.5">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-2 rounded-xl transition-colors ${theme === 'light' ? 'hover:bg-gray-200' : 'hover:bg-white/5 text-gray-500 hover:text-white'}`}
                  title="Attach Files"
                >
                  <Paperclip size={16} />
                </button>
              </div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
                multiple
              />
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSendMessage())}
                placeholder="Suggest a workflow update..."
                className="flex-1 bg-transparent border-none outline-none resize-none py-2 px-2 text-[11px] space-grotesk max-h-[140px] leading-relaxed min-h-[36px]"
                rows={1}
              />
              <div className="flex flex-col gap-1.5 pt-0.5">
                <button
                  onClick={handleSendMessage}
                  disabled={(!input.trim() && attachments.length === 0) || isUpdating}
                  className={`p-2.5 rounded-xl transition-all shadow-lg flex-shrink-0 ${(!input.trim() && attachments.length === 0) || isUpdating
                    ? 'opacity-20 cursor-not-allowed bg-gray-500 text-white'
                    : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-600/20'
                    }`}
                >
                  {isUpdating ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                </button>
              </div>
            </div>
          </div>

          {/* DRAGGER: LEFT */}
          <div
            onMouseDown={() => { isResizingLeft.current = true; document.body.style.cursor = 'ew-resize'; }}
            className="absolute right-[-2px] top-0 bottom-0 w-1 cursor-ew-resize hover:bg-indigo-500/50 transition-colors z-50"
          />
        </div>

        {/* CENTER: CANVAS */}
        <div className="flex-1 relative overflow-hidden bg-workflow-pattern">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={setReactFlowInstance}
            onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => setSelectedNodeId(null)}
            nodeTypes={nodeTypes}
            defaultEdgeOptions={{
              animated: true,
              style: { strokeWidth: 2, stroke: theme === 'light' ? '#6366f1' : '#818cf8' }
            }}
            fitView
            className="workflow-canvas"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1}
              color={theme === 'light' ? '#000' : '#fff'}
              style={{ opacity: theme === 'light' ? 0.05 : 0.03 }}
            />
            <Controls
              className={`transition-all !bg-black/40 !border-white/10 !fill-white !rounded-xl overflow-hidden shadow-2xl backdrop-blur-md`}
            />

            <Panel position="top-left" className="p-4">
              <button
                onClick={onBack}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border backdrop-blur-xl transition-all michroma font-bold text-[10px] shadow-2xl ${theme === 'light'
                  ? 'bg-white/90 border-gray-200 text-gray-600 hover:bg-white hover:text-black shadow-black/5'
                  : 'bg-black/60 border-white/10 text-white/60 hover:text-white hover:bg-black/80 shadow-black/50'
                  }`}
              >
                <ArrowLeft size={14} />
                <span>Back to Dashboard</span>
              </button>
            </Panel>

            <Panel position="top-right" className="flex items-center gap-3">
              {/* STREAM STATUS INDICATOR */}
              {isStreaming && (
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border backdrop-blur-xl animate-pulse ${theme === 'light' ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                  }`}>
                  <div className="w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
                  <span className="text-[9px] michroma font-bold uppercase tracking-widest">Live Stream Active</span>
                </div>
              )}

              <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded-2xl border backdrop-blur-xl ${theme === 'light' ? 'bg-white/90 border-gray-200 shadow-sm' : 'bg-black/60 border-white/10 shadow-2xl shadow-black/50'
                }`}>

                <div className="flex items-center gap-1 bg-white/5 rounded-xl p-1 border border-white/5">
                  <button
                    onClick={toggleStreaming}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-[9px] michroma font-bold transition-all ${isStreaming
                      ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20'
                      : 'text-white/40 hover:text-white hover:bg-white/5'
                      }`}
                    title={isStreaming ? "Stop Live Monitoring" : "Start Live Monitoring"}
                  >
                    <Radio size={12} className={isStreaming ? 'animate-pulse' : ''} />
                    <span>Stream</span>
                  </button>

                  <button
                    onClick={clearCanvas}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-[9px] michroma font-bold text-white/40 hover:text-red-400 hover:bg-red-500/10 transition-all"
                    title="Clear Canvas"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>

                <div className="w-px h-4 bg-white/10 mx-1" />

                <button
                  onClick={isRunning ? stopWorkflow : runWorkflow}
                  disabled={nodes.length === 0}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] michroma font-bold transition-all shadow-inner ${isRunning
                    ? 'bg-red-500 text-white hover:bg-red-600 shadow-lg shadow-red-500/20'
                    : 'bg-indigo-600 text-white hover:bg-indigo-500'
                    }`}
                >
                  {isRunning ? <Square size={12} className="fill-current" /> : <Play size={12} className="fill-current" />}
                  <span>{isRunning ? 'Stop' : 'Execute'}</span>
                </button>

                <div className="w-px h-4 bg-white/10 mx-1" />

                <div className="flex items-center gap-2.5 px-2">
                  <div className={`w-2 h-2 rounded-full ${isRunning ? 'bg-green-500 animate-pulse' : 'bg-white/20'}`} />
                  <span className="text-[10px] michroma font-bold tracking-tight text-white/90 truncate max-w-[150px]">{project.title}</span>
                </div>

                <div className="w-px h-4 bg-white/10 mx-1" />

                <button
                  onClick={() => reactFlowInstance?.fitView({ duration: 800 })}
                  className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white/40 hover:text-white"
                  title="Fit View"
                >
                  <Maximize2 size={14} />
                </button>
              </div>
            </Panel>
          </ReactFlow>

          {activeNode && (
            <EnhancedNodeConfigPanel
              node={activeNode}
              onClose={() => setSelectedNodeId(null)}
              onRun={(id, input, settings) => handleRunNode(id, input, settings)}
              onDelete={(id) => {
                setNodes(nds => nds.filter(n => n.id !== id));
                setEdges(eds => eds.filter(e => e.source !== id && e.target !== id));
                setSelectedNodeId(null);
              }}
              onUpdateNode={updateNodeData}
              isRunning={isRunning}
              hasIncomingConnections={edges.some(e => e.target === activeNode.id)}
            />
          )}
        </div>

        {/* RIGHT SIDEBAR: DYNAMIC UI / LAYMAN VIEW */}
        <div
          style={{ width: `${rightWidth}px` }}
          className={`flex flex-col border-l transition-colors duration-500 relative backdrop-blur-3xl ${theme === 'light' ? 'bg-white/80 border-gray-200 shadow-xl' : 'bg-[#050608]/80 border-white/10 shadow-2xl shadow-black/50'
            }`}
        >
          {/* DRAGGER: RIGHT */}
          <div
            onMouseDown={() => { isResizingRight.current = true; document.body.style.cursor = 'ew-resize'; }}
            className="absolute left-[-2px] top-0 bottom-0 w-1 cursor-ew-resize hover:bg-indigo-500/50 transition-colors z-50"
          />

          <DynamicWorkflowUI
            nodes={nodes}
            isRunning={isRunning}
            onRun={runWorkflow}
            onUpdateNode={updateNodeData}
            theme={theme}
          />
        </div>
      </div>
    </div>
  );
};
