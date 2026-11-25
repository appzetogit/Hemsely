// Usage: node scripts/endBoost.js <firstName> <lastName>
// Ends a user's active 40-min boost timer. Refuses if the name matches 0 or >1 users.
import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/database.js';
import User from '../models/User.js';
import { escapeRegex } from '../utils/regexUtils.js';

const [firstName, lastName] = process.argv.slice(2);
if (!firstName || !lastName) {
  console.error('Usage: node scripts/endBoost.js <firstName> <lastName>');
  process.exit(1);
}

const run = async () => {
  await connectDB();
  const users = await User.find({
    firstName: new RegExp(`^${escapeRegex(firstName)}$`, 'i'),
    lastName: new RegExp(`^${escapeRegex(lastName)}$`, 'i'),
  }).select('firstName lastName phoneNumber isBoosted boostUntil');

  users.forEach((u) => console.log(`${u._id} ${u.firstName} ${u.lastName} ${u.phoneNumber} boostUntil=${u.boostUntil}`));
  if (users.length !== 1) {
    console.error(`Expected exactly 1 user, found ${users.length}. Nothing changed.`);
  } else {
    await User.updateOne({ _id: users[0]._id }, { $set: { isBoosted: false, boostUntil: null } });
    console.log('✅ Boost timer ended.');
  }
  await mongoose.connection.close();
  process.exit(0);
};

run().catch((err) => {
  console.error('Failed:', err);
  process.exit(1);
});
