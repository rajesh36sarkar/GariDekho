import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import RatingDisplay from '@/components/rating/RatingDisplay';

function ReviewRow({ review, isSeller, onReplied, onReported, t }) {
  const [replying, setReplying] = useState(false);
  const [replyText, setReplyText] = useState(review.sellerReply || '');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [reportState, setReportState] = useState(review.reportedByMe ? 'reported' : 'idle');

  const submitReply = async () => {
    const trimmed = replyText.trim();
    if (!trimmed) return;
    setSubmittingReply(true);
    try {
      const { data } = await api.post(`/ratings/${review._id}/reply`, { reply: trimmed });
      onReplied(review._id, data.sellerReply);
      setReplying(false);
    } catch (err) {
      alert(err.response?.data?.error || t('actionFailed'));
    } finally {
      setSubmittingReply(false);
    }
  };

  const submitReport = async () => {
    if (reportState !== 'idle') return;
    if (!confirm(t('confirmReportReview'))) return;
    setReportState('reporting');
    try {
      await api.post(`/ratings/${review._id}/report`, {});
      setReportState('reported');
      onReported(review._id);
    } catch (err) {
      alert(err.response?.data?.error || t('actionFailed'));
      setReportState('idle');
    }
  };

  return (
    <div className="border-t border-ink-100 pt-3 mt-3 first:border-t-0 first:pt-0 first:mt-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-amber-500 text-sm">{'★'.repeat(review.stars)}{'☆'.repeat(5 - review.stars)}</span>
          <span className="text-xs text-ink-400">{review.rater?.name || t('buyer')}</span>
        </div>
        {reportState === 'reported' ? (
          <span className="text-xs text-ink-300">{t('reported')}</span>
        ) : (
          <button
            onClick={submitReport}
            disabled={reportState === 'reporting'}
            className="text-xs text-ink-400 hover:text-red-600 transition"
          >
            {t('reportReview')}
          </button>
        )}
      </div>
      {review.comment && <p className="text-sm text-ink-700 mt-1">{review.comment}</p>}

      {review.sellerReply && !replying && (
        <div className="mt-2 ml-3 pl-3 border-l-2 border-brand-200">
          <p className="text-xs font-semibold text-brand-700">{t('sellerReply')}</p>
          <p className="text-sm text-ink-600">{review.sellerReply}</p>
        </div>
      )}

      {isSeller && !replying && (
        <button
          onClick={() => setReplying(true)}
          className="text-xs text-brand-700 font-medium mt-2 hover:underline"
        >
          {review.sellerReply ? t('editReply') : t('replyToReview')}
        </button>
      )}

      {isSeller && replying && (
        <div className="mt-2 flex gap-2">
          <input
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder={t('writeReplyPlaceholder')}
            maxLength={500}
            className="flex-1 border rounded-lg px-2.5 py-1.5 text-sm"
          />
          <button
            onClick={submitReply}
            disabled={submittingReply || !replyText.trim()}
            className="text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-50 px-3 rounded-lg"
          >
            {t('post')}
          </button>
          <button onClick={() => setReplying(false)} className="text-xs text-ink-400 px-1">
            {t('cancel')}
          </button>
        </div>
      )}
    </div>
  );
}

export default function RatingWidget({ sellerId, listingId, currentAverage, currentCount }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(true);

  const isSeller = user?._id === sellerId;

  const fetchReviews = useCallback(async () => {
    setLoadingReviews(true);
    try {
      const { data } = await api.get('/ratings', { params: { sellerId } });
      setReviews(data.ratings || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingReviews(false);
    }
  }, [sellerId]);

  useEffect(() => { fetchReviews(); }, [fetchReviews]);

  const submit = async () => {
    if (!stars) return;
    setSubmitting(true);
    try {
      await api.post('/ratings', { sellerId, listingId, stars, comment: comment.trim() });
      setSubmitted(true);
      fetchReviews(); // pick up the buyer's own new review in the list below
    } catch (err) {
      alert(err.response?.data?.error || 'Could not submit rating');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplied = (reviewId, sellerReply) => {
    setReviews((prev) => prev.map((r) => (r._id === reviewId ? { ...r, sellerReply } : r)));
  };
  const handleReported = (reviewId) => {
    setReviews((prev) => prev.map((r) => (r._id === reviewId ? { ...r, reportedByMe: true } : r)));
  };

  return (
    <div className="mt-4 border-t pt-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-600 flex items-center gap-1.5">
          {t('sellerRating')}: <RatingDisplay average={currentAverage} count={currentCount} />
        </p>
      </div>

      {!isSeller && (
        submitted ? (
          <p className="text-sm text-green-600 mt-2">{t('thanksForRating')}</p>
        ) : (
          <div className="mt-2 space-y-2">
            <div className="flex items-center gap-1">
              <span className="text-sm text-ink-500 mr-1">{t('rateThisSeller')}:</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  disabled={submitting}
                  onMouseEnter={() => setHover(n)}
                  onMouseLeave={() => setHover(0)}
                  onClick={() => setStars(n)}
                  className="text-2xl leading-none"
                  aria-label={`Rate ${n} stars`}
                >
                  {(hover || stars) >= n ? '★' : '☆'}
                </button>
              ))}
            </div>
            {stars > 0 && (
              <div className="flex gap-2">
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t('writeReviewPlaceholder')}
                  maxLength={500}
                  className="flex-1 border rounded-lg px-2.5 py-1.5 text-sm"
                />
                <button
                  onClick={submit}
                  disabled={submitting}
                  className="text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-50 px-3 rounded-lg"
                >
                  {submitting ? t('saving') : t('post')}
                </button>
              </div>
            )}
          </div>
        )
      )}

      {!loadingReviews && reviews.length > 0 && (
        <div className="mt-4">
          {reviews.filter((r) => r.comment).map((review) => (
            <ReviewRow key={review._id} review={review} isSeller={isSeller} onReplied={handleReplied} onReported={handleReported} t={t} />
          ))}
        </div>
      )}
    </div>
  );
}
