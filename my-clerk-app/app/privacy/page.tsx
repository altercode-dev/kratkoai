import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Privacy Policy — KratkoAI',
  description: 'How KratkoAI collects, uses, and protects your data.',
}

const UPDATED = 'June 27, 2026'

export default function PrivacyPage() {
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

        <h1 className="mt-6 font-mono text-2xl font-bold">Privacy Policy</h1>
        <p className="mt-1 font-mono text-[11px] text-[var(--kr-text-3)]">Last updated: {UPDATED}</p>

        <div className="mt-8 space-y-8 font-mono text-[13px] leading-relaxed text-[var(--kr-text-2)]">
          <section className="space-y-2">
            <p>
              KratkoAI (&quot;we&quot;, &quot;us&quot;) provides an AI-assisted support dashboard for managing
              Telegram conversations. This policy explains what data we process and why. It is a starting
              template and should be reviewed by legal counsel before public launch.
            </p>
          </section>

          <Section title="1. Data we collect">
            <ul className="list-disc space-y-1 pl-5">
              <li><strong>Account data</strong> — name and email, via our auth provider (Clerk), when you sign in.</li>
              <li><strong>Support conversations</strong> — Telegram messages routed to your workspace, including sender name/username, message text, status, priority, and timestamps.</li>
              <li><strong>Operational data</strong> — settings, tags, internal notes, and usage needed to run the dashboard.</li>
            </ul>
          </Section>

          <Section title="2. How we use it">
            <ul className="list-disc space-y-1 pl-5">
              <li>To display and manage support tickets and generate AI-suggested replies.</li>
              <li>To authenticate you and keep your session secure.</li>
              <li>To improve reliability and the quality of the service.</li>
            </ul>
          </Section>

          <Section title="3. Processors &amp; sub-processors">
            <p>We rely on these providers to operate the service:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li><strong>Cloudflare</strong> — hosting, storage (D1/KV), and AI inference.</li>
              <li><strong>Clerk</strong> — authentication and identity.</li>
              <li><strong>Telegram</strong> — message delivery to/from end users.</li>
              <li><strong>OpenRouter / Workers AI</strong> — AI reply generation.</li>
            </ul>
          </Section>

          <Section title="4. Cookies">
            <p>
              We use strictly necessary cookies to keep you signed in and operate the dashboard. We do not use
              advertising cookies. You can accept or decline non-essential cookies via the consent banner.
            </p>
          </Section>

          <Section title="5. Data retention">
            <p>
              We retain support conversations and account data for as long as your workspace is active, or as
              required by law. You may request deletion at any time (see your rights below).
            </p>
          </Section>

          <Section title="6. Your rights (GDPR)">
            <p>
              If you are in the EU/EEA, you have the right to access, correct, export, or delete your personal
              data, and to object to or restrict processing. To exercise these rights, contact us at the email
              below. We aim to respond within 30 days.
            </p>
          </Section>

          <Section title="7. Contact">
            <p>
              Questions or data requests: <span className="text-[#00e5ff]">privacy@kratkoai.com</span>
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
