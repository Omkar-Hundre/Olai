/**
 * Google Calendar — Custom Config Panel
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
    { value: 'create_event', label: '📝 Create Event', fields: ['title', 'startDate', 'startTime', 'endTime', 'guests', 'location', 'description'], description: 'Create a new calendar event' },
    { value: 'get_schedule', label: '📋 Get Schedule', fields: [], description: "Get today's schedule" },
    { value: 'delete_event', label: '🗑️ Delete Event', fields: ['textMatch'], description: 'Delete an event by matching its title' },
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
    rows = 4,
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

// ─── Main Config Panel ──────────────────────────────────────────────────────

const GoogleCalendarConfigPanel = ({
    node,
    nodeSettings,
    onSettingChange,
    onUpdateNode,
    theme,
    isRunning,
}: ConfigPanelProps) => {
    // ─── Local State ────────────────────────────────────────────────────────────

    const currentAction = nodeSettings.action || 'create_event';
    const actionDef = ACTIONS.find((a) => a.value === currentAction) || ACTIONS[0];

    // Form inputs
    const [title, setTitle] = useState(nodeSettings.title || '');
    const [startDate, setStartDate] = useState(nodeSettings.startDate || '');
    const [startTime, setStartTime] = useState(nodeSettings.startTime || '');
    const [endTime, setEndTime] = useState(nodeSettings.endTime || '');
    const [guests, setGuests] = useState(nodeSettings.guests || '');
    const [location, setLocation] = useState(nodeSettings.location || '');
    const [description, setDescription] = useState(nodeSettings.description || '');
    const [textMatch, setTextMatch] = useState(nodeSettings.textMatch || '');

    // Event listing for deletion
    const [availableEvents, setAvailableEvents] = useState<string[]>([]);
    const [isFetchingEvents, setIsFetchingEvents] = useState(false);
    const [eventSearch, setEventSearch] = useState('');

    // Helper: parse human-readable date back to ISO for <input type="date">
    const parseGCalDate = (val: string) => {
        if (!val) return '';
        if (val.match(/^\d{4}-\d{2}-\d{2}$/)) return val; // Already ISO
        const d = new Date(val);
        if (isNaN(d.getTime())) return '';
        return d.toISOString().split('T')[0];
    };

    // Helper: parse human-readable time back to 24h for <input type="time">
    const parseGCalTime = (val: string) => {
        if (!val) return '';
        if (val.match(/^\d{2}:\d{2}$/)) return val; // Already 24h
        const d = new Date(`2000-01-01 ${val.replace(/(am|pm)/i, ' $1')}`);
        if (isNaN(d.getTime())) return '';
        return d.toTimeString().split(' ')[0].substring(0, 5);
    };

    // Sync from parent when node or its settings change
    useEffect(() => {
        setTitle(nodeSettings.title || '');
        setStartDate(parseGCalDate(nodeSettings.startDate || ''));
        setStartTime(parseGCalTime(nodeSettings.startTime || ''));
        setEndTime(parseGCalTime(nodeSettings.endTime || ''));
        setGuests(nodeSettings.guests || '');
        setLocation(nodeSettings.location || '');
        setDescription(nodeSettings.description || '');
        setTextMatch(nodeSettings.textMatch || '');
    }, [node.id, JSON.stringify(nodeSettings)]);

    // Fetch schedule when switching to delete_event
    useEffect(() => {
        if (currentAction === 'delete_event' && !isFetchingEvents) {
            handleFetchSchedule();
        }
    }, [currentAction]);

    const handleFetchSchedule = async () => {
        if (isFetchingEvents) return;
        setIsFetchingEvents(true);
        try {
            const response = await fetch('http://localhost:6547/v1/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ automation: 'google_calendar', action: 'get_schedule' }),
            });
            const data = await response.json();
            if (data?.success && data?.events) {
                setAvailableEvents(data.events);
                // Also update the node's output data so it persists
                onUpdateNode(node.id, {
                    data: {
                        ...node.data,
                        output: { ...node.data.output, events: data.events }
                    }
                });
            }
        } catch (err) {
            console.error("Failed to fetch schedule", err);
        } finally {
            setIsFetchingEvents(false);
        }
    };

    // Helper: format date/time for Google Calendar
    // GCal likes "Mar 10, 2026" and "10:00am"
    const formatGCalDate = (isoDate: string) => {
        if (!isoDate) return '';
        const d = new Date(isoDate);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const formatGCalTime = (time24: string) => {
        if (!time24) return '';
        const [h, m] = time24.split(':');
        let hours = parseInt(h);
        const ampm = hours >= 12 ? 'pm' : 'am';
        hours = hours % 12;
        hours = hours ? hours : 12; // 0 becomes 12
        return `${hours}:${m}${ampm}`;
    };

    // Helper: update both local + parent state
    const update = (key: string, value: any, setter: (v: any) => void) => {
        setter(value);
        onSettingChange(key, value);
    };

    const showField = (field: string) => actionDef.fields.includes(field);

    const filteredEvents = availableEvents.filter(e =>
        e.toLowerCase().includes(eventSearch.toLowerCase())
    );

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

            {/* ─── Event Title ─────────────────────────────────────────────── */}
            {showField('title') && (
                <div>
                    <FieldLabel label="Event Title" theme={theme} />
                    <TextField
                        value={title}
                        onChange={(v) => update('title', v, setTitle)}
                        placeholder="e.g. Team Sync"
                        theme={theme}
                    />
                </div>
            )}

            {/* ─── Date & Time Row ─────────────────────────────────────────── */}
            {showField('startDate') && (
                <div>
                    <FieldLabel label="Start Date" theme={theme} />
                    <input
                        type="date"
                        className={`w-full px-2.5 py-2 text-xs rounded-md border ${theme === 'light'
                            ? 'bg-white border-gray-300 text-gray-900'
                            : 'bg-white/5 border-white/10 text-white'
                            }`}
                        value={startDate}
                        onChange={(e) => {
                            const val = e.target.value;
                            setStartDate(val);
                            onSettingChange('startDate', formatGCalDate(val));
                        }}
                    />
                </div>
            )}

            {(showField('startTime') || showField('endTime')) && (
                <div className="grid grid-cols-2 gap-2">
                    {showField('startTime') && (
                        <div>
                            <FieldLabel label="Start Time" theme={theme} />
                            <input
                                type="time"
                                className={`w-full px-2.5 py-2 text-xs rounded-md border ${theme === 'light'
                                    ? 'bg-white border-gray-300 text-gray-900'
                                    : 'bg-white/5 border-white/10 text-white'
                                    }`}
                                value={startTime}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setStartTime(val);
                                    onSettingChange('startTime', formatGCalTime(val));
                                }}
                            />
                        </div>
                    )}
                    {showField('endTime') && (
                        <div>
                            <FieldLabel label="End Time" theme={theme} />
                            <input
                                type="time"
                                className={`w-full px-2.5 py-2 text-xs rounded-md border ${theme === 'light'
                                    ? 'bg-white border-gray-300 text-gray-900'
                                    : 'bg-white/5 border-white/10 text-white'
                                    }`}
                                value={endTime}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setEndTime(val);
                                    onSettingChange('endTime', formatGCalTime(val));
                                }}
                            />
                        </div>
                    )}
                </div>
            )}

            {/* ─── Guests ──────────────────────────────────────────────────── */}
            {showField('guests') && (
                <div>
                    <FieldLabel label="Guests" theme={theme} />
                    <TextField
                        value={guests}
                        onChange={(v) => update('guests', v, setGuests)}
                        placeholder="e.g. test@example.com"
                        theme={theme}
                    />
                </div>
            )}

            {/* ─── Location ────────────────────────────────────────────────── */}
            {showField('location') && (
                <div>
                    <FieldLabel label="Location" theme={theme} />
                    <TextField
                        value={location}
                        onChange={(v) => update('location', v, setLocation)}
                        placeholder="e.g. Zoom / Conference Room"
                        theme={theme}
                    />
                </div>
            )}

            {/* ─── Description ─────────────────────────────────────────────── */}
            {showField('description') && (
                <div>
                    <FieldLabel label="Description" theme={theme} />
                    <TextareaField
                        value={description}
                        onChange={(v) => update('description', v, setDescription)}
                        placeholder="Event description or agenda..."
                        theme={theme}
                        rows={4}
                    />
                </div>
            )}

            {/* ─── Deletion View (with List) ───────────────────────────────── */}
            {showField('textMatch') && (
                <div className="space-y-3">
                    <div>
                        <FieldLabel label="Event Title to Delete" theme={theme} />
                        <TextField
                            value={textMatch}
                            onChange={(v) => update('textMatch', v, setTextMatch)}
                            placeholder="Select from list or type title..."
                            theme={theme}
                        />
                    </div>

                    <div className={`rounded-md border p-2 ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/10 bg-white/5'}`}>
                        <div className="flex items-center justify-between mb-2">
                            <span className={`text-[10px] font-bold uppercase tracking-wider ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                                Select Event
                            </span>
                            <button
                                onClick={(e) => {
                                    e.preventDefault();
                                    // Normally we'd call the executor here.
                                    // For now, if output exists and is an array of events, we'll use it.
                                    if (node.data.output?.events) {
                                        setAvailableEvents(node.data.output.events);
                                    }
                                }}
                                className={`text-[10px] px-2 py-0.5 rounded border ${theme === 'light'
                                    ? 'border-gray-300 hover:bg-gray-100'
                                    : 'border-white/10 hover:bg-white/10'
                                    }`}
                            >
                                Get Current Events
                            </button>
                        </div>

                        <input
                            type="text"
                            placeholder="Search events..."
                            className={`w-full px-2 py-1 text-[10px] rounded mb-2 border ${theme === 'light'
                                ? 'bg-white border-gray-200'
                                : 'bg-black/20 border-white/5 text-white'
                                }`}
                            value={eventSearch}
                            onChange={(e) => setEventSearch(e.target.value)}
                        />

                        <div className="max-h-[150px] overflow-y-auto space-y-1 cust-scroll">
                            {filteredEvents.length > 0 ? (
                                filteredEvents.map((event, i) => (
                                    <div
                                        key={i}
                                        onClick={() => update('textMatch', event.split(' - ')[0], setTextMatch)}
                                        className={`text-[10px] p-2 rounded cursor-pointer transition-colors ${theme === 'light'
                                            ? 'hover:bg-blue-100 text-gray-700'
                                            : 'hover:bg-blue-500/20 text-gray-300 border border-transparent hover:border-blue-500/30'
                                            }`}
                                    >
                                        {event}
                                    </div>
                                ))
                            ) : (
                                <div className="text-center py-4 text-[10px] opacity-50">
                                    {eventSearch ? 'No matches found.' : 'No events found. Run "Get Schedule" to see your list.'}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ─── No-config actions info ──────────────────────────────────── */}
            {actionDef.fields.length === 0 && (
                <div className={`text-center py-4 rounded-lg ${theme === 'light' ? 'bg-gray-50 text-gray-500' : 'bg-white/5 text-gray-400'}`}>
                    <p className="text-xs">This action requires no additional input.</p>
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
                            : node.data.output?.text || JSON.stringify(node.data.output?.data || node.data.output, null, 2) || ''}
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

export default GoogleCalendarConfigPanel;
