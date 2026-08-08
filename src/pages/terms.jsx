import LegalPageLayout, { Section } from '@/components/cms/LegalPageLayout';

// Grounded in this app's actual mechanics (verified against
// lib/constants.js and lib/subscriptionTiers.js at the time this was
// written) rather than generic marketplace boilerplate — e.g. the
// listing limits and subscription tiers named below are the real ones.
// IMPORTANT: this is a solid starting draft, not a substitute for a
// lawyer's review — have one look this over before you rely on it,
// especially the liability and dispute-resolution sections, which
// carry real legal weight.
export default function TermsPage() {
  return (
    <LegalPageLayout title="Terms of Service" updatedDate="[Set this date when you publish]">
      <p>
        These Terms govern your use of GariDekho (the &quot;Platform&quot;). By creating an account
        or using the Platform, you agree to them. If you don&apos;t agree, please don&apos;t use
        the Platform.
      </p>

      <Section heading="1. What GariDekho Is — and Isn't">
        <p>
          GariDekho is a listings and discovery platform that connects vehicle buyers with
          individual sellers and dealers. <strong>We are not a party to any sale.</strong> We
          don&apos;t own, inspect, or guarantee any vehicle listed on the Platform, and we don&apos;t
          handle payment for vehicle purchases — that happens directly between buyer and
          seller, however they agree (cash, bank transfer, etc.). Any subscription or
          boost payments made <em>to GariDekho itself</em> (see Section 4) are separate from
          this.
        </p>
      </Section>

      <Section heading="2. Accounts">
        <p>
          You must provide accurate information when creating an account and keep your
          login credentials secure. You&apos;re responsible for all activity under your
          account. We may suspend or ban accounts that violate these Terms, post fraudulent
          listings, or receive repeated credible reports from other users.
        </p>
      </Section>

      <Section heading="3. Listings">
        <ul className="list-disc pl-5 space-y-1">
          <li>A listing must accurately describe the vehicle — its condition, ownership, and asking price.</li>
          <li>You may not list a vehicle you don&apos;t have the legal right to sell.</li>
          <li>Individual sellers get 2 free active listings at a time; dealers on an active subscription get up to 50.</li>
          <li>We may remove any listing that appears fraudulent, duplicated, or violates these Terms, with or without notice.</li>
        </ul>
      </Section>

      <Section heading="4. Payments &amp; Subscriptions">
        <p>
          Dealer subscriptions (Free Trial, Pro, Pro Max) and one-off listing boosts are
          billed through Razorpay. Subscription fees are for access to Platform features
          (higher listing limits, analytics, AI tools, priority placement) — they are{' '}
          <strong>not</strong> a fee charged on any individual vehicle sale, and are
          non-refundable except where required by law or explicitly stated at time of
          purchase.
        </p>
      </Section>

      <Section heading="5. Reviews &amp; Ratings">
        <p>
          Reviews must reflect a genuine interaction with the seller or buyer being
          reviewed. Fake, retaliatory, or abusive reviews may be removed, and repeat
          offenders may be suspended. Sellers may publicly reply to a review about them but
          may not have a review removed simply for being negative.
        </p>
      </Section>

      <Section heading="6. Prohibited Conduct">
        <ul className="list-disc pl-5 space-y-1">
          <li>Posting stolen, counterfeit, or misrepresented vehicles</li>
          <li>Harassing, threatening, or defrauding another user</li>
          <li>Scraping, reverse-engineering, or abusing the Platform&apos;s systems (including the AI assistant)</li>
          <li>Creating multiple accounts to evade a ban or listing limit</li>
        </ul>
      </Section>

      <Section heading="7. Limitation of Liability">
        <p>
          GariDekho is provided &quot;as is.&quot; We do our best to verify dealers and moderate
          listings, but we cannot guarantee the accuracy of any listing or the conduct of
          any user. To the maximum extent permitted by law, GariDekho is not liable for
          any loss arising from a transaction conducted between users of the Platform.
        </p>
      </Section>

      <Section heading="8. Changes to These Terms">
        <p>
          We may update these Terms as the Platform evolves. Continued use after a change
          means you accept the updated Terms.
        </p>
      </Section>

      <Section heading="9. Governing Law">
        <p>
          [Specify governing jurisdiction, e.g. &quot;the courts of West Bengal, India&quot;, once
          your business entity/registration is finalized.]
        </p>
      </Section>

      <p className="text-xs text-ink-400 pt-4 border-t">
        This document is a starting draft grounded in how GariDekho actually works today.
        Have it reviewed by a lawyer before relying on it, particularly Sections 1, 4, and 7.
      </p>
    </LegalPageLayout>
  );
}
