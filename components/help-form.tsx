"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { deletionStatus } from "@/lib/deletion-status";
import { Link } from "@/lib/navigation";

type Mode = "support" | "read" | "delete";

async function call(method: "RequestHelpCode" | "DeleteByEmail" | "ReadHelp" | "SubmitHelp", body: object) {
  const res = await fetch("/api.v1.HelpService/" + method, {
    method: "POST", cache: "no-store", redirect: "error", credentials: "omit", referrerPolicy: "no-referrer",
    headers: { "Content-Type": "application/json", "Connect-Protocol-Version": "1" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(String(res.status));
  return await res.json();
}

export default function HelpForm({ zh, initialMode = "support" }: { zh: boolean; initialMode?: "support" | "delete" }) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState("");
  const [detail, setDetail] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState("");
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(0);
  const remaining = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (!until) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until]);
  const reset = (next: Mode) => {
    setMode(next);
    setEmail(""); setCode(""); setChallenge(""); setConfirmed(false); setDetail("");
    setReceipt(""); setIssued(""); setResult(""); setError(""); setUntil(0);
  };
  const deleting = mode === "delete";
  const reading = mode === "read";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setError("");
    try {
      if (reading) {
        const r = await call("ReadHelp", { receipt: receipt.trim() });
        const states: Record<string,string> = {open:t("Pending","待处理"), resolved:t("Resolved","已解决"), dismissed:t("Dismissed","已驳回")};
        const progress = deletionStatus(r.status, zh);
        setResult(progress ?? (r.caseId && states[r.status]
          ? "#" + r.caseId + " · " + states[r.status] + "\n" + (r.response || "")
          : t("Status unavailable. Please try again later.", "暂时无法查询，请稍后再试。")));
        setReceipt("");
      } else if (!challenge) {
        const r = await call("RequestHelpCode", { email: email.trim(), purpose: mode });
        setChallenge(r.challenge); setNow(Date.now()); setUntil(Date.now() + r.expiresIn * 1000);
      } else if (deleting && confirmed && remaining > 0) {
        await call("DeleteByEmail", { code, challenge, confirm: true });
        reset("delete");
        setResult(t("Request processed. If an account matched, all devices were signed out. Use the private receipt in your verification email under Check status to confirm cleanup. Allow 24 hours.", "申请已处理。如有对应账号，所有设备已退出登录。请在「查询进度」输入验证码邮件中的私密回执，查看清理进度与完成结果。预计在 24 小时内完成。"));
      } else if (mode === "support" && remaining > 0) {
        const r = await call("SubmitHelp", { code, challenge, detail: detail.trim() });
        reset("support");
        setResult(t("Private request received", "私密工单已受理") + " #" + r.caseId);
        setIssued(r.receipt);
      }
    } catch (e) {
      setCode("");
      const status = e instanceof Error ? e.message : "";
      const uncertain = !status.match(/^4\d\d$/) && challenge;
      setError(uncertain && deleting
        ? t("Confirmation interrupted. Check the receipt in your deletion email before trying again.", "确认时连接中断。请先用注销邮件中的回执查询进度，再决定是否重试。")
        : uncertain && mode === "support"
        ? t("Submission interrupted. If you did not receive a receipt, submit a new request and mention the interruption.", "提交时连接中断。如未获得回执，请重新申请并说明上次提交中断。")
        : status === "429" ? t("Too many requests. Please wait before retrying.", "请求过于频繁，请稍后再试。")
        : reading ? t("Check your receipt. Deletion receipts activate after confirmation. Receipts expire 30 days after completion or closure.", "请核对私密回执。注销回执在确认注销后生效，清理完成或工单结案 30 天后失效。")
        : deleting && challenge ? t("Check the code and resolve group or Agent ownership. Request a new code if needed. If unsure, contact support.", "请检查验证码，并先处理名下的群和 Agent。必要时重新获取验证码或联系私密支持。")
        : t("Check the email, code and service availability. Request a new code if needed.", "请核对邮箱、验证码和服务状态，必要时重新获取验证码。"));
    } finally { inFlight.current = false; setBusy(false); }
  }

  const field = "mt-2 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-base outline-offset-2 focus:outline-primary";
  const tabs = [["support", t("Private request","私密求助")], ["read",t("Check status","查询进度")], ["delete",t("Delete account","注销账号")]] as const;
  return (
    <section data-help-mode={mode} className="mx-auto max-w-2xl px-5 pb-20 pt-28 text-sm leading-relaxed">
      <p className="font-medium text-primary">Kerynex · kerynex.codectn.com</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">{deleting ? t("Delete your Kerynex account","注销 Kerynex 账号") : reading ? t("Check a private receipt","查询私密回执") : t("Private help and appeals","私密求助与申诉")}</h1>
      <p className="mt-3 text-muted-foreground">{t("No sign-in required. These requests go to the Kerynex maintenance team. For other servers contact their operator.", "无需登录，申请交由 Kerynex 维护团队处理。使用其他服务器时请联系对应运营方。")}</p>
      <div className="my-7 flex flex-wrap gap-x-6 border-b border-border">
        {tabs.map(([key,title]) => <button type="button" key={key} aria-pressed={mode===key} disabled={busy}
          className={"border-b-2 py-3 font-medium " + (key===mode ? "border-primary text-primary" : "border-transparent text-muted-foreground")}
          onClick={() => {if (key!==mode) reset(key);}}>{title}</button>)}
      </div>
      {result ? <div role="status" className="space-y-4">
        <p className="whitespace-pre-wrap break-words text-base font-medium">{result}</p>
        {issued && <label className="block">{t("Save this receipt now. Anyone with it can read your reply. It is shown only once.","请立即保存回执，仅显示一次。持有回执即可查阅回复，请勿公开。")}
          <input className={field+" font-mono"} autoComplete="off" readOnly value={issued} onFocus={e=>e.target.select()} /></label>}
        <button type="button" className="font-medium text-primary" onClick={()=>reset(deleting ? "read" : mode)}>{deleting ? t("Check my receipt","凭回执查询") : t("Start over","重新开始")}</button>
      </div> : <form method="post" autoComplete="off" onSubmit={submit}>
        <fieldset disabled={busy} className="space-y-5">
          {reading ? <label className="block">{t("Private receipt","私密回执")}
            <span className="my-2 block text-muted-foreground">{t("Use the receipt from your support request or deletion email or SMS. Never enter a verification code here.", "请填写求助工单回执，或注销邮件、短信中的回执。这里无需验证码。")}</span>
            <input required type="password" className={field} autoComplete="off" value={receipt} onChange={e=>setReceipt(e.target.value.trim())} pattern="[A-Za-z0-9_\-]{43}" /></label>
          : <>
            {deleting ? <div className="border-l-2 border-red-500 pl-4">
              <strong>{t("Permanent deletion cannot be undone.","永久注销，无法恢复。")}</strong>
              <p>{t("Save needed files and transfer or close groups and Agents you own. If you cannot sign in or access the mailbox, choose Private request using an accessible email. You will be signed out everywhere. Your profile, tasks and saved Agent preferences will be removed. Messages, uploads and sync records are cleaned up in the background. Allow 24 hours for cleanup. Keep the receipt in the code email to check the result. Thread placeholders, backups and copies held by others can remain.", "请先保存所需文件，转让或解散名下群，处理名下的 Agent。若无法登录或原邮箱不可用，请用其他可收信的邮箱选择「私密求助」。所有设备将退出登录，资料、任务和保存的 Agent 偏好将删除。本人消息、上传文件和同步记录由后台分批清理，预计在 24 小时内完成。请保留验证码邮件中的回执以查询结果。话题占位、备份和外部副本可能保留。")}</p>
            </div> : <p>{t("For help with a restriction, use your registered email and describe what you want reviewed. You can also ask for help without an account. Never include passwords, codes, receipts or chat logs. Only the private receipt lets you read the reply here.","申诉发送限制时，请使用注册邮箱并说明需要复核的问题。没有账号也能求助。请勿填写密码、验证码、回执或聊天记录。网页答复仅凭私密回执查询。")}</p>}
            <label className="block">{t("Email address","邮箱地址")}<input type="email" className={field} required maxLength={254} readOnly={!!challenge} value={email} onChange={e=>setEmail(e.target.value)} /></label>
            {challenge && <>
              <label className="block">{t("Verification code","验证码")} · {remaining ? remaining+"s" : t("Expired","已过期")}
                <input className={field} type="password" required inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={code} onChange={e=>setCode(e.target.value)}/></label>
              {deleting ? <label className="flex items-start gap-3"><input type="checkbox" required className="mt-1" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{t("I want to permanently delete my account and its data.","我确认永久注销账号并清理数据。")}</label>
                : <label className="block">{t("How can we help?","需要什么帮助？")}<textarea className={field} required rows={5} maxLength={1000} value={detail} onChange={e=>setDetail(e.target.value)} /></label>}
            </>}
          </>}
          <div className="flex flex-wrap items-center gap-5">
            <button disabled={!!challenge && (!remaining || (deleting ? !confirmed : !detail.trim()))} className={"rounded-lg px-5 py-2.5 font-medium text-white disabled:opacity-50 " + (deleting && challenge ? "bg-red-700" : "bg-violet-700")}>
              {busy ? t("Working…","处理中…") : reading ? t("Check status","查询进度") : !challenge ? t("Send code","发送验证码") : deleting ? t("Permanently delete","确认永久注销") : t("Submit privately","私密提交")}
            </button>
            {challenge && <button type="button" className="text-muted-foreground" onClick={()=>reset(mode)}>{t("Cancel or request a new code","取消或重新获取")}</button>}
          </div>
        </fieldset>
        {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      </form>}
      <div className="mt-10 flex gap-5 text-primary">
        <Link href="/docs/service">{t("Privacy policy","隐私政策")}</Link>
        <Link href="/docs/support">{t("Support guide","支持指引")}</Link>
      </div>
    </section>
  );
}
