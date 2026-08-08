import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import Rating from '@/models/Rating';
import User from '@/models/User';
import { RATING_FLAG_THRESHOLD } from '@/lib/ranking';

// PATCH /api/admin/reported-reviews/[id]  { action: 'dismiss' | 'delete' }
//   dismiss — the report was reviewed and the review stays up; clears it
//             from the queue without destroying the report history (a
//             fresh report later re-surfaces it, see the report endpoint)
//   delete  — the review itself is removed as fake/abusive; the seller's
//             ratingSummary is recalculated afterward so their average
//             doesn't keep reflecting a review that no longer exists
const handler = async (req, res) => {
  if (req.method !== 'PATCH') return res.status(405).end();
  await dbConnect();
  const { id } = req.query;
  const { action } = req.body || {};

  const rating = await Rating.findById(id);
  if (!rating) return res.status(404).json({ error: 'Review not found' });

  if (action === 'dismiss') {
    rating.reportDismissed = true;
    await rating.save();
    return res.json({ dismissed: true });
  }

  if (action === 'delete') {
    const rateeId = rating.ratee;
    await rating.deleteOne();

    // Recompute the seller's rating summary the exact same way
    // /api/ratings/index.js does after every new rating — removing one
    // must not leave ratingSummary reflecting a review that's now gone.
    const agg = await Rating.aggregate([
      { $match: { ratee: rateeId } },
      { $group: { _id: '$ratee', average: { $avg: '$stars' }, count: { $sum: 1 } } },
    ]);
    const { average = 0, count = 0 } = agg[0] || {};
    const roundedAvg = Math.round(average * 10) / 10;
    // Also re-check the low-average auto-flag (see ratings/index.js and
    // lib/ranking.js RATING_FLAG_THRESHOLD) — deleting a fake 1-star
    // review is exactly the case where a seller's TRUE average recovers
    // and they should come off the flagged-sellers queue too, not just
    // have their displayed number change.
    const shouldFlag = count >= RATING_FLAG_THRESHOLD.minCount && roundedAvg < RATING_FLAG_THRESHOLD.maxAverage;
    await User.updateOne(
      { _id: rateeId },
      { ratingSummary: { average: roundedAvg, count }, isFlaggedForRating: shouldFlag }
    );

    return res.json({ deleted: true });
  }

  return res.status(400).json({ error: 'action must be "dismiss" or "delete"' });
};

export default authenticateAdminRole(['accounts'])(handler);
