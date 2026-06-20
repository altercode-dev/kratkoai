import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  title: "KratkoAI — Поддержка",
  description: "Дашборд для управления тикетами Telegram",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="ru" className={`${geist.variable} h-full`}>
        <body className="h-full bg-zinc-50 text-zinc-900 antialiased">{children}</body>
      </html>
    </ClerkProvider>
  );
}
