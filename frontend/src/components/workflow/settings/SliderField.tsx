import { SettingsFieldProps } from './types';

const SliderField = ({ field, value, onChange, theme }: SettingsFieldProps) => {
    const labelClass = `text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`;
    const currentVal = value ?? field.default ?? field.min ?? 0;

    return (
        <div>
            <label className={labelClass}>
                {field.label}: <span className="font-normal opacity-75">{currentVal}</span>
            </label>
            <input
                type="range"
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-purple-600"
                value={currentVal}
                onChange={(e) => onChange(field.key, Number(e.target.value))}
                min={field.min ?? 0}
                max={field.max ?? 100}
                step={field.step ?? 1}
            />
            <div className="flex justify-between text-[9px] opacity-50 mt-0.5">
                <span>{field.min ?? 0}</span>
                <span>{field.max ?? 100}</span>
            </div>
        </div>
    );
};

export default SliderField;
