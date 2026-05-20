# Provider 插件与抓取调度设计

日期：2026-05-14

## 目标

将热点抓取系统从“代码里写死来源”升级为“配置中心驱动 + provider 插件执行”的架构，实现：

- 新增数据源不需要改抓取主流程代码
- 行业、模板、关键词可配置启用哪些来源
- 每个来源拥有独立 provider 实现与能力声明
- 调度层统一编排账号检测、查询扩展、抓取、去重、分析、入库

## 总体分层

### 1. 配置中心

负责描述：

- 哪些数据源存在
- 哪些数据源启用
- 某个行业/模板/关键词绑定哪些数据源
- 每个绑定的权重、频率、参数覆盖

### 2. Provider 插件层

负责真正执行抓取：

- `search(keyword, config)`
- `detectAccount(keyword, config)`
- `normalize(raw)`
- `healthCheck?()`

### 3. 调度层

负责：

- 读取可执行目标
- 组装最终任务计划
- 并发执行 provider
- 结果去重、过滤、分析、入库、通知

## Provider 接口设计

建议统一接口如下：

```ts
export interface SearchResultProvider {
  key: string;
  capabilities: string[];
  search(keyword: string, config: Record<string, any>): Promise<SearchResult[]>;
  detectAccount?(keyword: string, config: Record<string, any>): Promise<AccountDetectionResult>;
  healthCheck?(): Promise<boolean>;
}
```

### 能力声明

每个 provider 必须声明自己支持什么能力，例如：

- `search`
- `accountDetect`
- `queryExpansion`
- `timeFilter`
- `languageFilter`
- `geoFilter`

调度层依据能力决定是否调用。

## Provider 注册表

建议实现一个 registry：

- `registerProvider(provider)`
- `getProvider(providerKey)`
- `listProviders()`
- `assertProviderAvailable(providerKey)`

这样 job 层只依赖 registry，不直接依赖具体平台实现。

## 抓取任务模型

建议定义统一的任务计划对象：

```ts
interface HotspotFetchPlan {
  keywordId: string;
  keywordText: string;
  industryType?: string;
  sources: Array<{
    key: string;
    provider: string;
    enabled: boolean;
    weight: number;
    priority: number;
    config: Record<string, any>;
  }>;
  accountDetectEnabled: boolean;
  queryExpansionEnabled: boolean;
}
```

## 调度流程

### Step 1：找到可执行关键词

- 读取启用的行业模板
- 读取启用的关键词
- 合并绑定配置

### Step 2：生成抓取计划

根据配置中心得到：

- 关键词文本
- 行业
- 扩展词
- 排除词
- 数据源列表
- 每个数据源的执行配置

### Step 3：执行 provider

对每个关键词：

1. 先做账号检测（如果 provider 支持）
2. 再做查询扩展（如果启用）
3. 并发执行所有启用数据源
4. 收集 SearchResult
5. 去重 / 新鲜度过滤 / 来源优先级排序
6. AI 分析
7. 入库并发通知

## 配置合并策略

### 优先级顺序

建议：

1. 关键词绑定
2. 模板绑定
3. 行业绑定
4. 数据源定义默认配置
5. 代码默认值

### 合并规则

- 标量字段：更具体层级覆盖
- JSON 对象：深度合并
- 数组字段：默认替换，必要时显式合并

## 执行失败策略

### 单 provider 失败不能影响整体

- 每个 provider 独立 `Promise.allSettled`
- 某个 provider 超时或报错只影响自身结果
- 记录失败日志和失败原因

### 超时与重试

- 所有 provider 执行都要有超时控制
- 支持有限重试
- 不建议无限重试，以免拖垮整体调度

## 现有来源迁移建议

当前已有来源：

- Twitter
- Bing
- Google
- Sogou
- Bilibili
- Weibo
- HackerNews
- DuckDuckGo

建议迁移方式：

1. 为每个来源建立 provider wrapper
2. provider 内部复用现有服务代码
3. job 层改成从 registry 调用
4. 旧的 `searchTwitter` / `searchBing` 等逻辑保留在 provider 内部

## 是否支持“外部插件”

如果未来希望真正做到“无需改代码添加新来源”，需要再往前一步：

- provider 以独立模块形式注册
- 或支持动态加载插件包
- 或支持 Webhook / API 适配器

当前阶段建议先实现：

- 代码内 provider 插件化
- 配置中心可管理
- 这样已经能做到“改配置不改主流程代码”

## UI 与运营后台建议

- 数据源列表页展示 provider、能力、状态、默认配置
- 数据源绑定页展示生效层级与覆盖值
- 任务执行页展示每个 provider 的耗时、结果数、失败数
- 行业模板页显示该行业实际启用的来源集合

## 结论

推荐先实现“配置中心 + provider registry + 任务计划模型”，再逐步把现有抓取逻辑迁移进去。这样能在不破坏现有功能的前提下，快速获得可配置数据源能力。
