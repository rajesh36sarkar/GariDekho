import { authenticate } from '@/middleware/auth';
import User from '@/models/User';
import cloudinary from '@/lib/cloudinary-server';
import { sendApiError } from '@/lib/apiError';

function extractPublicIdFromCloudinaryUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const uploadIdx = url.indexOf('/upload/');
  if (uploadIdx === -1) return null;
  const pathPart = url.slice(uploadIdx + '/upload/'.length);
  const versionStripped = pathPart.replace(/^v\d+\//, '');
  const withoutQuery = versionStripped.split('?')[0];
  const dot = withoutQuery.lastIndexOf('.');
  return dot > 0 ? withoutQuery.slice(0, dot) : withoutQuery;
}

const handler = async (req, res) => {
  if (req.method !== 'DELETE') return res.status(405).end();

  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const publicId = user.profilePicturePublicId || extractPublicIdFromCloudinaryUrl(user.profilePicture);
    if (publicId) {
      await cloudinary.uploader.destroy(publicId);
    }

    user.profilePicture = undefined;
    user.profilePicturePublicId = undefined;
    await user.save({ validateModifiedOnly: true });

    return res.status(200).json({ ok: true });
  } catch (error) {
    return sendApiError(res, error, 'user/profile-picture');
  }
};

export default authenticate(handler);
