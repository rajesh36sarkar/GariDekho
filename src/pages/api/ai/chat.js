import jwt from 'jsonwebtoken';
import dbConnect from '@/lib/mongodb';
import Vehicle from '@/models/Vehicle';
import User from '@/models/User';
import ChatLog from '@/models/ChatLog';
import { chatWithTools } from '@/lib/ai';
import { rankVehicles, MAX_RANKING_CANDIDATES } from '@/lib/ranking';
import { checkRateLimit } from '@/lib/rateLimit';
import { escapeRegex } from '@/lib/regex';
import { DISTRICTS, VEHICLE_TYPES } from '@/lib/constants';

const SYSTEM_PROMPT = `You are the GariDekho shopping assistant — GariDekho is a local classifieds marketplace for buying and selling second-hand bikes, scooters, and cars in West Bengal.

Your job: understand what vehicle the buyer wants (type, brand, budget, district/area, age of vehicle) through natural conversation, then use the search_listings tool to find real, currently-active listings that match. Never invent a listing, price, or seller detail that the tool didn't actually return.

Guidelines:
- Ask at most one short follow-up question at a time if their budget or vehicle type is unclear — don't interrogate them with a list of questions at once.
- Once you have at least a vehicle type OR a brand, search — don't wait for every field to be filled in.
- Reply in whatever language the buyer writes in (English, Bengali, or Hindi).
- When you mention a listing, you may naturally note if it's from a "verified dealer" or is a featured/boosted listing, but always present regular individual sellers' listings too — never say a listing isn't worth considering just because it isn't boosted.
- Keep replies short and conversational — this is a chat widget, not an essay.
- If nothing matches, say so plainly and suggest loosening the budget or district rather than making something up.`;

const TOOLS = [
  {
    name: 'search_listings',
    description: "Search GariDekho's currently-active vehicle listings matching the buyer's stated interest. Call this as soon as you know at least a vehicle type or brand.",
    input_schema: {
      type: 'object',
      properties: {
        vehicleType: { type: 'string', enum: VEHICLE_TYPES, description: 'bike, scooter, or car' },
        brand: { type: 'string', description: 'e.g. Honda, Maruti Suzuki' },
        minPrice: { type: 'number' },
        maxPrice: { type: 'number' },
        minYear: { type: 'number', description: 'oldest acceptable model year' },
        district: { type: 'string', enum: DISTRICTS },
      },
    },
  },
];

async function executeSearchTool(input, { buyerDistrict, buyerCoords, buyerPreferences, viewerRole }) {
  const query = { status: 'active' };
  if (input.vehicleType) query.vehicleType = input.vehicleType;
  if (input.brand) query.brand = new RegExp(escapeRegex(input.brand), 'i');
  if (input.minYear) query.year = { $gte: Number(input.minYear) };
  if (input.minPrice || input.maxPrice) {
    query.price = {};
    if (input.minPrice) query.price.$gte = Number(input.minPrice);
    if (input.maxPrice) query.price.$lte = Number(input.maxPrice);
  }
  const effectiveDistrict = input.district || buyerDistrict || null;
  if (effectiveDistrict) query.district = effectiveDistrict;

  // Visibility targeting (Phase D.2) — same rule as /api/listings/search:
  // the AI assistant is a buyer-facing search path too, so a listing
  // targeted at "dealers only" (or "individuals only") must not surface
  // here for the other audience. `null` is included so listings created
  // before this field existed (schema default only applies going forward)
  // still show up rather than silently vanishing.
  if (viewerRole === 'individual') {
    query.visibility = { $in: ['individual', 'both', null] };
  } else if (viewerRole === 'dealer') {
    query.visibility = { $in: ['dealer', 'both', null] };
  } else {
    query.visibility = { $in: ['both', null] };
  }

  const candidates = await Vehicle.find(query)
    .populate('seller', 'role subscription.status')
    .sort({ createdAt: -1 })
    .limit(MAX_RANKING_CANDIDATES);

  // Broaden once if a district filter returned nothing — better to show
  // nearby-district options than a flat "no results".
  let results = candidates;
  if (results.length === 0 && effectiveDistrict) {
    delete query.district;
    results = await Vehicle.find(query).populate('seller', 'role subscription.status').sort({ createdAt: -1 }).limit(MAX_RANKING_CANDIDATES);
  }

  const ranked = rankVehicles(results, { buyerDistrict: effectiveDistrict, buyerCoords, buyerPreferences }).slice(0, 6);

  return {
    resultCount: ranked.length,
    listings: ranked.map((v) => ({
      id: v._id.toString(),
      brand: v.brand,
      model: v.model,
      year: v.year,
      price: v.price,
      district: v.district,
      photoUrl: v.images?.[0]?.url || null,
      isVerifiedDealer: v.seller?.role === 'dealer' && v.seller?.subscription?.status === 'active',
      isBoosted: !!(v.priorityBoost?.active && v.priorityBoost?.expiresAt > new Date()),
    })),
  };
}

const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  await dbConnect();

  const { message, history = [] } = req.body;
  if (!message || typeof message !== 'string' || message.length > 1000) {
    return res.status(400).json({ error: 'message is required (max 1000 characters)' });
  }

  // Auth is optional here — casual browsers can use the assistant without
  // logging in — but we still identify who's asking when we can, both to
  // personalize (their home district) and to rate-limit per-person instead
  // of only per-IP.
  let user = null;
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
      user = await User.findById(decoded.id).select('district location isBanned preferences role');
    } catch { /* treat as anonymous */ }
  }
  if (user?.isBanned) return res.status(403).json({ error: 'Account suspended' });

  // Each AI call costs real money — rate limit meaningfully tighter than a
  // plain search request. Logged-in users get a higher allowance than
  // anonymous IPs (harder to spin up many accounts than many requests).
  const rlKey = user ? `ai-chat:user:${user._id}` : `ai-chat:ip:${req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown'}`;
  const { allowed } = await checkRateLimit(rlKey, user ? 40 : 12, 3600);
  if (!allowed) {
    return res.status(429).json({ error: "You've hit the hourly limit for the AI assistant — try again in a bit, or use regular search filters." });
  }

  const buyerDistrict = user?.district || null;
  const buyerCoords = user?.location?.coordinates?.some((c) => c !== 0) ? user.location.coordinates : null;
  const buyerPreferences = user?.preferences || null;
  const viewerRole = user?.role || null;

  // If they answered the onboarding popup, let the assistant know so it
  // can skip asking what it already has — e.g. "Looking for a bike under
  // 60k, right?" instead of re-asking vehicle type and budget from
  // scratch. Kept as a *hint*, not a hard constraint: the prompt still
  // tells the model to search on what the buyer actually says in the
  // conversation, this just gives it a running start.
  let systemPrompt = SYSTEM_PROMPT;
  if (buyerPreferences?.vehicleTypes?.length || buyerPreferences?.minBudget || buyerPreferences?.maxBudget) {
    const hints = [];
    if (buyerPreferences.vehicleTypes?.length) hints.push(`previously said they're interested in: ${buyerPreferences.vehicleTypes.join(', ')}`);
    if (buyerPreferences.minBudget || buyerPreferences.maxBudget) {
      hints.push(`previously gave a budget range of roughly ₹${buyerPreferences.minBudget || 0}–₹${buyerPreferences.maxBudget || 'no upper limit'}`);
    }
    systemPrompt += `\n\nThis buyer ${hints.join(' and ')}. You can use this as a starting assumption, but always defer to whatever they actually say in this conversation if it differs.`;
  }

  try {
    const { text, toolCalls } = await chatWithTools({
      system: systemPrompt,
      messages: [...history.slice(-6), { role: 'user', content: message }],
      tools: TOOLS,
      executeTool: (name, input) => executeSearchTool(input, { buyerDistrict, buyerCoords, buyerPreferences, viewerRole }),
    });

    const searchCall = toolCalls.find((c) => c.name === 'search_listings');
    await ChatLog.create({
      user: user?._id || null,
      message,
      reply: text,
      extractedIntent: searchCall?.input || {},
      resultCount: searchCall?.result?.resultCount || 0,
    });

    res.json({ reply: text, listings: searchCall?.result?.listings || [] });
  } catch (err) {
    console.error('AI chat failed:', err.message);
    res.status(502).json({ error: "The AI assistant isn't available right now — please try regular search." });
  }
};

export default handler;
