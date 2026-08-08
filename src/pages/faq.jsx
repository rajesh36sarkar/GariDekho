import { useState } from 'react';
import Link from 'next/link';

// A simple accordion, not a searchable "Help Center" article system —
// see the scope note in this file's sibling pages for why a full
// database-backed Help Center wasn't attempted here. Questions and
// answers are grounded in features that actually exist in this
// codebase (checked before writing) rather than generic marketplace FAQ
// boilerplate.
const FAQ_ITEMS = [
  {
    q: 'Is GariDekho free to use?',
    a: 'Yes, for buyers it\u2019s completely free — searching, saving vehicles and dealers, saved-search notifications, comparing vehicles, and contacting sellers all cost nothing. Individual sellers can post up to 2 listings for free. Dealers can start with a 90-day free trial before choosing a paid plan.',
  },
  {
    q: 'How does the "Notify me" feature work?',
    a: 'If you search for something and don\u2019t find a match — or just want to be notified about future listings matching your criteria — you can save that search. We\u2019ll send you a push notification the moment a dealer or seller posts a listing that matches.',
  },
  {
    q: 'How do I contact a seller?',
    a: 'On any listing, you can call, message on WhatsApp, or (for dealer listings) chat directly inside the app. Your contact details are only shared with a seller once you choose to reach out.',
  },
  {
    q: 'What\u2019s the difference between a dealer and an individual seller?',
    a: 'Anyone can sell as an individual. Dealers are verified businesses with a subscription plan, which unlocks a dealer badge, higher listing limits, a lead-tracking dashboard, and (on paid plans) analytics and AI tools. Both appear in search the same way — dealers just have more tools to manage their inventory.',
  },
  {
    q: 'How do I know a dealer is trustworthy?',
    a: 'Every dealer has a public profile showing their rating and reviews from real buyers. We also monitor for suspiciously low ratings and act on reports of fake or duplicate listings.',
  },
  {
    q: 'What are Pro and Pro Max plans?',
    a: 'These are dealer subscription tiers. Pro adds unlimited listings, analytics, and AI listing tools. Pro Max adds Demand Insights — a view into what buyers near you are actually searching for, so you know what to stock. See the Subscription page for full details.',
  },
  {
    q: 'Can I edit or delete a listing after posting it?',
    a: 'Yes — go to your Dashboard, find the listing under "My Listings," and you\u2019ll see options there.',
  },
  {
    q: 'What if my area isn\u2019t covered yet?',
    a: 'GariDekho is expanding district by district. If you search and your area isn\u2019t live yet, the app will let you submit a request — we prioritize expansion based on real demand from requests like yours.',
  },
  {
    q: 'How do I report a fake listing or review?',
    a: 'On a listing, use the report option to flag it as fraudulent or duplicated. On a review, there\u2019s a "Report" link next to it. Our team reviews every report.',
  },
  {
    q: 'Is my payment information safe?',
    a: 'Yes — all payments (dealer subscriptions, listing boosts) are processed by Razorpay, a licensed payment gateway. GariDekho never sees or stores your card or UPI details directly.',
  },
];

function FaqItem({ item, isOpen, onToggle }) {
  return (
    <div className="border-b border-ink-100 py-3">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between text-left gap-3"
      >
        <span className="font-medium text-ink-800 text-sm">{item.q}</span>
        <span className={`text-ink-400 shrink-0 transition-transform ${isOpen ? 'rotate-45' : ''}`}>＋</span>
      </button>
      {isOpen && <p className="text-sm text-ink-600 mt-2 leading-relaxed">{item.a}</p>}
    </div>
  );
}

export default function FaqPage() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <div className="max-w-2xl mx-auto p-4 py-8">
      <h1 className="text-2xl font-bold text-ink-900 mb-1">Frequently Asked Questions</h1>
      <p className="text-sm text-ink-500 mb-6">
        Can&apos;t find what you&apos;re looking for? <Link href="/contact" className="text-brand-700 font-medium">Contact us</Link>.
      </p>
      <div>
        {FAQ_ITEMS.map((item, idx) => (
          <FaqItem
            key={idx}
            item={item}
            isOpen={openIndex === idx}
            onToggle={() => setOpenIndex(openIndex === idx ? -1 : idx)}
          />
        ))}
      </div>
    </div>
  );
}
