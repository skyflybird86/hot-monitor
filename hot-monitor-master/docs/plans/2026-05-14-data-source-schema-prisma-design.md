# 数据源配置中心数据库 Schema 与 Prisma 迁移设计

日期：2026-05-14

## 目标

为热点抓取系统新增一套可配置的数据源配置中心，支持：

- 数据源定义可配置
- 行业 / 模板 / 关键词级别的数据源绑定
- 不新增代码即可管理启停、权重、频率、参数
- 为后续 provider 插件化执行提供稳定的数据结构

## 设计原则

1. **定义与绑定分离**
2. **配置中心优先于代码常量**
3. **兼容现有数据模型**
4. **先支持通用字段，再支持高级 JSON 扩展**
5. **迁移过程中允许平滑过渡**

## 现有表结构现状

当前已经存在：

- `Keyword`
- `Hotspot`
- `IndustryTemplate`
- `Notification`
- `Setting`

其中：

- `Keyword` 已支持 `industryType`
- `IndustryTemplate` 已包含行业级别的关键词和数据源 JSON 配置
- 但这些配置目前还不是一个独立、可管理、可复用的配置中心

## 新增数据模型建议

### 1. DataSourceDefinition

用于描述“数据源是什么”。

建议字段：

- `id`
- `key`：唯一键，如 `twitter`、`bing`、`weibo`、`hackernews`
- `name`：展示名
- `provider`：后端 provider 实现名
- `type`：`search` / `rss` / `api` / `scraper`
- `enabled`：是否启用
- `capabilities`：JSON 数组
- `defaultConfig`：JSON
- `description`
- `createdAt`
- `updatedAt`

### 2. DataSourceBinding

用于描述“数据源绑定到谁，以及如何生效”。

建议字段：

- `id`
- `targetType`：`industry` / `template` / `keyword`
- `targetId`
- `dataSourceKey`
- `enabled`
- `weight`
- `priority`
- `fetchInterval`
- `maxResults`
- `queryTemplate`
- `customConfig`：JSON
- `createdAt`
- `updatedAt`

### 3. DataSourceProviderRegistry（代码层，不落库）

这个不建议作为数据库表，而是后端代码中的 provider 注册表，用于：

- 将 `provider` 名称映射到执行器实现
- 检查当前定义是否有可用 provider
- 执行抓取时动态调用

## Prisma Schema 建议

### DataSourceDefinition

```prisma
model DataSourceDefinition {
  id            String   @id @default(uuid())
  key           String   @unique
  name          String
  provider      String
  type          String
  enabled       Boolean  @default(true)
  capabilities  Json
  defaultConfig Json
  description   String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  bindings      DataSourceBinding[]
}
```

### DataSourceBinding

```prisma
model DataSourceBinding {
  id             String   @id @default(uuid())
  targetType     String
  targetId       String
  dataSourceKey  String
  enabled        Boolean  @default(true)
  weight         Int      @default(1)
  priority       Int      @default(100)
  fetchInterval  Int?
  maxResults     Int?
  queryTemplate  String?
  customConfig   Json?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  dataSource     DataSourceDefinition @relation(fields: [dataSourceKey], references: [key], onDelete: Cascade)

  @@index([targetType, targetId])
  @@index([dataSourceKey])
}
```

## 与现有模型的关系

### Keyword

建议后续增加：

- `industryType` 继续保留
- 不直接把绑定数据源塞进 Keyword 表里
- 关键词的来源配置通过 `DataSourceBinding` 单独管理

### IndustryTemplate

当前 `IndustryTemplate` 中已经有：

- `dataSourcesJson`
- `keywordsJson`
- `synonymsJson`
- `excludeWordsJson`

建议迁移时：

- 逐步将 `dataSourcesJson` 拆出来，转成 `DataSourceBinding`
- 保留 JSON 字段一段时间作为兼容层
- 最终让模板只保留策略性描述字段

## 迁移策略

### 阶段 1：新增表，不破坏现有逻辑

- 新增 `DataSourceDefinition`
- 新增 `DataSourceBinding`
- 初始化内置数据源定义：
  - twitter
  - bing
  - google
  - sogou
  - bilibili
  - weibo
  - hackernews
  - duckduckgo
- 保留现有 `runHotspotCheck` 的老逻辑作为兜底

### 阶段 2：双写 / 双读过渡

- 行业模板编辑保存时同步写入 `DataSourceBinding`
- 抓取任务优先读绑定配置
- 若无绑定配置，则回退读原有 JSON 字段或硬编码默认值

### 阶段 3：彻底切换

- 去掉旧的硬编码来源列表
- 去掉模板内 JSON 作为执行配置的角色
- 只保留配置中心驱动

## 初始化数据建议

数据库首次迁移后，建议插入这些默认数据源：

- `twitter`
- `bing`
- `google`
- `sogou`
- `bilibili`
- `weibo`
- `hackernews`
- `duckduckgo`

每个来源默认带上：

- `provider`
- `type`
- `capabilities`
- `defaultConfig`

## 配置继承优先级

建议统一为：

1. `keyword` 级绑定
2. `template` 级绑定
3. `industry` 级绑定
4. `definition.defaultConfig`
5. 代码内置默认值

## 查询规则

抓取某个关键词时，最终生效配置由以下来源合并：

1. 查关键词绑定
2. 查行业模板绑定
3. 查行业默认绑定
4. 查数据源定义默认配置
5. 合并成最终执行配置

合并规则建议：

- 布尔值：更具体层级覆盖
- 数值：更具体层级覆盖
- JSON 对象：深度合并
- 数组：默认替换，除非显式声明合并

## 数据校验建议

需要在后端做以下校验：

- `key` 必须唯一
- `provider` 必须在注册表中存在，或允许标记为 `custom`
- `targetType` 必须是合法枚举值
- `targetId` 必须存在于对应表
- `weight`、`priority`、`fetchInterval` 必须是正数或允许空值

## 管理后台建议

在 Prisma 层完成后，后台建议提供：

- 数据源定义列表
- 数据源绑定列表
- 行业模板绑定视图
- 关键词绑定视图
- 配置预览

## 风险点

### 1. 历史数据迁移

`IndustryTemplate.dataSourcesJson` 里的旧配置需要迁移脚本。

### 2. 重复绑定

需要保证同一个 `targetType + targetId + dataSourceKey` 唯一。

建议增加联合唯一索引：

```prisma
@@unique([targetType, targetId, dataSourceKey])
```

### 3. 兼容期逻辑复杂

在双读双写阶段，需要明确优先级和 fallback 规则，否则会出现“看起来配置了，但没生效”的问题。

## 推荐后续实施步骤

1. 先加 Prisma schema
2. 执行迁移并插入默认数据源
3. 把现有来源写成 provider 接口
4. 把抓取 job 改成读取配置中心
5. 做数据源管理 UI
6. 迁移 `IndustryTemplate` 旧 JSON 配置
