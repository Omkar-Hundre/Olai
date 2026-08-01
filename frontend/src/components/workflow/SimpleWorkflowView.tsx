import React, { useMemo, useState } from 'react';
import { Node, Edge } from 'reactflow';
import { NODE_REGISTRY } from '@/config/nodeRegistry';
import { Play, CheckCircle2, XCircle, Loader2, Sparkles } from 'lucide-react';
import type { WorkflowNodeData } from '@/components/workflow/WorkflowNode';

interface SimpleWorkflowViewProps {
  nodes: Node<WorkflowNodeData>[];
  edges: Edge[];
  onRun: () => void;
  onStop: () => void;
  isRunning: boolean;
  onUpdateSettings: (nodeId: string, settings: Record<string, any>) => void;
  theme: string;
}

/**
 * SimpleWorkflowView — App-like interface
 *
 * Shows only the essential user-facing input (one main field)
 * and displays output cleanly. All internal node config is hidden.
 */
export const SimpleWorkflowView: React.FC<SimpleWorkflowViewProps> = ({
  nodes,
  edges,
  onRun,
  onStop,
  isRunning,
  onUpdateSettings,
  theme,
}) => {
  const [userInput, setUserInput] = useState('');

  const isDark = theme === 'dark';

  // ─── Topological Order ─────────────────────────────────────────────
  const sortedNodes = useMemo(() => {
    if (nodes.length === 0) return [];
    const inDegree: Record<string, number> = {};
    const adj: Record<string, string[]> = {};
    nodes.forEach(n => { inDegree[n.id] = 0; adj[n.id] = []; });
    edges.forEach(e => {
      if (adj[e.source]) adj[e.source].push(e.target);
      if (inDegree[e.target] !== undefined) inDegree[e.target]++;
    });
    const queue = Object.keys(inDegree).filter(id => inDegree[id] === 0);
    const sorted: string[] = [];
    while (queue.length) {
      const cur = queue.shift()!;
      sorted.push(cur);
      for (const next of (adj[cur] || [])) {
        inDegree[next]--;
        if (inDegree[next] === 0) queue.push(next);
      }
    }
    return sorted.map(id => nodes.find(n => n.id === id)).filter(Boolean) as Node<WorkflowNodeData>[];
  }, [nodes, edges]);

  // ─── Find the primary user-input field ─────────────────────────────
  // Look for the first node that has a "query", "prompt", "message", "text", or "search" field
  const primaryField = useMemo(() => {
    const priorityKeys = ['query', 'prompt', 'message', 'text', 'search', 'body', 'input', 'url', 'topic'];
    for (const node of sortedNodes) {
      const def = NODE_REGISTRY[node.data.task];
      if (!def?.settingsSchema) continue;
      for (const pkey of priorityKeys) {
        const field = def.settingsSchema.find(f => f.key === pkey);
        if (field) return { nodeId: node.id, field, nodeLabel: def.label };
      }
    }
    // Fallback: first text/textarea field from any node
    for (const node of sortedNodes) {
      const def = NODE_REGISTRY[node.data.task];
      if (!def?.settingsSchema) continue;
      const field = def.settingsSchema.find(f =>
        (f.type === 'text' || f.type === 'textarea') &&
        !['action', 'modelId', 'loopType', 'loopPath'].includes(f.key)
      );
      if (field) return { nodeId: node.id, field, nodeLabel: def.label };
    }
    return null;
  }, [sortedNodes]);

  // ─── Workflow Description ──────────────────────────────────────────
  const workflowDescription = useMemo(() => {
    return sortedNodes
      .map(n => {
        const def = NODE_REGISTRY[n.data.task];
        return def?.icon ? `${def.icon} ${def.label}` : n.data.label;
      })
      .join('  →  ');
  }, [sortedNodes]);

  // ─── Get Final Output ──────────────────────────────────────────────
  const outputNode = useMemo(() => {
    for (let i = sortedNodes.length - 1; i >= 0; i--) {
      if (sortedNodes[i].data.output) return sortedNodes[i];
    }
    return null;
  }, [sortedNodes]);

  const formatOutput = (output: any): string => {
    if (!output) return '';
    if (typeof output === 'string') return output;
    if (output.text) return output.text;
    if (output.data?.text) return output.data.text;
    if (output.data?.results) {
      return output.data.results
        .map((r: any, i: number) => `${i + 1}. ${r.title || r.name || JSON.stringify(r)}`)
        .join('\n');
    }
    if (output.data) {
      if (typeof output.data === 'string') return output.data;
      return JSON.stringify(output.data, null, 2);
    }
    return JSON.stringify(output, null, 2);
  };

  // ─── Run Handler ───────────────────────────────────────────────────
  const handleRun = () => {
    // Push the user input into the primary field's node settings
    if (primaryField && userInput.trim()) {
      onUpdateSettings(primaryField.nodeId, { [primaryField.field.key]: userInput.trim() });
    }
    setTimeout(() => onRun(), 50);
  };

  // ─── Current Step (progress) ───────────────────────────────────────
  const currentStep = useMemo(() => {
    const running = sortedNodes.find(n => n.data.status === 'running');
    if (running) {
      const def = NODE_REGISTRY[running.data.task];
      return `${def?.icon || '⚙️'} ${def?.label || running.data.label}...`;
    }
    return null;
  }, [sortedNodes]);

  const errorNode = useMemo(() => {
    return sortedNodes.find(n => n.data.status === 'error');
  }, [sortedNodes]);

  // ─── Empty State ───────────────────────────────────────────────────
  if (nodes.length === 0) {
    return (
      <div className={`simple-mode ${theme}`}>
        <div className="simple-app-empty">
          <Sparkles className="w-12 h-12 opacity-20" />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, opacity: 0.6 }}>No Workflow Yet</h3>
          <p style={{ fontSize: '0.85rem', opacity: 0.4, maxWidth: 280, textAlign: 'center' }}>
            Use the prompt bar below to generate a workflow, or switch to Advanced mode to build one manually.
          </p>
        </div>
      </div>
    );
  }

  // ─── Render ────────────────────────────────────────────────────────
  return (
    <div className={`simple-mode ${theme}`}>
      {/* Workflow Pipeline Badge */}
      <div className="simple-app-pipeline">
        {workflowDescription}
      </div>

      {/* Main App Card */}
      <div className="simple-app-card">
        {/* Input */}
        {primaryField && (
          <div className="simple-app-input-area">
            <label className="simple-app-label">
              {primaryField.field.label || 'Input'}
            </label>
            <textarea
              className="simple-app-textarea"
              value={userInput || (nodes.find(n => n.id === primaryField.nodeId)?.data.settings?.[primaryField.field.key] || '')}
              onChange={e => setUserInput(e.target.value)}
              placeholder={primaryField.field.placeholder || `Enter your ${primaryField.field.label?.toLowerCase() || 'input'}...`}
              rows={3}
              onKeyDown={e => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !isRunning) {
                  e.preventDefault();
                  handleRun();
                }
              }}
            />
            <span className="simple-app-hint">Ctrl+Enter to run</span>
          </div>
        )}

        {/* Run Button */}
        <button
          className={`simple-app-run ${isRunning ? 'stopping' : ''}`}
          onClick={isRunning ? onStop : handleRun}
          disabled={!primaryField && !isRunning}
        >
          {isRunning ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              {currentStep || 'Processing...'}
            </>
          ) : (
            <>
              <Play className="w-5 h-5 fill-current" />
              Run
            </>
          )}
        </button>

        {/* Error */}
        {errorNode && (
          <div className="simple-app-error">
            <XCircle className="w-4 h-4" />
            {errorNode.data.error || 'An error occurred'}
          </div>
        )}

        {/* Output */}
        {outputNode && outputNode.data.output && (
          <div className="simple-app-output">
            <div className="simple-app-output-header">
              <CheckCircle2 className={`w-4 h-4 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
              <span>Result</span>
            </div>
            <div className="simple-app-output-body">
              {(() => {
                const text = formatOutput(outputNode.data.output);
                const isJson = text.trimStart().startsWith('{') || text.trimStart().startsWith('[');
                return isJson ? <pre>{text}</pre> : <p>{text}</p>;
              })()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
