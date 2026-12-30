import { createI18nSearchAPI } from "fumadocs-core/search/server";
import { describe, expect, it } from "vitest";
import { chineseSearch, prioritizeTitle, tokenizeChinese } from "../docs-search";

const index = createI18nSearchAPI("advanced", {
  i18n: { languages: ["zh-CN", "en"], defaultLanguage: "zh-CN" },
  localeMap: { "zh-CN": chineseSearch },
  indexes: [
    {
      id: "contacts",
      url: "/docs/contacts",
      title: "联系人与群组",
      locale: "zh-CN",
      structuredData: {
        headings: [{ id: "group", content: "退群后的访问范围" }],
        contents: [{ heading: "group", content: "使用 ContactService.ListContacts 查看联系人" }],
      },
    },
    {
      id: "login",
      url: "/docs/login",
      title: "登录",
      locale: "zh-CN",
      structuredData: { headings: [], contents: [{ heading: undefined, content: "请使用邮箱验证码登录" }] },
    },
    {
      id: "contacts-en",
      url: "/en/docs/contacts",
      title: "Contacts and groups",
      locale: "en",
      structuredData: { headings: [], contents: [{ heading: undefined, content: "Call ContactService.ListContacts" }] },
    },
  ],
});

describe("documentation search", () => {
  it("keeps Unicode characters intact and normalizes Latin identifiers", () => {
    expect(tokenizeChinese("𠀀汉字 ＡＰＩv1 ListContacts")).toEqual(["𠀀汉", "汉字", "apiv1", "listcontacts"]);
    expect(tokenizeChinese("联系人联系人")).toEqual(["联系", "系人", "人联"]);
    expect(tokenizeChinese("…()")).toEqual([]);
  });

  it.each([
    ["联系人", "/docs/contacts"],
    ["人", "/docs/contacts"],
    ["退群", "/docs/contacts#group"],
    ["访问范围", "/docs/contacts#group"],
    ["验证码", "/docs/login"],
    ["邮箱验证码", "/docs/login"],
    ["ListContacts 联系人", "/docs/contacts#group"],
    ["ContactService.ListContacts", "/docs/contacts#group"],
  ])("finds %s in a title, heading or passage", async (query, url) => {
    const found = await index.search(query, { locale: "zh-CN" });
    expect(found.map((entry) => entry.url)).toContain(url);
    expect(found.every((entry) => !entry.url.startsWith("/en/"))).toBe(true);
  });

  it("rejects a partial phrase and an unrelated query", async () => {
    for (const query of ["验证码香蕉", "无结果测试"]) {
      expect(await index.search(query, { locale: "zh-CN" })).toEqual([]);
    }
  });

  it("retains English identifier search and excludes the Chinese index", async () => {
    const english = await index.search("ListContacts", { locale: "en" });
    expect(english[0]?.url).toBe("/en/docs/contacts");
    expect(english.every((item) => item.url.startsWith("/en/"))).toBe(true);
  });
});

describe("page ranking", () => {
  const results = [
    { type: "page", content: "WebSocket" },
    { type: "heading", content: "Authentication" },
    { type: "page", content: "Authentication" },
    { type: "text", content: "Sign in" },
    { type: "page", content: "Contacts" },
  ];

  it("moves the whole matching group and preserves other groups", () => {
    expect(prioritizeTitle(results, "authentication")).toEqual([
      results[2],
      results[3],
      results[0],
      results[1],
      results[4],
    ]);
  });

  it("handles the last group and keeps non-title matches in their original order", () => {
    expect(prioritizeTitle(results, "CONTACTS")).toEqual([results[4], ...results.slice(0, 4)]);
    expect(prioritizeTitle(results, "Sign in")).toEqual(results);
    expect(prioritizeTitle([], "missing")).toEqual([]);
  });
});
