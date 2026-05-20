# 数据源测试数据与功能边界说明

日期：2026-05-14

## 一、可直接用于测试的数据源示例

下面这组数据可以直接作为“数据源定义”的测试样例。建议先创建 5 条，足够验证大部分链路。

### 1. Twitter / X

```json
{
  "key": "twitter",
  "name": "Twitter / X",
  "provider": "twitter",
  "type": "search",
  "enabled": true,
  "capabilities": ["search", "accountDetect"],
  "defaultConfig": {
    "queryType": ["Top", "Latest"],
    "maxPages": 2,
    "language": "en",
    "timeWindowDays": 7
  },
  "description": "Twitter/X 高质量推文抓取"
}
```

### 2. Bing

```json
{
  "key": "bing",
  "name": "Bing 搜索",
  "provider": "bing",
  "type": "search",
  "enabled": true,
  "capabilities": ["search"],
  "defaultConfig": {
    "market": "en-US",
    "count": 20,
    "safeSearch": "moderate"
  },
  "description": "Bing 搜索结果抓取"
}
```

### 3. Google

```json
{
  "key": "google",
  "name": "Google 搜索",
  "provider": "google",
  "type": "search",
  "enabled": true,
  "capabilities": ["search"],
  "defaultConfig": {
    "market": "en-US",
    "count": 20,
    "language": "en"
  },
  "description": "Google 搜索结果抓取"
}
```

### 4. 微博

```json
{
  "key": "weibo",
  "name": "微博",
  "provider": "weibo",
  "type": "search",
  "enabled": true,
  "capabilities": ["search", "accountDetect"],
  "defaultConfig": {
    "hotSearch": true,
    "language": "zh"
  },
  "description": "微博搜索与账号抓取"
}
```

### 5. Bilibili

```json
{
  "key": "bilibili",
  "name": "Bilibili",
  "provider": "bilibili",
  "type": "search",
  "enabled": true,
  "capabilities": ["search"],
  "defaultConfig": {
    "sortBy": "pubdate",
    "limit": 20
  },
  "description": "B站内容抓取"
}
```

### 建议先测的最小组合

- `twitter`
- `bing`
- `weibo`
- `bilibili`
- `hackernews`

这样基本能覆盖：

- 海外社媒
- 海外搜索
- 国内社媒
- 国内视频内容
- 开发者社区

## 二、行业绑定推荐

### AI / 科技
- `twitter`
- `hackernews`
- `bing`

### 金融 / 投资
- `bing`
- `google`
- `duckduckgo`

### 消费电子 / 互联网产品
- `weibo`
- `bilibili`
- `twitter`

### 教育 / 培训
- `bilibili`
- `google`
- `bing`

### 医疗健康
- `bing`
- `google`
- `weibo`

### 汽车 / 出行
- `weibo`
- `twitter`
- `bilibili`

## 三、功能边界说明：数据源绑定 vs 行业模板里的基础数据源配置

这是当前架构设计里最容易混淆的点。

### 1. 行业模板里的“基础数据源配置”

它更适合描述“这个行业默认应该用哪些来源”。

例如一个 AI 行业模板里配置：

- Twitter
- HackerNews
- Bing

这表示：

- 当这个行业模板被启用时，默认使用这些来源
- 是行业业务策略的一部分
- 偏“模板默认值”

### 2. 数据源绑定

它更适合描述“某个具体目标如何覆盖或追加数据源”。

例如：

- 某个行业模板临时多加一个来源
- 某个关键词单独禁用某个来源
- 某个关键词权重更高、抓取更频繁
- 某个模板需要和行业默认配置不同

这表示：

- 绑定层是更具体的执行配置
- 偏“生效规则”和“覆盖规则”

## 四、是否可以只保留行业模板配置，不单独做数据源绑定？

### 可以，但前提是你接受这些限制

如果你的业务只需要：

- 每个行业一套固定来源
- 行业模板就是唯一配置入口
- 不需要关键词级覆盖
- 不需要未来做更细粒度的数据源调度

那么只在行业模板里维护基础数据源，确实已经能满足当前使用。

### 但它的缺点也很明显

1. **粒度不够**
   - 不能给单个关键词单独调整来源
   - 不能对某个关键词临时加/减来源

2. **复用性差**
   - 行业模板、关键词、未来自定义监控会重复一套配置逻辑

3. **扩展困难**
   - 后面如果要做“同一行业多个监控方案”，就会被模板结构限制住

4. **职责混杂**
   - 行业模板本来应该是“业务模板”
   - 绑定应该是“执行配置”
   - 两者混在一起后，模板会越来越臃肿

## 五、推荐的现实方案

我建议采用下面这个分层：

### 第一层：行业模板默认数据源

这是“默认配置”。

适合存：
- 行业默认使用哪些来源
- 默认权重
- 默认频率
- 默认启停状态

### 第二层：数据源绑定

这是“覆盖配置”。

适合存：
- 关键词级别覆盖
- 模板级别覆盖
- 特定行业额外绑定
- 高级参数覆盖

### 实际生效规则

优先级建议：

1. 关键词绑定
2. 模板绑定
3. 行业默认配置
4. 数据源定义默认配置
5. 代码默认值

## 六、结论

### 如果你问“是不是重复？”

**是有一部分重叠。**

因为行业模板里的基础数据源配置，和数据源绑定，都在表达“这个目标最终用哪些来源”。

### 如果你问“能不能只保留行业模板配置？”

**可以，但只适合较简单的场景。**

如果你希望系统长期可扩展，建议保留：

- 行业模板：作为默认策略
- 数据源绑定：作为更细粒度的覆盖层

### 最后建议

如果当前你们还处在早期阶段，且业务上确实不需要关键词级别差异化，那么可以先：

- 继续使用行业模板里的基础数据源配置
- 暂时把“数据源绑定”做成后台高级功能，不强制暴露给普通用户

这样既不复杂，又保留了以后扩展的空间。
