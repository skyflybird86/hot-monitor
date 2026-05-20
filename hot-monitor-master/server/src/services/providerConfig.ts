import { prisma } from '../db.js';

export interface ResolvedSourceConfig {
  key: string;
  provider: string;
  enabled: boolean;
  weight: number;
  priority: number;
  fetchInterval: number | null;
  maxResults: number | null;
  queryTemplate: string | null;
  config: Record<string, any>;
}

export async function resolveSourceConfig(input: { keywordText: string; industryType?: string | null }) {
  const definitions = await prisma.dataSourceDefinition.findMany({ where: { enabled: true } });
  const template = input.industryType
    ? await prisma.industryTemplate.findFirst({ where: { industryType: input.industryType, status: 'enabled' } })
    : null;

  const templateSources = Array.isArray(template?.dataSourcesJson) ? template?.dataSourcesJson as any[] : [];
  const templateMap = new Map(templateSources.map((s: any) => [s.sourceKey, s]));
  const allowedKeys = templateSources.length > 0 ? new Set(templateSources.map((s: any) => s.sourceKey)) : null;
  console.log(`[providerConfig] industryType=${input.industryType || 'none'} templateSources=${templateSources.map((s: any) => s.sourceKey).join(', ') || 'none'} allowedKeys=${allowedKeys ? [...allowedKeys].join(', ') : 'all'}`);

  return definitions
    .filter((def) => !allowedKeys || allowedKeys.has(def.key))
    .map((def) => {
      const templateSource = templateMap.get(def.key) || {};
      return {
        key: def.key,
        provider: def.provider,
        enabled: templateSource.enabled ?? def.enabled,
        weight: templateSource.weight ?? 1,
        priority: templateSource.priority ?? 100,
        fetchInterval: templateSource.fetchInterval ?? null,
        maxResults: templateSource.maxResults ?? null,
        queryTemplate: templateSource.queryTemplate ?? null,
        config: {
          ...(def.defaultConfig as Record<string, any>),
          ...(templateSource.customConfig || {}),
          keyword: input.keywordText,
          industryType: input.industryType,
        },
      };
    })
    .filter((source) => source.enabled);
}
