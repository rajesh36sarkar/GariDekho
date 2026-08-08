import api from './api';

export const getUploadSignature = async () => {
  const { data } = await api.get('/listings/sign-upload');
  return data;
};

export const uploadImageToCloudinary = async (file, signatureData) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('timestamp', signatureData.timestamp);
  formData.append('signature', signatureData.signature);
  formData.append('api_key', signatureData.api_key);
  formData.append('folder', signatureData.folder);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${signatureData.cloud_name}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );
  const data = await res.json();
  return { url: data.secure_url, publicId: data.public_id };
};