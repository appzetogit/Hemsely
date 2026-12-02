package com.hemsely.app

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import androidx.core.content.ContextCompat
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status

/**
 * SMS User Consent API: when the OTP SMS arrives Android asks "Allow Hemsely to read this message?"
 * and, on Allow, hands us the SMS text. Works with the fixed DLT template (no app hash needed).
 * JS: SmsConsentModule.start() resolves with the SMS body; stop() cancels.
 */
class SmsConsentModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var promise: Promise? = null
  private var receiver: BroadcastReceiver? = null

  private val activityListener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != REQUEST_CODE) return
      val msg = data?.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE)
      if (resultCode == Activity.RESULT_OK && msg != null) promise?.resolve(msg)
      else promise?.reject("DENIED", "User denied SMS consent")
      promise = null
    }
  }

  init {
    reactContext.addActivityEventListener(activityListener)
  }

  override fun getName(): String = "SmsConsentModule"

  @ReactMethod
  fun start(p: Promise) {
    stop()
    promise = p
    val r = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != SmsRetriever.SMS_RETRIEVED_ACTION) return
        val status = intent.extras?.get(SmsRetriever.EXTRA_STATUS) as? Status
        unregister()
        if (status?.statusCode != CommonStatusCodes.SUCCESS) {
          promise?.reject("TIMEOUT", "SMS consent timed out")
          promise = null
          return
        }
        @Suppress("DEPRECATION")
        val consent = intent.extras?.getParcelable<Intent>(SmsRetriever.EXTRA_CONSENT_INTENT)
        val activity = reactContext.currentActivity
        if (consent == null || activity == null) {
          promise?.reject("NO_ACTIVITY", "Cannot show SMS consent")
          promise = null
          return
        }
        try {
          activity.startActivityForResult(consent, REQUEST_CODE)
        } catch (e: Exception) {
          promise?.reject("LAUNCH_FAILED", e)
          promise = null
        }
      }
    }
    receiver = r
    ContextCompat.registerReceiver(
      reactContext, r, IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION),
      SmsRetriever.SEND_PERMISSION, null, ContextCompat.RECEIVER_EXPORTED
    )
    SmsRetriever.getClient(reactContext).startSmsUserConsent(null)
      .addOnFailureListener { e ->
        unregister()
        promise?.reject("START_FAILED", e)
        promise = null
      }
  }

  @ReactMethod
  fun stop() {
    unregister()
    promise?.reject("CANCELLED", "Stopped")
    promise = null
  }

  private fun unregister() {
    receiver?.let { try { reactContext.unregisterReceiver(it) } catch (_: Exception) {} }
    receiver = null
  }

  companion object {
    private const val REQUEST_CODE = 4711
  }
}

class SmsConsentPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(SmsConsentModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
