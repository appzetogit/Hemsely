import { NativeModules, Platform } from 'react-native';

// Android SMS User Consent (see SmsConsentModule.kt). Arm it BEFORE sending the OTP so an
// SMS that arrives before the Verify screen mounts is still caught.
const mod = Platform.OS === 'android' ? NativeModules.SmsConsentModule : null;
let pending: Promise<string> | null = null;

export const smsConsent = {
  arm() {
    if (!mod) return;
    pending = mod.start();
    pending!.catch(() => {});
  },
  // Resolves with the 6-digit code from the SMS, or undefined
  waitCode(): Promise<string | undefined> {
    return (pending ?? Promise.reject()).then((msg) => msg.match(/\b\d{6}\b/)?.[0]);
  },
  stop() {
    mod?.stop();
    pending = null;
  },
};
