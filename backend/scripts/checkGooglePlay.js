// Run on the production server: `node scripts/checkGooglePlay.js`
// Proves the server can talk to Google Play. If this fails, every purchase/trial fails to verify:
// users get no Premium, admin shows no subscriber, and Google auto-refunds the payment after 3 days.
import 'dotenv/config';
import googlePlayService from '../services/googlePlayService.js';

const pkg = googlePlayService.getPackageName();
const subId = process.env.GOOGLE_PLAY_PREMIUM_SUB_ID || 'hemsely_premium_monthly';
console.log(`NODE_ENV=${process.env.NODE_ENV} package=${pkg} GOOGLE_PLAY_PREMIUM_SUB_ID=${subId}`);
console.log(`GOOGLE_PLAY_WEBHOOK_TOKEN ${process.env.GOOGLE_PLAY_WEBHOOK_TOKEN ? 'set' : 'MISSING (RTDN webhook rejects everything)'}`);

if (!googlePlayService.isConfigured()) {
  console.error('❌ No Google Play credentials. Set GOOGLE_PLAY_SERVICE_ACCOUNT_BASE64, or GOOGLE_PLAY_KEY_FILE,');
  console.error('   or GOOGLE_PLAY_SERVICE_ACCOUNT_EMAIL + GOOGLE_PLAY_PRIVATE_KEY, then restart the server.');
  process.exit(1);
}
console.log(`service account: ${googlePlayService.authClient.email} (this email needs Play Console access)`);

try {
  const { data } = await googlePlayService.publisher.monetization.subscriptions.list({ packageName: pkg });
  const subs = data.subscriptions || [];
  for (const s of subs) {
    console.log(`  ${s.productId}: ${(s.basePlans || []).map((b) => `${b.basePlanId}=${b.state}`).join(', ')}`);
  }
  if (!subs.some((s) => s.productId === subId)) {
    console.error(`❌ "${subId}" not found in Play Console — the app's trial/subscription SKU must exist there.`);
    process.exit(1);
  }
  console.log('✅ Google Play API access OK — purchases can be verified.');
} catch (err) {
  console.error('❌ Google Play API call failed:', err.message);
  console.error('   Play Console → Users and permissions: invite the service account email with');
  console.error('   "View financial data" + "Manage orders and subscriptions"; enable "Google Play Android Developer API" in its GCP project.');
  process.exit(1);
}
