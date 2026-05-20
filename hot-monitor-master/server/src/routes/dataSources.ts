import { Router } from 'express';
import { prisma } from '../db.js';

const DEFAULT_DATA_SOURCES = [
  { key: 'twitter', name: 'Twitter', provider: 'twitter', type: 'search', enabled: true, capabilities: ['search', 'accountDetect'], defaultConfig: { queryType: ['Top', 'Latest'], maxPages: 2 }, description: 'Twitter/X 高质量推文抓取' },
  { key: 'bing', name: 'Bing', provider: 'bing', type: 'search', enabled: true, capabilities: ['search'], defaultConfig: { market: 'en-US' }, description: 'Bing 搜索结果抓取' },
  { key: 'google', name: 'Google', provider: 'google', type: 'search', enabled: true, capabilities: ['search'], defaultConfig: { market: 'en-US' }, description: 'Google 搜索结果抓取' },
  { key: 'sogou', name: '搜狗', provider: 'sogou', type: 'search', enabled: true, capabilities: ['search'], defaultConfig: {}, description: '搜狗搜索结果抓取' },
  { key: 'bilibili', name: 'Bilibili', provider: 'bilibili', type: 'search', enabled: true, capabilities: ['search'], defaultConfig: {}, description: 'B站内容抓取' },
  { key: 'weibo', name: 'Weibo', provider: 'weibo', type: 'search', enabled: true, capabilities: ['search', 'accountDetect'], defaultConfig: {}, description: '微博搜索与账号抓取' },
  { key: 'hackernews', name: 'HackerNews', provider: 'hackernews', type: 'search', enabled: true, capabilities: ['search'], defaultConfig: {}, description: 'Hacker News 抓取' },
  { key: 'duckduckgo', name: 'DuckDuckGo', provider: 'duckduckgo', type: 'search', enabled: false, capabilities: ['search'], defaultConfig: {}, description: 'DuckDuckGo 搜索抓取预留' },
];

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const items = await prisma.dataSourceDefinition.findMany({
      orderBy: [{ enabled: 'desc' }, { createdAt: 'desc' }],
    });
    res.json(items);
  } catch (error) {
    console.error('Error fetching data sources:', error);
    res.status(500).json({ error: 'Failed to fetch data sources' });
  }
});

router.post('/bootstrap', async (_req, res) => {
  try {
    const existing = await prisma.dataSourceDefinition.count();
    if (existing === 0) {
      await prisma.dataSourceDefinition.createMany({ data: DEFAULT_DATA_SOURCES as any });
    }
    const items = await prisma.dataSourceDefinition.findMany({ orderBy: [{ enabled: 'desc' }, { createdAt: 'desc' }] });
    res.json(items);
  } catch (error) {
    console.error('Error bootstrapping data sources:', error);
    res.status(500).json({ error: 'Failed to bootstrap data sources' });
  }
});

router.get('/:key', async (req, res) => {
  try {
    const item = await prisma.dataSourceDefinition.findUnique({ where: { key: req.params.key } });
    if (!item) return res.status(404).json({ error: 'Data source not found' });
    res.json(item);
  } catch (error) {
    console.error('Error fetching data source:', error);
    res.status(500).json({ error: 'Failed to fetch data source' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { key, name, provider, type, enabled = true, capabilities = [], defaultConfig = {}, description } = req.body;
    if (!key || !name || !provider || !type) return res.status(400).json({ error: 'key, name, provider and type are required' });
    const created = await prisma.dataSourceDefinition.create({
      data: {
        key: String(key).trim(),
        name: String(name).trim(),
        provider: String(provider).trim(),
        type: String(type).trim(),
        enabled: Boolean(enabled),
        capabilities,
        defaultConfig,
        description: description?.trim() || null,
      }
    });
    res.status(201).json(created);
  } catch (error: any) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Data source key already exists' });
    console.error('Error creating data source:', error);
    res.status(500).json({ error: 'Failed to create data source' });
  }
});

router.put('/:key', async (req, res) => {
  try {
    const { key, name, provider, type, enabled, capabilities, defaultConfig, description } = req.body;
    const updated = await prisma.dataSourceDefinition.update({
      where: { key: req.params.key },
      data: {
        ...(key !== undefined && { key: String(key).trim() }),
        ...(name !== undefined && { name: String(name).trim() }),
        ...(provider !== undefined && { provider: String(provider).trim() }),
        ...(type !== undefined && { type: String(type).trim() }),
        ...(enabled !== undefined && { enabled: Boolean(enabled) }),
        ...(capabilities !== undefined && { capabilities }),
        ...(defaultConfig !== undefined && { defaultConfig }),
        ...(description !== undefined && { description: description?.trim() || null }),
      }
    });
    res.json(updated);
  } catch (error: any) {
    if (error.code === 'P2025') return res.status(404).json({ error: 'Data source not found' });
    if (error.code === 'P2002') return res.status(409).json({ error: 'Data source key already exists' });
    console.error('Error updating data source:', error);
    res.status(500).json({ error: 'Failed to update data source' });
  }
});

router.delete('/:key', async (req, res) => {
  try {
    await prisma.dataSourceDefinition.delete({ where: { key: req.params.key } });
    res.status(204).send();
  } catch (error: any) {
    if (error.code === 'P2025') return res.status(404).json({ error: 'Data source not found' });
    console.error('Error deleting data source:', error);
    res.status(500).json({ error: 'Failed to delete data source' });
  }
});

export default router;
