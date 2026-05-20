import { searchSogou, searchBilibili, searchWeibo, detectAndFetchAccount } from '../services/chinaSearch.js';
import type { DataSourceProvider } from './dataSourceRegistry.js';

export const sogouProvider: DataSourceProvider = {
  key: 'sogou',
  capabilities: ['search'],
  async search(keyword: string) {
    return searchSogou(keyword);
  },
};

export const bilibiliProvider: DataSourceProvider = {
  key: 'bilibili',
  capabilities: ['search'],
  async search(keyword: string) {
    return searchBilibili(keyword);
  },
};

export const weiboProvider: DataSourceProvider = {
  key: 'weibo',
  capabilities: ['search', 'accountDetect'],
  async search(keyword: string) {
    return searchWeibo(keyword);
  },
  async detectAccount(keyword: string) {
    return detectAndFetchAccount(keyword);
  },
};
