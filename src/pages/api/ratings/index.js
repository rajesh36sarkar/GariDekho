import { authenticate } from '@/middleware/auth';
import { withRateLimit } from '@/lib/rateLimit';
import dbConnect from '@/lib/mongodb';
import Rating from '@/models/Rating';
import User from '@/models/User';
import mongoose from 'mongoose';
import { RATING_FLAG_THRESHOLD } from '@/lib/ranking';
import { notifyUser } from '@/lib/notifications';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';

const handler = async (req, res) => {
  await dbConnect();

  if (req.method === 'GET') {
    const { sellerId } = req.query;
    if (!sellerId || !mongoose.Types.ObjectId.isValid(sellerId)) {
      return res.status(400).json({ error: 'Valid sellerId is required' });
    }
    const ratings = await Rating.find({ ratee: sellerId })
      .populate('rater', 'name')
      .sort({ createdAt: -1 })
      .limit(50);

    // req.user is always populated here — this whole route (GET and POST)
    // is wrapped in authenticate() below, unlike the public listing/search
    // routes that do their own optional best-effort decode. Used only to
    // tell each caller whether THEY SPECIFICALLY have already reported a
    // given review, without exposing the full reports array (raw reporter
    // IDs and free-text reasons) to every viewer — that detail is for the
    // admin moderation queue only (see /api/admin/reported-reviews).
    const viewerId = req.user._id.toString();

    const sanitized = ratings.map((r) => {
      const obj = r.toObject();
      obj.reportedByMe = r.reports.some((rep) => rep.reporter.toString() === viewerId);
      delete obj.reports; // never send the raw reports array to a non-admin caller
      return obj;
    });

    return res.json({ ratings: sanitized });
  }

  if (req.method === 'POST') {
    // Trust/verification overhaul, Phase A.2 — leaving a rating publishes
    // visible content about another user, the same category of action as
    // posting or messaging, so it gets the same profile-completion gate.
    if (computeNeedsProfileCompletion(req.user)) {
      return res.status(403).json({ error: 'Please complete your profile and verify your phone number first.', needsProfileCompletion: true });
    }
    const { sellerId, stars, comment, listingId } = req.body;
    if (!sellerId || !mongoose.Types.ObjectId.isValid(sellerId)) {
      return res.status(400).json({ error: 'Valid sellerId is required' });
    }
    if (sellerId === req.user._id.toString()) {
      return res.status(400).json({ error: "You can't rate yourself" });
    }
    const starsNum = Number(stars);
    if (!Number.isInteger(starsNum) || starsNum < 1 || starsNum > 5) {
      return res.status(400).json({ error: 'stars must be an integer from 1 to 5' });
    }

    const seller = await User.findById(sellerId);
    if (!seller) return res.status(404).json({ error: 'Seller not found' });

    // One rating per (rater, ratee) — re-rating updates rather than stacks,
    // so repeated ratings from the same person can't be used to manipulate
    // someone's average.
    await Rating.findOneAndUpdate(
      { rater: req.user._id, ratee: sellerId },
      { stars: starsNum, comment: comment?.slice(0, 500) || '', listing: listingId || null },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const agg = await Rating.aggregate([
      { $match: { ratee: seller._id } },
      { $group: { _id: '$ratee', average: { $avg: '$stars' }, count: { $sum: 1 } } },
    ]);
    const { average = 0, count = 0 } = agg[0] || {};
    const roundedAvg = Math.round(average * 10) / 10;

    const wasFlagged = seller.isFlaggedForRating;
    const shouldFlag = count >= RATING_FLAG_THRESHOLD.minCount && roundedAvg < RATING_FLAG_THRESHOLD.maxAverage;

    seller.ratingSummary = { average: roundedAvg, count };
    seller.isFlaggedForRating = shouldFlag;
    await seller.save();

    if (shouldFlag && !wasFlagged) {
      // Newly dropped below the threshold — nudge the seller directly (the
      // product intent per the brief: contact them to improve before
      // blocking) and this also now shows up in the admin queue.
      await notifyUser(seller._id, {
        title: 'Your seller rating needs attention',
        body: `Your average rating is now ${roundedAvg}★. Respond to buyers promptly and keep listings accurate to improve it.`,
      });
    }

    return res.status(201).json({ ratingSummary: seller.ratingSummary, isFlaggedForRating: seller.isFlaggedForRating });
  }

  res.status(405).end();
};

// One rating action per buyer per target per minute is plenty for a real
// person, and blocks a script from hammering someone's average up or down.
export default authenticate(withRateLimit(handler, { keyPrefix: 'rate', max: 20, windowSeconds: 3600, message: 'Too many ratings submitted — please slow down.' }));
