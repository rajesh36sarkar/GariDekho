import LegalPageLayout, { Section } from '@/components/cms/LegalPageLayout';

// PLACEHOLDER CONTACT DETAILS — no support email/phone number exists
// anywhere else in this codebase (checked before writing this), so
// none is invented here. Replace support@example.com and the WhatsApp
// number below with your real contact details before deploying — a
// fake-looking placeholder that at least LOOKS like a placeholder is
// far better than a real-looking one a user might actually try to use
// and get nothing back from.
const SUPPORT_EMAIL = 'support@example.com'; // TODO: replace with your real support email
const SUPPORT_WHATSAPP = null; // TODO: set a real WhatsApp Business number, e.g. '+91XXXXXXXXXX'

export default function ContactPage() {
  return (
    <LegalPageLayout title="Contact Us">
      <p>
        Have a question, ran into a problem, or want to talk about listing your dealership
        on GariDekho? Here&apos;s how to reach us.
      </p>

      <Section heading="Email">
        <p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-brand-700 font-medium">{SUPPORT_EMAIL}</a>
          {SUPPORT_EMAIL === 'support@example.com' && (
            <span className="block text-xs text-amber-600 mt-1">
              (Placeholder — update this before going live.)
            </span>
          )}
        </p>
      </Section>

      {SUPPORT_WHATSAPP && (
        <Section heading="WhatsApp">
          <p>
            <a href={`https://wa.me/${SUPPORT_WHATSAPP.replace(/\D/g, '')}`} className="text-brand-700 font-medium">
              {SUPPORT_WHATSAPP}
            </a>
          </p>
        </Section>
      )}

      <Section heading="Looking for a vehicle right now?">
        <p>
          For fastest results, try the AI assistant (the chat icon in the corner of any page)
          instead of writing in — it can search listings for you directly.
        </p>
      </Section>

      <Section heading="Don't see GariDekho in your area yet?">
        <p>
          Open the app and try searching your area — if we&apos;re not live there yet, you&apos;ll
          get the option to request it. We prioritize new areas based on real demand.
        </p>
      </Section>
    </LegalPageLayout>
  );
}
