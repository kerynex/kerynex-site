const stages = {
  cleanup_messages: ["Removing messages", "正在清理消息"],
  cleanup_updates: ["Removing synchronization records", "正在清理同步记录"],
  cleanup_files: ["Checking and removing uploads", "正在检查并清理上传文件"],
  cleanup_delayed: ["Cleanup is taking longer than expected", "清理时间超出预期"],
  cleanup_complete: ["Server cleanup complete", "服务端清理已完成"],
} as const;

export function deletionStatus(status: string, zh: boolean): string | null {
  if (!Object.hasOwn(stages, status)) return null;
  const title = stages[status as keyof typeof stages][zh ? 1 : 0];
  if (status === "cleanup_complete") {
    return title + (zh
      ? "。本次申请没有待清理的在线数据。话题占位、备份、按规定保留的记录和他人保存的副本可能仍在。"
      : ". No live data remains queued for this request. Thread placeholders, backups, required records and copies held by others may remain.");
  }
  if (status === "cleanup_delayed") {
    return title + (zh
      ? "。已超过 24 小时，系统将继续处理。可通过私密求助联系维护团队，请勿提交验证码或回执。"
      : ". More than 24 hours have passed. Processing continues. You can contact private support without sharing your code or receipt.");
  }
  return title + (zh
    ? "。预计在确认注销后 24 小时内完成。请保留回执，稍后再查。"
    : ". Allow 24 hours from confirmation. Keep your receipt and check again later.");
}
