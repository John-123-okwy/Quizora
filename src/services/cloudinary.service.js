const CLOUD_NAME = 'qq5lld80';

const PROFILE_UPLOAD_PRESET = 'quizora_profile_photos';
const PROFILE_UPLOAD_FOLDER = 'profile_pictures';

const QUESTION_UPLOAD_PRESET = 'quizora_question_images';
const QUESTION_UPLOAD_FOLDER = 'question_images';

async function uploadToCloudinary(file, preset, folder) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', preset);
  formData.append('folder', folder);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error('Cloudinary upload failed');
  }

  const data = await response.json();
  return data.secure_url;
}

export async function uploadImageToCloudinary(file) {
  return uploadToCloudinary(file, PROFILE_UPLOAD_PRESET, PROFILE_UPLOAD_FOLDER);
}

export async function uploadQuestionImageToCloudinary(file) {
  return uploadToCloudinary(file, QUESTION_UPLOAD_PRESET, QUESTION_UPLOAD_FOLDER);
}