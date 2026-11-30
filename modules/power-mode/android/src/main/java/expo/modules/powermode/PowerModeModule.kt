package expo.modules.powermode

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.PowerManager
import androidx.core.os.bundleOf
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Reports Android Battery Saver to JavaScript.
 *
 * - isLowPowerModeEnabled() reads the current state synchronously.
 * - "onChange" fires whenever Battery Saver is switched on or off.
 *
 * The broadcast receiver is only registered while JS is listening
 * (OnStartObserving / OnStopObserving), so it costs nothing while unused.
 */
class PowerModeModule : Module() {
  private var receiver: BroadcastReceiver? = null

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val powerManager: PowerManager
    get() = context.getSystemService(Context.POWER_SERVICE) as PowerManager

  private fun isPowerSaveMode(): Boolean = powerManager.isPowerSaveMode

  override fun definition() = ModuleDefinition {
    // The name JavaScript uses: requireOptionalNativeModule('PowerMode').
    Name("PowerMode")

    Events("onChange")

    Function("isLowPowerModeEnabled") {
      isPowerSaveMode()
    }

    OnStartObserving("onChange") {
      val newReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
          sendEvent("onChange", bundleOf("isLowPowerModeEnabled" to isPowerSaveMode()))
        }
      }
      // A system broadcast, so no export flag is needed on any Android version.
      context.registerReceiver(newReceiver, IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED))
      receiver = newReceiver
    }

    OnStopObserving("onChange") {
      receiver?.let { context.unregisterReceiver(it) }
      receiver = null
    }
  }
}
