import { authenticate } from '@/middleware/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import dbConnect from '@/lib/mongodb';
import Rating from '@/models/Rating';
import { sendApiError } from '@/lib/apiError';

// POST /api/ratings/[id]/report  { reason?: string }
// Anyone signed in can report a review as fake/abusive — most often the
// rated seller themselves, but not restricted to them (e.g. another buyer
// who recognizes an obviously fake review). De-duped per (rating,
// reporter): reporting the same review twice doesn't inflate its report
// count, matching the spirit of Rating's own one-per-(rater,ratee) rule.
const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  await dbConnect();
  const { id } = req.query;

  try {
    const rating = await Rating.findById(id);
    if (!rating) return res.status(404).json({ error: 'Review not found' });

    const alreadyReported = rating.reports.some((r) => r.reporter.toString() === req.user._id.toString());
    if (alreadyReported) {
      return res.json({ reported: true, reportCount: rating.reports.length });
    }

    const { allowed } = await checkRateLimit(`rating-report:${req.user._id}`, 20, 3600);
    if (!allowed) return res.status(429).json({ error: 'Too many reports submitted — please slow down.' });

    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';
    rating.reports.push({ reporter: req.user._id, reason });
    // A fresh report on a previously-dismissed review re-surfaces it in
    // the admin queue — a dismissal was a judgment on the reports that
    // existed at the time, not a permanent "never look at this again".
    rating.reportDismissed = false;
    await rating.save();

    res.status(201).json({ reported: true, reportCount: rating.reports.length });
  } catch (err) {
    return sendApiError(res, err, 'ratings/report');
  }
};

export default authenticate(handler);
