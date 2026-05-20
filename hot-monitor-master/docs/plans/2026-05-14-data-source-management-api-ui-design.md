# 数据源管理后台与 API 设计

日期：2026-05-14

## 目标

把热点抓取的数据源能力从“写死在代码里”升级为“可配置、可扩展、可管理”的配置中心，支持：

- 新增/启用/停用数据源
- 为行业、模板、关键词绑定数据源
- 为不同数据源配置参数、权重、频率和能力
- 让抓取流程无需修改业务代码即可接入已有数据源配置

## 现状问题

当前抓取模式存在几个明显限制：

1. 数据源写死在 `runHotspotCheck` 中
2. 新增来源必须修改代码并重新部署
3. 不同行业无法独立配置来源集合
4. 数据源参数没有统一的管理入口
5. 不同来源的能力差异没有结构化描述

## 设计原则

### 1. 配置与执行分离

- 配置中心只负责描述“抓什么、怎么抓”
- Provider 层只负责“怎么执行抓取”
- 调度层负责把配置转成任务

### 2. 定义与绑定分离

- `DataSourceDefinition` 描述数据源本身
- `DataSourceBinding` 描述数据源如何应用到行业/模板/关键词

### 3. 能力驱动

每个 provider 需要声明能力，例如：

- `search`
- `accountDetect`
- `queryExpansion`
- `timeFilter`
- `languageFilter`
- `geoFilter`

调度层只调用已声明且启用的能力。

## 后端数据模型

### DataSourceDefinition

字段建议：

- `id`
- `key`：唯一标识，例如 `twitter`、`bing`、`weibo_rss`
- `name`
- `provider`：执行器名称，例如 `twitterProvider`
- `type`：`search` / `rss` / `api` / `scraper`
- `enabled`
- `capabilities`：JSON 数组
- `defaultConfig`：JSON
- `description`
- `createdAt`
- `updatedAt`

### DataSourceBinding

字段建议：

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

### 数据继承规则

优先级建议：

1. 关键词绑定
2. 模板绑定
3. 行业绑定
4. 全局默认

同层级冲突时：

- `enabled` 以更具体层级为准
- `weight` 以更具体层级覆盖
- `customConfig` 深度合并

## API 设计

### 数据源定义

- `GET /api/data-sources`
- `POST /api/data-sources`
- `GET /api/data-sources/:key`
- `PUT /api/data-sources/:key`
- `DELETE /api/data-sources/:key`

### 数据源绑定

- `GET /api/data-source-bindings?targetType=industry&targetId=ai`
- `POST /api/data-source-bindings`
- `PUT /api/data-source-bindings/:id`
- `DELETE /api/data-source-bindings/:id`

### 行业模板联动

- `GET /api/industry-templates/:id/data-sources`
- `PUT /api/industry-templates/:id/data-sources`

### 关键词联动

- `GET /api/keywords/:id/data-sources`
- `PUT /api/keywords/:id/data-sources`

## Provider 接口

每个 provider 统一实现类似接口：

```ts
interface DataSourceProvider {
  key: string;
  capabilities: string[];
  search(keyword: string, config: Record<string, any>): Promise<SearchResult[]>;
  detectAccount?(keyword: string, config: Record<string, any>): Promise<AccountDetectionResult>;
  normalize?(raw: unknown): SearchResult[];
}
```

### provider 注册表

建议在服务启动时加载一个注册表：

- 按 `provider` 名称注册
- 调度时按 `dataSourceDefinition.provider` 找到对应实现
- 找不到则直接报配置错误

## 调度流程

### 1. 读取待执行目标

- 启用的行业模板
- 启用的关键词
- 该行业/模板/关键词的绑定数据源

### 2. 解析最终执行计划

生成一个统一的任务计划对象，例如：

- 目标关键词
- 调用的数据源列表
- 每个数据源的权重、频率、扩展参数
- provider 能力要求

### 3. 执行抓取

- 账号检测
- 查询扩展
- 并发抓取
- 结果标准化
- 去重
- AI 分析
- 入库

## 管理后台 UI

建议新增一个“数据源管理”页面，包含三个层次：

### 1. 数据源定义列表

展示：

- 名称
- key
- 类型
- provider
- 是否启用
- 支持能力
- 默认配置

支持：

- 新建
- 编辑
- 启用/停用
- 删除

### 2. 数据源绑定面板

按行业 / 模板 / 关键词切换：

- 当前已绑定的数据源
- 添加绑定
- 调整权重
- 调整频率
- 编辑覆盖参数

### 3. 配置预览

当用户在行业模板或关键词里修改数据源绑定时，实时展示最终生效配置：

- 来自哪个层级
- 哪些配置被覆盖
- 哪些来源会实际执行

## 迁移方案

### 第一阶段

- 保留现有硬编码来源
- 抽出 provider 接口
- 把现有来源包一层 provider
- 新增数据源定义表，但先同步初始化内置来源

### 第二阶段

- 行业模板支持数据源绑定
- 抓取任务读取配置中心
- 前端可管理数据源定义与绑定

### 第三阶段

- 关键词支持局部覆盖
- 支持更多 provider 协议
- 支持外部插件化扩展

## 风险与注意事项

### 1. 配置过度复杂

建议默认只开放常用字段，其他字段放进高级配置 JSON。

### 2. 继承逻辑难以理解

建议 UI 明确展示“生效来源”，避免用户不知道配置从哪里来。

### 3. provider 异常影响整体任务

需要做：

- 单 provider 失败隔离
- 超时控制
- 重试机制
- 结果部分成功可继续处理

## 建议下一步

1. 先落库 `DataSourceDefinition` / `DataSourceBinding`
2. 抽取 provider 注册接口
3. 把现有来源改造成 provider
4. 新增数据源管理 API
5. 做管理 UI
