/**
 * Enhanced Node Config Panel
 * Registry-driven configuration panel with multi-modal I/O support.
 * Settings are rendered dynamically from nodeRegistry.ts.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { X, Settings, Play, Loader2, Copy, Check, Trash2, Image, Music, Video, FileText, Download, Info, Zap, FileSpreadsheet } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { useActivityStore } from '@/store/activityStore';
import { WorkflowNodeData, MediaFile } from './WorkflowNode';
import { FileUploadService } from '@/services/fileUpload.service';
import { MediaPreview } from './MediaPreview';
import { NODE_REGISTRY, getDefaultSettings, NodeSettingsField, NodeDefinition } from '@/config/nodeRegistry';
import { FieldRenderer } from './settings/FieldRegistry';

// ─── Props ──────────────────────────────────────────────────────────────────

interface EnhancedNodeConfigPanelProps {
  node: {
    id: string;
    data: WorkflowNodeData;
  } | null;
  onClose: () => void;
  onRun: (nodeId: string, input: any, settings: any) => void;
  onDelete: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, updates: Partial<WorkflowNodeData>) => void;
  isRunning: boolean;
  hasIncomingConnections?: boolean;
}

// ─── Main Component ─────────────────────────────────────────────────────────

export const EnhancedNodeConfigPanel = ({
  node,
  onClose,
  onRun,
  onDelete,
  onUpdateNode,
  isRunning,
  hasIncomingConnections,
}: EnhancedNodeConfigPanelProps) => {
  const { theme } = useThemeStore();
  const { addActivity } = useActivityStore();

  // Core state
  const [activeTab, setActiveTab] = useState<'io' | 'settings'>('io');
  const [inputText, setInputText] = useState('');
  const [inputFiles, setInputFiles] = useState<MediaFile[]>([]);
  const [copied, setCopied] = useState(false);
  const [nodeSettings, setNodeSettings] = useState<Record<string, any>>({});
  const outputEndRef = useRef<HTMLDivElement>(null);

  // Get the registry definition for the current node's task
  const nodeDef: NodeDefinition | undefined = node ? NODE_REGISTRY[node.data.task] : undefined;

    const nodeSettingsString = JSON.stringify(node?.data.settings || {});
  
    // Initialize settings from node data or registry defaults
    useEffect(() => {
      if (!node) return;
      const defaults = getDefaultSettings(node.data.task);
      const existing = node.data.settings || {};
      setNodeSettings({ ...defaults, ...existing });
  
      // Initialize input from node data
      setInputText(node.data.input?.text || node.data.inputText || '');
      setInputFiles(node.data.input?.files || []);
  
      // Reset tab on node change — Tools/System nodes usually prioritize Settings
      const shouldPrioritizeSettings = nodeDef?.settingsSchema && nodeDef.settingsSchema.length > 0 &&
        (nodeDef.requiresInput === false || nodeDef.category === 'Tools');
      setActiveTab(shouldPrioritizeSettings ? 'settings' : 'io');
    }, [node?.id, node?.data.task, nodeDef, nodeSettingsString]);

  // Setting change handler — updates both local state and node data
  const handleSettingChange = useCallback((key: string, value: any) => {
    if (!node) return;
    setNodeSettings((prev) => ({ ...prev, [key]: value }));
    const nextSettings = { ...nodeSettings, [key]: value };
    onUpdateNode(node.id, {
      settings: { ...node.data.settings, ...nextSettings },
    });
  }, [node, nodeSettings, onUpdateNode]);

  // Run handler
  const handleRun = useCallback(() => {
    if (!node) return;

    // If the node data already has a structured input (e.g. from a custom panel), use it.
    // Otherwise fall back to the generic inputText.
    let runInput: any = node.data.input;
    if (typeof runInput !== 'object' || runInput === null) {
      runInput = inputText || (hasIncomingConnections ? '__USE_UPSTREAM__' : '');
    } else {
      // Merge with inputText if it's not empty (unlikely with custom panels but good for safety)
      if (inputText) {
        runInput = { ...runInput, text: inputText };
      }
    }

    onRun(node.id, runInput, { ...nodeSettings, inputFiles });
  }, [node, inputText, nodeSettings, inputFiles, hasIncomingConnections, onRun]);

  // Copy output
  const handleCopy = useCallback(() => {
    if (!node?.data.output) return;
    const text = typeof node.data.output === 'string'
      ? node.data.output
      : node.data.output.text || JSON.stringify(node.data.output.data, null, 2) || '';
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [node]);

  // File upload handler
  const handleFileUpload = useCallback(async (files: File[]) => {
    if (!node) return;
    try {
      const results = await FileUploadService.uploadFiles(files);
      const uploadedFiles: MediaFile[] = results.map((result: any, i: number) => ({
        id: result?.id || crypto.randomUUID(),
        name: files[i].name,
        type: files[i].type.startsWith('image/') ? 'image' :
          files[i].type.startsWith('audio/') ? 'audio' :
            files[i].type.startsWith('video/') ? 'video' :
              files[i].type.includes('pdf') ? 'document' : 'other',
        url: result?.url || URL.createObjectURL(files[i]),
        size: files[i].size,
        mimeType: files[i].type,
      }));
      setInputFiles((prev) => [...prev, ...uploadedFiles]);
      onUpdateNode(node.id, {
        input: { ...node.data.input, files: [...(node.data.input?.files || []), ...uploadedFiles] },
      });
      addActivity({ type: 'activity', title: 'Files Uploaded', description: `${files.length} file(s) uploaded`, status: 'completed' });
    } catch (err: any) {
      addActivity({ type: 'activity', title: 'Upload Failed', description: err.message, status: 'error' });
    }
  }, [node, onUpdateNode, addActivity]);
  
  // Dynamic Template Downloader
  const handleDownloadTemplate = useCallback(() => {
    if (!node || !nodeDef?.settingsSchema) return;
    
    // Headers are the config keys
    const headers = nodeDef.settingsSchema.map(s => s.key).join(',');
    // Add one example row based on placeholders or labels
    const example = nodeDef.settingsSchema.map(s => `"${s.placeholder || s.label || ''}"`).join(',');
    
    const csvContent = `${headers}\n${example}`;
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${node.data.task.split('.').pop()}_template.csv`;
    link.click();
    URL.revokeObjectURL(url);
    
    addActivity({ type: 'activity', title: 'Template Downloaded', description: 'CSV template is ready', status: 'completed' });
  }, [nodeDef, node?.data.task, addActivity]);

  if (!node) return null;

  const outputData = node.data.output;
  const outputText = typeof outputData === 'string'
    ? outputData
    : outputData?.text || (outputData?.data ? JSON.stringify(outputData.data, null, 2) : '');

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <div
      className={`fixed right-0 top-0 h-full w-[400px] z-50 shadow-2xl flex flex-col glass-effect !border-l-white/10 ${theme === 'light'
        ? 'bg-white'
        : 'bg-[#0f141c]'
        }`}
    >
      {/* Header - Compact */}
      <div className={`px-4 py-3 border-b flex items-center justify-between ${theme === 'light' 
        ? 'bg-gray-50 border-gray-200' 
        : 'bg-black/20 border-white/10'
        }`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-base ${
            theme === 'light' ? 'bg-white border border-gray-200' : 'bg-white/5 border border-white/10'
          }`}>
            {nodeDef?.icon || '⚙️'}
          </div>
          <div className="min-w-0">
            <h3 className={`text-sm font-bold truncate ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              {node.data.label}
            </h3>
            <p className={`text-[9px] font-medium uppercase tracking-wider opacity-50 ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
              {nodeDef?.category || 'Node'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              inputFiles.forEach(f => {
                if ((f as any).serverId) FileUploadService.deleteFile((f as any).serverId).catch(e => console.error(e));
              });
              onDelete(node.id);
            }}
            className={`p-1 rounded-md transition-all ${theme === 'light' ? 'hover:bg-red-50 text-red-500' : 'hover:bg-red-500/10 text-red-400'}`}
            title="Delete node"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            className={`p-1 rounded-md transition-all ${theme === 'light' ? 'hover:bg-gray-100 text-gray-400' : 'hover:bg-white/5 text-gray-400'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

        {/* ─── Check for node-specific custom panel ─────────────────────── */}
        {(() => {
          // Look for a custom ConfigPanel export from the node module
          const nodeModules = import.meta.glob('@/nodes/**/index.ts', { eager: true });
          let CustomPanel: any = null;
          for (const mod of Object.values(nodeModules) as any[]) {
            if (mod.metadata?.id === node.data.task && mod.ConfigPanel) {
              CustomPanel = mod.ConfigPanel;
              break;
            }
          }

          if (CustomPanel) {
            // Render the custom panel — no tabs, just scroll content + footer
            return (
              <div className="flex-1 overflow-y-auto p-4">
                <CustomPanel
                  node={node}
                  nodeSettings={nodeSettings}
                  onSettingChange={handleSettingChange}
                  onUpdateNode={onUpdateNode}
                  theme={theme}
                  isRunning={isRunning}
                />
              </div>
            );
          }

          // ─── Generic tab layout (for nodes without a custom panel) ────
          const hasSettings = nodeDef && nodeDef.settingsSchema && nodeDef.settingsSchema.length > 0;
          const isTrigger = nodeDef?.isTrigger === true;

          return (
            <>
              {/* Tabs */}
              {hasSettings && !isTrigger && (
                <div className={`flex p-1 mx-4 mt-4 rounded-xl ${theme === 'light' ? 'bg-gray-100' : 'bg-white/5'}`}>
                  {(['io', 'settings'] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`flex-1 py-2 text-xs font-bold transition-all rounded-lg relative ${activeTab === tab
                        ? theme === 'light' ? 'bg-white text-purple-700 shadow-sm' : 'bg-white/10 text-white shadow-lg'
                        : theme === 'light' ? 'text-gray-500 hover:text-gray-700' : 'text-gray-500 hover:text-gray-300'
                        }`}
                    >
                      {tab === 'io' ? 'Input & Output' : 'Settings'}
                    </button>
                  ))}
                </div>
              )}

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">

                {/* ─── I/O Tab (Input + Output) ──────────────────────────────────────────────── */}
                {activeTab === 'io' && !isTrigger && (
                  <div className="space-y-6">

                    {/* --- INPUT SECTION --- */}
                    <div className="space-y-4">
                      {/* Text input */}
                      {nodeDef?.id !== 'file-upload' && (
                        <div>
                          <label className={`text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                            }`}>
                            Text Input
                          </label>
                          <textarea
                            className={`w-full px-2.5 py-2 text-xs rounded-md border resize-y min-h-[100px] ${theme === 'light'
                              ? 'bg-white border-gray-300 text-gray-900'
                              : 'bg-white/5 border-white/10 text-white'
                              }`}
                            value={inputText}
                            onChange={(e) => {
                              setInputText(e.target.value);
                              onUpdateNode(node.id, {
                                input: { ...node.data.input, text: e.target.value },
                                inputText: e.target.value,
                              });
                            }}
                            placeholder={
                              hasIncomingConnections
                                ? 'Connected — input will come from upstream node. You can also type additional input here.'
                                : 'Enter input text...'
                            }
                          />
                        </div>
                      )}

                      {/* File Upload */}
                      {nodeDef && (nodeDef.id === 'file-upload' || nodeDef.inputs.some(p => ['image', 'audio', 'video', 'document', 'any'].includes(p.type))) && (
                        <div>
                          <label className={`text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                            }`}>
                            File Input
                          </label>
                          <div
                            className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors cursor-pointer ${theme === 'light'
                              ? 'border-gray-300 hover:border-purple-400 bg-gray-50'
                              : 'border-white/10 hover:border-purple-500 bg-white/5'
                              }`}
                            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const files = Array.from(e.dataTransfer.files);
                              if (files.length > 0) handleFileUpload(files);
                            }}
                            onClick={() => {
                              const input = document.createElement('input');
                              input.type = 'file';
                              input.multiple = true;
                              input.onchange = (e) => {
                                const files = Array.from((e.target as HTMLInputElement).files || []);
                                if (files.length > 0) handleFileUpload(files);
                              };
                              input.click();
                            }}
                          >
                            <p className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                              Drop files here or click to upload
                            </p>
                          </div>

                          {/* Uploaded files list */}
                          {inputFiles.length > 0 && (
                            <div className="mt-2 space-y-1">
                              {inputFiles.map((file, idx) => (
                                <div
                                  key={file.id || idx}
                                  className={`flex items-center justify-between px-2 py-1.5 rounded text-xs ${theme === 'light' ? 'bg-gray-100' : 'bg-white/5'
                                    }`}
                                >
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    {file.type === 'image' && <Image className="w-3 h-3 text-green-500" />}
                                    {file.type === 'audio' && <Music className="w-3 h-3 text-blue-500" />}
                                    {file.type === 'video' && <Video className="w-3 h-3 text-purple-500" />}
                                    {file.type === 'document' && <FileText className="w-3 h-3 text-orange-500" />}
                                    <span className={`truncate ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`}>
                                      {file.name}
                                    </span>
                                  </div>
                                  <button
                                    onClick={() => {
                                      const fileToRemove = inputFiles[idx];
                                      if ((fileToRemove as any).serverId) {
                                        FileUploadService.deleteFile((fileToRemove as any).serverId).catch(e => console.error(e));
                                      }
                                      const newFiles = inputFiles.filter((_, i) => i !== idx);
                                      setInputFiles(newFiles);
                                      onUpdateNode(node.id, { input: { ...node.data.input, files: newFiles } });
                                    }}
                                    className="text-red-400 hover:text-red-500"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Connection info */}
                      {hasIncomingConnections && (
                        <div className={`flex items-start gap-2 px-3 py-2 rounded-md text-[10px] ${theme === 'light' ? 'bg-blue-50 text-blue-700' : 'bg-blue-900/20 text-blue-300'
                          }`}>
                          <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                          <span>This node has incoming connections. Input will be received from upstream nodes.</span>
                        </div>
                      )}

                      {/* Input ports info */}
                      {nodeDef && nodeDef.inputs.length > 0 && (
                        <div className={`p-3 rounded-md ${theme === 'light' ? 'bg-gray-50' : 'bg-white/5'
                          }`}>
                          <p className={`text-[10px] font-medium mb-2 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                            }`}>
                            Expected Inputs
                          </p>
                          {nodeDef.inputs.map((port, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 mb-1">
                              <span className={`inline-block w-1.5 h-1.5 rounded-full ${port.required ? 'bg-red-500' : 'bg-gray-400'
                                }`} />
                              <span className={`text-[10px] ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                                }`}>
                                <strong>{port.name}</strong> ({port.type}){port.required && ' *'} — {port.description || ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Divider */}
                    <div className={`h-px w-full ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'}`} />

                    {/* --- OUTPUT SECTION --- */}
                    <div className="space-y-3">
                      {/* Status */}
                      <div className={`flex items-center gap-2 text-xs ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                        }`}>
                        <span>Status:</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${node.data.status === 'success'
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                          : node.data.status === 'error'
                            ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                            : node.data.status === 'running'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                              : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                          }`}>
                          {node.data.status || 'idle'}
                        </span>
                      </div>

                      {/* Text output (Always Visible) */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className={`text-[11px] font-medium ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`}>
                            Output
                          </label>
                          {outputText && (
                            <button
                              onClick={handleCopy}
                              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] transition-colors ${theme === 'light' ? 'hover:bg-gray-100 text-gray-500' : 'hover:bg-white/10 text-gray-400'
                                }`}
                            >
                              {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                              {copied ? 'Copied' : 'Copy'}
                            </button>
                          )}
                        </div>
                        <div className={`p-3 rounded-md text-xs font-mono whitespace-pre-wrap max-h-[300px] overflow-y-auto ${theme === 'light'
                          ? 'bg-gray-50 text-gray-800 border border-gray-200'
                          : 'bg-white/5 text-gray-200 border border-white/10'
                          }`}>
                          {isRunning ? (
                            <div className="flex items-center gap-2 text-blue-500">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span className="animate-pulse">Waiting for response...</span>
                            </div>
                          ) : outputText ? (
                            outputText
                          ) : (
                            <span className="opacity-50 italic">No output yet. Run the node to see results.</span>
                          )}
                        </div>
                      </div>

                      {/* File outputs */}
                      {outputData?.files && outputData.files.length > 0 && (
                        <div>
                          <label className={`text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                            }`}>
                            Output Files
                          </label>
                          <div className="space-y-2">
                            {outputData.files.map((file: MediaFile, idx: number) => (
                              <div key={file.id || idx}>
                                <MediaPreview file={file} />
                                <a
                                  href={file.url}
                                  download={file.name}
                                  className={`flex items-center gap-1 mt-1 px-2 py-1 rounded text-[10px] transition-colors ${theme === 'light'
                                    ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                                    }`}
                                >
                                  <Download className="w-3 h-3" /> Download {file.name}
                                </a>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Empty state */}
                      {!outputText && (!outputData?.files || outputData.files.length === 0) && (
                        <div className={`text-center py-8 ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'
                          }`}>
                          <p className="text-xs">No output yet</p>
                          <p className="text-[10px] mt-1 opacity-75">Run the node to see results</p>
                        </div>
                      )}

                      <div ref={outputEndRef} />
                    </div>
                  </div>
                )}

                {/* ─── Settings Tab ───────────────────────────────────────────── */}
                {(activeTab === 'settings' || isTrigger) && (
                  <div className="space-y-3">
                    {isTrigger && (
                      <div className={`p-3 rounded-md mb-4 ${theme === 'light' ? 'bg-green-50/50 border border-green-200' : 'bg-green-500/5 border border-green-500/20'}`}>
                        <div className="flex items-center gap-2 mb-1">
                          <Zap className="w-3.5 h-3.5 text-green-500" />
                          <span className={`text-[11px] font-bold ${theme === 'light' ? 'text-green-800' : 'text-green-400'}`}>Trigger Configuration</span>
                        </div>
                        <p className={`text-[10px] ${theme === 'light' ? 'text-green-600/80' : 'text-green-400/60'}`}>This node starts the workflow automatically when an event occurs.</p>
                      </div>
                    )}
                    {nodeDef && nodeDef.settingsSchema.length > 0 ? (
                      <>
                        {/* Group fields if they have group property */}
                        {(() => {
                          // ─── Action-dependent field filtering ─────────────────
                          // If the node module exports an actionFieldMap, only show
                          // fields relevant to the currently selected action.
                          const nodeModules = import.meta.glob('@/nodes/**/index.ts', { eager: true });
                          let visibleKeys: string[] | null = null;

                          for (const mod of Object.values(nodeModules) as any[]) {
                            if (mod.metadata?.id === node.data.task && mod.actionFieldMap) {
                              const currentAction = nodeSettings.action || mod.metadata.settingsSchema?.[0]?.default;
                              if (currentAction && mod.actionFieldMap[currentAction]) {
                                visibleKeys = ['action', ...mod.actionFieldMap[currentAction]];
                              }
                              break;
                            }
                          }

                          const allFields = nodeDef.settingsSchema.filter(
                            (f) => !visibleKeys || visibleKeys.includes(f.key)
                          );

                          const groups: Record<string, NodeSettingsField[]> = {};
                          const ungrouped: NodeSettingsField[] = [];
                          for (const field of allFields) {
                            if (field.group) {
                              if (!groups[field.group]) groups[field.group] = [];
                              groups[field.group].push(field);
                            } else {
                              ungrouped.push(field);
                            }
                          }

                          return (
                            <>
                              {/* Ungrouped fields first */}
                              {ungrouped.map((field) => (
                                <FieldRenderer
                                  key={field.key}
                                  field={field}
                                  value={nodeSettings[field.key]}
                                  onChange={handleSettingChange}
                                  theme={theme}
                                />
                              ))}

                              {/* Grouped fields */}
                              {Object.entries(groups).map(([groupName, fields]) => (
                                <div key={groupName} className={`p-3 rounded-md ${theme === 'light' ? 'bg-gray-50' : 'bg-white/5'
                                  }`}>
                                  <p className={`text-[10px] font-medium mb-2 uppercase tracking-wider ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'
                                    }`}>
                                    {groupName}
                                  </p>
                                  <div className="space-y-3">
                                    {fields.map((field) => (
                                      <FieldRenderer
                                        key={field.key}
                                        field={field}
                                        value={nodeSettings[field.key]}
                                        onChange={handleSettingChange}
                                        theme={theme}
                                      />
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </>
                          );
                        })()}
                      </>
                    ) : (
                      <div className={`text-center py-8 ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'
                        }`}>
                        <Settings className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-xs">No configurable settings</p>
                        <p className="text-[10px] mt-1 opacity-75">This node uses defaults or upstream input</p>
                      </div>
                    )}

                    {/* Output ports info */}
                    {nodeDef && nodeDef.outputs.length > 0 && (
                      <div className={`p-3 rounded-md mt-4 ${theme === 'light' ? 'bg-gray-50' : 'bg-white/5'
                        }`}>
                        <p className={`text-[10px] font-medium mb-2 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                          }`}>
                          Outputs
                        </p>
                        {nodeDef.outputs.map((port, idx) => (
                          <div key={idx} className="flex items-center gap-1.5 mb-1">
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-500" />
                            <span className={`text-[10px] ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                              <strong>{port.name}</strong> ({port.type}) — {port.description || ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ─── Output Section for Triggers (Always visible) ─────────────── */}
                {isTrigger && (
                  <div className="space-y-3 pt-4 border-t border-white/5">
                    <div className="flex items-center justify-between mb-1">
                      <label className={`text-[11px] font-bold ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`}>
                        Trigger Event Log
                      </label>
                      {outputText && (
                        <button
                          onClick={handleCopy}
                          className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] transition-colors ${theme === 'light' ? 'hover:bg-gray-100 text-gray-500' : 'hover:bg-white/10 text-gray-400'}`}
                        >
                          {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                      )}
                    </div>
                    <div className={`p-3 rounded-md text-xs font-mono whitespace-pre-wrap max-h-[300px] overflow-y-auto ${theme === 'light'
                      ? 'bg-gray-50 text-gray-800 border border-gray-200'
                      : 'bg-white/5 text-gray-200 border border-white/10'
                      }`}>
                      {outputText ? outputText : <span className="opacity-50 italic">No events detected yet.</span>}
                    </div>
                  </div>
                )}
              </div>
            </>
          );
        })()}

        {/* Footer — Always pinned at bottom */}
        <div className={`flex-shrink-0 px-3 py-3 border-t ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/10 bg-black/40'}`}>
          <div className="space-y-2 mb-3">
            {/* State Persistence */}
            <label className={`flex items-center gap-2 cursor-pointer px-2 py-1.5 rounded ${
              theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/5'
            }`}>
              <input
                type="checkbox"
                checked={node.data.persistState || false}
                onChange={(e) => onUpdateNode(node.id, { persistState: e.target.checked })}
                className="w-3.5 h-3.5 rounded border-gray-300 text-purple-600 focus:ring-purple-500 accent-purple-600"
              />
              <span className={`text-[11px] font-medium ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`}>
                💾 State Persistence
              </span>
            </label>

            {/* Receive Config — prominent */}
            <label className={`flex items-start gap-2 cursor-pointer px-2 py-1.5 rounded border ${
              node.data.receiveConfig
                ? (theme === 'light' ? 'bg-purple-50 border-purple-200' : 'bg-purple-900/20 border-purple-500/30')
                : (theme === 'light' ? 'border-transparent hover:bg-gray-100' : 'border-transparent hover:bg-white/5')
            }`}>
              <input
                type="checkbox"
                checked={node.data.receiveConfig || false}
                onChange={(e) => onUpdateNode(node.id, { receiveConfig: e.target.checked })}
                className="w-3.5 h-3.5 mt-0.5 rounded border-gray-300 text-purple-600 focus:ring-purple-500 accent-purple-600"
              />
              <div>
                <span className={`text-[11px] font-semibold block ${theme === 'light' ? 'text-gray-800' : 'text-gray-200'}`}>
                  📡 Receive Configuration
                </span>
                <span className={`text-[9px] block mt-0.5 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                  Allow previous node to configure this node via JSON/CSV data
                </span>
              </div>
            </label>

            {node.data.receiveConfig && nodeDef?.settingsSchema && nodeDef.settingsSchema.length > 0 && (
              <div className={`mx-2 p-2 rounded border text-[10px] leading-relaxed ${
                theme === 'light' ? 'bg-purple-50 border-purple-100 text-purple-800' : 'bg-purple-900/10 border-purple-500/20 text-purple-300'
              }`}>
                <div className="flex items-center gap-1 mb-1 font-bold uppercase tracking-wider text-[9px]">
                  <Zap className="w-3 h-3" />
                  Config Keys
                </div>
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {nodeDef.settingsSchema.map(s => (
                    <code key={s.key} className={`px-1 rounded text-[9px] ${theme === 'light' ? 'bg-purple-100' : 'bg-white/10'}`}>
                      {s.key}
                    </code>
                  ))}
                </div>
                <button
                  onClick={handleDownloadTemplate}
                  className={`w-full flex items-center justify-center gap-1 py-1 rounded border text-[9px] font-bold ${
                    theme === 'light' 
                      ? 'bg-white border-purple-200 text-purple-600 hover:bg-purple-50' 
                      : 'bg-white/5 border-white/10 text-purple-300 hover:bg-white/10'
                  }`}
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  Download CSV Template
                </button>
              </div>
            )}
          </div>

          <button
            onClick={handleRun}
            disabled={isRunning}
            className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition-all ${isRunning ? 'opacity-50 cursor-not-allowed' : ''} bg-purple-600 text-white hover:bg-purple-700`}
          >
            {isRunning ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Executing...
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Run Node
              </>
            )}
          </button>
        </div>
      </div>
  );
};

export default EnhancedNodeConfigPanel;
