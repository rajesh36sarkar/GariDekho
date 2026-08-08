import { authenticate } from '@/middleware/auth';
import { chatWithTools } from '@/lib/ai';
import { checkRateLimit } from '@/lib/rateLimit';
import { sendApiError } from '@/lib/apiError';
import { canAccessFeature } from '@/lib/subscriptionTiers';

// POST /api/dealer/ai/generate-description
// { vehicleType, brand, model, year, kmsDriven, price }  →  { title, description }
//
// Extends the SAME chatWithTools pipeline the buyer-facing assistant uses
// (lib/ai.js) rather than standing up a second AI integration — this is
// the whole point of that function being provider-agnostic. No tools
// needed here (a description doesn't require searching the database), so
// `tools` is simply omitted; chatWithTools already handles that case
// (see its `tools?.length ? ... : undefined` branch).
//
// Scoped deliberately narrow this session — matches only "Generate
// Description" / "Generate SEO Title" from the product brief's AI Dealer
// Assistant list. NOT built here: "Suggest Price" (needs comparable-
// listings data to be genuinely useful rather than a guess, and a wrong
// price suggestion actively risks a dealer's money — that's a
// higher-stakes feature deserving its own careful design, not a quick
// addition alongside description text), "Suggest Thumbnail" (no image-
// analysis capability exists in this pipeline), "Suggest Best Posting
// Time" (would need real posting-time-vs-performance data this app
// doesn't collect yet). Building any of those on invented logic would be
// worse than not having them — see the roadmap doc's stance on this.
const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();

  // Gated to Pro and Pro Max — matches the subscription matrix's "AI ❌
  // Free Trial / ✅ Pro / ✅ Pro Max" row (see lib/subscriptionTiers.js).
  // A trial dealer sees this tool but gets a clear upgrade prompt rather
  // than a silent 403, same pattern as analytics/demand.
  if (!canAccessFeature(req.user, 'aiTools')) {
    return res.status(403).json({ error: 'AI generation is available on the Pro and Pro Max plans.', requiresUpgrade: true });
  }

  const { vehicleType, brand, model, year, kmsDriven, price } = req.body || {};
  if (!vehicleType || !brand) {
    return res.status(400).json({ error: 'vehicleType and brand are required' });
  }

  // Each AI call costs real money (see lib/ai.js's OpenAI trial-credit
  // warning) — rate-limited per dealer, same reasoning and similar
  // allowance to the buyer-facing assistant's logged-in tier.
  const { allowed } = await checkRateLimit(`ai-dealer-generate:${req.user._id}`, 30, 3600);
  if (!allowed) {
    return res.status(429).json({ error: "You've hit the hourly limit for AI generation — try again in a bit, or write the listing manually." });
  }

  const details = [
    vehicleType, brand, model,
    year ? `${year} model` : null,
    kmsDriven ? `${Number(kmsDriven).toLocaleString('en-IN')} km driven` : null,
    price ? `asking price ₹${Number(price).toLocaleString('en-IN')}` : null,
  ].filter(Boolean).join(', ');

  const systemPrompt = `You write short, honest, appealing listing copy for GariDekho, a second-hand vehicle marketplace in West Bengal. Given the vehicle's details, write:
1. A short SEO-friendly title (under 60 characters) — plain descriptive format like "2019 Honda Shine 125cc, well maintained", not clickbait.
2. A 2-4 sentence listing description highlighting what a buyer would actually care about (condition, usage, standout features) based ONLY on the details given. Never invent specifics (accident history, service records, exact reasons for selling, or any condition detail) that weren't provided — if a detail wasn't given, simply don't mention it.

Respond with EXACTLY this format, nothing else:
TITLE: <title>
DESCRIPTION: <description>`;

  try {
    const { text } = await chatWithTools({
      system: systemPrompt,
      messages: [{ role: 'user', content: `Vehicle details: ${details}` }],
    });

    const titleMatch = text.match(/TITLE:\s*(.+)/i);
    const descMatch = text.match(/DESCRIPTION:\s*([\s\S]+)/i);

    if (!titleMatch || !descMatch) {
      // The model didn't follow the format — fail honestly rather than
      // guessing at a split, which risks silently truncating or garbling
      // whatever it actually wrote.
      return res.status(502).json({ error: 'Could not generate listing copy right now — please try again or write it manually.' });
    }

    res.json({
      title: titleMatch[1].trim(),
      description: descMatch[1].trim(),
    });
  } catch (err) {
    return sendApiError(res, err, 'dealer/ai/generate-description');
  }
};

export default authenticate(handler);
