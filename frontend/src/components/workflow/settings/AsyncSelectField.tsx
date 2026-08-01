/**
 * AsyncSelectField — Searchable dropdown that loads options from an API.
 *
 * Usage in a node's settingsSchema:
 * {
 *   key: "contact",
 *   label: "Contact",
 *   type: "async-select",
 *   optionsUrl: "http://localhost:6547/v1/execute",
 *   optionsPayload: { automation: "whatsapp", action: "get_contacts" },
 *   optionsPath: "data.contacts",
 *   placeholder: "Search contacts..."
 * }
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { SettingsFieldProps } from './types';

// Extended field with async-select specific properties
interface AsyncSelectFieldDef {
    optionsUrl?: string;
    optionsPayload?: object;
    optionsPath?: string;
}

const AsyncSelectField = ({ field, value, onChange, theme }: SettingsFieldProps) => {
    const extField = field as any as (typeof field & AsyncSelectFieldDef);
    const [options, setOptions] = useState<string[]>([]);
    const [filteredOptions, setFilteredOptions] = useState<string[]>([]);
    const [searchTerm, setSearchTerm] = useState<string>(value ?? '');
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // ─── Fetch options from API on mount ──────────────────────────────────
    useEffect(() => {
        if (!extField.optionsUrl) return;

        const fetchOptions = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const res = await fetch(extField.optionsUrl!, {
                    method: extField.optionsPayload ? 'POST' : 'GET',
                    headers: { 'Content-Type': 'application/json' },
                    body: extField.optionsPayload ? JSON.stringify(extField.optionsPayload) : undefined,
                });
                const json = await res.json();

                // Navigate to the nested path (e.g., "data.contacts")
                let result = json;
                if (extField.optionsPath) {
                    for (const key of extField.optionsPath.split('.')) {
                        result = result?.[key];
                    }
                }

                if (Array.isArray(result)) {
                    setOptions(result);
                    setFilteredOptions(result);
                } else {
                    setError('Invalid response format');
                }
            } catch (err: any) {
                setError(err.message || 'Failed to load options');
            } finally {
                setIsLoading(false);
            }
        };

        fetchOptions();
    }, [extField.optionsUrl]);

    // ─── Filter on search ─────────────────────────────────────────────────
    useEffect(() => {
        if (!searchTerm.trim()) {
            setFilteredOptions(options);
        } else {
            const lower = searchTerm.toLowerCase();
            setFilteredOptions(options.filter((opt) => opt.toLowerCase().includes(lower)));
        }
    }, [searchTerm, options]);

    // ─── Close on outside click ───────────────────────────────────────────
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    // ─── Select an option ─────────────────────────────────────────────────
    const handleSelect = useCallback((opt: string) => {
        setSearchTerm(opt);
        onChange(field.key, opt);
        setIsOpen(false);
    }, [field.key, onChange]);

    // ─── Styles ───────────────────────────────────────────────────────────
    const labelClass = `text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`;
    const descClass = `text-[10px] mt-0.5 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`;
    const inputClass = `w-full px-2.5 py-1.5 text-xs rounded-md border transition-colors ${theme === 'light'
        ? 'bg-white border-gray-300 text-gray-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500'
        : 'bg-white/5 border-white/10 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500'
        }`;
    const dropdownClass = `absolute z-50 w-full mt-1 max-h-[200px] overflow-y-auto rounded-md border shadow-lg ${theme === 'light'
        ? 'bg-white border-gray-200'
        : 'bg-[#1a1d23] border-white/10'
        }`;
    const optionClass = `px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${theme === 'light'
        ? 'hover:bg-purple-50 text-gray-800'
        : 'hover:bg-white/10 text-gray-200'
        }`;

    return (
        <div ref={containerRef} className="relative">
            <label className={labelClass}>{field.label}</label>
            <input
                ref={inputRef}
                type="text"
                className={inputClass}
                value={searchTerm}
                onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setIsOpen(true);
                }}
                onFocus={() => setIsOpen(true)}
                placeholder={field.placeholder || 'Search...'}
            />

            {isLoading && (
                <div className={`text-[10px] mt-1 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`}>
                    Loading options...
                </div>
            )}

            {error && (
                <div className="text-[10px] mt-1 text-red-400">{error}</div>
            )}

            {isOpen && filteredOptions.length > 0 && (
                <div className={dropdownClass}>
                    {filteredOptions.slice(0, 50).map((opt, idx) => (
                        <div
                            key={`${opt}-${idx}`}
                            className={`${optionClass} ${opt === value ? 'font-semibold' : ''}`}
                            onClick={() => handleSelect(opt)}
                        >
                            {opt}
                        </div>
                    ))}
                    {filteredOptions.length > 50 && (
                        <div className={`px-2.5 py-1 text-[10px] opacity-50 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                            {filteredOptions.length - 50} more — type to narrow results
                        </div>
                    )}
                </div>
            )}

            {isOpen && !isLoading && filteredOptions.length === 0 && searchTerm && (
                <div className={`${dropdownClass} px-2.5 py-2 text-xs opacity-60`}>
                    No matches found
                </div>
            )}

            {field.description && <p className={descClass}>{field.description}</p>}
        </div>
    );
};

export default AsyncSelectField;
