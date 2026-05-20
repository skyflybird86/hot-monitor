import { Server } from 'socket.io';
import { prisma } from '../db.js';
import { deduplicateResults } from '../services/search.js';
import { analyzeContent, expandKeyword, preMatchKeyword } from '../services/ai.js';
import { sendHotspotEmail } from '../services/email.js';
import { registerBuiltInProviders } from '../providers/index.js';
import { getDataSourceProvider } from '../lib/dataSourceRegistry.js';
import { resolveSourceConfig } from '../services/providerConfig.js';
import type { SearchResult } from '../types.js';

// 新鲜度过滤：丢弃超过指定小时数的内容
// Twitter 层面已通过 since: 限制了时间范围，这里只做兜底
const MAX_AGE_HOURS = 7 * 24; // 7天

function filterByFreshness(results: SearchResult[]): SearchResult[] {
  const cutoff = new Date(Date.now() - MAX_AGE_HOURS * 3600 * 1000);
  return results.filter(item => {
    // 没有发布时间的，暂时保留（搜索引擎结果通常没有时间）
    if (!item.publishedAt) return true;
    return item.publishedAt >= cutoff;
  });
}

// 按行业定制来源优先级
function prioritizeResults(results: SearchResult[], industryType?: string): SearchResult[] {
  const basePriorityMap: Record<string, number> = {
    twitter: 1,
    weibo: 2,
    bilibili: 3,
    hackernews: 4,
    sogou: 5,
    bing: 6,
    google: 7,
    duckduckgo: 8
  };

  const industryPriorityOverrides: Record<string, Record<string, number>> = {
    ai: { hackernews: 1, twitter: 2, bing: 3, google: 4, duckduckgo: 5, weibo: 6, bilibili: 7, sogou: 8 },
    finance: { bing: 1, google: 2, duckduckgo: 3, twitter: 4, weibo: 5, sogou: 6, hackernews: 7, bilibili: 8 },
    consumer: { weibo: 1, bilibili: 2, twitter: 3, bing: 4, google: 5, duckduckgo: 6, hackernews: 7, sogou: 8 },
    healthcare: { bing: 1, google: 2, twitter: 3, duckduckgo: 4, weibo: 5, bilibili: 6, hackernews: 7, sogou: 8 },
    education: { bilibili: 1, twitter: 2, bing: 3, google: 4, weibo: 5, hackernews: 6, duckduckgo: 7, sogou: 8 },
    auto: { twitter: 1, weibo: 2, bilibili: 3, bing: 4, google: 5, duckduckgo: 6, hackernews: 7, sogou: 8 },
  };

  const priorityMap = industryType && industryPriorityOverrides[industryType]
    ? industryPriorityOverrides[industryType]
    : basePriorityMap;

  return [...results].sort((a, b) => (priorityMap[a.source] || 99) - (priorityMap[b.source] || 99));
}

export async function runHotspotCheck(io: Server): Promise<void> {
  console.log('🔍 Starting hotspot check...');
  registerBuiltInProviders();

  const activeTemplates = await prisma.industryTemplate.findMany({
    where: { status: 'enabled' },
    select: { industryType: true }
  });
  const enabledIndustryTypes = new Set(activeTemplates.map((template) => template.industryType));

  if (enabledIndustryTypes.size === 0) {
    console.log('No enabled industry templates, skip hotspot check');
    return;
  }

  // 获取所有激活的关键词，仅扫描已启用行业模板关联的关键词
  const keywords = await prisma.keyword.findMany({
    where: {
      isActive: true,
      industryType: { in: [...enabledIndustryTypes] }
    },
    orderBy: { createdAt: 'desc' }
  });

  if (keywords.length === 0) {
    console.log('No active keywords to monitor for enabled industry templates');
    return;
  }

  console.log(`Checking ${keywords.length} keywords across ${enabledIndustryTypes.size} enabled industry buckets...`);

  let newHotspotsCount = 0;

  for (const keyword of keywords) {
    console.log(`\n📎 Checking keyword: "${keyword.text}"`);

    try {
      const sourceConfigs = await resolveSourceConfig({
        keywordText: keyword.text,
        industryType: keyword.industryType,
      });
      const enabledSources = sourceConfigs.filter((source) => source.enabled);
      console.log(`  ✅ Allowed sources for ${keyword.industryType || 'unknown'}: ${enabledSources.map(s => `${s.key}(${s.provider})`).join(', ') || 'none'}`);

      // 第一步：Query Expansion（查询扩展）
      console.log(`  🔍 Expanding keyword "${keyword.text}"...`);
      const expandedKeywords = await expandKeyword(keyword.text);
      console.log(`  📋 Expanded to ${expandedKeywords.length} variants: ${expandedKeywords.slice(0, 5).join(', ')}${expandedKeywords.length > 5 ? '...' : ''}`);

      const allResults: SearchResult[] = [];
      for (const source of enabledSources.sort((a, b) => a.priority - b.priority)) {
        const provider = getDataSourceProvider(source.provider);
        if (!provider) {
          console.log(`  ${source.key}: no provider registered`);
          continue;
        }

        try {
          const results = await provider.search(keyword.text, {
            ...source.config,
            keyword: keyword.text,
            industryType: keyword.industryType,
            expandedKeywords,
          });
          allResults.push(...results);
          console.log(`  ${source.key}: ${results.length} results`);
        } catch (error) {
          console.log(`  ${source.key}: failed - ${error}`);
        }
      }

      // 去重 → 新鲜度过滤 → 按行业优先级排序
      const uniqueResults = deduplicateResults(allResults);
      const freshResults = filterByFreshness(uniqueResults);
      const sortedResults = prioritizeResults(freshResults, keyword.industryType || undefined);
      console.log(`  Total: ${allResults.length} raw → ${uniqueResults.length} unique → ${freshResults.length} fresh (within ${MAX_AGE_HOURS}h)`);

      // 处理结果：按总配额截断
      let processed = 0;
      const TOTAL_QUOTA = 25;

      for (const item of sortedResults) {
        if (processed >= TOTAL_QUOTA) break;
        try {
          // 检查是否已存在
          const existing = await prisma.hotspot.findFirst({
            where: {
              url: item.url,
              source: item.source
            }
          });

          if (existing) {
            continue;
          }

          // AI 分析（传入关键词和预匹配结果）
          const fullText = item.title + '\n' + item.content;
          const preMatch = preMatchKeyword(fullText, expandedKeywords);
          const analysis = await analyzeContent(fullText, keyword.text, preMatch);

          // 只保存真实且相关的热点
          if (!analysis.isReal) {
            console.log(`  ❌ Filtered fake/spam: ${item.title.slice(0, 30)}...`);
            continue;
          }

          // 相关性阈值：50 分以下过滤
          if (analysis.relevance < 50) {
            console.log(`  ⏭ Low relevance (${analysis.relevance}): ${item.title.slice(0, 30)}...`);
            continue;
          }

          // 额外规则：关键词未被提及且相关性不足 65 → 过滤
          if (!analysis.keywordMentioned && analysis.relevance < 65) {
            console.log(`  ⏭ Keyword not mentioned & relevance < 65 (${analysis.relevance}): ${item.title.slice(0, 30)}...`);
            continue;
          }

          // 保存热点
          const hotspot = await prisma.hotspot.create({
            data: {
              title: item.title,
              content: item.content,
              url: item.url,
              source: item.source,
              sourceId: item.sourceId || null,
              isReal: analysis.isReal,
              relevance: analysis.relevance,
              relevanceReason: analysis.relevanceReason || null,
              keywordMentioned: analysis.keywordMentioned ?? null,
              importance: analysis.importance,
              summary: analysis.summary,
              viewCount: item.viewCount || null,
              likeCount: item.likeCount || null,
              retweetCount: item.retweetCount || null,
              replyCount: item.replyCount || null,
              commentCount: item.commentCount || null,
              quoteCount: item.quoteCount || null,
              danmakuCount: item.danmakuCount || null,
              authorName: item.author?.name || null,
              authorUsername: item.author?.username || null,
              authorAvatar: item.author?.avatar || null,
              authorFollowers: item.author?.followers || null,
              authorVerified: item.author?.verified ?? null,
              publishedAt: item.publishedAt || null,
              keywordId: keyword.id
            },
            include: {
              keyword: true
            }
          });

          newHotspotsCount++;
          processed++;
          console.log(`  ✅ New hotspot [${item.source}]: ${hotspot.title.slice(0, 40)}... (${analysis.importance})`);

          // 创建通知
          await prisma.notification.create({
            data: {
              type: 'hotspot',
              title: `发现新热点: ${hotspot.title.slice(0, 50)}`,
              content: analysis.summary || hotspot.content.slice(0, 100),
              hotspotId: hotspot.id
            }
          });

          // WebSocket 通知
          io.to(`keyword:${keyword.text}`).emit('hotspot:new', hotspot);
          io.emit('notification', {
            type: 'hotspot',
            title: '发现新热点',
            content: hotspot.title,
            hotspotId: hotspot.id,
            importance: hotspot.importance
          });

          // 邮件通知（仅对高重要级别）
          if (['high', 'urgent'].includes(analysis.importance)) {
            await sendHotspotEmail(hotspot);
          }

        } catch (error) {
          console.error(`  Error processing result:`, error);
        }
      }

      // 避免过快请求
      await new Promise(resolve => setTimeout(resolve, 2000));

    } catch (error) {
      console.error(`Error checking keyword "${keyword.text}":`, error);
    }
  }

  console.log(`\n✨ Hotspot check completed. Found ${newHotspotsCount} new hotspots.`);
}
