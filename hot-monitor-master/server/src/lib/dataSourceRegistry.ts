import type { SearchResult } from '../types.js';

export interface DataSourceExecutionContext {
  keyword: string;
  config: Record<string, any>;
}

export interface DataSourceProvider {
  key: string;
  capabilities: string[];
  search(keyword: string, config?: Record<string, any>): Promise<SearchResult[]>;
  detectAccount?(keyword: string, config?: Record<string, any>): Promise<any>;
}

const providers = new Map<string, DataSourceProvider>();

export function registerDataSourceProvider(provider: DataSourceProvider) {
  providers.set(provider.key, provider);
}

export function getDataSourceProvider(key: string) {
  return providers.get(key);
}

export function listDataSourceProviders() {
  return [...providers.values()];
}
