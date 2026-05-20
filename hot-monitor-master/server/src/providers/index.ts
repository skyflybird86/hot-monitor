import { registerDataSourceProvider } from '../lib/dataSourceRegistry.js';
import { makeBuiltInProviders } from './builtInSourceFactories.js';

export function registerBuiltInProviders() {
  makeBuiltInProviders().forEach(registerDataSourceProvider);
}
