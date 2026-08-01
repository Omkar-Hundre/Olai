import { SettingsFieldProps } from './types';

const ToggleField = ({ field, value, onChange, theme }: SettingsFieldProps) => {
    const labelClass = `text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`;
    const descClass = `text-[10px] mt-0.5 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`;
    const isOn = value ?? field.default;

    return (
        <div className="flex items-center justify-between">
            <div>
                <label className={labelClass}>{field.label}</label>
                {field.description && <p className={descClass}>{field.description}</p>}
            </div>
            <button
                type="button"
                onClick={() => onChange(field.key, !isOn)}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${isOn ? 'bg-purple-600' : theme === 'light' ? 'bg-gray-300' : 'bg-gray-600'
                    }`}
            >
                <span
                    className="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
                    style={{ transform: `translateX(${isOn ? '18px' : '2px'})` }}
                />
            </button>
        </div>
    );
};

export default ToggleField;
