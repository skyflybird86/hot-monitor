# 可配置数据源与 Provider 插件化架构设计

Date: 2026-05-14

## 背景

当前热点抓取系统的数据源是写死在 `runHotspotCheck` 里的。每次抓取都会固定调用：

- Twitter
- Bing
- HackerNews
- 搜狗
- Bilibili
- Weibo

这带来几个问题：

1. 新增或调整数据源需要改代码
2. 不同行业无法灵活配置不同来源组合
3. 数据源的权重、频率、参数无法统一管理
4. 难以扩展到 RSS、API、自定义爬虫等新类型来源

本设计目标是把数据抓取升级为“配置中心 + Provider 插件层 + 调度编排层”的通用架构，做到**新增数据源、修改配置、调整行业策略都不需要改主流程代码**。

---

## 设计目标

### 必须达到

- 数据源可配置
- 数据源可启用/禁用
- 行业/模板/关键词可继承数据源配置
- 不同数据源通过统一接口接入
- 抓取调度逻辑不再写死平台名称
- 后续新增数据源尽量只改 provider，不改业务编排

### 期望达到

- 支持行业级策略
- 支持关键词级覆盖
- 支持数据源权重、频率、参数模板
- 支持来源能力声明，例如搜索、账号识别、时间过滤
- 支持前端管理后台统一维护数据源配置

---

## 总体架构

建议拆成三层：

### 1. 配置中心层
负责管理“抓什么、用什么抓、怎么抓”。

配置内容包括：

- 数据源定义
- 数据源绑定
- 行业模板默认策略
- 关键词覆盖策略

### 2. Provider 插件层
负责把不同平台的抓取能力封装为标准接口。

例如：

- `twitterProvider`
- `bingProvider`
- `weiboProvider`
- `bilibiliProvider`
- `rssProvider`
- `genericApiProvider`

### 3. 调度编排层
负责：

- 读取启用行业与关键词
- 合并继承配置
- 选择对应 provider
- 并发执行抓取
- 统一去重、过滤、AI 分析、入库

---

## 配置模型

### 1) 数据源定义 `DataSourceDefinition`

表示一个数据源“是什么”。偏平台级配置。

建议字段：

- `key`：唯一标识，如 `twitter`、`bing`、`weibo_rss`
- `name`：展示名称
- `provider`：对应后端 provider 名称
- `type`：`search` / `rss` / `api` / `scraper`
- `enabled`：是否启用
- `capabilities`：能力列表，如 `search`、`accountDetect`、`timeFilter`、`languageFilter`
- `defaultConfig`：默认配置 JSON
- `createdAt`
- `updatedAt`

### 2) 数据源绑定 `DataSourceBinding`

表示“这个数据源在某个目标下怎么用”。偏业务级配置。

建议字段：

- `targetType`：`industry` / `keyword` / `template`
- `targetId`：目标 ID
- `dataSourceKey`：关联数据源定义 `key`
- `enabled`：是否启用
- `weight`：权重
- `priority`：执行优先级
- `fetchInterval`：抓取间隔
- `customConfig`：覆盖配置 JSON
- `queryTemplate`：查询模板，如 `{{keyword}} site:xxx`
- `createdAt`
- `updatedAt`

### 3) 推荐的继承顺序

建议按以下顺序合并配置：

1. 数据源定义默认配置
2. 行业级绑定配置
3. 模板级绑定配置
4. 关键词级绑定配置

关键词级优先级最高，可以覆盖行业默认值。

---

## Provider 接口设计

建议定义一个统一的 provider 接口，所有数据源都要实现这个接口。

### 核心接口

```ts
interface DataSourceProvider {
  key: string;
  capabilities: string[];
  search(keyword: string, config: ProviderConfig): Promise<SearchResult[]>;
  detectAccount?(keyword: string, config: ProviderConfig): Promise<AccountDetectResult>;
  normalize?(raw: unknown): SearchResult;
}
```

### Provider 配置结构

```ts
interface ProviderConfig {
  dataSourceKey: string;
  queryTemplate?: string;
  fetchInterval?: number;
  weight?: number;
  customConfig?: Record<string, any>;
  industryType?: string;
  keywordText?: string;
}
```

### 能力声明

Provider 需要声明自己支持哪些能力，例如：

- `search`
- `accountDetect`
- `timeFilter`
- `languageFilter`
- `geoFilter`
- `queryExpansion`

调度层根据能力决定是否调用某个步骤，而不是在主流程里写死分支。

---

## 调度编排流程

建议新的抓取流程如下：

### Step 1. 读取抓取目标

获取当前需要监控的关键词，并加载：

- 关键词所属行业
- 行业启用状态
- 关键词启用状态
- 关键词覆盖配置

### Step 2. 合并数据源配置

按继承顺序合并：

- 全局默认数据源定义
- 行业绑定配置
- 模板绑定配置
- 关键词绑定配置

生成本次关键词最终可用的 provider 列表。

### Step 3. 解析 provider 并执行

通过 provider registry 找到对应执行器：

- `providerRegistry.get(dataSource.provider)`
- 调用 `search(keyword, config)`
- 如果支持账号检测，则先执行 `detectAccount`

### Step 4. 结果标准化

所有 provider 的结果必须统一到 `SearchResult`。

### Step 5. 后处理

统一做：

- 去重
- 新鲜度过滤
- 来源优先级排序
- AI 分析
- 相关性阈值过滤
- 入库
- 发通知

---

## 行业配置建议

为了让行业真正成为配置中心，建议行业模板增加以下字段：

- `enabledDataSources`
- `sourceWeights`
- `fetchInterval`
- `maxResultsPerSource`
- `enableAccountDetect`
- `enableQueryExpansion`
- `defaultQueryTemplate`

这样行业模板不仅控制关键词，还控制本行业抓取策略。

---

## 前端管理后台建议

建议新增“数据源管理”页面，支持：

### 数据源定义管理
- 新增数据源
- 编辑数据源
- 启用/禁用
- 查看 provider 类型与 capabilities

### 数据源绑定管理
- 按行业查看绑定的数据源
- 按关键词查看覆盖的数据源
- 调整权重与优先级
- 编辑 customConfig
- 编辑 queryTemplate

### 行业模板联动
- 在行业模板内查看当前启用的数据源
- 快速启用/禁用某数据源
- 快速绑定关键词到行业配置

---

## 数据迁移建议

### 第一步：兼容旧逻辑

先保留现有的固定抓取代码，同时新增 provider registry 和配置读取逻辑，保证系统稳定。

### 第二步：逐步迁移

把现有来源逐个迁移为 provider：

- Twitter
- Bing
- HackerNews
- 搜狗
- Bilibili
- Weibo

### 第三步：切换配置驱动

当 provider 迁移完成后，`runHotspotCheck` 不再直接写死平台列表，只从配置中心读取启用数据源。

---

## 风险与注意事项

### 1. 配置过于灵活导致复杂度上升

建议一开始限定几个字段：

- 启用状态
- 权重
- 频率
- 查询模板
- 自定义参数

不要一开始就把所有能力都开放，否则后台会很难维护。

### 2. provider 差异较大

不同来源支持能力不一样，建议把能力声明做成必需项，调度层按能力选择行为。

### 3. 需要可观测性

建议每次抓取记录：

- 使用了哪些 provider
- 每个 provider 成功/失败数量
- 每个 provider 结果数
- 失败原因

这样配置化后才能定位问题。

---

## 推荐实施顺序

1. 先落 `DataSourceDefinition` 与 `DataSourceBinding` 模型
2. 抽象 provider 接口和 registry
3. 把现有来源封装成 provider
4. 改造热点抓取 job 读取配置
5. 新增数据源管理页面
6. 再做行业/关键词继承覆盖

---

## 结论

如果目标是“一步到位，实现数据源可配置”，最合适的路线是：

- **数据源定义配置中心化**
- **抓取逻辑 provider 插件化**
- **行业/模板/关键词逐层继承配置**

这样以后新增数据源、替换数据源、调整抓取策略，基本都可以通过配置完成，而不是改主抓取逻辑。
