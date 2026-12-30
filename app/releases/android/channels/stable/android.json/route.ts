import { availableRelease } from "@/lib/available-release";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await availableRelease("android"));
}
