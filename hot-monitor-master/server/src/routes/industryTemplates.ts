import { Router } from 'express';
import { prisma } from '../db.js';

const router = Router();

type TemplateType = 'preset' | 'custom';
type TemplateStatus = 'enabled' | 'disabled';

function normalizeList(value: unknown) {
  if (Array.isArray(value)) {
    return value.map(item => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(/[,\n]/)
      .map(item => item.trim())
      .filter(Boolean);
  }
  return [];
}

function parseJsonField(value: unknown, fallback: unknown) {
  if (value === undefined) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value ?? fallback;
}

function toIndustryTemplate(template: any) {
  return {
    id: template.id,
    name: template.name,
    industryType: template.industryType,
    templateType: template.templateType,
    status: template.status,
    description: template.description,
    keywords: template.keywordsJson ?? [],
    synonyms: template.synonymsJson ?? [],
    excludeWords: template.excludeWordsJson ?? [],
    dataSources: template.dataSourcesJson ?? [],
    alertRule: template.alertRuleJson ?? { enabled: false, threshold: 0, notifyChannels: [], silentHours: [] },
    aiPrompt: template.aiPrompt,
    createdAt: template.createdAt,
    updatedAt: template.updatedAt,
  };
}

const PRESET_TEMPLATES = [
  {
    name: 'AI / 科技',
    industryType: 'ai',
    templateType: 'preset',
    status: 'enabled',
    description: '面向 AI、大模型、开发工具和科技产品的监控模板',
    keywordsJson: ['AI', '大模型', 'Claude', 'GPT', 'Cursor'],
    synonymsJson: ['人工智能', 'LLM', 'OpenAI', 'Anthropic'],
    excludeWordsJson: ['招聘', '教程'],
    dataSourcesJson: [
      { sourceKey: 'twitter', enabled: true, weight: 3, fetchInterval: 30 },
      { sourceKey: 'hackernews', enabled: true, weight: 2, fetchInterval: 60 },
      { sourceKey: 'bing', enabled: true, weight: 1, fetchInterval: 60 },
    ],
    alertRuleJson: { enabled: true, threshold: 70, notifyChannels: ['websocket'], silentHours: [] },
    aiPrompt: '你是 AI 科技行业分析助手，请判断内容是否与 AI 行业相关，并给出简洁摘要。',
  },
  {
    name: '金融 / 投资',
    industryType: 'finance',
    templateType: 'preset',
    status: 'enabled',
    description: '面向金融市场、公司动态和政策变化的监控模板',
    keywordsJson: ['降息', 'CPI', '美联储', '融资', '财报'],
    synonymsJson: ['利率', '通胀', 'Fed', 'IPO'],
    excludeWordsJson: ['招聘', '广告'],
    dataSourcesJson: [
      { sourceKey: 'bing', enabled: true, weight: 3, fetchInterval: 30 },
      { sourceKey: 'google', enabled: true, weight: 2, fetchInterval: 60 },
      { sourceKey: 'news', enabled: true, weight: 3, fetchInterval: 30 },
    ],
    alertRuleJson: { enabled: true, threshold: 75, notifyChannels: ['websocket'], silentHours: [] },
    aiPrompt: '你是金融行业情报分析助手，请判断事件类型、影响范围和可信度。',
  },
  {
    name: '消费电子 / 互联网产品',
    industryType: 'consumer',
    templateType: 'preset',
    status: 'enabled',
    description: '面向消费电子新品、产品发布和互联网动态的监控模板',
    keywordsJson: ['iPhone', '小米', '新品发布', '安卓', '折叠屏'],
    synonymsJson: ['手机', '终端', '发布会', '新品'],
    excludeWordsJson: ['招聘', '二手'],
    dataSourcesJson: [
      { sourceKey: 'bilibili', enabled: true, weight: 2, fetchInterval: 60 },
      { sourceKey: 'weibo', enabled: true, weight: 3, fetchInterval: 30 },
      { sourceKey: 'bing', enabled: true, weight: 1, fetchInterval: 60 },
    ],
    alertRuleJson: { enabled: true, threshold: 65, notifyChannels: ['websocket'], silentHours: [] },
    aiPrompt: '你是消费电子行业分析助手，请判断是否为产品、舆情或趋势相关内容。',
  },
] as const;

router.get('/', async (_req, res) => {
  try {
    await ensurePresetIndustryTemplates();
    const templates = await prisma.industryTemplate.findMany({
      orderBy: [
        { templateType: 'asc' },
        { createdAt: 'desc' }
      ]
    });
    res.json(templates.map(toIndustryTemplate));
  } catch (error) {
    console.error('Error fetching industry templates:', error);
    res.status(500).json({ error: 'Failed to fetch industry templates' });
  }
});

router.post('/bootstrap/preset', async (_req, res) => {
  try {
    await ensurePresetIndustryTemplates();
    const templates = await prisma.industryTemplate.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(templates.map(toIndustryTemplate));
  } catch (error) {
    console.error('Error bootstrapping industry templates:', error);
    res.status(500).json({ error: 'Failed to bootstrap industry templates' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const template = await prisma.industryTemplate.findUnique({
      where: { id: req.params.id }
    });
    if (!template) return res.status(404).json({ error: 'Industry template not found' });
    res.json(toIndustryTemplate(template));
  } catch (error) {
    console.error('Error fetching industry template:', error);
    res.status(500).json({ error: 'Failed to fetch industry template' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { name, industryType, templateType = 'custom', status = 'enabled', description, keywords, synonyms, excludeWords, dataSources, alertRule, aiPrompt } = req.body;
    if (!name || typeof name !== 'string') return res.status(400).json({ error: 'Template name is required' });

    const created = await prisma.industryTemplate.create({
      data: {
        name: name.trim(),
        industryType: String(industryType || '').trim(),
        templateType: templateType as TemplateType,
        status: status as TemplateStatus,
        description: description?.trim() || null,
        keywordsJson: normalizeList(keywords),
        synonymsJson: normalizeList(synonyms),
        excludeWordsJson: normalizeList(excludeWords),
        dataSourcesJson: parseJsonField(dataSources, []),
        alertRuleJson: parseJsonField(alertRule, { enabled: false, threshold: 0, notifyChannels: [], silentHours: [] }),
        aiPrompt: aiPrompt?.trim() || null,
      }
    });

    res.status(201).json(toIndustryTemplate(created));
  } catch (error: any) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Template name already exists' });
    console.error('Error creating industry template:', error);
    res.status(500).json({ error: 'Failed to create industry template' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const existing = await prisma.industryTemplate.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Industry template not found' });
    if (existing.templateType === 'preset') return res.status(400).json({ error: 'Preset template cannot be edited directly' });

    const { name, industryType, status, description, keywords, synonyms, excludeWords, dataSources, alertRule, aiPrompt } = req.body;
    const updated = await prisma.industryTemplate.update({
      where: { id: req.params.id },
      data: {
        ...(name !== undefined && { name: String(name).trim() }),
        ...(industryType !== undefined && { industryType: String(industryType).trim() }),
        ...(status !== undefined && { status: status as TemplateStatus }),
        ...(description !== undefined && { description: description?.trim() || null }),
        ...(keywords !== undefined && { keywordsJson: normalizeList(keywords) }),
        ...(synonyms !== undefined && { synonymsJson: normalizeList(synonyms) }),
        ...(excludeWords !== undefined && { excludeWordsJson: normalizeList(excludeWords) }),
        ...(dataSources !== undefined && { dataSourcesJson: parseJsonField(dataSources, []) }),
        ...(alertRule !== undefined && { alertRuleJson: parseJsonField(alertRule, { enabled: false, threshold: 0, notifyChannels: [], silentHours: [] }) }),
        ...(aiPrompt !== undefined && { aiPrompt: aiPrompt?.trim() || null }),
      }
    });

    res.json(toIndustryTemplate(updated));
  } catch (error: any) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Template name already exists' });
    if (error.code === 'P2025') return res.status(404).json({ error: 'Industry template not found' });
    console.error('Error updating industry template:', error);
    res.status(500).json({ error: 'Failed to update industry template' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const existing = await prisma.industryTemplate.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Industry template not found' });
    if (existing.templateType === 'preset') return res.status(400).json({ error: 'Preset template cannot be deleted' });

    await prisma.industryTemplate.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (error: any) {
    if (error.code === 'P2025') return res.status(404).json({ error: 'Industry template not found' });
    console.error('Error deleting industry template:', error);
    res.status(500).json({ error: 'Failed to delete industry template' });
  }
});

router.post('/:id/duplicate', async (req, res) => {
  try {
    const existing = await prisma.industryTemplate.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Industry template not found' });

    const duplicated = await prisma.industryTemplate.create({
      data: {
        name: `${existing.name} 副本`,
        industryType: existing.industryType,
        templateType: 'custom',
        status: 'disabled',
        description: existing.description,
        keywordsJson: (existing.keywordsJson ?? []) as any,
        synonymsJson: (existing.synonymsJson ?? []) as any,
        excludeWordsJson: (existing.excludeWordsJson ?? []) as any,
        dataSourcesJson: (existing.dataSourcesJson ?? []) as any,
        alertRuleJson: (existing.alertRuleJson ?? { enabled: false, threshold: 0, notifyChannels: [], silentHours: [] }) as any,
        aiPrompt: existing.aiPrompt,
      }
    });

    res.status(201).json(toIndustryTemplate(duplicated));
  } catch (error: any) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Duplicated template name already exists' });
    console.error('Error duplicating industry template:', error);
    res.status(500).json({ error: 'Failed to duplicate industry template' });
  }
});

router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (status !== 'enabled' && status !== 'disabled') {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const updated = await prisma.industryTemplate.update({
      where: { id: req.params.id },
      data: { status }
    });

    res.json(toIndustryTemplate(updated));
  } catch (error: any) {
    if (error.code === 'P2025') return res.status(404).json({ error: 'Industry template not found' });
    console.error('Error updating template status:', error);
    res.status(500).json({ error: 'Failed to update template status' });
  }
});

export async function ensurePresetIndustryTemplates() {
  const existingCount = await prisma.industryTemplate.count();
  if (existingCount === 0) {
    await prisma.industryTemplate.createMany({
      data: PRESET_TEMPLATES.map(template => ({
        ...template,
        keywordsJson: template.keywordsJson as any,
        synonymsJson: template.synonymsJson as any,
        excludeWordsJson: template.excludeWordsJson as any,
        dataSourcesJson: template.dataSourcesJson as any,
        alertRuleJson: template.alertRuleJson as any,
      }))
    });
  }
}

export default router;
