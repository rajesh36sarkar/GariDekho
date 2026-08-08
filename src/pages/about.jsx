import Link from 'next/link';
import LegalPageLayout, { Section } from '@/components/cms/LegalPageLayout';

// Static content page, not a database-backed CMS entry — see
// components/cms/LegalPageLayout.jsx for why. Content here reflects
// GariDekho's actual stated positioning (regional dealer marketplace,
// cutting out unnecessary broker markups) rather than generic
// marketplace boilerplate — update this file directly as the real
// business details (founding date, team, specific districts live)
// firm up.
export default function AboutPage() {
  return (
    <LegalPageLayout title="About GariDekho">
      <p>
        GariDekho is a vehicle marketplace built for buyers and sellers in West Bengal&apos;s
        smaller towns and districts — places well served by neither the big national
        classifieds sites nor the traditional broker network.
      </p>

      <Section heading="Why we exist">
        <p>
          In most local vehicle markets, a sale passes through one or more brokers before
          it reaches a buyer — each one adding a markup along the way. GariDekho connects
          buyers directly with verified local dealers (and with individual sellers), so
          the price you see is closer to the price the seller actually wants.
        </p>
      </Section>

      <Section heading="What makes us different">
        <ul className="list-disc pl-5 space-y-1">
          <li>Verified dealer profiles, with ratings and reviews from real buyers</li>
          <li>An AI assistant that understands plain-language search — in English, Bengali, or Hindi</li>
          <li>Saved searches that notify you the moment a matching vehicle is listed</li>
          <li>Direct contact with sellers — call, WhatsApp, or chat in-app — no middleman</li>
        </ul>
      </Section>

      <Section heading="Where we operate">
        <p>
          GariDekho is currently live in select districts of West Bengal, with more areas
          added as we grow. If your area isn&apos;t covered yet, you can request it from the
          app and we&apos;ll prioritize expansion based on real demand.
        </p>
      </Section>

      <Section heading="Get in touch">
        <p>
          Questions, feedback, or a partnership idea? See our <Link href="/contact" className="text-brand-700 font-medium">Contact page</Link>.
        </p>
      </Section>
    </LegalPageLayout>
  );
}
