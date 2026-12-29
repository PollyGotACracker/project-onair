import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { SERVICE_NAME } from "@/lib/service";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { TooltipProvider } from "@/components/ui/tooltip";

const pretendard = localFont({
  src: "./fonts/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ??
      (process.env.NODE_ENV === "production"
        ? "https://onair-live.vercel.app"
        : "http://localhost:3000"),
  ),
  title: {
    default: `${SERVICE_NAME} | 실시간 공유 공간`,
    template: `%s · ${SERVICE_NAME}`,
  },
  description: "서버 저장 없이 실시간으로 화면과 파일을 공유하고 대화하세요.",
  applicationName: SERVICE_NAME,
  openGraph: {
    type: "website",
    siteName: SERVICE_NAME,
    title: `${SERVICE_NAME} | 실시간 공유 공간`,
    description: "서버 저장 없이 실시간으로 화면과 파일을 공유하고 대화하세요.",
  },
  robots: { index: true, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      suppressHydrationWarning
      className={`${pretendard.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <TooltipProvider delay={200}>{children}</TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
