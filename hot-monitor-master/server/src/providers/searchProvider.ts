import { searchBing, searchHackerNews, searchGoogle, searchDuckDuckGo } from '../services/search.js';
import type { DataSourceProvider } from './dataSourceRegistry.js';

export const bingProvider: DataSourceProvider = {
  key: 'bing',
  capabilities: ['search'],
  async search(keyword: string) {
    return searchBing(keyword);
  },
};

export const googleProvider: DataSourceProvider = {
  key: 'google',
  capabilities: ['search'],
  async search(keyword: string) {
    return searchGoogle(keyword);
  },
};

export const hackernewsProvider: DataSourceProvider = {
  key: 'hackernews',
  capabilities: ['search'],
  async search(keyword: string) {
    return searchHackerNews(keyword);
  },
};

export const duckduckgoProvider: DataSourceProvider = {
  key: 'duckduckgo',
  capabilities: ['search'],
  async search(keyword: string) {
    return searchDuckDuckGo(keyword);
  },
};
