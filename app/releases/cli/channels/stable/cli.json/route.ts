import manifest from "@/public/releases/cli.json";
import { parseRelease } from "@/lib/releases";

export const dynamic = "force-static";

export function GET() {
  return Response.json(parseRelease("cli", manifest));
}
