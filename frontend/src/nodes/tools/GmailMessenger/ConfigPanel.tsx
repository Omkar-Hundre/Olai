/**
 * Gmail Messenger — Custom Config Panel
 *
 * Single unified view (no tabs). The action dropdown changes the visible fields
 * in real-time. This component is rendered INSTEAD of the generic tab layout.
 */

import { useState, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

// ─── Types ──────────────────────────────────────────────────────────────────

interface ConfigPanelProps {
    node: { id: string; data: any };
    nodeSettings: Record<string, any>;
    onSettingChange: (key: string, value: any) => void;
    onUpdateNode: (nodeId: string, updates: any) => void;
    theme: string;
    isRunning?: boolean;
}

// ─── Action definitions matching API.txt exactly ─────────────────────────────

interface ActionDef {
    label: string;
    value: string;
    fields: string[];
    description: string;
}

const ACTIONS: ActionDef[] = [
    { value: 'send_email', label: '📤 Send Email', fields: ['to', 'subject', 'body'], description: 'Send an email to a recipient' },
    { value: 'get_inbox', label: '📥 Get Inbox', fields: ['limit'], description: 'Retrieve recent emails from inbox' },
    { value: 'search_email', label: '🔍 Search Email', fields: ['query', 'limit'], description: 'Search emails by keyword' },
    { value: 'read_email', label: '📖 Read Email', fields: ['emailIndex'], description: 'Read a specific email body by index' },
];

// ─── Reusable Field Components ───────────────────────────────────────────────

const FieldLabel = ({ label, theme }: { label: string; theme: string }) => (
    <label className={`text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`}>
        {label}
    </label>
);

const TextField = ({
    value,
    onChange,
    placeholder,
    theme,
}: {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    theme: string;
}) => (
    <input
        type="text"
        className={`w-full px-2.5 py-2 text-xs rounded-md border ${theme === 'light'
            ? 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
            : 'bg-white/5 border-white/10 text-white placeholder-gray-500'
            }`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
    />
);

const TextareaField = ({
    value,
    onChange,
    placeholder,
    theme,
    rows = 5,
}: {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    theme: string;
    rows?: number;
}) => (
    <textarea
        className={`w-full px-2.5 py-2 text-xs rounded-md border resize-y ${theme === 'light'
            ? 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
            : 'bg-white/5 border-white/10 text-white placeholder-gray-500'
            }`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
    />
);

const NumberField = ({
    value,
    onChange,
    min,
    max,
    theme,
}: {
    value: number;
    onChange: (v: number) => void;
    min?: number;
    max?: number;
    theme: string;
}) => (
    <input
        type="number"
        className={`w-full px-2.5 py-2 text-xs rounded-md border ${theme === 'light'
            ? 'bg-white border-gray-300 text-gray-900'
            : 'bg-white/5 border-white/10 text-white'
            }`}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        min={min}
        max={max}
    />
);

// ─── Main Config Panel ──────────────────────────────────────────────────────

const GmailConfigPanel = ({
    node,
    nodeSettings,
    onSettingChange,
    theme,
    isRunning,
}: ConfigPanelProps) => {
    const currentAction = nodeSettings.action || 'send_email';
    const actionDef = ACTIONS.find((a) => a.value === currentAction) || ACTIONS[0];

    // Local state mirrors nodeSettings to keep inputs responsive
    const [to, setTo] = useState(nodeSettings.to || '');
    const [subject, setSubject] = useState(nodeSettings.subject || '');
    const [body, setBody] = useState(nodeSettings.body || '');
    const [query, setQuery] = useState(nodeSettings.query || '');
    const [limit, setLimit] = useState(nodeSettings.limit ?? 5);
    const [emailIndex, setEmailIndex] = useState(nodeSettings.emailIndex ?? 0);

    // Sync from parent when node changes
    useEffect(() => {
        setTo(nodeSettings.to || '');
        setSubject(nodeSettings.subject || '');
        setBody(nodeSettings.body || '');
        setQuery(nodeSettings.query || '');
        setLimit(nodeSettings.limit ?? 5);
        setEmailIndex(nodeSettings.emailIndex ?? 0);
    }, [node.id]);

    // Helper: update both local + parent state
    const update = (key: string, value: any, setter: (v: any) => void) => {
        setter(value);
        onSettingChange(key, value);
    };

    const showField = (field: string) => actionDef.fields.includes(field);

    return (
        <div className="space-y-4">
            {/* ─── Action Selector ─────────────────────────────────────────── */}
            <div>
                <FieldLabel label="Action" theme={theme} />
                <div className="relative">
                    <select
                        value={currentAction}
                        onChange={(e) => onSettingChange('action', e.target.value)}
                        className={`w-full px-2.5 py-2 text-xs rounded-md border appearance-none pr-8 ${theme === 'light'
                            ? 'bg-white border-gray-300 text-gray-900'
                            : 'bg-white/5 border-white/10 text-white'
                            }`}
                    >
                        {ACTIONS.map((a) => (
                            <option key={a.value} value={a.value}>
                                {a.label}
                            </option>
                        ))}
                    </select>
                    <ChevronDown className={`absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'
                        }`} />
                </div>
                <p className={`text-[10px] mt-1 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                    {actionDef.description}
                </p>
            </div>

            {/* ─── To Field ───────────────────────────────────────────────── */}
            {showField('to') && (
                <div>
                    <FieldLabel label="To (Email)" theme={theme} />
                    <TextField
                        value={to}
                        onChange={(v) => update('to', v, setTo)}
                        placeholder="recipient@example.com"
                        theme={theme}
                    />
                </div>
            )}

            {/* ─── Subject Field ──────────────────────────────────────────── */}
            {showField('subject') && (
                <div>
                    <FieldLabel label="Subject" theme={theme} />
                    <TextField
                        value={subject}
                        onChange={(v) => update('subject', v, setSubject)}
                        placeholder="Email subject line..."
                        theme={theme}
                    />
                </div>
            )}

            {/* ─── Body Field ─────────────────────────────────────────────── */}
            {showField('body') && (
                <div>
                    <FieldLabel label="Body" theme={theme} />
                    <TextareaField
                        value={body}
                        onChange={(v) => update('body', v, setBody)}
                        placeholder="Write your email body here..."
                        theme={theme}
                        rows={6}
                    />
                </div>
            )}

            {/* ─── Search Query Field ─────────────────────────────────────── */}
            {showField('query') && (
                <div>
                    <FieldLabel label="Search Query" theme={theme} />
                    <TextField
                        value={query}
                        onChange={(v) => update('query', v, setQuery)}
                        placeholder="e.g. from:john subject:meeting"
                        theme={theme}
                    />
                </div>
            )}

            {/* ─── Limit Field ────────────────────────────────────────────── */}
            {showField('limit') && (
                <div>
                    <FieldLabel label="Limit" theme={theme} />
                    <NumberField
                        value={limit}
                        onChange={(v) => update('limit', v, setLimit)}
                        min={1}
                        max={50}
                        theme={theme}
                    />
                    <p className={`text-[10px] mt-1 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                        Number of emails to retrieve
                    </p>
                </div>
            )}

            {/* ─── Email Index Field ──────────────────────────────────────── */}
            {showField('emailIndex') && (
                <div>
                    <FieldLabel label="Email Index" theme={theme} />
                    <NumberField
                        value={emailIndex}
                        onChange={(v) => update('emailIndex', v, setEmailIndex)}
                        min={0}
                        max={49}
                        theme={theme}
                    />
                    <p className={`text-[10px] mt-1 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                        Index of email from the last inbox/search result (0 = most recent)
                    </p>
                </div>
            )}

            {/* ─── Output Display ──────────────────────────────────────────── */}
            <div className={`rounded-lg border p-3 ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/10 bg-white/5'}`}>
                <div className="flex items-center justify-between mb-2">
                    <FieldLabel label="Output" theme={theme} />
                    {isRunning && <span className="text-purple-500 text-xs animate-pulse">Running...</span>}
                </div>
                {isRunning ? (
                    <p className={`text-[11px] animate-pulse ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                        Waiting for response...
                    </p>
                ) : node.data.output ? (
                    <pre
                        className={`text-[11px] whitespace-pre-wrap break-words max-h-[200px] overflow-y-auto ${theme === 'light' ? 'text-gray-800' : 'text-gray-200'
                            }`}
                    >
                        {typeof node.data.output === 'string'
                            ? node.data.output
                            : node.data.output?.text || JSON.stringify(node.data.output?.data, null, 2) || ''}
                    </pre>
                ) : (
                    <div className={`text-center py-4 ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'}`}>
                        <p className="text-xs">No output yet</p>
                        <p className="text-[10px] mt-1 opacity-75">Run the node to see results</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default GmailConfigPanel;
