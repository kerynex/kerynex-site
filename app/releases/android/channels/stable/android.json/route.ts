import manifest from "@/public/releases/android.json";
import { parseRelease } from "@/lib/releases";

export const dynamic = "force-static";

export function GET() {
  return Response.json(parseRelease("android", manifest));
}
