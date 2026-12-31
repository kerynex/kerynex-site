export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const { startReleaseSync } = await import("./lib/available-release");
    startReleaseSync();
  }
}
