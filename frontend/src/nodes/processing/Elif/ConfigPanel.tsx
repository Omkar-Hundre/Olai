/**
 * Elif (Multi-Branch) Node — Config Panel
 *
 * Unified single-tab view. Lets the user define N conditions and see which branch was taken.
 * Dynamically adds/removes branches and syncs the metadata outputs so WorkflowNode renders
 * the correct handles.
 */

import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, ArrowRight, HelpCircle, Check, AlertTriangle } from 'lucide-react';

interface Branch {
  name: string;
  condition: string;
}

interface ConfigPanelProps {
  node: { id: string; data: any };
  nodeSettings: Record<string, any>;
  onSettingChange: (key: string, value: any) => void;
  onUpdateNode: (nodeId: string, updates: any) => void;
  theme: string;
  isRunning?: boolean;
}

const ElifConfigPanel = ({ node, nodeSettings, onSettingChange, onUpdateNode, theme }: ConfigPanelProps) => {
  // Parse branches from settings
  const parseBranches = useCallback((): Branch[] => {
    try {
      const raw = nodeSettings.branches || '[]';
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [nodeSettings.branches]);

  const [branches, setBranches] = useState<Branch[]>(parseBranches);

  useEffect(() => {
    setBranches(parseBranches());
  }, [parseBranches]);

  // Sync branches to settings AND update the node's outputs so WorkflowNode renders dynamic handles
  const syncBranches = useCallback(
    (updated: Branch[]) => {
      setBranches(updated);
      onSettingChange('branches', JSON.stringify(updated, null, 2));

      // Dynamically update outputs array so WorkflowNode renders the right handles
      const dynamicOutputs = [
        ...updated.map((b) => ({ name: b.name, type: 'any', description: b.condition })),
        { name: 'else', type: 'any', description: 'Fallback when no condition matches' },
      ];
      onUpdateNode(node.id, { dynamicOutputs });
    },
    [node.id, onSettingChange, onUpdateNode]
  );

  const addBranch = () => {
    const nextNum = branches.length + 1;
    syncBranches([...branches, { name: `branch_${nextNum}`, condition: '' }]);
  };

  const removeBranch = (index: number) => {
    syncBranches(branches.filter((_, i) => i !== index));
  };

  const updateBranch = (index: number, field: 'name' | 'condition', value: string) => {
    const updated = [...branches];
    updated[index] = { ...updated[index], [field]: value };
    syncBranches(updated);
  };

  // Determine output state
  const outputData = node.data.output;
  const selectedBranch = outputData?.selectedOutput;

  const cardBg = theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-white/[0.02] border-white/5';
  const inputCls = `w-full px-2.5 py-1.5 text-[11px] rounded-lg border outline-none transition-all ${
    theme === 'light'
      ? 'bg-white border-gray-200 text-gray-800 focus:border-purple-400 focus:ring-1 focus:ring-purple-200'
      : 'bg-black/30 border-white/10 text-gray-200 focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20'
  }`;

  return (
    <div className="space-y-4">
      {/* Help Section */}
      <div
        className={`p-3 rounded-xl border ${
          theme === 'light' ? 'bg-indigo-50/50 border-indigo-100' : 'bg-indigo-500/5 border-indigo-500/20'
        }`}
      >
        <div className="flex items-center gap-2 mb-1">
          <HelpCircle className={`w-3.5 h-3.5 ${theme === 'light' ? 'text-indigo-600' : 'text-indigo-400'}`} />
          <span className={`text-[11px] font-bold ${theme === 'light' ? 'text-indigo-800' : 'text-indigo-300'}`}>
            Multi-Way Branching
          </span>
        </div>
        <p className={`text-[10px] leading-relaxed ${theme === 'light' ? 'text-indigo-600/80' : 'text-indigo-300/70'}`}>
          Conditions are evaluated <strong>top-to-bottom</strong>. The first truthy condition wins. If none match, the
          <strong> ELSE</strong> branch is taken.
        </p>
      </div>

      {/* Branch List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span
            className={`text-[10px] font-bold uppercase tracking-[0.1em] ${
              theme === 'light' ? 'text-gray-500' : 'text-gray-400'
            }`}
          >
            Conditions ({branches.length})
          </span>
          <button
            onClick={addBranch}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition-colors ${
              theme === 'light'
                ? 'bg-purple-50 text-purple-600 hover:bg-purple-100 border border-purple-200'
                : 'bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 border border-purple-500/20'
            }`}
          >
            <Plus className="w-3 h-3" />
            Add Branch
          </button>
        </div>

        {branches.map((branch, idx) => {
          const isSelected = selectedBranch === branch.name;
          return (
            <div
              key={idx}
              className={`p-3 rounded-xl border transition-all ${
                isSelected
                  ? theme === 'light'
                    ? 'bg-emerald-50 border-emerald-200 shadow-sm'
                    : 'bg-emerald-500/5 border-emerald-500/30'
                  : cardBg
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center text-[9px] font-bold ${
                    isSelected
                      ? 'bg-emerald-500 text-white'
                      : theme === 'light'
                      ? 'bg-gray-200 text-gray-500'
                      : 'bg-white/10 text-gray-400'
                  }`}
                >
                  {isSelected ? <Check className="w-3 h-3" /> : idx + 1}
                </div>

                {/* Branch Name */}
                <input
                  value={branch.name}
                  onChange={(e) => updateBranch(idx, 'name', e.target.value.replace(/\s/g, '_'))}
                  className={`${inputCls} !w-28 font-mono`}
                  placeholder="branch_name"
                />

                <ArrowRight className={`w-3 h-3 flex-shrink-0 ${theme === 'light' ? 'text-gray-300' : 'text-gray-600'}`} />

                {/* Remove */}
                <button
                  onClick={() => removeBranch(idx)}
                  className={`p-1 rounded-md transition-colors ml-auto ${
                    theme === 'light' ? 'hover:bg-red-50 text-red-400' : 'hover:bg-red-500/10 text-red-400/60'
                  }`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              {/* Condition */}
              <textarea
                value={branch.condition}
                onChange={(e) => updateBranch(idx, 'condition', e.target.value)}
                spellCheck={false}
                rows={2}
                className={`${inputCls} font-mono resize-none`}
                style={{ fontFamily: "'Fira Code', 'Consolas', monospace" }}
                placeholder={`e.g. input.data.status === 'active'`}
              />
            </div>
          );
        })}

        {/* ELSE fallback (always present) */}
        <div
          className={`p-3 rounded-xl border transition-all ${
            selectedBranch === 'else'
              ? theme === 'light'
                ? 'bg-amber-50 border-amber-200 shadow-sm'
                : 'bg-amber-500/5 border-amber-500/30'
              : cardBg
          }`}
        >
          <div className="flex items-center gap-2">
            <div
              className={`w-5 h-5 rounded-md flex items-center justify-center ${
                selectedBranch === 'else'
                  ? 'bg-amber-500 text-white'
                  : theme === 'light'
                  ? 'bg-gray-200 text-gray-500'
                  : 'bg-white/10 text-gray-400'
              }`}
            >
              {selectedBranch === 'else' ? <Check className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
            </div>
            <span className={`text-[11px] font-bold ${theme === 'light' ? 'text-gray-600' : 'text-gray-300'}`}>
              ELSE (Fallback)
            </span>
            <span className={`text-[9px] ml-auto ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'}`}>
              Runs when no condition matches
            </span>
          </div>
        </div>
      </div>

      {/* Result Display */}
      {selectedBranch && (
        <div
          className={`p-3 rounded-xl border ${
            selectedBranch === 'else'
              ? theme === 'light' ? 'bg-amber-50 border-amber-100' : 'bg-amber-500/5 border-amber-500/20'
              : theme === 'light' ? 'bg-emerald-50 border-emerald-100' : 'bg-emerald-500/5 border-emerald-500/20'
          }`}
        >
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full animate-pulse ${selectedBranch === 'else' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
            <span
              className={`text-[11px] font-bold michroma uppercase tracking-widest ${
                selectedBranch === 'else'
                  ? theme === 'light' ? 'text-amber-700' : 'text-amber-400'
                  : theme === 'light' ? 'text-emerald-700' : 'text-emerald-400'
              }`}
            >
              Selected: {selectedBranch}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ElifConfigPanel;
