import manifest from "@/public/releases/desktop.json";
import { parseRelease } from "@/lib/releases";

export const dynamic = "force-static";

export function GET() {
  return Response.json(parseRelease("desktop", manifest));
}
