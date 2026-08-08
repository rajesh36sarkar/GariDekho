import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import SavedSearch from '@/models/SavedSearch';
import { sendApiError } from '@/lib/apiError';

// DELETE /api/saved-searches/[id]        — remove it entirely
// PATCH  /api/saved-searches/[id]  { active: false }  — pause without deleting
const handler = async (req, res) => {
  await dbConnect();
  const { id } = req.query;

  try {
    const search = await SavedSearch.findById(id);
    if (!search) return res.status(404).json({ error: 'Saved search not found' });
    if (search.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Not your saved search' });
    }

    if (req.method === 'DELETE') {
      await search.deleteOne();
      return res.json({ deleted: true });
    }

    if (req.method === 'PATCH') {
      if (typeof req.body?.active === 'boolean') {
        search.active = req.body.active;
        await search.save();
      }
      return res.json({ search });
    }

    return res.status(405).end();
  } catch (err) {
    return sendApiError(res, err, 'saved-searches/[id]');
  }
};

export default authenticate(handler);
