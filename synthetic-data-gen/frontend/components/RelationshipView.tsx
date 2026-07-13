'use client';

import React, { useMemo, useState } from 'react';
import { useSchemaStore } from '@/store/schema';
import { Link2, Trash2, GitPullRequest, Plus, ChevronRight, Database } from 'lucide-react';

export const RelationshipView = () => {
  const { tables, relationships, removeRelationship, addRelationship } = useSchemaStore();
  const [parentId, setParentId] = useState(tables[0]?.id || '');
  const [childId, setChildId] = useState(tables[1]?.id || tables[0]?.id || '');
  const [parentPk, setParentPk] = useState('id');
  const [childFk, setChildFk] = useState('');

  const parentTable = useMemo(() => tables.find(t => t.id === parentId), [tables, parentId]);
  const childTable = useMemo(() => tables.find(t => t.id === childId), [tables, childId]);

  const parentFields = parentTable?.fields || [];
  const childFields = childTable?.fields || [];

  // Keep sensible defaults when parent/child change
  React.useEffect(() => {
    if (!tables.find(t => t.id === parentId) && tables[0]) setParentId(tables[0].id);
    if (!tables.find(t => t.id === childId) && tables[1]) setChildId(tables[1].id);
  }, [tables, parentId, childId]);

  React.useEffect(() => {
    const pk = parentFields.find(f => f.name === 'id')?.name || parentFields[0]?.name || 'id';
    setParentPk(pk);
  }, [parentId, parentFields.length]);

  React.useEffect(() => {
    const suggested = parentTable ? `${parentTable.name.toLowerCase().replace(/\s+/g, '_')}_id` : 'parent_id';
    const existing = childFields.find(f => f.name === suggested || f.name.endsWith('_id'));
    setChildFk(existing?.name || suggested);
  }, [childId, parentId, parentTable?.name, childFields.length]);

  if (tables.length < 2) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-40">
        <GitPullRequest className="w-12 h-12 mb-4" />
        <p className="text-lg font-medium">Relationships</p>
        <p className="text-sm">Add at least two tables to define relationships.</p>
      </div>
    );
  }

  const handleConnect = () => {
    if (!parentId || !childId || parentId === childId) return;
    if (!parentPk || !childFk) return;
    addRelationship({
      parentTableId: parentId,
      parentPk,
      childTableId: childId,
      childFk: childFk.trim(),
      type: 'one-to-many',
    });
  };

  return (
    <div className="h-full flex flex-col bg-[#0a0a0c] text-white p-6 overflow-y-auto">
      <div className="mb-8 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-white to-white/40 bg-clip-text text-transparent flex items-center gap-2">
            <Database className="w-6 h-6 text-blue-500" />
            Data Relationships
          </h2>
          <p className="text-sm text-white/40 mt-1">
            Pick parent PK and child FK so multi-table generation keeps referential integrity.
          </p>
        </div>
      </div>

      {/* Relationship Builder */}
      <div className="mb-12 p-6 rounded-3xl bg-white/[0.03] border border-white/10 shadow-xl shadow-black/50">
        <h3 className="text-xs font-black text-white/40 uppercase tracking-widest mb-6 flex items-center gap-2">
          <Plus className="w-3.5 h-3.5" />
          Create New Relationship
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-white/40 uppercase">Parent Table</label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full bg-[#18191f] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:ring-2 focus:ring-blue-500/50 outline-none"
            >
              {tables.map(t => (
                <option key={t.id} value={t.id} className="bg-[#18191f] text-white py-2">{t.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-white/40 uppercase">Parent PK</label>
            <select
              value={parentPk}
              onChange={(e) => setParentPk(e.target.value)}
              className="w-full bg-[#18191f] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:ring-2 focus:ring-blue-500/50 outline-none"
            >
              {parentFields.length === 0 ? (
                <option value="id">id (default)</option>
              ) : (
                parentFields.map(f => (
                  <option key={f.id} value={f.name} className="bg-[#18191f]">{f.name}</option>
                ))
              )}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-white/40 uppercase">Child Table</label>
            <select
              value={childId}
              onChange={(e) => setChildId(e.target.value)}
              className="w-full bg-[#18191f] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:ring-2 focus:ring-blue-500/50 outline-none"
            >
              {tables.map(t => (
                <option key={t.id} value={t.id} className="bg-[#18191f] text-white py-2">{t.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-white/40 uppercase">Child FK</label>
            <input
              list="child-fk-fields"
              value={childFk}
              onChange={(e) => setChildFk(e.target.value)}
              placeholder="e.g. user_id"
              className="w-full bg-[#18191f] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:ring-2 focus:ring-blue-500/50 outline-none"
            />
            <datalist id="child-fk-fields">
              {childFields.map(f => (
                <option key={f.id} value={f.name} />
              ))}
            </datalist>
            <p className="text-[10px] text-white/25">Missing FK fields are auto-created on connect.</p>
          </div>
          <button
            onClick={handleConnect}
            disabled={parentId === childId || !parentPk || !childFk.trim()}
            className="h-10 bg-blue-600 hover:bg-blue-500 disabled:opacity-30 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-blue-500/20 active:scale-95 flex items-center justify-center gap-2"
          >
            <Link2 className="w-4 h-4" />
            Connect
          </button>
        </div>
        <div className="mt-4 flex items-center gap-2 text-white/20 text-xs">
          <span>{parentTable?.name || 'Parent'}</span>
          <ChevronRight className="w-4 h-4" />
          <span className="text-blue-400/60">{parentPk}</span>
          <ChevronRight className="w-4 h-4" />
          <span>{childTable?.name || 'Child'}</span>
          <ChevronRight className="w-4 h-4" />
          <span className="text-purple-400/60">{childFk || '…'}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="space-y-4 lg:col-span-2">
          <h3 className="text-xs font-black text-blue-400 uppercase tracking-widest mb-4">Active Connections</h3>
          {relationships.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white/5 border border-dashed border-white/10 text-center text-white/20 text-sm flex flex-col items-center gap-3">
              <Link2 className="w-8 h-8 opacity-50" />
              No relationships defined yet.
            </div>
          ) : (
            relationships.map(rel => {
              const parent = tables.find(t => t.id === rel.parentTableId);
              const child = tables.find(t => t.id === rel.childTableId);
              return (
                <div key={rel.id} className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-2xl group hover:border-blue-500/30 hover:bg-white/10 transition-all shadow-lg shadow-black/20">
                  <div className="flex items-center gap-4">
                    <div className="p-2 bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-blue-500/30 rounded-xl">
                      <Link2 className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">
                        {parent?.name || '?'} → {child?.name || '?'}
                      </div>
                      <div className="text-[10px] text-white/40 mt-0.5 font-mono">
                        {rel.parentPk} → {rel.childFk}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => removeRelationship(rel.id)}
                    className="p-2 rounded-lg text-white/20 hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="lg:col-span-3 p-6 rounded-3xl bg-white/[0.02] border border-white/5">
          <h3 className="text-xs font-black text-white/30 uppercase tracking-widest mb-4">How it works</h3>
          <ul className="space-y-3 text-sm text-white/40">
            <li>1. Parent rows get unique sequential <code className="text-white/60">id</code> values when type is integer.</li>
            <li>2. Child FK columns are filled only with values that exist in the parent PK.</li>
            <li>3. Generation order is topological — parents always run before children.</li>
            <li>4. Use <strong className="text-white/60">Playground</strong> or <strong className="text-white/60">Export</strong> to generate multi-table data.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
