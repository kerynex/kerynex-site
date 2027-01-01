import { expect, it } from "vitest";
import { replay } from "../diagnostics";

it("replays only fixtures, retaining the last safe cursor and one copy of a duplicate", () => {
  expect(replay("auth")).toEqual({ stage: "auth", cursor: 0, accepted: 0 });
  expect(replay("gap")).toEqual({ stage: "gap", cursor: 3, accepted: 0 });
  expect(replay("duplicate")).toEqual({ stage: "duplicate", cursor: 4, accepted: 1 });
  expect(replay("normal")).toEqual({ stage: "normal", cursor: 4, accepted: 2 });
});
