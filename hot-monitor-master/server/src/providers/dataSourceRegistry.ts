export interface DataSourceSearchContext {
  keyword: string;
  config: Record<string, any>;
}

export interface DataSourceProvider {
  key: string;
  capabilities: string[];
  search(keyword: string, config: Record<string, any>): Promise<any[]>;
  detectAccount?(keyword: string, config: Record<string, any>): Promise<any>;
  healthCheck?(): Promise<boolean>;
}

const providers = new Map<string, DataSourceProvider>();

export function registerProvider(provider: DataSourceProvider) {
  providers.set(provider.key, provider);
}

export function getProvider(key: string) {
  return providers.get(key);
}

export function listProviders() {
  return [...providers.values()];
}

export function hasProvider(key: string) {
  return providers.has(key);
}
