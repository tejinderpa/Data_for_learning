'use client';

import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';

/** Fully opaque menu surface — solid hex only, no alpha. */
export const MENU_BG = '#12131a';
export const MENU_SURFACE =
  'border border-white/20 rounded-xl shadow-2xl shadow-black/90';
export const SELECT_SOLID =
  'bg-[#12131a] border border-white/20 text-white rounded-xl outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer';
export const OPTION_SOLID = 'bg-[#12131a] text-white';

type OptionItem = { value: string; label: string };

function normalizeOptions(
  options: OptionItem[] | string[],
  labelMap?: Record<string, string>
): OptionItem[] {
  return options.map((o) =>
    typeof o === 'string'
      ? {
          value: o,
          label:
            labelMap?.[o] ??
            o.charAt(0).toUpperCase() + o.slice(1).replace(/_/g, ' '),
        }
      : o
  );
}

function useMenuPosition(open: boolean, triggerRef: React.RefObject<HTMLElement | null>) {
  const [pos, setPos] = useState({ top: 0, left: 0, width: 224, maxHeight: 280 });

  const updatePos = () => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = Math.max(r.width, 200);
    let left = r.left;
    if (left + width > window.innerWidth - 8) left = window.innerWidth - width - 8;
    if (left < 8) left = 8;

    const spaceBelow = window.innerHeight - r.bottom - 12;
    const spaceAbove = r.top - 12;
    const preferBelow = spaceBelow >= 160 || spaceBelow >= spaceAbove;
    const maxHeight = Math.min(320, Math.max(140, preferBelow ? spaceBelow : spaceAbove));
    const top = preferBelow ? r.bottom + 4 : Math.max(8, r.top - maxHeight - 4);

    setPos({ top, left, width, maxHeight });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePos();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onScroll = () => updatePos();
    const onResize = () => updatePos();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  return pos;
}

function useClickOutside(
  open: boolean,
  refs: React.RefObject<HTMLElement | null>[],
  onClose: () => void
) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      const t = e.target as Node;
      if (refs.some((r) => r.current?.contains(t))) return;
      onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
    // refs are stable ref objects; only rebind when open toggles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

/** Custom opaque dropdown — replaces native <select> (OS options ignore CSS opacity). */
export function OpaqueSelect({
  value,
  onChange,
  options,
  className = '',
  labelMap,
}: {
  value: string;
  onChange: (v: string) => void;
  options: OptionItem[] | string[];
  className?: string;
  labelMap?: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pos = useMenuPosition(open, triggerRef);
  const normalized = useMemo(
    () => normalizeOptions(options, labelMap),
    [options, labelMap]
  );
  const selected = normalized.find((o) => o.value === value) || normalized[0];

  useClickOutside(open, [triggerRef, menuRef], () => setOpen(false));

  const menu =
    open &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        ref={menuRef}
        data-opaque-dropdown="true"
        style={{
          position: 'fixed',
          top: pos.top,
          left: pos.left,
          width: pos.width,
          maxHeight: pos.maxHeight,
          zIndex: 10000,
          backgroundColor: MENU_BG,
        }}
        className={`${MENU_SURFACE} overflow-hidden flex flex-col`}
      >
        <div
          className="overflow-y-auto p-1"
          style={{ backgroundColor: MENU_BG, maxHeight: pos.maxHeight }}
        >
          {normalized.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${
                  isSelected
                    ? 'bg-[#1d4ed8] text-white font-semibold'
                    : 'text-white/90 hover:bg-[#1e2030] hover:text-white'
                }`}
                style={{ backgroundColor: isSelected ? '#1d4ed8' : undefined }}
              >
                {opt.label}
              </button>
            );
          })}
          {normalized.length === 0 && (
            <div className="px-3 py-4 text-xs text-white/40 text-center">No options</div>
          )}
        </div>
      </div>,
      document.body
    );

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center justify-between gap-2 w-full py-2.5 px-4 text-sm ${SELECT_SOLID}`}
        style={{ backgroundColor: MENU_BG }}
      >
        <span className="truncate text-left">{selected?.label ?? value ?? 'Select…'}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-white/50 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {menu}
    </div>
  );
}

export const TypeSelector = ({
  value,
  generators,
  onChange,
  className = '',
  buttonClassName = '',
}: {
  value: string;
  generators: Record<string, any>;
  onChange: (type: string) => void;
  className?: string;
  buttonClassName?: string;
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pos = useMenuPosition(open, triggerRef);

  useClickOutside(open, [triggerRef, menuRef], () => setOpen(false));

  const allTypes = Object.keys(generators);
  const filtered = allTypes.filter((t) =>
    t.toLowerCase().includes(search.toLowerCase())
  );

  const categories = useMemo(() => {
    const map: Record<string, string[]> = {};
    filtered.forEach((t) => {
      const cat = generators[t]?.category || 'Other';
      if (!map[cat]) map[cat] = [];
      map[cat].push(t);
    });
    // Stable category order
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered, generators]);

  // When menu opens: collapse all, expand only category of current value
  useEffect(() => {
    if (!open) return;
    setSearch('');
    const catOfValue = generators[value]?.category || 'Other';
    setExpanded(new Set([catOfValue]));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // While searching: expand all categories that have matches
  useEffect(() => {
    if (!open) return;
    if (search.trim()) {
      setExpanded(new Set(categories.map(([cat]) => cat)));
    } else {
      const catOfValue = generators[value]?.category || 'Other';
      setExpanded(new Set([catOfValue]));
    }
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleCategory = (cat: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const expandAll = () => setExpanded(new Set(categories.map(([c]) => c)));
  const collapseAll = () => setExpanded(new Set());

  const menu =
    open &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        ref={menuRef}
        data-opaque-dropdown="true"
        style={{
          position: 'fixed',
          top: pos.top,
          left: pos.left,
          width: Math.max(pos.width, 240),
          zIndex: 10000,
          backgroundColor: MENU_BG,
        }}
        className={`${MENU_SURFACE} overflow-hidden flex flex-col`}
      >
        {/* Search */}
        <div
          className="p-2 border-b border-white/10 shrink-0"
          style={{ backgroundColor: MENU_BG }}
        >
          <div
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-white/10"
            style={{ backgroundColor: '#1a1b24' }}
          >
            <Search className="w-3 h-3 text-white/40 shrink-0" />
            <input
              autoFocus
              type="text"
              placeholder="Search types..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-xs text-white outline-none w-full placeholder:text-white/30"
            />
          </div>
          <div className="flex items-center justify-between mt-1.5 px-0.5">
            <span className="text-[9px] text-white/30 uppercase tracking-wider">
              {filtered.length} types · {categories.length} groups
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={expandAll}
                className="text-[9px] text-blue-400/80 hover:text-blue-300 font-bold uppercase tracking-wider"
              >
                Expand
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="text-[9px] text-white/40 hover:text-white/70 font-bold uppercase tracking-wider"
              >
                Collapse
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible categories */}
        <div
          className="overflow-y-auto p-1"
          style={{ backgroundColor: MENU_BG, maxHeight: pos.maxHeight }}
        >
          {categories.map(([cat, types]) => {
            const isOpen = expanded.has(cat);
            return (
              <div key={cat} className="mb-0.5">
                <button
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest text-white/50 hover:text-white hover:bg-[#1e2030] transition-colors"
                >
                  {isOpen ? (
                    <ChevronDown className="w-3 h-3 shrink-0 text-white/40" />
                  ) : (
                    <ChevronRight className="w-3 h-3 shrink-0 text-white/40" />
                  )}
                  <span className="flex-1 text-left">{cat}</span>
                  <span className="text-white/25 font-mono normal-case tracking-normal">
                    {types.length}
                  </span>
                </button>

                {isOpen && (
                  <div className="ml-1 pl-2 border-l border-white/10">
                    {types.map((t) => {
                      const isSelected = t === value;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            onChange(t);
                            setOpen(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                            isSelected
                              ? 'text-white font-semibold'
                              : 'text-white/75 hover:text-white'
                          }`}
                          style={{
                            backgroundColor: isSelected ? '#1d4ed8' : undefined,
                          }}
                          onMouseEnter={(e) => {
                            if (!isSelected) e.currentTarget.style.backgroundColor = '#1e2030';
                          }}
                          onMouseLeave={(e) => {
                            if (!isSelected) e.currentTarget.style.backgroundColor = '';
                          }}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="px-3 py-4 text-xs text-white/30 text-center">No matches</div>
          )}
        </div>
      </div>,
      document.body
    );

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setOpen((o) => !o);
        }}
        className={
          buttonClassName ||
          'flex items-center gap-1.5 px-3 py-1.5 border border-white/20 hover:border-blue-500/50 rounded-lg text-xs font-mono text-blue-300 transition-all min-w-[120px] justify-between'
        }
        style={
          buttonClassName
            ? undefined
            : { backgroundColor: '#1a1b24' }
        }
      >
        <span className="truncate max-w-[140px]">{value}</span>
        <ChevronDown
          className={`w-3 h-3 text-white/40 transition-transform shrink-0 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {menu}
    </div>
  );
};

/** Build default config from a generator's config_schema. */
export function defaultsFromSchema(gen: any): Record<string, any> {
  return Object.keys(gen?.config_schema || {}).reduce((acc: any, key) => {
    acc[key] = gen.config_schema[key].default;
    return acc;
  }, {});
}

/** Default validation rule type for a generator type. */
export function defaultValidationType(fieldType: string): string {
  const map: Record<string, string> = {
    email: 'email',
    phone: 'phone',
    integer: 'range',
    float: 'range',
    currency: 'range',
    percentage: 'range',
    uuid: 'uuid',
    url: 'url',
    ssn: 'regex',
    enum: 'enum',
    boolean: 'enum',
  };
  return map[fieldType] || 'regex';
}
