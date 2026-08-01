import { NodeSettingsField } from '@/config/nodeRegistry';

export interface SettingsFieldProps {
    field: NodeSettingsField;
    value: any;
    onChange: (key: string, val: any) => void;
    theme: string;
}
