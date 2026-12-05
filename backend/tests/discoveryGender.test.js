import User from '../models/User.js';
import { getDiscoveryFeed } from '../controllers/userController.js';

// asyncHandler doesn't return its promise, so resolve on res.json / next(err)
const feed = (userId, interestedIn) =>
  new Promise((resolve, reject) => {
    const res = { status: () => ({ json: (b) => resolve(b.users.map((u) => u.firstName).sort()) }) };
    const query = { distanceKm: '20040', limit: '50', ...(interestedIn && { interestedIn }) };
    getDiscoveryFeed({ user: { id: String(userId) } , query }, res, reject);
  });

test('"Both" filter shows men and women even if onboarding picked one gender', async () => {
  // Onboarding choice: women only
  const me = await User.create({ phoneNumber: '9200000000', firstName: 'me', gender: 'male', interestedIn: ['female'], isProfileComplete: true });
  await User.create({ phoneNumber: '9200000001', firstName: 'man', gender: 'male', interestedIn: ['both'], isProfileComplete: true });
  await User.create({ phoneNumber: '9200000002', firstName: 'woman', gender: 'female', interestedIn: ['male'], isProfileComplete: true });
  // Wants women only, so she must never see me (mutual preference still applies)
  await User.create({ phoneNumber: '9200000003', firstName: 'notIntoMen', gender: 'female', interestedIn: ['female'], isProfileComplete: true });
  // Never pressed "Activate" -> must not show up
  await User.create({ phoneNumber: '9200000004', firstName: 'halfDone', gender: 'female', interestedIn: ['both'], isProfileComplete: false });

  expect(await feed(me._id, 'both')).toEqual(['man', 'woman']);
  expect(await feed(me._id, 'male')).toEqual(['man']);
  expect(await feed(me._id, 'female')).toEqual(['woman']);
  expect(await feed(me._id)).toEqual(['woman']); // no filter sent -> onboarding choice
});
