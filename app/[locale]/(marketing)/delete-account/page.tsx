import { getLocale } from "next-intl/server";
import HelpForm from "@/components/help-form";

export async function generateMetadata() {
  return { title: (await getLocale()) === "zh-CN" ? "注销 Kerynex 账号" : "Delete your Kerynex account" };
}

export default async function DeleteAccountPage() {
  return <HelpForm zh={(await getLocale()) === "zh-CN"} initialMode="delete" />;
}
