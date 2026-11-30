package com.hemsely.app

import android.graphics.Color
import android.os.Build
import android.view.View
import android.view.WindowInsetsController
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil

class NavigationBarModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = "NavigationBarModule"

  @ReactMethod
  fun setColor(colorHex: String, light: Boolean) {
    reactContext.currentActivity?.let { activity ->
      UiThreadUtil.runOnUiThread {
        try {
          val window = activity.window
          val color = Color.parseColor(colorHex)
          window.navigationBarColor = color

          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val controller = window.insetsController
            if (controller != null) {
              if (light) {
                controller.setSystemBarsAppearance(
                  WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                  WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                )
              } else {
                controller.setSystemBarsAppearance(
                  0,
                  WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                )
              }
            }
          } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            @Suppress("DEPRECATION")
            var flags = window.decorView.systemUiVisibility
            flags = if (light) {
              flags or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            } else {
              flags and View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR.inv()
            }
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = flags
          }
        } catch (e: Exception) {
          e.printStackTrace()
        }
      }
    }
  }
}
