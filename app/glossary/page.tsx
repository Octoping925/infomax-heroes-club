import type { Metadata } from "next";
import { TopBar } from "@/components/TopBar";
import GlossaryClient from "./components/GlossaryClient";

export const metadata: Metadata = {
  title: "단어장",
  description: "점심 내전 필수 콜, 롤과 다른 개념, 헷갈리는 판정 비교와 히오스 실전 팁 모음",
};

export default function GlossaryPage() {
  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="📚 단어장" value="glossary" />
      <GlossaryClient />
    </div>
  );
}
