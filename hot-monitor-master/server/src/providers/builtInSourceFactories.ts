import type { DataSourceProvider } from '../lib/dataSourceRegistry.js';
import { searchTwitter } from '../services/twitter.js';
import { searchBing, searchHackerNews } from '../services/search.js';
import { searchSogou, searchBilibili, searchWeibo, detectAndFetchAccount } from '../services/chinaSearch.js';

export function makeBuiltInProviders(): DataSourceProvider[] {
  return [
    {
      key: 'twitter',
      capabilities: ['search', 'accountDetect'],
      async search(keyword) {
        return searchTwitter(keyword);
      },
      async detectAccount(keyword) {
        return detectAndFetchAccount(keyword);
      },
    },
    {
      key: 'bing',
      capabilities: ['search'],
      async search(keyword) {
        return searchBing(keyword);
      },
    },
    {
      key: 'hackernews',
      capabilities: ['search'],
      async search(keyword) {
        return searchHackerNews(keyword);
      },
    },
    {
      key: 'sogou',
      capabilities: ['search'],
      async search(keyword) {
        return searchSogou(keyword);
      },
    },
    {
      key: 'bilibili',
      capabilities: ['search'],
      async search(keyword) {
        return searchBilibili(keyword);
      },
    },
    {
      key: 'weibo',
      capabilities: ['search', 'accountDetect'],
      async search(keyword) {
        return searchWeibo(keyword);
      },
      async detectAccount(keyword) {
        return detectAndFetchAccount(keyword);
      },
    },
  ];
}
