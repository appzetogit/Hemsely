import User from '../models/User.js';
import Plan from '../models/Plan.js';
import googlePlayService from '../services/googlePlayService.js';
import { verifyPurchase } from '../controllers/googlePlayController.js';

// No Google credentials in tests → service runs its dev mock (isMock: true).
// asyncHandler doesn't return its promise, so resolve on res.json / next(err).
const call = (userId, body) =>
  new Promise((resolve, reject) => {
    const res = { statusCode: 200, body: null };
    res.status = (c) => ((res.statusCode = c), res);
    res.json = (b) => ((res.body = b), resolve(res), res);
    verifyPurchase({ user: { id: String(userId) }, body }, res, reject);
  });

describe('Google Play verifyPurchase', () => {
  let user;
  beforeEach(async () => {
    user = await User.create({ phoneNumber: '9000000001' });
    await Plan.create({ name: '1 Month', price: 499, durationDays: 30, productId: 'hemsely_premium_monthly' });
  });

  it('grants premium and stacks a second pass on top of the first', async () => {
    const r1 = await call(user._id, { purchaseToken: 'tok-1', productId: 'hemsely_premium_monthly' });
    expect(r1.statusCode).toBe(200);
    const first = new Date(r1.body.user.premiumExpiry).getTime();
    expect(r1.body.user.isPremium).toBe(true);
    expect(first - Date.now()).toBeGreaterThan(29 * 86400000);

    const r2 = await call(user._id, { purchaseToken: 'tok-2', productId: 'hemsely_premium_monthly' });
    expect(new Date(r2.body.user.premiumExpiry).getTime() - first).toBeGreaterThanOrEqual(30 * 86400000 - 1000);
  });

  it('adds 5 boosts once; replaying the token does not double-credit', async () => {
    const r1 = await call(user._id, { purchaseToken: 'tok-b', productId: 'hemsely_boost_5' });
    expect(r1.body.user.boostCount).toBe(5);
    const r2 = await call(user._id, { purchaseToken: 'tok-b', productId: 'hemsely_boost_5' });
    expect(r2.body.alreadyProcessed).toBe(true);
    expect((await User.findById(user._id)).boostCount).toBe(5);
  });

  it('rejects a token already claimed by another user', async () => {
    const other = await User.create({ phoneNumber: '9000000002' });
    await call(user._id, { purchaseToken: 'tok-x', productId: 'hemsely_boost_1' });
    const r = await call(other._id, { purchaseToken: 'tok-x', productId: 'hemsely_boost_1' });
    expect(r.statusCode).toBe(409);
  });

  it('rejects unknown products and purchases made from another account', async () => {
    expect((await call(user._id, { purchaseToken: 't', productId: 'free_stuff' })).statusCode).toBe(400);

    const orig = googlePlayService.verifyProduct;
    googlePlayService.verifyProduct = async () => ({ purchaseState: 0, obfuscatedExternalAccountId: 'someone-else' });
    try {
      const r = await call(user._id, { purchaseToken: 'tok-y', productId: 'hemsely_boost_1' });
      expect(r.statusCode).toBe(403);
    } finally {
      googlePlayService.verifyProduct = orig;
    }
  });
});

import Transaction from '../models/Transaction.js';
import Entitlement from '../models/Entitlement.js';
import { verifySubscription, handlePubSubWebhook } from '../controllers/googlePlayController.js';
import { getSubscriptionUsers } from '../controllers/subscriptionController.js';

const run = (handler, req) =>
  new Promise((resolve, reject) => {
    const res = { statusCode: 200, body: null };
    res.status = (c) => ((res.statusCode = c), res);
    res.json = (b) => ((res.body = b), resolve(res), res);
    handler({ query: {}, ...req }, res, reject);
  });

// Google's real answer for an active 3-day intro-offer (trial) subscription bought from `userId`.
const trialSub = (userId) => async () => ({
  orderId: 'GPA.1111-2222-3333-44444',
  subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE',
  acknowledgementState: 1,
  autoRenewing: true,
  expiryTimeMillis: String(Date.now() + 3 * 86400000),
  obfuscatedExternalAccountId: String(userId),
  offerId: 'intro-3day',
  priceAmountMicros: 499e6,
});

describe('Google Play subscriptions → admin records', () => {
  let user;
  const sub = (body) => run(verifySubscription, { user: { id: String(user._id) }, body });
  beforeEach(async () => {
    user = await User.create({ phoneNumber: '9000000003' });
  });
  afterEach(() => {
    delete googlePlayService.verifySubscription; // back to the prototype (mock) method
  });

  it('records the trial once, shows it in admin, and re-sync is idempotent', async () => {
    googlePlayService.verifySubscription = trialSub(user._id);
    const r1 = await sub({ purchaseToken: 'sub-1', productId: 'hemsely_premium_sub' });
    expect(r1.statusCode).toBe(200);
    expect(r1.body.user.isPremium).toBe(true);
    const r2 = await sub({ purchaseToken: 'sub-1', productId: 'hemsely_premium_sub' }); // app restore on next launch
    expect(r2.body.alreadyProcessed).toBe(true);

    const txns = await Transaction.find({ purchaseToken: 'sub-1' });
    expect(txns).toHaveLength(1);
    expect(txns[0].planName).toMatch(/Trial/);
    expect((await User.findById(user._id)).boostCount).toBe(1);

    const admin = await run(getSubscriptionUsers, {});
    expect(admin.body.subscriptionUsers).toHaveLength(1);
    expect(admin.body.subscriptionUsers[0].isTrial).toBe(true);
  });

  it('a Google error leaves a visible failed row with the reason; a later success clears it', async () => {
    googlePlayService.verifySubscription = async () => {
      throw new Error('Google Play Subscription Verification Failed: The current user has insufficient permissions');
    };
    const r1 = await sub({ purchaseToken: 'sub-2', productId: 'hemsely_premium_sub' });
    expect(r1.statusCode).toBe(400);
    await sub({ purchaseToken: 'sub-2', productId: 'hemsely_premium_sub' }); // retry must not add a 2nd row
    const failed = await Transaction.find({ purchaseToken: 'sub-2', status: 'failed' });
    expect(failed).toHaveLength(1);
    expect(failed[0].failureReason).toMatch(/insufficient permissions/);

    googlePlayService.verifySubscription = trialSub(user._id);
    expect((await sub({ purchaseToken: 'sub-2', productId: 'hemsely_premium_sub' })).statusCode).toBe(200);
    expect(await Transaction.countDocuments({ purchaseToken: 'sub-2', status: 'failed' })).toBe(0);
    expect(await Transaction.countDocuments({ purchaseToken: 'sub-2', status: 'success' })).toBe(1);
  });

  it('self-heals an Entitlement that was saved without its Transaction', async () => {
    await Entitlement.create({ user: user._id, packageName: 'com.hemsely.users', productId: 'hemsely_premium_sub', purchaseToken: 'sub-3' });
    googlePlayService.verifySubscription = trialSub(user._id);
    await sub({ purchaseToken: 'sub-3', productId: 'hemsely_premium_sub' });
    expect(await Transaction.countDocuments({ purchaseToken: 'sub-3', status: 'success' })).toBe(1);
  });

  it('RTDN SUBSCRIPTION_PURCHASED grants a purchase the app never verified', async () => {
    process.env.GOOGLE_PLAY_WEBHOOK_TOKEN = 'hook';
    googlePlayService.verifySubscription = trialSub(user._id);
    const data = Buffer.from(JSON.stringify({
      packageName: 'com.hemsely.users',
      subscriptionNotification: { notificationType: 4, purchaseToken: 'sub-4', subscriptionId: 'hemsely_premium_sub' },
    })).toString('base64');
    const r = await run(handlePubSubWebhook, { query: { token: 'hook' }, body: { message: { data } } });
    expect(r.statusCode).toBe(200);
    expect((await User.findById(user._id)).isPremium).toBe(true);
    expect(await Transaction.countDocuments({ purchaseToken: 'sub-4', status: 'success' })).toBe(1);
  });

  it('rejects a subscription bought from another account and records why', async () => {
    googlePlayService.verifySubscription = trialSub('someone-else');
    expect((await sub({ purchaseToken: 'sub-5', productId: 'hemsely_premium_sub' })).statusCode).toBe(403);
    expect((await User.findById(user._id)).isPremium).toBeFalsy();
    expect(await Transaction.countDocuments({ purchaseToken: 'sub-5', status: 'failed' })).toBe(1);
  });
});
