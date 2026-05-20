import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Edit3, Plus, RefreshCw, Trash2, ToggleLeft, ToggleRight, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { dataSourcesApi, industryTemplatesApi, keywordsApi, type DataSourceDefinition, type IndustryTemplate, type IndustryTemplateAlertRule, type IndustryTemplateDataSource, type Keyword } from '../services/api';

const INDUSTRY_OPTIONS = [
  { value: 'ai', label: 'AI / 科技' },
  { value: 'finance', label: '金融 / 投资' },
  { value: 'consumer', label: '消费电子 / 互联网产品' },
  { value: 'healthcare', label: '医疗健康' },
  { value: 'education', label: '教育 / 培训' },
  { value: 'auto', label: '汽车 / 出行' },
];


const emptyDataSource = (): IndustryTemplateDataSource => ({ sourceKey: 'twitter', enabled: true, weight: 1, fetchInterval: 30 });
const emptyAlertRule = (): IndustryTemplateAlertRule => ({ enabled: true, threshold: 60, notifyChannels: ['websocket'], silentHours: [] });

interface FormState {
  name: string;
  industryType: string;
  templateType: 'preset' | 'custom';
  status: 'enabled' | 'disabled';
  description: string;
  keywords: string;
  synonyms: string;
  excludeWords: string;
  aiPrompt: string;
  dataSources: IndustryTemplateDataSource[];
  alertRule: IndustryTemplateAlertRule;
}

const buildForm = (template?: IndustryTemplate): FormState => ({
  name: template?.name || '',
  industryType: template?.industryType || 'ai',
  templateType: template?.templateType || 'custom',
  status: template?.status || 'enabled',
  description: template?.description || '',
  keywords: template?.keywords?.join(', ') || '',
  synonyms: template?.synonyms?.join(', ') || '',
  excludeWords: template?.excludeWords?.join(', ') || '',
  aiPrompt: template?.aiPrompt || '',
  dataSources: template?.dataSources?.length ? template.dataSources : [emptyDataSource()],
  alertRule: template?.alertRule || emptyAlertRule(),
});

export default function IndustryTemplatesPanel() {
  const [items, setItems] = useState<IndustryTemplate[]>([]);
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [dataSources, setDataSources] = useState<DataSourceDefinition[]>([]);
  const [bindingSavingId, setBindingSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'preset' | 'custom' | 'enabled' | 'disabled'>('all');
  const [selectedIndustry, setSelectedIndustry] = useState<'all' | string>('all');
  const [toast, setToast] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(buildForm());

  const load = async () => {
    setLoading(true);
    try {
      const [templates, keywordData, sourceData] = await Promise.all([
        industryTemplatesApi.getAll(),
        keywordsApi.getAll(),
        dataSourcesApi.getAll(),
      ]);
      setItems(templates);
      setKeywords(keywordData);
      setDataSources(sourceData);
      console.log('Industry templates loaded from backend:', templates.length);
    } catch (error) {
      console.error('Failed to load industry templates:', error);
      setItems([]);
      setKeywords([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    let result = items;
    if (filter !== 'all') {
      result = result.filter((item) => item.templateType === filter || item.status === filter);
    }
    if (selectedIndustry !== 'all') {
      result = result.filter((item) => item.industryType === selectedIndustry);
    }
    return result;
  }, [items, filter, selectedIndustry]);

  const openCreate = () => {
    setEditingId(null);
    setForm(buildForm());
    setDrawerOpen(true);
  };

  const openEdit = (template: IndustryTemplate) => {
    setEditingId(template.id);
    setForm(buildForm(template));
    setDrawerOpen(true);
  };

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  };

  const submit = async () => {
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        industryType: form.industryType,
        templateType: form.templateType,
        status: form.status,
        description: form.description.trim() || undefined,
        keywords: form.keywords.split(',').map((s) => s.trim()).filter(Boolean),
        synonyms: form.synonyms.split(',').map((s) => s.trim()).filter(Boolean),
        excludeWords: form.excludeWords.split(',').map((s) => s.trim()).filter(Boolean),
        dataSources: form.dataSources,
        alertRule: form.alertRule,
        aiPrompt: form.aiPrompt.trim() || undefined,
      };

      if (editingId) await industryTemplatesApi.update(editingId, payload as any);
      else await industryTemplatesApi.create(payload as any);
      notify('已保存');
      setDrawerOpen(false);
      await load();
    } catch (e: any) {
      notify(e.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const duplicate = async (id: string) => {
    await industryTemplatesApi.duplicate(id);
    notify('已复制');
    await load();
  };

  const remove = async (item: IndustryTemplate) => {
    if (item.templateType === 'preset') return;
    if (!confirm(`确认删除模板「${item.name}」？`)) return;
    await industryTemplatesApi.delete(item.id);
    notify('已删除');
    await load();
  };

  const toggle = async (item: IndustryTemplate) => {
    const next = item.status === 'enabled' ? 'disabled' : 'enabled';
    await industryTemplatesApi.setStatus(item.id, next);
    await load();
  };

  const bindKeyword = async (keyword: Keyword, industryType: string) => {
    setBindingSavingId(keyword.id);
    try {
      await keywordsApi.update(keyword.id, { industryType });
      await load();
      notify(`已将「${keyword.text}」绑定到 ${INDUSTRY_OPTIONS.find((o) => o.value === industryType)?.label || industryType}`);
    } finally {
      setBindingSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed top-6 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-white/10 bg-[#0b0b18]/95 px-4 py-2 text-sm text-white shadow-2xl"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">行业模板管理</h2>
          <p className="text-sm text-slate-500">预设模板 + 自定义模板，数据完全来自后端接口</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300">
            <RefreshCw className="h-4 w-4" />刷新
          </button>
          <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-sm font-medium text-white">
            <Plus className="h-4 w-4" />新建模板
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ['all', '全部行业'],
          ...INDUSTRY_OPTIONS.map((o) => [o.value, o.label] as const),
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSelectedIndustry(key as any)}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs transition-all',
              selectedIndustry === key ? 'border-blue-500/30 bg-blue-500/10 text-blue-400' : 'border-white/10 bg-white/[0.02] text-slate-500 hover:text-slate-300'
            )}
          >
            {label as string}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['all', '全部模板', items.length],
          ['preset', '预设模板', items.filter((i) => i.templateType === 'preset').length],
          ['custom', '自定义模板', items.filter((i) => i.templateType === 'custom').length],
          ['enabled', '启用中', items.filter((i) => i.status === 'enabled').length],
        ].map(([key, label, count]) => (
          <button
            key={key}
            onClick={() => setFilter(key as any)}
            className={cn('rounded-2xl border px-4 py-3 text-left transition-all', filter === key ? 'border-blue-500/30 bg-blue-500/10 text-white' : 'border-white/5 bg-white/[0.02] text-slate-400')}
          >
            <div className="text-xs">{label}</div>
            <div className="mt-1 text-2xl font-semibold">{count as number}</div>
          </button>
        ))}
      </div>

      <div className="grid gap-3">
        {loading ? (
          <div className="rounded-2xl border border-white/5 bg-white/[0.02] py-16 text-center text-slate-500">加载中...</div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 py-16 text-center text-slate-500">暂无模板</div>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium text-white">{item.name}</h3>
                    <span className="rounded-md border border-white/10 px-2 py-0.5 text-[10px] text-slate-400">{INDUSTRY_OPTIONS.find((o) => o.value === item.industryType)?.label || item.industryType}</span>
                    <span className="rounded-md border border-white/10 px-2 py-0.5 text-[10px] text-slate-400">{item.templateType === 'preset' ? '预设' : '自定义'}</span>
                    <span className={cn('rounded-md border px-2 py-0.5 text-[10px]', item.status === 'enabled' ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400' : 'border-slate-500/20 bg-slate-500/10 text-slate-400')}>
                      {item.status === 'enabled' ? '启用' : '停用'}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-500">关键词 {item.keywords.length} · 数据源 {item.dataSources.length} · {new Date(item.updatedAt).toLocaleString()}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => openEdit(item)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">
                    <Edit3 className="h-3.5 w-3.5" />编辑
                  </button>
                  <button onClick={() => duplicate(item.id)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">
                    <Copy className="h-3.5 w-3.5" />复制
                  </button>
                  <button onClick={() => toggle(item)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">
                    {item.status === 'enabled' ? <ToggleLeft className="h-3.5 w-3.5" /> : <ToggleRight className="h-3.5 w-3.5" />}
                    {item.status === 'enabled' ? '停用' : '启用'}
                  </button>
                  <button
                    disabled={item.templateType === 'preset'}
                    onClick={() => remove(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />删除
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <AnimatePresence>
        {drawerOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-black/50">
            <div className="absolute inset-0" onClick={() => setDrawerOpen(false)} />
            <motion.div initial={{ x: 420 }} animate={{ x: 0 }} exit={{ x: 420 }} transition={{ type: 'spring', damping: 24, stiffness: 220 }} className="absolute right-0 top-0 h-full w-full max-w-2xl overflow-y-auto border-l border-white/10 bg-[#070714] p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">{editingId ? '编辑模板' : '新建模板'}</h3>
                  <p className="text-sm text-slate-500">数据保存后会回写到后端</p>
                </div>
                <button onClick={() => setDrawerOpen(false)} className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-400">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-6 space-y-4">
                <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
                  <div className="mb-3 text-sm font-medium text-white">绑定关键词</div>
                  <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                    {keywords.filter((keyword) => keyword.industryType === form.industryType).length === 0 ? (
                      <span className="text-sm text-slate-500">当前行业还没有绑定关键词</span>
                    ) : (
                      keywords.filter((keyword) => keyword.industryType === form.industryType).map((keyword) => (
                        <div key={keyword.id} className="flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs text-blue-300">
                          <span>{keyword.text}</span>
                          <button
                            type="button"
                            onClick={() => bindKeyword(keyword, 'all')}
                            className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-white/20"
                          >
                            解绑
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
                  <div className="mb-3 text-sm font-medium text-white">可绑定关键词</div>
                  <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                    {keywords.filter((keyword) => keyword.industryType !== form.industryType).length === 0 ? (
                      <span className="text-sm text-slate-500">没有可绑定的关键词</span>
                    ) : (
                      keywords.filter((keyword) => keyword.industryType !== form.industryType).map((keyword) => (
                        <button
                          key={keyword.id}
                          type="button"
                          onClick={() => bindKeyword(keyword, form.industryType)}
                          disabled={bindingSavingId === keyword.id}
                          className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300 hover:border-blue-500/30 hover:text-blue-300 disabled:opacity-50"
                        >
                          {bindingSavingId === keyword.id ? '绑定中...' : keyword.text}
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <Field label="模板名称">
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" />
                </Field>
                <Field label="行业类型">
                  <select value={form.industryType} onChange={(e) => setForm({ ...form, industryType: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none">
                    {INDUSTRY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </Field>
                <Field label="描述"><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="min-h-24 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" /></Field>
                <Field label="关键词（英文逗号分隔）"><textarea value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} className="min-h-20 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" /></Field>
                <Field label="同义词"><textarea value={form.synonyms} onChange={(e) => setForm({ ...form, synonyms: e.target.value })} className="min-h-20 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" /></Field>
                <Field label="排除词"><textarea value={form.excludeWords} onChange={(e) => setForm({ ...form, excludeWords: e.target.value })} className="min-h-20 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" /></Field>
                <Field label="AI 提示词"><textarea value={form.aiPrompt} onChange={(e) => setForm({ ...form, aiPrompt: e.target.value })} className="min-h-28 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" /></Field>

                <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
                  <div className="mb-3 text-sm font-medium text-white">基础数据源</div>
                  {form.dataSources.map((ds, idx) => (
                    <div key={idx} className="mb-2 grid grid-cols-4 gap-2">
                      <select value={ds.sourceKey} onChange={(e) => setForm({ ...form, dataSources: form.dataSources.map((d, i) => i === idx ? { ...d, sourceKey: e.target.value } : d) })} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white">
                        <option value="">请选择数据源</option>
                        {dataSources.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
                      </select>
                      <input type="number" value={ds.weight} onChange={(e) => setForm({ ...form, dataSources: form.dataSources.map((d, i) => i === idx ? { ...d, weight: Number(e.target.value) } : d) })} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white" />
                      <input type="number" value={ds.fetchInterval} onChange={(e) => setForm({ ...form, dataSources: form.dataSources.map((d, i) => i === idx ? { ...d, fetchInterval: Number(e.target.value) } : d) })} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white" />
                      <button onClick={() => setForm({ ...form, dataSources: form.dataSources.map((d, i) => i === idx ? { ...d, enabled: !d.enabled } : d) })} className={cn('rounded-xl border px-3 py-2 text-sm', ds.enabled ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400' : 'border-slate-500/20 bg-slate-500/10 text-slate-400')}>
                        {ds.enabled ? '启用' : '停用'}
                      </button>
                    </div>
                  ))}
                  <button onClick={() => setForm({ ...form, dataSources: [...form.dataSources, { ...emptyDataSource(), sourceKey: dataSources[0]?.key || 'twitter' }] })} className="mt-2 text-sm text-blue-400">+ 添加数据源</button>
                </div>

                <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
                  <div className="mb-3 text-sm font-medium text-white">告警策略</div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="阈值">
                      <input type="number" value={form.alertRule.threshold} onChange={(e) => setForm({ ...form, alertRule: { ...form.alertRule, threshold: Number(e.target.value) } })} className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" />
                    </Field>
                    <Field label="通知渠道（英文逗号分隔）">
                      <input value={form.alertRule.notifyChannels.join(', ')} onChange={(e) => setForm({ ...form, alertRule: { ...form.alertRule, notifyChannels: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) } })} className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none" />
                    </Field>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-3 border-t border-white/10 pt-5">
                <button onClick={() => setDrawerOpen(false)} className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300">取消</button>
                <button disabled={saving} onClick={submit} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}保存
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-2 text-xs text-slate-500">{label}</div>
      {children}
    </label>
  );
}
