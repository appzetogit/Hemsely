import { AppAlert } from '@components/AppAlert';
import {
  initConnection,
  fetchProducts,
  requestPurchase,
  finishTransaction,
  getAvailablePurchases,
  purchaseUpdatedListener,
  purchaseErrorListener,
  type Purchase,
} from 'react-native-iap';
import { apiClient } from '../shared/services/apiClient';
import { useAuthStore } from '../stores/authStore';

// Google Play one-time (consumable) products. Must match Play Console + backend Plan.productId.
export const PREMIUM_SKUS: Record<string, string> = {
  weekly: 'hemsely_premium_weekly',
  monthly: 'hemsely_premium_monthly',
  '3months': 'hemsely_premium_3months',
};
export const BOOST_SKUS = { 1: 'hemsely_boost_1', 5: 'hemsely_boost_5' } as const;
// Auto-renewing Play subscription (monthly base plan + 1-unit 3-day intro offer, priced per country in Play Console). Must match backend GOOGLE_PLAY_PREMIUM_SUB_ID.
export const PREMIUM_SUB_SKU = 'hemsely_premium_sub';

let ready: Promise<boolean> | null = null;
let pendingBuy: ((ok: boolean) => void) | null = null;

const settleBuy = (ok: boolean) => {
  pendingBuy?.(ok);
  pendingBuy = null;
};

// Server verifies with Google and grants Premium/Boosts.
// Consumables are consumed server-side; the subscription is acknowledged (never consumed).
const verify = async (purchase: Purchase): Promise<boolean> => {
  if (purchase.purchaseState !== 'purchased' || !purchase.purchaseToken) return false;
  const isSub = purchase.productId === PREMIUM_SUB_SKU;
  const { data } = await apiClient.post(isSub ? '/google-play/verify-subscription' : '/google-play/verify-purchase', {
    purchaseToken: purchase.purchaseToken,
    productId: purchase.productId,
  });
  if (!data?.success) return false;
  if (data.user) useAuthStore.getState().updateUser(data.user);
  try {
    await finishTransaction({ purchase, isConsumable: !isSub });
  } catch {
    // Already consumed/acknowledged server-side — nothing left to finish.
  }
  return true;
};

export const initBilling = (): Promise<boolean> => {
  if (!ready) {
    ready = initConnection()
      .then((connected) => {
        purchaseUpdatedListener(async (purchase) => {
          let ok = false;
          try {
            if (purchase.purchaseState === 'pending') {
              AppAlert.alert(
                'Payment pending',
                'Your payment is being processed. It will be activated automatically once Google Play confirms it.',
              );
            } else {
              ok = await verify(purchase);
            }
          } catch (e: any) {
            AppAlert.alert(
              'Purchase not verified',
              e?.response?.data?.message || 'We could not confirm your purchase yet. It will be retried automatically.',
            );
          }
          settleBuy(ok);
        });
        purchaseErrorListener((e) => {
          if (e.code !== 'user-cancelled') AppAlert.alert('Purchase failed', e.message);
          settleBuy(false);
        });
        return connected;
      })
      .catch(() => {
        ready = null;
        return false;
      });
  }
  return ready;
};

/** sku -> localized Play price (e.g. "₹499.00"). Empty if Play is unreachable. */
export const getPrices = async (skus: string[]): Promise<Record<string, string>> => {
  try {
    if (!(await initBilling())) return {};
    const products = (await fetchProducts({ skus, type: 'in-app' })) ?? [];
    return Object.fromEntries(products.map((p: any) => [p.id, p.displayPrice]));
  } catch {
    return {};
  }
};

/** Opens the Google Play sheet. Resolves true once the backend has granted the purchase. */
export const buy = async (sku: string): Promise<boolean> => {
  if (!(await initBilling())) {
    AppAlert.alert('Google Play unavailable', 'Please make sure the Play Store is installed and you are signed in.');
    return false;
  }
  // Play must return the product before purchase; empty = SKU not active/visible for this build or account.
  const found = await fetchProducts({ skus: [sku], type: 'in-app' }).catch(() => null);
  if (!found?.length) {
    AppAlert.alert(
      'Plan unavailable',
      `"${sku}" is not available on Google Play right now. Please install the app from the Play Store and try again.`,
    );
    return false;
  }
  const user = useAuthStore.getState().user;
  return new Promise((resolve) => {
    settleBuy(false);
    pendingBuy = resolve;
    requestPurchase({
      request: { google: { skus: [sku], obfuscatedAccountId: user?._id || user?.id } },
      type: 'in-app',
    }).catch((e: any) => {
      AppAlert.alert('Purchase failed', e?.message || 'Could not start Google Play purchase.');
      settleBuy(false);
    });
  });
};

export interface SubscriptionOfferInfo {
  offerToken: string;
  introPrice: string; // e.g. "₹9.00" (equals basePrice when no intro offer)
  basePrice: string; // e.g. "₹499.00"
  hasTrial: boolean;
  trialDays: number; // length of the intro phase as set in Play Console (e.g. 7)
}

// ISO-8601 period from Play ("P3D", "P1W", "P1M") -> days.
const periodDays = (p = '') => {
  const m = /^P(\d+)([DWM])$/.exec(p);
  return m ? Number(m[1]) * { D: 1, W: 7, M: 30 }[m[2] as 'D' | 'W' | 'M'] : 7;
};

/**
 * Play only returns the intro offer to eligible (never-subscribed) accounts.
 * An offer with >1 pricing phase is the trial (intro phase + recurring phase); otherwise use the base plan.
 */
export const getSubscriptionOffer = async (): Promise<SubscriptionOfferInfo | null> => {
  if (!(await initBilling())) return null;
  const products: any[] = (await fetchProducts({ skus: [PREMIUM_SUB_SKU], type: 'subs' }).catch(() => null)) ?? [];
  const offers: any[] = products[0]?.subscriptionOffers ?? [];
  const phasesOf = (o: any) => o?.pricingPhasesAndroid?.pricingPhaseList ?? [];
  const offer = offers.find((o) => phasesOf(o).length > 1) ?? offers[0];
  const phases = phasesOf(offer);
  if (!offer?.offerTokenAndroid || !phases.length) return null;
  return {
    offerToken: offer.offerTokenAndroid,
    introPrice: phases[0].formattedPrice,
    basePrice: phases[phases.length - 1].formattedPrice,
    hasTrial: phases.length > 1,
    trialDays: periodDays(phases[0].billingPeriod),
  };
};

/** Opens the Google Play subscription sheet (sets up autopay). Resolves true once the backend has granted Premium. */
export const buySubscription = async (offerToken: string): Promise<boolean> => {
  if (!(await initBilling())) {
    AppAlert.alert('Google Play unavailable', 'Please make sure the Play Store is installed and you are signed in.');
    return false;
  }
  const user = useAuthStore.getState().user;
  return new Promise((resolve) => {
    settleBuy(false);
    pendingBuy = resolve;
    requestPurchase({
      request: {
        google: {
          skus: [PREMIUM_SUB_SKU],
          subscriptionOffers: [{ sku: PREMIUM_SUB_SKU, offerToken }],
          obfuscatedAccountId: user?._id || user?.id,
        },
      },
      type: 'subs',
    }).catch((e: any) => {
      AppAlert.alert('Purchase failed', e?.message || 'Could not start Google Play purchase.');
      settleBuy(false);
    });
  });
};

/** Grants any paid-but-unprocessed purchases (app killed mid-flow, pending payments that completed). */
export const restorePurchases = async (): Promise<number> => {
  if (!(await initBilling())) return 0;
  let restored = 0;
  for (const p of await getAvailablePurchases()) {
    try {
      if (await verify(p)) restored++;
    } catch {
      // Will retry on next launch.
    }
  }
  return restored;
};
