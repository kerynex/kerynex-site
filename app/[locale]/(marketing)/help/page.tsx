import { getLocale } from "next-intl/server";
import HelpForm from "@/components/help-form";

export async function generateMetadata() {
  return { title: (await getLocale()) === "zh-CN" ? "私密求助与账号注销" : "Private help and account deletion", robots: { index: true, follow: true } };
}

export default async function HelpPage() {
  return <HelpForm zh={(await getLocale()) === "zh-CN"} />;
}
