/**
 * Offline heuristics for column intent when AI is unavailable.
 * Detects what a column likely represents from its name + current type.
 */

export interface ColumnIntentSuggestion {
  intent: string;
  suggested_type: string;
  config: Record<string, any>;
  validation?: { rules: { type: string; params: Record<string, any> }[] };
  missing_data?: any;
  distribution?: { type: string; params: Record<string, any> } | null;
  sample_preview?: any[];
  rationale: string;
  source: 'heuristic' | 'ai';
}

type Rule = {
  patterns: RegExp[];
  type: string;
  config?: Record<string, any>;
  validation?: ColumnIntentSuggestion['validation'];
  intent: string;
  samples?: any[];
};

const RULES: Rule[] = [
  {
    patterns: [/phone|mobile|cell|tel|msisdn/i],
    type: 'phone',
    config: { subtype: 'US', format: '###-###-####' },
    validation: { rules: [{ type: 'phone', params: { locale: 'US' } }] },
    intent: 'Phone number',
    samples: ['555-123-4567', '212-555-0199'],
  },
  {
    patterns: [/email|e-mail|mail_addr/i],
    type: 'email',
    config: { subtype: 'personal' },
    validation: { rules: [{ type: 'email', params: {} }] },
    intent: 'Email address',
    samples: ['jane@example.com'],
  },
  {
    patterns: [/first[_\s]?name|fname|given_name/i],
    type: 'name',
    config: { subtype: 'first_name' },
    intent: 'First name',
  },
  {
    patterns: [/last[_\s]?name|lname|surname|family_name/i],
    type: 'name',
    config: { subtype: 'last_name' },
    intent: 'Last name',
  },
  {
    patterns: [/^name$|full[_\s]?name|display_name|customer_name|user_name(?!@)/i],
    type: 'name',
    config: { subtype: 'full_name' },
    intent: 'Person full name',
  },
  {
    patterns: [/ssn|social_security|tax_id/i],
    type: 'ssn',
    config: {},
    validation: {
      rules: [{ type: 'regex', params: { pattern: '^\\d{3}-\\d{2}-\\d{4}$' } }],
    },
    intent: 'Social security / national ID',
  },
  {
    patterns: [/\bage\b|years_old/i],
    type: 'integer',
    config: { min: 0, max: 120, subtype: 'age', distribution: 'normal' },
    validation: { rules: [{ type: 'range', params: { min: 0, max: 120 } }] },
    intent: 'Age in years',
    samples: [24, 37, 51],
  },
  {
    patterns: [/salary|income|wage|compensation/i],
    type: 'currency',
    config: { min: 20000, max: 250000, subtype: 'USD', symbol: '$' },
    validation: { rules: [{ type: 'range', params: { min: 0, max: 10000000 } }] },
    intent: 'Income / salary amount',
  },
  {
    patterns: [/price|amount|cost|fee|total|balance|payment/i],
    type: 'currency',
    config: { min: 1, max: 5000, subtype: 'USD', symbol: '$' },
    validation: { rules: [{ type: 'range', params: { min: 0, max: 1000000 } }] },
    intent: 'Monetary amount',
  },
  {
    patterns: [/birth|dob|date_of_birth/i],
    type: 'date',
    config: { subtype: 'birthdate', min: '-90y', max: '-18y', format: '%Y-%m-%d' },
    intent: 'Date of birth',
  },
  {
    patterns: [/created|updated|timestamp|datetime|occurred/i],
    type: 'datetime',
    config: { subtype: 'past', format: '%Y-%m-%dT%H:%M:%S' },
    intent: 'Timestamp / datetime',
  },
  {
    patterns: [/zip|postal|postcode/i],
    type: 'zip_code',
    config: {},
    intent: 'Postal / ZIP code',
  },
  {
    patterns: [/city|town/i],
    type: 'city',
    config: {},
    intent: 'City name',
  },
  {
    patterns: [/country|nation/i],
    type: 'country',
    config: {},
    intent: 'Country',
  },
  {
    patterns: [/address|street|addr/i],
    type: 'address',
    config: { subtype: 'full_address' },
    intent: 'Street address',
  },
  {
    patterns: [/company|organization|org_name|employer/i],
    type: 'company',
    config: { subtype: 'company' },
    intent: 'Company / organization name',
  },
  {
    patterns: [/uuid|guid/i],
    type: 'uuid',
    config: { version: 4 },
    validation: { rules: [{ type: 'uuid', params: {} }] },
    intent: 'UUID identifier',
  },
  {
    patterns: [/^id$|.*_id$|pk$/i],
    type: 'increment',
    config: { start: 1, step: 1 },
    validation: { rules: [{ type: 'unique', params: {} }] },
    intent: 'Identifier / primary key',
  },
  {
    patterns: [/percent|ratio|rate|score|probability/i],
    type: 'percentage',
    config: { min: 0, max: 100, decimals: 2 },
    validation: { rules: [{ type: 'range', params: { min: 0, max: 100 } }] },
    intent: 'Percentage or score',
  },
  {
    patterns: [/is_|has_|active|enabled|flag/i],
    type: 'boolean',
    config: { true_probability: 0.5 },
    intent: 'Boolean flag',
  },
  {
    patterns: [/status|state|tier|level|category|type$/i],
    type: 'enum',
    config: { options: ['active', 'inactive', 'pending'] },
    validation: {
      rules: [{ type: 'enum', params: { values: ['active', 'inactive', 'pending'] } }],
    },
    intent: 'Categorical status / type',
  },
  {
    patterns: [/url|website|link|href/i],
    type: 'text_pattern',
    config: { pattern: 'https://example.com/[a-z]{5,10}' },
    validation: { rules: [{ type: 'url', params: {} }] },
    intent: 'URL',
  },
];

export function inferColumnIntent(
  name: string,
  currentType?: string,
  availableTypes?: string[]
): ColumnIntentSuggestion {
  const has = (t: string) => !availableTypes || availableTypes.includes(t);

  for (const rule of RULES) {
    if (!rule.patterns.some((p) => p.test(name))) continue;
    if (!has(rule.type)) continue;
    return {
      intent: rule.intent,
      suggested_type: rule.type,
      config: { ...(rule.config || {}) },
      validation: rule.validation,
      distribution: null,
      sample_preview: rule.samples || [],
      rationale: `Matched field name "${name}" to ${rule.intent}.`,
      source: 'heuristic',
    };
  }

  return {
    intent: `Generic ${currentType || 'text'} column`,
    suggested_type: currentType || 'word',
    config: {},
    distribution: null,
    sample_preview: [],
    rationale: 'No strong name match; keeping current type.',
    source: 'heuristic',
  };
}
