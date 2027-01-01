import { expect, it } from "vitest";
import { deletionStatus } from "../deletion-status";

it.each([true, false])("distinguishes progress, delay and confirmation (zh=%s)", (zh) => {
  const stages = ["messages", "updates", "files", "delayed", "complete"]
    .map((stage) => deletionStatus("cleanup_" + stage, zh));
  expect(new Set(stages).size).toBe(5);
  for (const pending of stages.slice(0, 4)) {
    expect(pending).toContain("24");
    expect(pending).not.toContain(zh ? "已完成" : "complete");
  }
  expect(stages[4]).toContain(zh ? "已完成" : "complete");
  expect(stages[4]).toContain(zh ? "备份" : "backups");
  for (const unrelated of ["resolved", "cleanup_unknown", "constructor", ""]) {
    expect(deletionStatus(unrelated, zh)).toBeNull();
  }
});
