import { SettingsFieldProps } from './types';

const JsonField = ({ field, value, onChange, theme }: SettingsFieldProps) => {
    const baseInputClass = `w-full px-2.5 py-1.5 text-xs rounded-md border transition-colors ${theme === 'light'
        ? 'bg-white border-gray-300 text-gray-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500'
        : 'bg-white/5 border-white/10 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500'
        }`;
    const labelClass = `text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`;
    const descClass = `text-[10px] mt-0.5 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`;

    return (
        <div>
            <label className={labelClass}>{field.label}</label>
            <textarea
                className={`${baseInputClass} font-mono text-[10px] resize-y min-h-[80px]`}
                rows={4}
                value={typeof value === 'string' ? value : JSON.stringify(value ?? field.default ?? {}, null, 2)}
                onChange={(e) => {
                    try {
                        onChange(field.key, JSON.parse(e.target.value));
                    } catch {
                        onChange(field.key, e.target.value);
                    }
                }}
                placeholder={field.placeholder ?? '{}'}
            />
            {field.description && <p className={descClass}>{field.description}</p>}
        </div>
    );
};

export default JsonField;
