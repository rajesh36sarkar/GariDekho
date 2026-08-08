import Link from 'next/link';
import LegalPageLayout, { Section } from '@/components/cms/LegalPageLayout';

// Grounded in what this app's actual data models store (checked against
// src/models/*.js at the time this was written — User, Vehicle, Payment,
// Lead, Message, Wishlist, SavedSearch, Rating, Event, ChatLog) rather
// than generic privacy-policy boilerplate. IMPORTANT: same caveat as
// terms.jsx — this is a grounded starting draft, not a substitute for a
// lawyer's review, especially regarding applicable data-protection law
// (e.g. India's DPDP Act) once your business entity is finalized.
export default function PrivacyPage() {
  return (
    <LegalPageLayout title="Privacy Policy" updatedDate="[Set this date when you publish]">
      <p>
        This Policy explains what information GariDekho collects, why, and how it&apos;s used.
      </p>

      <Section heading="Information We Collect">
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Account info:</strong> name, phone number, email (via Google or email/password sign-in)</li>
          <li><strong>Location:</strong> your district/coordinates, either from your device&apos;s GPS (with your permission) or manually set, used to show nearby listings and route saved-search notifications</li>
          <li><strong>Listings you post:</strong> vehicle details and photos you upload</li>
          <li><strong>Activity:</strong> searches, saved vehicles/dealers/searches, ratings you give or receive, and messages you send through the in-app chat</li>
          <li><strong>Payment info:</strong> if you subscribe as a dealer or boost a listing, payment is processed by Razorpay — GariDekho does not store your card or UPI details directly</li>
          <li><strong>Device info:</strong> a push-notification token (if you enable notifications) and basic usage events (e.g. which listings you viewed, what you searched for) used to improve search relevance and give dealers demand insights</li>
        </ul>
      </Section>

      <Section heading="How We Use It">
        <ul className="list-disc pl-5 space-y-1">
          <li>To show you relevant listings and connect you with sellers/buyers</li>
          <li>To notify you when a saved search matches a new listing, or a dealer you follow posts new inventory</li>
          <li>To give dealers aggregated insight into buyer demand (individual searches are never shown to dealers with your identity attached)</li>
          <li>To operate the AI search assistant — your questions to it are processed to extract search intent (brand, budget, vehicle type) and, in aggregate and de-identified form, help us understand demand trends</li>
          <li>To prevent fraud, duplicate listings, and abuse</li>
        </ul>
      </Section>

      <Section heading="What We Share">
        <p>
          Your name and phone number are shown to a seller/buyer you choose to contact —
          that&apos;s the point of the Platform. We do not sell your personal information to
          third parties. We share data with service providers only as needed to run the
          Platform: MongoDB Atlas (database hosting), Cloudinary (image hosting), Firebase
          (authentication and push notifications), Razorpay (payment processing), and
          OpenAI (to power the AI search assistant and listing-description generator —
          your messages to the assistant are sent to OpenAI&apos;s API to generate a response).
        </p>
      </Section>

      <Section heading="Your Choices">
        <ul className="list-disc pl-5 space-y-1">
          <li>You can delete a listing, saved search, or saved vehicle/dealer at any time from your dashboard.</li>
          <li>You can disable push notifications from your device settings.</li>
          <li>You can request account deletion by contacting us (see the <Link href="/contact" className="text-brand-700 font-medium">Contact page</Link>) — this removes your personal data, though listings/reviews may be anonymized rather than deleted outright where needed to preserve the integrity of another user&apos;s transaction history.</li>
        </ul>
      </Section>

      <Section heading="Data Retention">
        <p>
          Raw activity events (e.g. individual search/view logs) are retained for a limited
          period (180 days) and then automatically deleted; aggregated, de-identified
          insights derived from them may be kept longer. Account and listing data is kept
          for as long as your account is active, or as required by law.
        </p>
      </Section>

      <Section heading="Children">
        <p>
          GariDekho is not directed at children, and accounts require a valid phone number
          or email for verification purposes.
        </p>
      </Section>

      <Section heading="Changes to This Policy">
        <p>
          We may update this Policy as the Platform evolves. Material changes will be
          reflected here with an updated date.
        </p>
      </Section>

      <p className="text-xs text-ink-400 pt-4 border-t">
        This document is a starting draft grounded in this app&apos;s actual data handling.
        Have it reviewed by a lawyer before relying on it — particularly to confirm
        compliance with applicable data-protection law in the regions you operate.
      </p>
    </LegalPageLayout>
  );
}
