import { createFromSource } from "fumadocs-core/search/server";
import { chineseSearch, prioritizeTitle } from "@/lib/docs-search";
import { source } from "@/lib/source";

const docs = createFromSource(source, {
  localeMap: { "zh-CN": chineseSearch },
});

export async function GET(request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const search = new URL(request.url).searchParams;
  const query = search.get("query")?.trim();
  if (!query) return Response.json([]);

  // The route determines the language, including when called without the UI.
  const results = await docs.search(query, { locale, tag: search.get("tag")?.split(",") });
  return Response.json(prioritizeTitle(results, query));
}
