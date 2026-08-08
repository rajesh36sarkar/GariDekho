import { authenticate } from '@/middleware/auth';
import cloudinary from '@/lib/cloudinary-server';

const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  const timestamp = Math.round(new Date().getTime() / 1000);
  const params = { timestamp, folder: 'garidekho' };
  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET);
  res.json({
    timestamp,
    signature,
    api_key: process.env.CLOUDINARY_API_KEY,
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    folder: 'garidekho',
  });
};

export default authenticate(handler);