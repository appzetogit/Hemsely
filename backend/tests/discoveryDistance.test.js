import User from '../models/User.js';
import { getDiscoveryFeed } from '../controllers/userController.js';

// [lng, lat]
const PLACES = {
  delhi: [77.209, 28.6139],
  leh: [77.5771, 34.1526], // far north
  kanyakumari: [77.5385, 8.0883], // far south
  kibithu: [96.98, 28.28], // far east (Arunachal)
  bhuj: [69.67, 23.25], // far west (Kutch)
  portBlair: [92.73, 11.62], // Andaman
  dubai: [55.27, 25.2], // abroad, but within 3500 km of Delhi
  london: [-0.1276, 51.5072], // abroad, far
};

const at = (coords) => ({ coordinates: { type: 'Point', coordinates: coords } });

// asyncHandler doesn't return its promise, so resolve on res.json / next(err)
const feed = (userId, distanceKm) =>
  new Promise((resolve, reject) => {
    const res = { status: () => ({ json: (b) => resolve(b.users.map((u) => u.firstName).sort()) }) };
    getDiscoveryFeed({ user: { id: String(userId) }, query: { distanceKm: String(distanceKm), limit: '50' } }, res, reject);
  });

test('"Whole country" (3500 km) reaches every corner of India; "World" adds the rest', async () => {
  const me = await User.create({ phoneNumber: '9100000000', firstName: 'me', isProfileComplete: true, location: at(PLACES.delhi) });
  let n = 1;
  for (const [name, coords] of Object.entries(PLACES)) {
    if (name !== 'delhi') await User.create({ phoneNumber: `91000000${10 + n++}`, firstName: name, isProfileComplete: true, location: at(coords) });
  }
  await User.create({ phoneNumber: '9100000099', firstName: 'noLocation', isProfileComplete: true });

  expect(await feed(me._id, 3500)).toEqual(['bhuj', 'dubai', 'kanyakumari', 'kibithu', 'leh', 'portBlair']);
  expect(await feed(me._id, 20040)).toEqual(
    ['bhuj', 'dubai', 'kanyakumari', 'kibithu', 'leh', 'london', 'noLocation', 'portBlair']
  );
});
