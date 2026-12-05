// One-off: onboarding used to append the same gallery photos on every "Continue",
// so some users have dozens. Keep each user's first 5 (the original upload), drop the rest.
// Usage: node scripts/trimGalleryImages.js          (dry run, only reports)
//        node scripts/trimGalleryImages.js --apply  (writes)
import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/database.js';
import User from '../models/User.js';

const MAX_GALLERY_IMAGES = 5;
const filter = { [`galleryImages.${MAX_GALLERY_IMAGES}`]: { $exists: true } };

const run = async () => {
  await connectDB();

  const users = await User.find(filter).select('firstName phoneNumber galleryImages').lean();
  users.forEach((u) => console.log(`${u.phoneNumber} ${u.firstName || ''}: ${u.galleryImages.length} images`));
  console.log(`${users.length} user(s) have more than ${MAX_GALLERY_IMAGES} gallery images.`);

  if (process.argv.includes('--apply')) {
    const res = await User.updateMany(filter, [
      { $set: { galleryImages: { $slice: ['$galleryImages', MAX_GALLERY_IMAGES] } } },
    ]);
    console.log(`Trimmed ${res.modifiedCount} user(s).`);
  } else {
    console.log('Dry run. Re-run with --apply to trim.');
  }

  await mongoose.connection.close();
  process.exit(0);
};

run().catch((error) => {
  console.error('Failed to trim gallery images:', error);
  process.exit(1);
});
