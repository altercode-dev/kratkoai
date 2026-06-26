'use client'

import { NextIntlClientProvider } from 'next-intl'
import { useStore } from '@/stores/ui'
import en from '@/messages/en.json'
import ru from '@/messages/ru.json'
import tr from '@/messages/tr.json'

const messages = { en, ru, tr }

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const locale = useStore((s) => s.locale)
  return (
    <NextIntlClientProvider locale={locale} messages={messages[locale]}>
      {children}
    </NextIntlClientProvider>
  )
}
