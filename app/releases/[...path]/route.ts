import { availableRelease } from "../../../lib/available-release";
import { products } from "../../../lib/releases";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const product = products.find((name) =>
    (path.length === 1 && path[0] === `${name}.json`) ||
    (path.length === 4 && path[0] === name && path[1] === "channels" &&
      path[2] === "stable" && path[3] === `${name}.json`),
  );
  const headers = { "Cache-Control": "no-store" };
  if (!product) return new Response(null, { status: 404, headers });
  return Response.json(await availableRelease(product), { headers });
}
