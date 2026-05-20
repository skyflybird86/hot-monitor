export declare const DEFAULT_DATA_SOURCES: readonly [{
    readonly key: "twitter";
    readonly name: "Twitter";
    readonly provider: "twitter";
    readonly type: "search";
    readonly enabled: true;
    readonly capabilities: readonly ["search", "accountDetect"];
    readonly defaultConfig: {
        readonly queryType: readonly ["Top", "Latest"];
        readonly maxPages: 2;
    };
    readonly description: "Twitter/X 高质量推文抓取";
}, {
    readonly key: "bing";
    readonly name: "Bing";
    readonly provider: "bing";
    readonly type: "search";
    readonly enabled: true;
    readonly capabilities: readonly ["search"];
    readonly defaultConfig: {
        readonly market: "en-US";
    };
    readonly description: "Bing 搜索结果抓取";
}, {
    readonly key: "google";
    readonly name: "Google";
    readonly provider: "google";
    readonly type: "search";
    readonly enabled: true;
    readonly capabilities: readonly ["search"];
    readonly defaultConfig: {
        readonly market: "en-US";
    };
    readonly description: "Google 搜索结果抓取";
}, {
    readonly key: "sogou";
    readonly name: "搜狗";
    readonly provider: "sogou";
    readonly type: "search";
    readonly enabled: true;
    readonly capabilities: readonly ["search"];
    readonly defaultConfig: {};
    readonly description: "搜狗搜索结果抓取";
}, {
    readonly key: "bilibili";
    readonly name: "Bilibili";
    readonly provider: "bilibili";
    readonly type: "search";
    readonly enabled: true;
    readonly capabilities: readonly ["search"];
    readonly defaultConfig: {};
    readonly description: "B站内容抓取";
}, {
    readonly key: "weibo";
    readonly name: "Weibo";
    readonly provider: "weibo";
    readonly type: "search";
    readonly enabled: true;
    readonly capabilities: readonly ["search", "accountDetect"];
    readonly defaultConfig: {};
    readonly description: "微博搜索与账号抓取";
}, {
    readonly key: "hackernews";
    readonly name: "HackerNews";
    readonly provider: "hackernews";
    readonly type: "search";
    readonly enabled: true;
    readonly capabilities: readonly ["search"];
    readonly defaultConfig: {};
    readonly description: "Hacker News 抓取";
}, {
    readonly key: "duckduckgo";
    readonly name: "DuckDuckGo";
    readonly provider: "duckduckgo";
    readonly type: "search";
    readonly enabled: false;
    readonly capabilities: readonly ["search"];
    readonly defaultConfig: {};
    readonly description: "DuckDuckGo 搜索抓取预留";
}];
//# sourceMappingURL=seedDataSources.d.ts.map