import { useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { dataSourcesApi, industryTemplatesApi, type DataSourceDefinition, type IndustryTemplate } from '../services/api';

const emptyForm = (): Partial<DataSourceDefinition> => ({
  key: '',
  name: '',
  provider: '',
  type: 'search',
  enabled: true,
  capabilities: [],
  defaultConfig: {},
  description: '',
});

export default function DataSourcesPanel() {
  const [items, setItems] = useState<DataSourceDefinition[]>([]);
  const [templates, setTemplates] = useState<IndustryTemplate[]>([]);
  const [activeSection, setActiveSection] = useState<'definitions' | 'bindings'>('definitions');
  const [bindingTargetId, setBindingTargetId] = useState('all');
  const [form, setForm] = useState<Partial<DataSourceDefinition>>(emptyForm());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [defs, tpls] = await Promise.all([
        dataSourcesApi.getAll(),
        industryTemplatesApi.getAll(),
      ]);
      let data = defs;
      if (data.length === 0) data = await dataSourcesApi.bootstrap();
      setItems(data);
      setTemplates(tpls);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const submit = async () => {
    setSaving(true);
    try {
      if (!form.key || !form.name || !form.provider || !form.type) return;
      await dataSourcesApi.create({
        ...form,
        capabilities: Array.isArray(form.capabilities) ? form.capabilities : [],
      });
      setForm(emptyForm());
      await load();
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item: DataSourceDefinition) => {
    await dataSourcesApi.update(item.key, { enabled: !item.enabled });
    await load();
  };

  const remove = async (item: DataSourceDefinition) => {
    if (!confirm(`确认删除数据源「${item.name}」？`)) return;
    await dataSourcesApi.delete(item.key);
    await load();
  };

  const scopeItems = useMemo(() => {
    if (bindingTargetId === 'all') {
      return templates.map((t) => ({ id: t.id, label: t.name, templateId: t.id }));
    }
    return templates
      .filter((t) => t.id === bindingTargetId)
      .map((t) => ({ id: t.id, label: t.name, templateId: t.id }));
  }, [bindingTargetId, templates]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">数据源管理</h2>
          <p className="text-sm text-slate-500">所有数据源均可配置化管理</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300">
          <RefreshCw className="h-4 w-4" />刷新
        </button>
      </div>

      <div className="flex gap-2 rounded-2xl border border-white/5 bg-white/[0.02] p-2">
        <button onClick={() => setActiveSection('definitions')} className={cn('rounded-xl px-4 py-2 text-sm', activeSection === 'definitions' ? 'bg-blue-500/15 text-blue-400' : 'text-slate-500')}>
          数据源定义
        </button>
        <button onClick={() => setActiveSection('bindings')} className={cn('rounded-xl px-4 py-2 text-sm', activeSection === 'bindings' ? 'bg-blue-500/15 text-blue-400' : 'text-slate-500')}>
          行业模板数据源
        </button>
      </div>

      {activeSection === 'definitions' && (
      <div className="grid gap-3 rounded-2xl border border-white/5 bg-white/[0.02] p-4 md:grid-cols-2">
        <input value={form.key || ''} onChange={(e) => setForm({ ...form, key: e.target.value })} placeholder="key" className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" />
        <input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="名称" className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" />
        <input value={form.provider || ''} onChange={(e) => setForm({ ...form, provider: e.target.value })} placeholder="provider" className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" />
        <select value={form.type || 'search'} onChange={(e) => setForm({ ...form, type: e.target.value })} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none">
          <option value="search">search</option>
          <option value="rss">rss</option>
          <option value="api">api</option>
          <option value="scraper">scraper</option>
        </select>
        <input value={Array.isArray(form.capabilities) ? form.capabilities.join(', ') : ''} onChange={(e) => setForm({ ...form, capabilities: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} placeholder="capabilities，逗号分隔" className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none md:col-span-2" />
        <textarea value={JSON.stringify(form.defaultConfig || {}, null, 2)} onChange={(e) => { try { setForm({ ...form, defaultConfig: JSON.parse(e.target.value) }); } catch {} }} className="min-h-28 rounded-xl border border-white/10 bg-white/5 px-4 py-3 font-mono text-xs text-white outline-none md:col-span-2" />
        <textarea value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="描述" className="min-h-20 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none md:col-span-2" />
        <div className="md:col-span-2 flex justify-end">
          <button onClick={submit} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
            {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}保存
          </button>
        </div>
      </div>
      )}

      {activeSection === 'bindings' && (
        <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
          <div className="grid gap-3 md:grid-cols-2">
            <select value={bindingTargetId} onChange={(e) => setBindingTargetId(e.target.value)} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none md:col-span-2">
              <option value="all">全部行业模板</option>
              {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
            </select>
          </div>
          {scopeItems.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-white/10 py-8 text-center text-sm text-slate-500">当前行业模板还没有配置数据源</div>
          ) : (
            <div className="mt-3 grid gap-3">
              {scopeItems.map((item) => {
                const template = templates.find((t) => t.id === item.id);
                return (
                  <div key={item.id} className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                    <div className="mb-2 font-medium text-white">{item.label}</div>
                    <div className="space-y-2">
                      {(template?.dataSources || []).length === 0 ? (
                        <div className="text-sm text-slate-500">该模板暂未绑定数据源</div>
                      ) : (
                        template!.dataSources.map((ds) => {
                          const sourceDef = items.find((it) => it.key === ds.sourceKey);
                          return (
                            <div key={ds.sourceKey} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/5 px-3 py-2 text-sm">
                              <div>
                                <span className="text-white">{sourceDef?.name || ds.sourceKey}</span>
                                <span className="ml-2 text-xs text-slate-500">{ds.sourceKey}</span>
                              </div>
                              <div className="text-xs text-slate-500">权重 {ds.weight} · 间隔 {ds.fetchInterval}s · {ds.enabled ? '启用' : '停用'}</div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-3">
        {loading ? (
          <div className="rounded-2xl border border-white/5 bg-white/[0.02] py-16 text-center text-slate-500">加载中...</div>
        ) : items.map((item) => (
          <div key={item.key} className="rounded-2xl border border-white/5 bg-white/[0.02] p-4 flex items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-medium text-white">{item.name}</h3>
                <span className={cn('rounded-md border px-2 py-0.5 text-[10px]', item.enabled ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400' : 'border-slate-500/20 bg-slate-500/10 text-slate-400')}>
                  {item.enabled ? '启用' : '停用'}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => toggle(item)} className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">切换</button>
              <button onClick={() => remove(item)} className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
