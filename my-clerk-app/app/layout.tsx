import type { Metadata } from 'next'
import { ClerkProvider } from '@clerk/nextjs'
import './globals.css'
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { ThemeProvider } from '@/components/theme-provider'
import { LocaleProvider } from '@/components/locale-provider'
import { ToastContainer } from '@/components/ui/toast'

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: 'KratkoAI — Support Dashboard',
  description: 'AI-powered Telegram support dashboard',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider afterSignOutUrl="/sign-in">
      <html lang="en" className={cn("h-full", "font-sans", geist.variable)} suppressHydrationWarning>
        <body className="h-full">
          <ThemeProvider><LocaleProvider>{children}</LocaleProvider></ThemeProvider>
          <ToastContainer />
        </body>
      </html>
    </ClerkProvider>
  )
}
