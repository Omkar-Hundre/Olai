/**
 * Loop Node — Custom Config Panel
 * 
 * Flexible UI for iterating over CSV rows, text segments, or numeric counts.
 * Includes iteration tracking and progress visualization.
 */

import { List, Type, Hash, Loader2, CheckCircle2, Circle, FileStack, Binary, Brackets } from 'lucide-react';

interface ConfigPanelProps {
  node: { id: string; data: any };
  nodeSettings: Record<string, any>;
  onSettingChange: (key: string, value: any) => void;
  theme: string;
  isRunning?: boolean;
}

const LoopConfigPanel = ({ node, nodeSettings, onSettingChange, theme, isRunning }: ConfigPanelProps) => {
  // Progress tracking (will be updated via node data during execution)
  const currentIndex = node.data.currentIndex || 0;
  const totalIterations = node.data.totalIterations || 0;
  const progressPercent = totalIterations > 0 ? Math.round((currentIndex / totalIterations) * 100) : 0;

  const inputCls = `w-full px-3 py-2 text-xs rounded-lg border transition-colors outline-none ${
    theme === 'light'
      ? 'bg-white border-gray-300 text-gray-900 focus:border-purple-500'
      : 'bg-white/5 border-white/10 text-white focus:border-purple-500'
  }`;

  const selectCls = `w-full px-3 py-2 text-xs rounded-lg border transition-colors outline-none appearance-none ${
    theme === 'light'
      ? 'bg-white border-gray-300 text-gray-900 focus:border-purple-500'
      : 'bg-white/5 border-white/10 text-white focus:border-purple-500'
  }`;

  const labelCls = `text-[11px] font-medium mb-1 block ${
    theme === 'light' ? 'text-gray-700' : 'text-gray-300'
  }`;

  return (
    <div className="space-y-4">
      {/* ─── Loop Type Selection ───────────────────────────────────── */}
      <div>
        <label className={labelCls}>Loop Execution Type</label>
        <div className="relative">
          <select
            className={selectCls}
            value={nodeSettings.loopType || 'list'}
            onChange={(e) => onSettingChange('loopType', e.target.value)}
          >
            <option value="list">CSV / List (Each Item)</option>
            <option value="text">Text (Split into segments)</option>
            <option value="count">Counter (Run N times)</option>
            <option value="indices">Indices (Range e.g. 1-10, 15)</option>
            <option value="json">JSON Array (Auto-parse)</option>
            <option value="files">Files (Iterate attachments)</option>
          </select>
          <div className="absolute right-3 top-2.5 pointer-events-none opacity-50">
            {nodeSettings.loopType === 'list' && <List className="w-3.5 h-3.5" />}
            {nodeSettings.loopType === 'text' && <Type className="w-3.5 h-3.5" />}
            {nodeSettings.loopType === 'count' && <Hash className="w-3.5 h-3.5" />}
            {nodeSettings.loopType === 'indices' && <Binary className="w-3.5 h-3.5" />}
            {nodeSettings.loopType === 'json' && <Brackets className="w-3.5 h-3.5" />}
            {nodeSettings.loopType === 'files' && <FileStack className="w-3.5 h-3.5" />}
          </div>
        </div>
      </div>

      {/* ─── Conditional Settings ──────────────────────────────────── */}
      {nodeSettings.loopType === 'text' && (
        <div className="space-y-3 p-3 rounded-lg border border-purple-500/20 bg-purple-500/5">
          <div>
            <label className={labelCls}>Split Text By</label>
            <select
              className={selectCls}
              value={nodeSettings.splitBy || 'line'}
              onChange={(e) => onSettingChange('splitBy', e.target.value)}
            >
              <option value="line">Lines (New Line)</option>
              <option value="word">Words (Spaces)</option>
              <option value="custom">Custom Marker</option>
            </select>
          </div>
          {nodeSettings.splitBy === 'custom' && (
            <div>
              <label className={labelCls}>Custom Marker</label>
              <input
                type="text"
                className={inputCls}
                placeholder="e.g. | or ; or [BREAK]"
                value={nodeSettings.customMarker || ''}
                onChange={(e) => onSettingChange('customMarker', e.target.value)}
              />
            </div>
          )}
        </div>
      )}

      {nodeSettings.loopType === 'indices' && (
        <div className="p-3 rounded-lg border border-purple-500/20 bg-purple-500/5">
          <label className={labelCls}>Indices / Range List</label>
          <input
            type="text"
            className={inputCls}
            placeholder="e.g. 1-5, 8, 10-12"
            value={nodeSettings.indicesConfig || ''}
            onChange={(e) => onSettingChange('indicesConfig', e.target.value)}
          />
          <p className="text-[9px] mt-1 opacity-50 italic">Process specific item numbers from the input.</p>
        </div>
      )}

      {nodeSettings.loopType === 'json' && (
        <div className="space-y-3 p-3 rounded-lg border border-purple-500/20 bg-purple-500/5">
          <div>
            <label className={labelCls}>JSON Array Path (Optional)</label>
            <input
              type="text"
              className={inputCls}
              placeholder="e.g. results.items"
              value={nodeSettings.jsonPath || ''}
              onChange={(e) => onSettingChange('jsonPath', e.target.value)}
            />
          </div>
          <p className="text-[9px] opacity-50 italic">Parses the input text as JSON and iterates over the array found at this path.</p>
        </div>
      )}

      {nodeSettings.loopType === 'files' && (
        <div className="p-3 rounded-lg border border-blue-500/20 bg-blue-500/5">
          <p className="text-[10px] font-medium text-blue-400">📎 File Iteration Mode</p>
          <p className="text-[9px] opacity-60 mt-1">This mode will take all files attached/forwarded to this node and process them one by one.</p>
        </div>
      )}

      {nodeSettings.loopType === 'count' && (
        <div className="p-3 rounded-lg border border-purple-500/20 bg-purple-500/5">
          <label className={labelCls}>Iterations Count</label>
          <input
            type="number"
            min="1"
            className={inputCls}
            value={nodeSettings.iterationsCount || 1}
            onChange={(e) => onSettingChange('iterationsCount', parseInt(e.target.value) || 1)}
          />
        </div>
      )}

      {/* ─── Progress Tracking Interface ────────────────────────────── */}
      <div className={`rounded-xl border p-4 ${
        theme === 'light' ? 'bg-white border-gray-200 shadow-sm' : 'bg-white/5 border-white/10'
      }`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-lg ${theme === 'light' ? 'bg-purple-50 text-purple-600' : 'bg-purple-500/20 text-purple-400'}`}>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold">Iteration Progress</span>
          </div>
          {isRunning ? (
            <div className="flex items-center gap-1.5 text-[10px] text-purple-500 font-medium">
              <Loader2 className="w-3 h-3 animate-spin" />
              RUNNING
            </div>
          ) : (
            <span className={`text-[10px] uppercase tracking-wider font-bold ${
              currentIndex === totalIterations && totalIterations > 0 ? 'text-green-500' : 'opacity-40'
            }`}>
              {currentIndex === totalIterations && totalIterations > 0 ? 'Completed' : 'Idle'}
            </span>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-end">
            <div className="space-y-0.5">
              <p className={`text-[10px] uppercase tracking-tighter opacity-50 font-bold`}>Current Status</p>
              <p className="text-sm font-mono font-bold">
                {currentIndex} <span className="text-[10px] opacity-40 font-normal">/ {totalIterations || '?'}</span>
              </p>
            </div>
            <div className={`text-right ${isRunning ? 'animate-pulse' : ''}`}>
               <p className="text-lg font-black leading-none">{progressPercent}%</p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className={`h-2 w-full rounded-full overflow-hidden ${theme === 'light' ? 'bg-gray-100' : 'bg-white/5'}`}>
            <div 
              className="h-full bg-gradient-to-r from-purple-600 to-indigo-500 transition-all duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Status Indicators */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className={`flex items-center gap-1.5 p-2 rounded-lg border ${
              theme === 'light' ? 'bg-gray-50 border-gray-100' : 'bg-black/20 border-white/5'
            }`}>
              <Circle className={`w-2.5 h-2.5 ${currentIndex > 0 ? 'fill-purple-500 text-purple-500' : 'text-gray-500'}`} />
              <span className="text-[9px] uppercase font-bold opacity-60">First Segment</span>
            </div>
            <div className={`flex items-center gap-1.5 p-2 rounded-lg border ${
              theme === 'light' ? 'bg-gray-50 border-gray-100' : 'bg-black/20 border-white/5'
            }`}>
              <Circle className={`w-2.5 h-2.5 ${currentIndex === totalIterations && totalIterations > 0 ? 'fill-green-500 text-green-500' : 'text-gray-500'}`} />
              <span className="text-[9px] uppercase font-bold opacity-60">Last Segment</span>
            </div>
          </div>
        </div>
      </div>

      <div className={`p-3 rounded-lg border text-[11px] leading-relaxed ${
        theme === 'light' ? 'bg-blue-50 border-blue-100 text-blue-700' : 'bg-blue-500/10 border-blue-500/20 text-blue-400'
      }`}>
        <p className="font-semibold mb-1">💡 Flexible Logic Foundation</p>
        <p className="opacity-80">
          This node waits for all downstream tasks to finish before moving to the next iteration. 
          Use it to process lists row-by-row or split large text into smaller chunks.
        </p>
      </div>
    </div>
  );
};

export default LoopConfigPanel;
