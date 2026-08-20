import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Terms of Service — KratkoAI',
  description: 'The terms governing your use of KratkoAI.',
}

const UPDATED = 'June 27, 2026'

export default function TermsPage() {
  return (
    <main id="main-content" className="min-h-screen bg-[var(--kr-bg)] text-[var(--kr-text)]">
      <div className="mx-auto max-w-3xl px-6 py-12">
        <Link
          href="/"
          prefetch={false}
          className="font-mono text-[11px] text-[#00e5ff] hover:underline underline-offset-2"
        >
          ← Back
        </Link>

        <h1 className="mt-6 font-mono text-2xl font-bold">Terms of Service</h1>
        <p className="mt-1 font-mono text-[11px] text-[var(--kr-text-3)]">Last updated: {UPDATED}</p>

        <div className="mt-8 space-y-8 font-mono text-[13px] leading-relaxed text-[var(--kr-text-2)]">
          <section className="space-y-2">
            <p>
              These Terms govern your access to and use of KratkoAI (the &quot;Service&quot;), an AI-assisted
              support dashboard for managing Telegram conversations. By using the Service you agree to these
              Terms. This is a starting template and should be reviewed by legal counsel before public launch.
            </p>
          </section>

          <Section title="1. Use of the Service">
            <p>
              You may use the Service only in compliance with these Terms and applicable law. You are
              responsible for the activity in your workspace and for keeping your account credentials secure.
            </p>
          </Section>

          <Section title="2. Accounts">
            <p>
              You must provide accurate information when signing up and are responsible for all activity under
              your account. We use Clerk for authentication; you are bound by their terms where applicable.
            </p>
          </Section>

          <Section title="3. Acceptable use">
            <ul className="list-disc space-y-1 pl-5">
              <li>No unlawful, harmful, or abusive content or activity.</li>
              <li>No attempts to disrupt, reverse engineer, or gain unauthorized access to the Service.</li>
              <li>No use that violates Telegram&apos;s or our providers&apos; terms.</li>
            </ul>
          </Section>

          <Section title="4. AI-generated content">
            <p>
              The Service generates suggested replies using AI. Suggestions may be inaccurate; you are
              responsible for reviewing and approving any message before it is sent to an end user.
            </p>
          </Section>

          <Section title="5. Data">
            <p>
              Your use of the Service is also governed by our{' '}
              <Link href="/privacy" prefetch={false} className="text-[#00e5ff] underline underline-offset-2">
                Privacy Policy
              </Link>
              , which explains how we process personal data.
            </p>
          </Section>

          <Section title="6. Availability &amp; changes">
            <p>
              The Service is provided &quot;as is&quot; without warranties. We may modify or discontinue
              features, and may update these Terms; continued use after changes constitutes acceptance.
            </p>
          </Section>

          <Section title="7. Limitation of liability">
            <p>
              To the maximum extent permitted by law, KratkoAI is not liable for indirect, incidental, or
              consequential damages arising from your use of the Service.
            </p>
          </Section>

          <Section title="8. Contact">
            <p>
              Questions about these Terms: <span className="text-[#00e5ff]">legal@kratkoai.com</span>
              {' '}(replace with your real contact before launch).
            </p>
          </Section>
        </div>
      </div>
    </main>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-mono text-sm font-bold text-[var(--kr-text)]">{title}</h2>
      {children}
    </section>
  )
}
