// Fixtures contain sequence numbers only. There is no import or transport path.
const samples = {
  auth: { authorized: false, cursor: 0, versions: [], receipts: [] },
  gap: { authorized: true, cursor: 2, versions: [3, 5], receipts: [] },
  duplicate: { authorized: true, cursor: 2, versions: [3, 4], receipts: [7, 7] },
  normal: { authorized: true, cursor: 2, versions: [3, 4], receipts: [7, 8] },
} as const;

export type Scenario = keyof typeof samples;
export function replay(key: Scenario) {
  const sample = samples[key];
  let cursor: number = sample.cursor;
  const receipts = new Set<number>();
  if (!sample.authorized) return { stage: "auth", cursor, accepted: 0 } as const;
  for (const version of sample.versions) {
    if (version !== cursor + 1) return { stage: "gap", cursor, accepted: 0 } as const;
    cursor = version;
  }
  for (const id of sample.receipts) {
    if (receipts.has(id)) return { stage: "duplicate", cursor, accepted: receipts.size } as const;
    receipts.add(id);
  }
  return { stage: "normal", cursor, accepted: receipts.size } as const;
}
