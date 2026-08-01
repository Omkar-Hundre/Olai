/**
 * FieldRegistry — Dynamic type→component mapping for node settings fields.
 *
 * This module:
 * 1. Exports the shared props interface used by all field components.
 * 2. Registers built-in field types (text, number, select, etc.).
 * 3. Exposes `registerFieldType()` so that individual nodes can inject
 *    custom field types (like `async-select`) from their own folders
 *    WITHOUT editing any central file.
 * 4. Exports `FieldRenderer` — a single component the config panel uses
 *    to render any field type.
 */

import { ComponentType } from 'react';

import { SettingsFieldProps } from './types';

// ─── Registry ──────────────────────────────────────────────────────────────

const fieldComponents: Map<string, ComponentType<SettingsFieldProps>> = new Map();

/**
 * Register a field type → component mapping.
 * Call this from:
 *  - The built-in init block below (for standard types), OR
 *  - A node's index.ts via `export const customFields = { ... }` (for custom types)
 */
export function registerFieldType(type: string, component: ComponentType<SettingsFieldProps>) {
    fieldComponents.set(type, component);
}

/**
 * Get the component for a given field type.
 * Falls back to TextField for unknown types.
 */
export function getFieldComponent(type: string): ComponentType<SettingsFieldProps> | undefined {
    return fieldComponents.get(type);
}

// ─── Register Built-in Types ────────────────────────────────────────────────
// Lazy imports so each field file stays independent

import TextField from './TextField';
import NumberField from './NumberField';
import TextareaField from './TextareaField';
import SelectField from './SelectField';
import ToggleField from './ToggleField';
import SliderField from './SliderField';
import JsonField from './JsonField';
import AsyncSelectField from './AsyncSelectField';

registerFieldType('text', TextField);
registerFieldType('number', NumberField);
registerFieldType('textarea', TextareaField);
registerFieldType('select', SelectField);
registerFieldType('toggle', ToggleField);
registerFieldType('slider', SliderField);
registerFieldType('json', JsonField);
registerFieldType('color', TextField);        // fallback: render color as text for now
registerFieldType('async-select', AsyncSelectField);

// ─── FieldRenderer Component ────────────────────────────────────────────────

/**
 * Universal field renderer.
 * The EnhancedNodeConfigPanel calls this instead of a giant switch statement.
 */
export const FieldRenderer = (props: SettingsFieldProps) => {
    const Component = getFieldComponent(props.field.type) || TextField;
    return <Component {...props} />;
};

export default FieldRenderer;
