import { SettingsFieldProps } from './types';

const SelectField = ({ field, value, onChange, theme }: SettingsFieldProps) => {
    const baseInputClass = `w-full px-3 py-2 text-xs rounded-xl border transition-all outline-none focus:ring-2 focus:ring-purple-500/50 ${theme === 'light'
        ? 'bg-white border-gray-300 text-gray-900 shadow-sm'
        : 'bg-black/40 border-white/10 text-white shadow-inner'
        }`;
    const labelClass = `text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`;
    const descClass = `text-[10px] mt-0.5 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`;

    return (
        <div>
            <label className={labelClass}>{field.label}</label>
            <select
                className={baseInputClass}
                value={value ?? field.default ?? ''}
                onChange={(e) => onChange(field.key, e.target.value)}
            >
                {(field.options ?? []).map((opt: { label: string; value: any }) => (
                    <option key={String(opt.value)} value={opt.value}>
                        {opt.label}
                    </option>
                ))}
            </select>
            {field.description && <p className={descClass}>{field.description}</p>}
        </div>
    );
};

export default SelectField;
