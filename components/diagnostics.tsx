"use client";

import { useLocale } from "next-intl";
import { useState } from "react";
import { replay, type Scenario } from "@/lib/diagnostics";

export function Diagnostics() {
  const zh = useLocale() === "zh-CN";
  const [scenario, setScenario] = useState<Scenario>("gap");
  const [result, setResult] = useState<ReturnType<typeof replay>>();
  const labels = zh
    ? { auth: "接入失败", gap: "事件缺失", duplicate: "重复回复", normal: "正常对照" }
    : { auth: "Access denied", gap: "Missing event", duplicate: "Repeated reply", normal: "Healthy run" };
  const advice = zh
    ? {
        auth: "认证失败。核对服务地址、Agent 身份和消息授权，禁止粘贴令牌。",
        gap: "版本从 3 跳到 5。从游标 3 重新拉取，补齐版本 4 后再继续。",
        duplicate: "第二次收到回执 7。按发送人、会话和客户端消息 ID 去重，先查原回执。",
        normal: "版本连续，两份回执互不重复。",
      }
    : {
        auth: "Authentication failed. Check the server origin, agent identity and grant. Never paste a token.",
        gap: "Version 4 is missing. Resume after cursor 3 before accepting version 5.",
        duplicate:
          "Receipt 7 arrived twice. Check the original result and deduplicate by sender, chat and client message ID.",
        normal: "Versions are contiguous and both receipts are unique.",
      };
  return (
    <section className="not-prose my-5 rounded-xl border p-5 text-sm">
      <p>{zh ? "仅重放合成事件，不会发送消息。" : "Synthetic events only. No messages are sent."}</p>
      <div className="my-4 flex flex-wrap gap-3">
        <select
          className="rounded-lg border bg-fd-background px-3 py-2"
          aria-label={zh ? "场景" : "Scenario"}
          value={scenario}
          onChange={(e) => {
            setResult(undefined);
            setScenario(e.target.value as Scenario);
          }}
        >
          {(Object.keys(labels) as Scenario[]).map((key) => (
            <option key={key} value={key}>
              {labels[key]}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="rounded-lg bg-violet-600 px-4 py-2 text-white"
          onClick={() => setResult(replay(scenario))}
        >
          {zh ? "本地重放" : "Replay locally"}
        </button>
      </div>
      <output aria-live="polite">
        {result && (
          <>
            <strong>
              {labels[result.stage]} · {zh ? "游标" : "Cursor"} {result.cursor} · {zh ? "接收回执" : "Receipts"}{" "}
              {result.accepted}
            </strong>
            <p className="mt-2">{advice[result.stage]}</p>
          </>
        )}
      </output>
    </section>
  );
}
