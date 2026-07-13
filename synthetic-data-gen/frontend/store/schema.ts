import { create } from 'zustand';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { getErrorMessage, showToast } from '@/lib/toast';

export type FieldType = string;

export interface FieldConfig {
  id: string;
  name: string;
  type: FieldType;
  required: boolean;
  nullable: boolean;
  unique?: boolean;
  prefix?: string;
  suffix?: string;
  subtype?: string;
  default?: any;
  distribution?: {
    type: string;
    params: Record<string, any>;
  };
  noise?: {
    type: string;
    intensity: number;
  };
  missing_data?: {
    type: string;
    percentage: number;
    block_size_range: [number, number];
    condition?: string;
    target_value_range?: [number, number];
  };
  validation?: {
    rules: any[];
    custom_logic?: string;
  };
  config: Record<string, any>;
}

export interface TableConfig {
  id: string;
  name: string;
  fields: FieldConfig[];
  constraints?: any[];
  correlations?: any[];
}

export interface Relationship {
  id: string;
  parentTableId: string;
  parentPk: string;
  childTableId: string;
  childFk: string;
  type: 'one-to-many';
}

export interface ExportOptions {
  delimiter?: string;
  quoteChar?: string;
  includeHeaders?: boolean;
  rowCount?: number;
}

interface ValidationResult {
  is_valid: boolean;
  errors: string[];
}

interface SchemaStore {
  tables: TableConfig[];
  activeTableId: string;
  relationships: Relationship[];
  selectedFieldId: string | null;
  previewData: Record<string, any[]>;
  isLoading: boolean;
  generators: Record<string, any>;
  seed: number | null;

  // Table Actions
  addTable: (name?: string) => void;
  removeTable: (id: string) => void;
  updateTable: (id: string, updates: Partial<TableConfig>) => void;
  setActiveTable: (id: string) => void;
  setTables: (tables: TableConfig[]) => void;
  setSeed: (seed: number | null) => void;

  // Field Actions (Scoped to active table)
  fetchGenerators: () => Promise<void>;
  addField: (type: FieldType) => void;
  removeField: (id: string) => void;
  updateField: (id: string, updates: Partial<FieldConfig>) => void;
  reorderFields: (activeId: string, overId: string) => void;
  duplicateField: (id: string) => void;
  selectField: (id: string | null) => void;

  // Relationship Actions
  addRelationship: (rel: Omit<Relationship, 'id'>) => void;
  removeRelationship: (id: string) => void;

  // Schema Management
  saveSchema: (name: string) => void;
  loadSavedSchema: (name: string) => void;
  listSavedSchemas: () => string[];
  exportSchema: () => void;
  importSchema: (json: string) => void;
  loadTemplate: (templateId: string) => Promise<void>;

  // Validation & Generation
  validateSchema: () => Promise<ValidationResult>;
  aiGenerateSchema: (prompt: string) => Promise<void>;
  generateSampleRow: (count?: number) => Promise<void>;
  exportData: (format: string, options?: ExportOptions) => Promise<void>;
  loadScenario: (scenario: any) => void;
  updateTableSemantics: (tableId: string, semantics: { constraints: any[]; correlations: any[] }) => void;
  suggestDistribution: (fieldId: string) => Promise<any>;
  suggestColumnConfig: (fieldId: string) => Promise<any>;
  suggestRelationships: (tableId: string) => Promise<any>;
  validateConstraints: (tableId: string) => Promise<any>;
  suggestNoise: (tableId: string, level: number) => Promise<any>;
  suggestMissingStrategy: (tableId: string, percentage: number) => Promise<any>;
  suggestImbalanceStrategy: (tableId: string, targetColumn: string, currentDist: any, ratio: number) => Promise<any>;
  resampleData: (tableId: string, targetColumn: string, ratioMap: any) => Promise<void>;
  suggestScenarioSchema: (scenarioName: string) => Promise<any>;
  suggestSemantics: (tableId: string) => Promise<void>;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

/** Normalize relationship objects from API (snake_case) or UI (camelCase). */
export function normalizeRelationships(rels: any[]): Relationship[] {
  return (rels || []).map((r: any) => ({
    id: r.id || uuidv4(),
    parentTableId: r.parentTableId ?? r.parent_table ?? '',
    parentPk: r.parentPk ?? r.parent_pk ?? 'id',
    childTableId: r.childTableId ?? r.child_table ?? '',
    childFk: r.childFk ?? r.child_fk ?? '',
    type: (r.type as 'one-to-many') || 'one-to-many',
  }));
}

/** Build backend multi-table schema payload (snake_case relationships). */
export function toBackendMultiSchema(
  tables: TableConfig[],
  relationships: Relationship[],
  rowCount: number,
  seed: number | null
) {
  return {
    tables,
    relationships: relationships.map((r) => ({
      id: r.id,
      parent_table: r.parentTableId,
      parent_pk: r.parentPk,
      child_table: r.childTableId,
      child_fk: r.childFk,
      type: r.type,
    })),
    row_counts: tables.reduce((acc, t) => ({ ...acc, [t.id]: rowCount }), {} as Record<string, number>),
    seed: seed ?? undefined,
  };
}

/** Build backend single-table schema payload. */
export function toBackendSingleSchema(
  table: TableConfig,
  rowCount: number,
  seed: number | null
) {
  return {
    fields: table.fields,
    row_count: rowCount,
    seed: seed ?? undefined,
    constraints: table.constraints || [],
    correlations: table.correlations || [],
  };
}

export const useSchemaStore = create<SchemaStore>((set, get) => ({
  tables: [{ id: 'default', name: 'Users', fields: [] }],
  activeTableId: 'default',
  relationships: [],
  selectedFieldId: null,
  previewData: {},
  isLoading: false,
  generators: {},
  seed: null,

  setSeed: (seed) => set({ seed }),

  fetchGenerators: async () => {
    try {
      const response = await axios.get(`${API_URL}/generators`);
      set({ generators: response.data });
    } catch (error) {
      console.error('Failed to fetch generators', error);
      showToast(getErrorMessage(error, 'Could not load field generators. Is the backend running?'), 'error');
    }
  },

  addTable: (name) => {
    const newId = uuidv4();
    set((state) => ({
      tables: [...state.tables, { id: newId, name: name || `Table_${state.tables.length + 1}`, fields: [] }],
      activeTableId: newId
    }));
  },

  removeTable: (id) => set((state) => {
    if (state.tables.length <= 1) return state;
    const newTables = state.tables.filter(t => t.id !== id);
    return {
      tables: newTables,
      activeTableId: state.activeTableId === id ? newTables[0].id : state.activeTableId,
      relationships: state.relationships.filter(r => r.parentTableId !== id && r.childTableId !== id)
    };
  }),

  updateTable: (id, updates) => set((state) => ({
    tables: state.tables.map(t => t.id === id ? { ...t, ...updates } : t)
  })),

  setActiveTable: (id) => set({ activeTableId: id, selectedFieldId: null }),
  setTables: (tables) => set({ tables }),

  addField: (type) => {
    const { generators, activeTableId, tables } = get();
    const gen = generators[type];
    const activeTable = tables.find(t => t.id === activeTableId);
    if (!activeTable) return;

    const newField: FieldConfig = {
      id: uuidv4(),
      name: `${type}_${activeTable.fields.length + 1}`,
      type,
      required: true,
      nullable: false,
      config: Object.keys(gen?.config_schema || {}).reduce((acc, key) => {
        acc[key] = gen.config_schema[key].default;
        return acc;
      }, {} as any),
    };

    set((state) => ({
      tables: state.tables.map(t => t.id === activeTableId ? { ...t, fields: [...t.fields, newField] } : t),
      selectedFieldId: newField.id
    }));
  },

  removeField: (id) => set((state) => ({
    tables: state.tables.map(t => t.id === state.activeTableId ? { ...t, fields: t.fields.filter(f => f.id !== id) } : t),
    selectedFieldId: state.selectedFieldId === id ? null : state.selectedFieldId
  })),

  updateField: (id, updates) => set((state) => ({
    tables: state.tables.map(t => t.id === state.activeTableId ? { ...t, fields: t.fields.map(f => f.id === id ? { ...f, ...updates } : f) } : t)
  })),

  reorderFields: (activeId, overId) => set((state) => {
    const activeTable = state.tables.find(t => t.id === state.activeTableId);
    if (!activeTable) return state;

    const oldIndex = activeTable.fields.findIndex((f) => f.id === activeId);
    const newIndex = activeTable.fields.findIndex((f) => f.id === overId);

    if (oldIndex !== -1 && newIndex !== -1) {
      const newFields = [...activeTable.fields];
      const [moved] = newFields.splice(oldIndex, 1);
      newFields.splice(newIndex, 0, moved);

      return {
        tables: state.tables.map(t => t.id === state.activeTableId ? { ...t, fields: newFields } : t)
      };
    }
    return state;
  }),

  duplicateField: (id) => set((state) => {
    const activeTable = state.tables.find(t => t.id === state.activeTableId);
    if (!activeTable) return state;
    const field = activeTable.fields.find((f) => f.id === id);
    if (!field) return state;
    const newField = { ...field, id: uuidv4(), name: `${field.name}_copy` };

    return {
      tables: state.tables.map(t => t.id === state.activeTableId ? { ...t, fields: [...t.fields, newField] } : t)
    };
  }),

  selectField: (id) => set({ selectedFieldId: id }),

  addRelationship: (rel) => {
    // Auto-create FK field on child table if missing
    set((state) => {
      const child = state.tables.find(t => t.id === rel.childTableId);
      let tables = state.tables;
      if (child && rel.childFk && !child.fields.some(f => f.name === rel.childFk)) {
        const parent = state.tables.find(t => t.id === rel.parentTableId);
        const parentPkField = parent?.fields.find(f => f.name === rel.parentPk);
        const fkField: FieldConfig = {
          id: uuidv4(),
          name: rel.childFk,
          type: parentPkField?.type || 'integer',
          required: true,
          nullable: false,
          config: {},
        };
        tables = state.tables.map(t =>
          t.id === rel.childTableId ? { ...t, fields: [...t.fields, fkField] } : t
        );
      }
      return {
        tables,
        relationships: [...state.relationships, { ...rel, id: uuidv4() }],
      };
    });
  },

  removeRelationship: (id) => set((state) => ({
    relationships: state.relationships.filter(r => r.id !== id)
  })),

  saveSchema: (name) => {
    const { tables, relationships, seed } = get();
    const saved = JSON.parse(localStorage.getItem('synthetic_schemas') || '{}');
    saved[name] = { tables, relationships, seed };
    localStorage.setItem('synthetic_schemas', JSON.stringify(saved));
    showToast(`Schema "${name}" saved`, 'success');
  },

  loadSavedSchema: (name) => {
    const saved = JSON.parse(localStorage.getItem('synthetic_schemas') || '{}');
    const schema = saved[name];
    if (schema) {
      set({
        tables: schema.tables,
        relationships: normalizeRelationships(schema.relationships),
        seed: schema.seed ?? null,
        activeTableId: schema.tables[0].id,
        selectedFieldId: null
      });
      showToast(`Loaded schema "${name}"`, 'success');
    }
  },

  listSavedSchemas: () => {
    const saved = JSON.parse(localStorage.getItem('synthetic_schemas') || '{}');
    return Object.keys(saved);
  },

  exportSchema: () => {
    const { tables, relationships, seed } = get();
    const data = JSON.stringify({ tables, relationships, seed }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `schema_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  },

  importSchema: (json) => {
    try {
      const schema = JSON.parse(json);
      if (schema.tables && Array.isArray(schema.tables)) {
        set({
          tables: schema.tables,
          relationships: normalizeRelationships(schema.relationships || []),
          seed: schema.seed ?? null,
          activeTableId: schema.tables[0].id,
          selectedFieldId: null
        });
        showToast('Schema imported', 'success');
      }
    } catch (e) {
      console.error('Failed to import schema', e);
      showToast('Invalid schema JSON', 'error');
    }
  },

  loadTemplate: async (templateId) => {
    try {
      const response = await axios.get(`${API_URL}/templates`);
      const template = response.data.find((t: any) => t.id === templateId);
      if (template) {
        set({
          tables: template.schema_data.tables,
          relationships: normalizeRelationships(template.schema_data.relationships || []),
          activeTableId: template.schema_data.tables[0].id,
          selectedFieldId: null
        });
        showToast(`Loaded template: ${template.name}`, 'success');
      }
    } catch (error) {
      console.error('Failed to load template', error);
      showToast(getErrorMessage(error, 'Failed to load template'), 'error');
    }
  },

  validateSchema: async () => {
    try {
      const { tables, relationships, seed } = get();
      const response = await axios.post(
        `${API_URL}/schema/validate`,
        toBackendMultiSchema(tables, relationships, 10, seed)
      );
      return response.data;
    } catch (error) {
      return { is_valid: false, errors: [getErrorMessage(error, 'Network error')] };
    }
  },

  aiGenerateSchema: async (prompt: string) => {
    set({ isLoading: true });
    try {
      const response = await axios.post(`${API_URL}/ai/generate-schema`, { prompt });
      const schema = response.data;

      if (schema.tables) {
        set({
          tables: schema.tables,
          relationships: normalizeRelationships(schema.relationships || []),
          activeTableId: schema.tables[0].id,
          selectedFieldId: null,
          isLoading: false
        });
        showToast('AI schema generated', 'success');
      } else {
        set({ isLoading: false });
        showToast('AI returned an empty schema', 'error');
      }
    } catch (error) {
      console.error('AI Schema generation failed', error);
      set({ isLoading: false });
      showToast(getErrorMessage(error, 'AI schema generation failed'), 'error');
    }
  },

  generateSampleRow: async (count: number = 25) => {
    set({ isLoading: true });
    try {
      const { tables, relationships, seed } = get();
      const response = await axios.post(
        `${API_URL}/generate/multi`,
        toBackendMultiSchema(tables, relationships, count, seed)
      );
      set({ previewData: response.data, isLoading: false });
      showToast(`Generated ${count} rows per table`, 'success');
    } catch (error) {
      console.error('Preview failed', error);
      set({ isLoading: false });
      showToast(getErrorMessage(error, 'Data generation failed'), 'error');
    }
  },

  exportData: async (format: string, options: ExportOptions = {}) => {
    const rowCount = options.rowCount ?? 100;
    const delimiter = options.delimiter ?? ',';
    const quoteChar = options.quoteChar ?? '"';
    const includeHeaders = options.includeHeaders ?? true;

    try {
      set({ isLoading: true });
      const { tables, relationships, seed } = get();
      const isMulti = tables.length > 1;
      const params = new URLSearchParams({
        delimiter,
        quote_char: quoteChar,
        include_headers: String(includeHeaders),
      });
      const endpoint = isMulti
        ? `${API_URL}/export/multi/${format}?${params}`
        : `${API_URL}/export/${format}?${params}`;

      const payload = isMulti
        ? toBackendMultiSchema(tables, relationships, rowCount, seed)
        : toBackendSingleSchema(tables[0], rowCount, seed);

      const response = await axios.post(endpoint, payload, { responseType: 'blob' });

      // Surface API errors returned as JSON blobs (status may still be 200-ish in edge cases)
      const contentType = String(response.headers['content-type'] || '');
      if (contentType.includes('application/json')) {
        const text = await (response.data as Blob).text();
        let detail = 'Export failed';
        try {
          const err = JSON.parse(text);
          detail = typeof err.detail === 'string' ? err.detail : detail;
        } catch {
          /* not JSON */
        }
        throw new Error(detail);
      }

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      const ext = isMulti && format === 'csv' ? 'zip' : format === 'excel' ? 'xlsx' : format;
      link.setAttribute('download', `generated_data.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      set({ isLoading: false });
      showToast(`Exported ${rowCount} rows as ${format.toUpperCase()}`, 'success');
    } catch (error) {
      console.error('Export failed', error);
      set({ isLoading: false });
      showToast(getErrorMessage(error, 'Export failed'), 'error');
    }
  },

  loadScenario: (scenario: any) => {
    set({
      tables: scenario.schema.tables,
      relationships: normalizeRelationships(scenario.schema.relationships || []),
      activeTableId: scenario.schema.tables[0]?.id || '',
      previewData: {},
      selectedFieldId: null
    });
    showToast(`Loaded scenario: ${scenario.name || 'Scenario'}`, 'success');
  },

  updateTableSemantics: (tableId, semantics) => {
    set((state) => ({
      tables: state.tables.map(t =>
        t.id === tableId
          ? { ...t, constraints: semantics.constraints, correlations: semantics.correlations }
          : t
      )
    }));
  },

  suggestSemantics: async (tableId) => {
    const table = get().tables.find(t => t.id === tableId);
    if (!table) return;

    try {
      const response = await axios.post(`${API_URL}/ai/suggest-semantics`, {
        schema_def: table
      });
      get().updateTableSemantics(tableId, response.data);
      showToast('Semantics suggested', 'success');
    } catch (error) {
      console.error('Failed to suggest semantics', error);
      showToast(getErrorMessage(error, 'Failed to suggest semantics'), 'error');
    }
  },

  suggestDistribution: async (fieldId) => {
    const table = get().tables.find(t => t.id === get().activeTableId);
    if (!table) return;
    const field = table.fields.find(f => f.id === fieldId);
    if (!field) return;

    try {
      const response = await axios.post(`${API_URL}/ai/suggest-distribution`, {
        column_definition: field
      });
      return response.data;
    } catch (error) {
      console.error('Failed to suggest distribution', error);
      showToast(getErrorMessage(error, 'Failed to suggest distribution'), 'error');
      return null;
    }
  },

  suggestColumnConfig: async (fieldId) => {
    const table = get().tables.find((t) => t.id === get().activeTableId);
    if (!table) return null;
    const field = table.fields.find((f) => f.id === fieldId);
    if (!field) return null;

    try {
      const response = await axios.post(`${API_URL}/ai/suggest-column-config`, {
        column_definition: field,
        table_context: table.fields.map((f) => f.name),
        available_types: Object.keys(get().generators || {}),
      });
      return response.data;
    } catch (error) {
      console.error('Failed to suggest column config', error);
      // Caller may fall back to offline heuristics
      return null;
    }
  },

  suggestRelationships: async (tableId) => {
    const table = get().tables.find(t => t.id === tableId);
    if (!table) return;

    try {
      const response = await axios.post(`${API_URL}/ai/suggest-relationships`, {
        columns_list: table.fields
      });
      return response.data;
    } catch (error) {
      console.error('Failed to suggest relationships', error);
      showToast(getErrorMessage(error, 'Failed to suggest relationships'), 'error');
      return null;
    }
  },

  validateConstraints: async (tableId) => {
    const table = get().tables.find(t => t.id === tableId);
    if (!table) return;

    try {
      const response = await axios.post(`${API_URL}/ai/validate-constraints`, {
        schema: table.fields,
        constraints: table.constraints || []
      });
      return response.data;
    } catch (error) {
      console.error('Failed to validate constraints', error);
      showToast(getErrorMessage(error, 'Failed to validate constraints'), 'error');
      return null;
    }
  },

  suggestNoise: async (tableId, level) => {
    const table = get().tables.find(t => t.id === tableId);
    if (!table) return;

    try {
      const response = await axios.post(`${API_URL}/ai/suggest-noise`, {
        schema: table.fields,
        global_noise_level: level
      });
      return response.data;
    } catch (error) {
      console.error('Failed to suggest noise', error);
      showToast(getErrorMessage(error, 'Failed to suggest noise'), 'error');
      return null;
    }
  },

  suggestMissingStrategy: async (tableId, percentage) => {
    const table = get().tables.find(t => t.id === tableId);
    if (!table) return;

    try {
      const response = await axios.post(`${API_URL}/ai/suggest-missing-strategy`, {
        schema_def: table.fields,
        missing_percentage: percentage
      });
      return response.data;
    } catch (error) {
      console.error('Failed to suggest missing strategy', error);
      showToast(getErrorMessage(error, 'Failed to suggest missing strategy'), 'error');
      return null;
    }
  },

  suggestImbalanceStrategy: async (tableId, targetColumn, currentDist, ratio) => {
    const table = get().tables.find(t => t.id === tableId);
    if (!table) return;

    try {
      const response = await axios.post(`${API_URL}/ai/suggest-imbalance-strategy`, {
        schema_def: table.fields,
        target_column: targetColumn,
        current_distribution: currentDist,
        desired_ratio: ratio
      });
      return response.data;
    } catch (error) {
      console.error('Failed to suggest imbalance strategy', error);
      showToast(getErrorMessage(error, 'Failed to suggest imbalance strategy'), 'error');
      return null;
    }
  },

  resampleData: async (tableId, targetColumn, ratioMap) => {
    const { previewData } = get();
    const table = get().tables.find(t => t.id === tableId);
    if (!table || !previewData) return;

    const data = (previewData as any).data?.[table.name];
    if (!data) return;

    try {
      const response = await axios.post(`${API_URL}/ai/resample`, {
        data: data,
        target_column: targetColumn,
        ratio_map: ratioMap
      });

      set((state) => ({
        previewData: {
          ...state.previewData,
          data: {
            ...(state.previewData as any).data,
            [table.name]: response.data.data
          }
        }
      }));
      showToast('Data resampled', 'success');
    } catch (error) {
      console.error('Failed to resample data', error);
      showToast(getErrorMessage(error, 'Failed to resample data'), 'error');
    }
  },

  suggestScenarioSchema: async (scenarioName) => {
    try {
      const response = await axios.post(`${API_URL}/ai/suggest-scenario-schema`, {
        scenario_name: scenarioName
      });
      return response.data;
    } catch (error) {
      console.error('Failed to suggest scenario schema', error);
      showToast(getErrorMessage(error, 'Failed to suggest scenario schema'), 'error');
      return null;
    }
  }
}));
