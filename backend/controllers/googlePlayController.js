import User from '../models/User.js';
import Plan from '../models/Plan.js';
import Entitlement from '../models/Entitlement.js';
import Transaction from '../models/Transaction.js';
import Notification from '../models/Notification.js';
import googlePlayService from '../services/googlePlayService.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { releaseFromQueue } from '../utils/queueService.js';
import { getOrCreateConfig } from './appConfigController.js';
import { emitPremiumUpdate } from '../socket/index.js';

// Default Product IDs configured in Google Play Console
export const GOOGLE_PLAY_CONFIG = {
  PREMIUM_SUBSCRIPTION_ID: process.env.GOOGLE_PLAY_PREMIUM_SUB_ID || 'hemsely_premium_monthly',
  BOOST_1_PRODUCT_ID: process.env.GOOGLE_PLAY_BOOST_1_ID || 'hemsely_boost_1',
  BOOST_5_PRODUCT_ID: process.env.GOOGLE_PLAY_BOOST_5_ID || 'hemsely_boost_5',
  PACKAGE_NAME: process.env.GOOGLE_PLAY_PACKAGE_NAME || 'com.hemsely.users',
};

// Monthly autopay price of the subscription base plan (mirror of Play Console) — used for renewal revenue records.
const SUBSCRIPTION_RENEWAL_PRICE = 499;

const BOOST_PRODUCTS = {
  [GOOGLE_PLAY_CONFIG.BOOST_1_PRODUCT_ID]: 1,
  [GOOGLE_PLAY_CONFIG.BOOST_5_PRODUCT_ID]: 5,
};

// RTDN Subscription Notification Types Mapping
const RTDN_NOTIFICATION_TYPES = {
  1: 'SUBSCRIPTION_RECOVERED',
  2: 'SUBSCRIPTION_RENEWED',
  3: 'SUBSCRIPTION_CANCELED',
  4: 'SUBSCRIPTION_PURCHASED',
  5: 'SUBSCRIPTION_ON_HOLD',
  6: 'SUBSCRIPTION_IN_GRACE_PERIOD',
  7: 'SUBSCRIPTION_RESTARTED',
  8: 'SUBSCRIPTION_PRICE_CHANGE_CONFIRMED',
  9: 'SUBSCRIPTION_DEFERRED',
  10: 'SUBSCRIPTION_PAUSED',
  11: 'SUBSCRIPTION_PAUSE_SCHEDULE_CHANGED',
  12: 'SUBSCRIPTION_REVOKED',
  13: 'SUBSCRIPTION_EXPIRED',
};

/**
 * @desc Get available Google Play products metadata and configuration
 * @route GET /api/google-play/products
 * @access Public / Authenticated
 */
export const getConfiguredProducts = asyncHandler(async (req, res) => {
  const activePlans = await Plan.find({ isActive: true }).sort({ durationDays: 1, price: 1 });
  
  // Default to monthly if found, or first plan
  const defaultSubPlan = activePlans.find((p) => p.durationDays === 30 || p.slug === 'monthly') || activePlans[0];

  const formattedSubscriptions = activePlans.map((p) => ({
    productId: p.productId || (p.durationDays === 7 ? 'hemsely_premium_weekly' : p.durationDays === 90 ? 'hemsely_premium_3months' : GOOGLE_PLAY_CONFIG.PREMIUM_SUBSCRIPTION_ID),
    slug: p.slug || (p.durationDays === 7 ? 'weekly' : p.durationDays === 90 ? '3months' : 'monthly'),
    type: 'subs',
    name: p.name,
    description: p.description || 'Full access to all premium dating features',
    price: p.price,
    defaultPrice: p.price,
    currency: p.currency || 'INR',
    durationDays: p.durationDays,
    badge: p.badge || (p.durationDays === 30 ? 'POPULAR' : p.durationDays === 90 ? 'BEST VALUE' : `${p.durationDays} DAYS`),
    features: p.features,
  }));

  res.status(200).json({
    success: true,
    packageName: googlePlayService.getPackageName(),
    products: {
      subscriptions: formattedSubscriptions,
      subscription: {
        productId: defaultSubPlan?.productId || GOOGLE_PLAY_CONFIG.PREMIUM_SUBSCRIPTION_ID,
        type: 'subs',
        name: defaultSubPlan?.name || 'Premium',
        description: defaultSubPlan?.description || 'Full access to all premium dating features',
        defaultPrice: defaultSubPlan?.price || 499,
        currency: defaultSubPlan?.currency || 'INR',
        durationDays: defaultSubPlan?.durationDays || 30,
        badge: defaultSubPlan?.badge || 'POPULAR',
      },
      consumables: [
        {
          productId: GOOGLE_PLAY_CONFIG.BOOST_1_PRODUCT_ID,
          type: 'inapp',
          boostCount: 1,
          name: '1 Profile Boost',
          defaultPrice: 199,
          currency: 'INR',
        },
        {
          productId: GOOGLE_PLAY_CONFIG.BOOST_5_PRODUCT_ID,
          type: 'inapp',
          boostCount: 5,
          name: '5 Profile Boosts',
          defaultPrice: 399,
          currency: 'INR',
        },
      ],
    },
  });
});

const VALID_SUB_STATES = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'];

// CANCELED = auto-renew off but still paid up until expiry. Always trust Google's expiry
// (license-tester periods are only minutes long).
const isActiveSubscription = (v) =>
  VALID_SUB_STATES.includes(v.subscriptionState || 'SUBSCRIPTION_STATE_ACTIVE') &&
  parseInt(v.expiryTimeMillis, 10) > Date.now();

const buyerFields = (user, userId) => ({
  userName: [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Hemsely User',
  userEmail: user?.email || `${user?.phoneNumber || userId}@hemsely.com`,
  userPhone: user?.phoneNumber || '',
});

// The app sets obfuscatedAccountId = our userId when it opens the Play sheet, so Google's own
// purchase data tells us who bought — used by the webhook for purchases the app never got verified.
const findPurchaser = async (verification) => {
  const id = verification?.obfuscatedExternalAccountId;
  return /^[a-f\d]{24}$/i.test(id || '') ? User.findById(id) : null;
};

/**
 * Leaves one visible 'failed' row per purchaseToken in admin → Transactions with the reason
 * (Google API/permission error, pending UPI mandate, wrong account...). Deleted as soon as that
 * token is granted. Never throws, so it can't mask the original error.
 */
const recordFailedPurchase = async (userId, purchaseToken, productId, reason) => {
  try {
    const user = await User.findById(userId).select('firstName lastName email phoneNumber').lean();
    const boosts = BOOST_PRODUCTS[productId];
    await Transaction.updateOne(
      { purchaseToken, status: 'failed' },
      {
        $set: { failureReason: String(reason || 'Unknown error').slice(0, 500) },
        $setOnInsert: {
          transactionId: `GP_FAIL_${Date.now()}_${String(userId).slice(-6)}`,
          user: userId,
          ...buyerFields(user, userId),
          planName: boosts ? `${boosts} Profile Boost (not granted)` : `Premium - ${productId} (not granted)`,
          amount: 0,
          gateway: 'google_play',
          gatewayPaymentId: purchaseToken.slice(0, 32),
          packageName: googlePlayService.getPackageName(),
          productId,
        },
      },
      { upsert: true }
    );
  } catch (err) {
    console.error('❌ [Google Play] Could not record failed purchase:', err.message);
  }
};

/**
 * Grants or re-syncs a Google-verified, active Play subscription. Idempotent per purchaseToken:
 * the app (purchase + restore on every launch) and the RTDN webhook may all call it for the same
 * token. Self-healing: if an earlier call saved the Entitlement but died before the Transaction,
 * the missing Transaction (what admin → Subscription Users reads) is created on the next call.
 */
const applySubscription = async ({ user, productId, packageName, purchaseToken, verification }) => {
  const userId = user._id;
  const pkg = googlePlayService.getPackageName(packageName);
  const expiryDate = new Date(parseInt(verification.expiryTimeMillis, 10));
  const syncState = {
    subscriptionState: verification.subscriptionState || 'SUBSCRIPTION_STATE_ACTIVE',
    expiryTime: expiryDate,
    autoRenewing: verification.autoRenewing ?? true,
  };

  // Unacknowledged subscriptions are auto-refunded by Google after 3 days.
  if (verification.acknowledgementState !== 1) {
    try {
      await googlePlayService.acknowledgeSubscription(pkg, productId, purchaseToken, String(userId));
    } catch (ackErr) {
      console.warn('⚠️ Subscription acknowledgment notice:', ackErr.message);
    }
  }

  let entitlement = await Entitlement.findOne({ purchaseToken });
  const firstGrant = !entitlement;
  if (entitlement) {
    Object.assign(entitlement, syncState);
    await entitlement.save();
  } else {
    try {
      entitlement = await Entitlement.create({
        user: userId,
        platform: 'google_play',
        packageName: pkg,
        productId,
        purchaseToken,
        orderId: verification.orderId || `GPA.${Date.now()}`,
        productType: 'subscription',
        purchaseState: 'PURCHASED',
        acknowledgementState: 'ACKNOWLEDGED',
        ...syncState,
        purchaseTime: verification.purchaseTimeMillis ? new Date(parseInt(verification.purchaseTimeMillis, 10)) : new Date(),
        environment: verification.isTest ? 'test' : 'production',
        rawVerificationData: verification.raw || verification,
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      return applySubscription({ user, productId, packageName, purchaseToken, verification }); // lost a race: just sync
    }
  }

  // An active intro offer = the trial (price + length set per country in Play Console).
  const isTrial = Boolean(verification.offerId);
  const trialDays = Math.max(1, Math.round((expiryDate.getTime() - Date.now()) / 86400000));

  let transaction = await Transaction.findOne({ purchaseToken, status: 'success' }).sort({ createdAt: 1 });
  if (!transaction) {
    const plan = await Plan.findOne({ productId }) ||
      await Plan.findOne({ isSystemPlan: true, durationDays: productId.includes('week') ? 7 : productId.includes('3month') ? 90 : 30 });
    const planDurationDays = plan?.durationDays || 30;
    const planName = isTrial
      ? `Premium Trial (${trialDays} Days)`
      : plan?.name ? `Premium (${plan.name})` : 'Premium (1 Month)';
    const paid = await googlePlayService.getOrderTotal(pkg, verification.orderId);
    try {
      transaction = await Transaction.create({
        // orderId is unique per Google order → a concurrent duplicate hits the unique index.
        transactionId: `GP_SUB_${verification.orderId || purchaseToken.slice(-20)}`,
        subscriptionId: `SUB_${productId.toUpperCase()}_${String(userId).slice(-6)}`,
        user: userId,
        ...buyerFields(user, userId),
        plan: plan?._id,
        planName,
        durationDays: isTrial ? trialDays : planDurationDays,
        amount: paid?.amount ?? (isTrial ? 9 : verification.priceAmountMicros ? verification.priceAmountMicros / 1e6 : plan?.price ?? 499),
        currency: paid?.currency || verification.priceCurrencyCode || 'INR',
        status: 'success',
        gateway: 'google_play',
        gatewayOrderId: verification.orderId,
        gatewayPaymentId: purchaseToken.slice(0, 32),
        purchaseToken,
        packageName: pkg,
        productId,
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      transaction = await Transaction.findOne({ purchaseToken, status: 'success' });
    }
  }

  // Never shorten a longer premium the user already has (e.g. a prepaid pass).
  const currentExpiry = user.premiumExpiry ? new Date(user.premiumExpiry).getTime() : 0;
  const update = { isPremium: true, premiumExpiry: new Date(Math.max(expiryDate.getTime(), currentExpiry)) };
  if (firstGrant) update.$inc = { boostCount: 1 }; // 1 free boost with a new subscription
  const updatedUser = await User.findByIdAndUpdate(userId, update, { new: true });

  await Transaction.deleteMany({ purchaseToken, status: 'failed' });

  if (firstGrant) {
    await releaseFromQueue(userId);
    try {
      await Notification.create({
        user: userId,
        type: 'system',
        title: isTrial ? 'Premium Trial Started! 🎉' : 'Premium Subscription Activated! 🎉',
        message: isTrial
          ? `Your ${trialDays}-day Premium trial is active until ${expiryDate.toLocaleDateString()}. Your plan renews automatically after that.`
          : `Your Google Play Premium subscription is active until ${expiryDate.toLocaleDateString()}. Enjoy all VIP features!`,
      });
    } catch (_) {}
  }
  emitPremiumUpdate(updatedUser); // opens the paywall live when the grant came from the webhook

  return { user: updatedUser, entitlement, transaction, firstGrant };
};

/**
 * Consumes a Google-verified one-time product (Premium pass or Boost pack) and grants it once.
 * Premium passes are prepaid: each purchase extends premiumExpiry.
 * Returns { ok, user, alreadyProcessed, planName } or { ok: false, message, reason }.
 */
const applyProduct = async ({ user, productId, packageName, purchaseToken, verification }) => {
  const userId = String(user._id);
  const pkg = googlePlayService.getPackageName(packageName);
  const boostCount = BOOST_PRODUCTS[productId];
  const plan = boostCount ? null : await Plan.findOne({ productId });
  if (!boostCount && !plan) return { ok: false, message: `Unknown product: ${productId}` };

  const alreadyGranted = async () => ({ ok: true, alreadyProcessed: true, user: await User.findById(userId) });

  // Consume on Google (makes it re-purchasable and stops the 3-day auto-refund). Don't grant if this fails.
  if (verification.consumptionState !== 1) {
    const consumed = await googlePlayService.consumeProduct(pkg, productId, purchaseToken);
    if (!consumed.success) {
      if (await Entitlement.exists({ purchaseToken })) return alreadyGranted(); // app + webhook raced
      return { ok: false, message: 'Could not finalize purchase with Google Play. Please retry.', reason: `Consume failed: ${consumed.error}` };
    }
  }

  // Atomic claim — unique purchaseToken index guarantees only one request grants.
  try {
    await Entitlement.create({
      user: userId,
      platform: 'google_play',
      packageName: pkg,
      productId,
      purchaseToken,
      orderId: verification.orderId,
      productType: 'inapp_consumable',
      purchaseState: 'PURCHASED',
      acknowledgementState: 'ACKNOWLEDGED',
      consumptionState: 'CONSUMED',
      purchaseTime: verification.purchaseTimeMillis ? new Date(Number(verification.purchaseTimeMillis)) : new Date(),
      environment: verification.isTest || verification.purchaseType === 0 ? 'test' : 'production',
      rawVerificationData: verification.raw || verification,
    });
  } catch (err) {
    if (err.code === 11000) return alreadyGranted();
    throw err;
  }

  let update;
  let planName;
  let amount;
  if (plan) {
    const fresh = await User.findById(userId).select('premiumExpiry').lean();
    const current = fresh?.premiumExpiry ? new Date(fresh.premiumExpiry).getTime() : 0;
    const premiumExpiry = new Date(Math.max(Date.now(), current) + plan.durationDays * 86400000);
    update = { isPremium: true, premiumExpiry, $inc: { boostCount: 1 } };
    planName = `Premium (${plan.name})`;
    amount = plan.price;
  } else {
    const config = await getOrCreateConfig();
    update = { $inc: { boostCount } };
    planName = `${boostCount} Profile Boost${boostCount > 1 ? 's' : ''}`;
    amount = (boostCount === 5 ? config.boostPrice5 : config.boostPrice1) ?? 0;
  }

  const updatedUser = await User.findByIdAndUpdate(userId, update, { new: true, runValidators: true });
  if (plan) await releaseFromQueue(userId);

  // Record what the buyer actually paid in their country (e.g. $4.99), not the INR admin price.
  const local = await googlePlayService.getOrderTotal(pkg, verification.orderId);

  await Transaction.create({
    transactionId: `GP_${plan ? 'SUB' : 'BST'}_${Date.now()}`,
    subscriptionId: `${productId.toUpperCase()}_${userId.slice(-6)}`,
    user: userId,
    ...buyerFields(user, userId),
    plan: plan?._id,
    planName,
    durationDays: plan?.durationDays,
    amount: local?.amount ?? amount,
    currency: local?.currency || 'INR',
    status: 'success',
    gateway: 'google_play',
    gatewayOrderId: verification.orderId,
    gatewayPaymentId: purchaseToken.slice(0, 32),
    purchaseToken,
    packageName: pkg,
    productId,
  });
  await Transaction.deleteMany({ purchaseToken, status: 'failed' });

  try {
    await Notification.create({
      user: userId,
      type: 'system',
      title: plan ? 'Premium Activated! 🎉' : 'Boost Package Purchased! 🚀',
      message: plan
        ? `Your Premium is active until ${updatedUser.premiumExpiry.toLocaleDateString()}. Enjoy all VIP features!`
        : `${boostCount} Profile Boost(s) added to your account.`,
    });
  } catch (_) {}
  emitPremiumUpdate(updatedUser);

  return { ok: true, user: updatedUser, planName };
};

/**
 * @desc Verify Google Play Subscription and Grant Premium Access
 * @route POST /api/google-play/verify-subscription
 * @access Private/User
 */
export const verifySubscription = asyncHandler(async (req, res) => {
  const userId = String(req.user?._id || req.user?.id);
  const {
    purchaseToken,
    productId = GOOGLE_PLAY_CONFIG.PREMIUM_SUBSCRIPTION_ID,
    packageName = GOOGLE_PLAY_CONFIG.PACKAGE_NAME,
  } = req.body;

  if (!purchaseToken) {
    return res.status(400).json({ success: false, message: 'purchaseToken is required for Google Play verification' });
  }

  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  // Anti-replay: a purchase token belongs to exactly one account
  const claimed = await Entitlement.findOne({ purchaseToken }).select('user').lean();
  if (claimed && String(claimed.user) !== userId) {
    return res.status(409).json({
      success: false,
      message: 'This Google Play purchase token has already been claimed by another account.',
    });
  }

  const fail = async (status, message, extra = {}) => {
    console.error(`❌ [Google Play] Subscription not granted for user ${userId}: ${message}`);
    await recordFailedPurchase(userId, purchaseToken, productId, message);
    return res.status(status).json({ success: false, message, ...extra });
  };

  let verification;
  try {
    verification = await googlePlayService.verifySubscription(packageName, productId, purchaseToken);
  } catch (apiErr) {
    return fail(400, apiErr.message || 'Failed to verify subscription with Google Play');
  }

  // Purchase must have been made from this account (app sets obfuscatedAccountId = userId)
  if (!verification.isMock && verification.obfuscatedExternalAccountId !== userId) {
    return fail(403, 'Subscription does not belong to this account.');
  }

  if (!isActiveSubscription(verification)) {
    const subscriptionState = verification.subscriptionState || 'UNKNOWN';
    const pending = subscriptionState === 'SUBSCRIPTION_STATE_PENDING';
    return fail(
      400,
      pending
        ? 'Payment is pending at Google Play. Premium activates automatically once it completes.'
        : `The Google Play subscription is not active (${subscriptionState}).`,
      { pending, subscriptionState }
    );
  }

  const { user: updatedUser, entitlement, transaction, firstGrant } = await applySubscription({
    user,
    productId,
    packageName,
    purchaseToken,
    verification,
  });

  res.status(200).json({
    success: true,
    alreadyProcessed: !firstGrant,
    message: firstGrant ? 'Google Play subscription verified and Premium activated successfully!' : 'Subscription synced',
    user: updatedUser,
    entitlement,
    transaction,
  });
});

/**
 * @desc Verify a Google Play one-time purchase (Premium pass or Boost pack) and grant it.
 * @route POST /api/google-play/verify-purchase
 * @access Private/User
 */
export const verifyPurchase = asyncHandler(async (req, res) => {
  const userId = String(req.user?._id || req.user?.id);
  const { purchaseToken, productId } = req.body;
  const packageName = googlePlayService.getPackageName();

  if (!purchaseToken || !productId) {
    return res.status(400).json({ success: false, message: 'Both purchaseToken and productId are required' });
  }
  if (!BOOST_PRODUCTS[productId] && !(await Plan.exists({ productId }))) {
    return res.status(400).json({ success: false, message: `Unknown product: ${productId}` });
  }

  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  // Already granted? Return idempotently so the app can finish the transaction.
  const existing = await Entitlement.findOne({ purchaseToken }).select('user').lean();
  if (existing) {
    if (String(existing.user) !== userId) {
      return res.status(409).json({ success: false, message: 'This purchase belongs to another account.' });
    }
    return res.status(200).json({ success: true, alreadyProcessed: true, message: 'Purchase already applied', user });
  }

  const fail = async (status, message, extra = {}, reason = message) => {
    console.error(`❌ [Google Play] Purchase ${productId} not granted for user ${userId}: ${reason}`);
    await recordFailedPurchase(userId, purchaseToken, productId, reason);
    return res.status(status).json({ success: false, message, ...extra });
  };

  let verification;
  try {
    verification = await googlePlayService.verifyProduct(packageName, productId, purchaseToken);
  } catch (apiErr) {
    return fail(400, apiErr.message || 'Failed to verify purchase with Google Play');
  }

  if (verification.purchaseState !== 0) {
    const pending = verification.purchaseState === 2;
    return fail(400, pending ? 'Payment is still pending.' : 'Purchase was canceled.', { pending });
  }

  // Purchase must have been made from this account (app sets obfuscatedAccountIdAndroid = userId)
  if (!verification.isMock && verification.obfuscatedExternalAccountId !== userId) {
    return fail(403, 'Purchase does not belong to this account.');
  }

  const result = await applyProduct({ user, productId, packageName, purchaseToken, verification });
  if (!result.ok) return fail(502, result.message, {}, result.reason || result.message);

  res.status(200).json({
    success: true,
    alreadyProcessed: Boolean(result.alreadyProcessed),
    message: result.alreadyProcessed ? 'Purchase already applied' : `${result.planName} activated!`,
    user: result.user,
  });
});

/**
 * @desc Get User Entitlements (Active Subscriptions and Boost balance)
 * @route GET /api/google-play/entitlement
 * @access Private/User
 */
export const getEntitlements = asyncHandler(async (req, res) => {
  const userId = req.user?._id || req.user?.id;

  const user = await User.findById(userId).select('isPremium premiumExpiry boostCount');
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  const now = new Date();
  const isPremiumActive = Boolean(user.isPremium && user.premiumExpiry && user.premiumExpiry > now);

  const activeEntitlements = await Entitlement.find({
    user: userId,
    subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE',
    expiryTime: { $gt: now },
  }).sort({ expiryTime: -1 });

  // Auto-renewing Play subscription still paid up (ACTIVE, or CANCELED = renewal off but valid till expiry)
  const subscription = await Entitlement.findOne({
    user: userId,
    productType: 'subscription',
    subscriptionState: { $in: ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'] },
    expiryTime: { $gt: now },
  })
    .sort({ expiryTime: -1 })
    .select('productId expiryTime autoRenewing subscriptionState');

  const lastPurchase = await Transaction.findOne({ user: userId, status: 'success', planName: /premium/i })
    .sort({ createdAt: -1 })
    .select('planName createdAt');

  res.status(200).json({
    success: true,
    isPremium: isPremiumActive,
    premiumExpiry: user.premiumExpiry,
    boostCount: user.boostCount || 0,
    activeEntitlements,
    planName: lastPurchase?.planName || null,
    subscription: subscription
      ? {
          productId: subscription.productId,
          expiryTime: subscription.expiryTime,
          autoRenewing: subscription.autoRenewing && subscription.subscriptionState !== 'SUBSCRIPTION_STATE_CANCELED',
        }
      : null,
  });
});

/**
 * @desc Cancel the user's auto-renewing Google Play subscription (Premium stays until expiry)
 * @route POST /api/google-play/cancel-subscription
 * @access Private/User
 */
export const cancelSubscription = asyncHandler(async (req, res) => {
  const userId = req.user?._id || req.user?.id;

  const entitlement = await Entitlement.findOne({
    user: userId,
    productType: 'subscription',
    subscriptionState: { $in: ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'] },
    autoRenewing: true,
    expiryTime: { $gt: new Date() },
  }).sort({ expiryTime: -1 });

  if (!entitlement) {
    return res.status(404).json({ success: false, message: 'No auto-renewing subscription to cancel.' });
  }

  try {
    await googlePlayService.cancelSubscription(entitlement.packageName, entitlement.productId, entitlement.purchaseToken);
  } catch (err) {
    console.error('❌ [Google Play] cancelSubscription failed:', err.message);
    return res.status(502).json({ success: false, message: 'Could not cancel with Google Play. Please try again.' });
  }

  // RTDN type 3 will also arrive; setting it here keeps the app accurate immediately.
  entitlement.autoRenewing = false;
  entitlement.subscriptionState = 'SUBSCRIPTION_STATE_CANCELED';
  await entitlement.save();

  try {
    await Notification.create({
      user: userId,
      type: 'system',
      title: 'Subscription Cancelled',
      message: `Auto-renewal is off. Your Premium stays active until ${entitlement.expiryTime.toLocaleDateString()}.`,
    });
  } catch (_) {}

  res.status(200).json({
    success: true,
    message: 'Subscription cancelled. Premium remains active until the end of the current period.',
    expiryTime: entitlement.expiryTime,
  });
});

/**
 * @desc Handle Google Cloud Pub/Sub Real-Time Developer Notifications (RTDN)
 * @route POST /api/google-play/webhook
 * @access Public (Protected by Pub/Sub Auth / Secret Token)
 */
export const handlePubSubWebhook = asyncHandler(async (req, res) => {
  // Pub/Sub push URL must be .../webhook?token=<GOOGLE_PLAY_WEBHOOK_TOKEN>; otherwise anyone could forge revoke/expire events.
  const webhookToken = process.env.GOOGLE_PLAY_WEBHOOK_TOKEN;
  if (!webhookToken || req.query.token !== webhookToken) {
    if (!webhookToken) console.error('❌ [Google Play RTDN] GOOGLE_PLAY_WEBHOOK_TOKEN is not set — rejecting notification');
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const notification = googlePlayService.parsePubSubNotification(req.body);

  if (!notification) {
    return res.status(400).json({ success: false, message: 'Invalid Pub/Sub notification payload' });
  }

  console.log('📬 [Google Play RTDN] Received notification:', JSON.stringify(notification, null, 2));

  // Handle Subscription Notification
  if (notification.subscriptionNotification) {
    const { notificationType, purchaseToken, subscriptionId } = notification.subscriptionNotification;
    const typeLabel = RTDN_NOTIFICATION_TYPES[notificationType] || `UNKNOWN_TYPE_${notificationType}`;

    console.log(`🔄 [Google Play RTDN] Processing Subscription event: ${typeLabel} for product: ${subscriptionId}`);

    const entitlement = await Entitlement.findOne({ purchaseToken });

    // 1: RECOVERED, 2: RENEWED, 4: PURCHASED, 7: RESTARTED — re-read the truth from Google and grant.
    // Also covers purchases the app never got verified (no local Entitlement yet): the buyer is
    // identified from Google's obfuscatedExternalAccountId, so nobody waits for an app relaunch.
    if ([1, 2, 4, 7].includes(notificationType)) {
      try {
        const verification = await googlePlayService.verifySubscription(notification.packageName, subscriptionId, purchaseToken);
        const user = entitlement ? await User.findById(entitlement.user) : await findPurchaser(verification);

        if (!user) {
          console.warn(`⚠️ [Google Play RTDN] ${typeLabel}: no matching user for purchaseToken ${purchaseToken}`);
        } else if (!isActiveSubscription(verification)) {
          console.warn(`⚠️ [Google Play RTDN] ${typeLabel}: subscription not active (${verification.subscriptionState}) for user ${user._id}`);
        } else {
          const { user: renewedUser } = await applySubscription({
            user,
            productId: subscriptionId,
            packageName: notification.packageName,
            purchaseToken,
            verification,
          });

          // Each autopay charge gets one revenue record (Pub/Sub may redeliver — dedupe on orderId).
          if (notificationType === 2 && verification.orderId &&
              !(await Transaction.exists({ gatewayOrderId: verification.orderId }))) {
            const paid = await googlePlayService.getOrderTotal(notification.packageName, verification.orderId);
            await Transaction.create({
              transactionId: `GP_RENEW_${verification.orderId}`,
              subscriptionId: `SUB_${String(subscriptionId).toUpperCase()}_${String(user._id).slice(-6)}`,
              user: user._id,
              ...buyerFields(renewedUser, user._id),
              planName: 'Premium (1 Month, Autopay)',
              durationDays: 30,
              amount: paid?.amount ?? (verification.priceAmountMicros ? verification.priceAmountMicros / 1e6 : SUBSCRIPTION_RENEWAL_PRICE),
              currency: paid?.currency || verification.priceCurrencyCode || 'INR',
              status: 'success',
              gateway: 'google_play',
              gatewayOrderId: verification.orderId,
              gatewayPaymentId: purchaseToken.slice(0, 32),
              purchaseToken,
              packageName: notification.packageName,
              productId: subscriptionId,
            });
          }

          console.log(`✅ [Google Play RTDN] ${typeLabel}: premium active for user ${user._id} until ${renewedUser.premiumExpiry?.toISOString()}`);
        }
      } catch (renewErr) {
        console.error(`❌ [Google Play RTDN] Failed to process ${typeLabel}:`, renewErr.message);
      }
    } else if (!entitlement) {
      console.warn(`⚠️ [Google Play RTDN] No local Entitlement record found for purchaseToken: ${purchaseToken}`);
    } else {
      const userId = entitlement.user;

      switch (notificationType) {
        // 3: SUBSCRIPTION_CANCELED (User canceled auto-renew; remains active until current period end)
        case 3: {
          entitlement.autoRenewing = false;
          entitlement.subscriptionState = 'SUBSCRIPTION_STATE_CANCELED';
          await entitlement.save();
          console.log(`ℹ️ [Google Play RTDN] Auto-renewal canceled for user ${userId}`);
          break;
        }

        // 5: SUBSCRIPTION_ON_HOLD, 10: SUBSCRIPTION_PAUSED
        case 5:
        case 10: {
          entitlement.subscriptionState = notificationType === 5 ? 'SUBSCRIPTION_STATE_ON_HOLD' : 'SUBSCRIPTION_STATE_PAUSED';
          await entitlement.save();
          break;
        }

        // 12: SUBSCRIPTION_REVOKED (Refunded / Revoked)
        case 12: {
          entitlement.subscriptionState = 'SUBSCRIPTION_STATE_EXPIRED';
          entitlement.purchaseState = 'REFUNDED';
          await entitlement.save();

          await User.findByIdAndUpdate(userId, {
            isPremium: false,
          });
          console.log(`🛑 [Google Play RTDN] Subscription revoked/refunded for user ${userId}`);
          break;
        }

        // 13: SUBSCRIPTION_EXPIRED
        case 13: {
          entitlement.subscriptionState = 'SUBSCRIPTION_STATE_EXPIRED';
          await entitlement.save();

          // Check if user has other active subscriptions
          const otherActive = await Entitlement.findOne({
            user: userId,
            _id: { $ne: entitlement._id },
            subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE',
            expiryTime: { $gt: new Date() },
          });

          if (!otherActive) {
            await User.findByIdAndUpdate(userId, {
              isPremium: false,
            });
          }
          console.log(`⌛ [Google Play RTDN] Subscription expired for user ${userId}`);
          break;
        }

        default:
          console.log(`ℹ️ [Google Play RTDN] Unhandled notification type ${notificationType} (${typeLabel})`);
      }
    }
  }

  // 1: ONE_TIME_PRODUCT_PURCHASED — grant a Premium pass / Boost pack the app never got verified.
  const oneTime = notification.oneTimeProductNotification;
  if (oneTime?.notificationType === 1 && oneTime.purchaseToken && !(await Entitlement.exists({ purchaseToken: oneTime.purchaseToken }))) {
    try {
      const verification = await googlePlayService.verifyProduct(notification.packageName, oneTime.sku, oneTime.purchaseToken);
      const user = await findPurchaser(verification);
      if (user && verification.purchaseState === 0) {
        const result = await applyProduct({
          user,
          productId: oneTime.sku,
          packageName: notification.packageName,
          purchaseToken: oneTime.purchaseToken,
          verification,
        });
        console.log(`✅ [Google Play RTDN] One-time ${oneTime.sku} for user ${user._id}:`, result.ok ? 'granted' : result.reason || result.message);
      }
    } catch (err) {
      console.error('❌ [Google Play RTDN] Failed to process one-time purchase:', err.message);
    }
  }

  // Google Cloud Pub/Sub requires a 200 OK response to acknowledge receipt
  res.status(200).json({ success: true, message: 'Notification received and processed' });
});
