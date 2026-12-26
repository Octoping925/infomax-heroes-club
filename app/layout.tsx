import type { Metadata } from "next";
import "./globals.css";
import { AppQueryProvider } from "./providers";

const PRETENDARD_DYNAMIC_SUBSET_CSS =
  "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";

export const metadata: Metadata = {
  title: "연합인포맥스 히오스 동호회",
  description: "연합인포맥스 히어로즈 오브 더 스톰 동호회",
};

interface RootLayoutProps {
  readonly children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="ko" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link rel="stylesheet" crossOrigin="anonymous" href={PRETENDARD_DYNAMIC_SUBSET_CSS} />
      </head>
      <body style={{ margin: 0, padding: 0, minHeight: "100vh" }}>
        <AppQueryProvider>{children}</AppQueryProvider>
      </body>
    </html>
  );
}
