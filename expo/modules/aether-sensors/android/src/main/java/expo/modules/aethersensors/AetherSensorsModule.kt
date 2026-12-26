package expo.modules.aethersensors

import android.content.Context
import android.content.Intent
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.SystemClock
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Slice 0 feasibility module: discover this handset's sensors and stream one
 * of them with the hardware's own monotonic timestamps
 * (SensorEvent.timestamp, nanoseconds on the elapsedRealtime clock).
 *
 * Read-only by construction: there is no verb here that writes to a sensor,
 * stores a sample or sends one anywhere.
 */
class AetherSensorsModule : Module(), SensorEventListener {
  private var activeSensor: Sensor? = null
  private var width = 3

  // Native-side tally, so the app can show that collection continued while
  // the screen was off even if delivery to the screen was delayed.
  @Volatile private var nativeCount = 0L
  @Volatile private var firstTimestampNs = 0L
  @Volatile private var lastTimestampNs = 0L
  @Volatile private var nonMonotonic = 0L

  private val batchT = ArrayList<Double>()
  private val batchV = ArrayList<Double>()
  private var batchStartNs = 0L

  private fun context(): Context? = appContext.reactContext

  private fun sensorManager(): SensorManager? =
    context()?.getSystemService(Context.SENSOR_SERVICE) as? SensorManager

  override fun definition() = ModuleDefinition {
    Name("AetherSensors")

    Events("onSamples", "onAccuracy")

    Function("listSensors") {
      val manager = sensorManager() ?: return@Function emptyList<Map<String, Any?>>()
      manager.getSensorList(Sensor.TYPE_ALL).map { s ->
        mapOf(
          "name" to s.name,
          "vendor" to s.vendor,
          "type" to s.type,
          "stringType" to s.stringType,
          "version" to s.version,
          "maximumRange" to s.maximumRange.toDouble(),
          "resolution" to s.resolution.toDouble(),
          "powerMilliamp" to s.power.toDouble(),
          "minDelayUs" to s.minDelay,
          "maxDelayUs" to s.maxDelay,
          "reportingMode" to s.reportingMode,
          "isWakeUp" to s.isWakeUpSensor
        )
      }
    }

    Function("start") { type: Int, periodUs: Int ->
      val manager = sensorManager() ?: return@Function mapOf("ok" to false, "reason" to "no_sensor_service")
      stopListening()
      val sensor = manager.getDefaultSensor(type)
        ?: return@Function mapOf("ok" to false, "reason" to "sensor_absent")
      resetTally()
      width = if (type == Sensor.TYPE_MAGNETIC_FIELD_UNCALIBRATED) 6 else 3
      val registered = manager.registerListener(this@AetherSensorsModule, sensor, periodUs)
      if (!registered) return@Function mapOf("ok" to false, "reason" to "register_refused")
      activeSensor = sensor
      mapOf("ok" to true, "reason" to null, "sensorName" to sensor.name, "width" to width)
    }

    Function("stop") {
      stopListening()
    }

    Function("stats") {
      mapOf(
        "nativeCount" to nativeCount.toDouble(),
        "firstTimestampNs" to firstTimestampNs.toDouble(),
        "lastTimestampNs" to lastTimestampNs.toDouble(),
        "nonMonotonic" to nonMonotonic.toDouble(),
        "nowElapsedRealtimeNs" to SystemClock.elapsedRealtimeNanos().toDouble(),
        "sessionNoticeRunning" to AetherSessionService.running
      )
    }

    Function("device") {
      mapOf(
        "manufacturer" to Build.MANUFACTURER,
        "model" to Build.MODEL,
        "androidRelease" to Build.VERSION.RELEASE,
        "apiLevel" to Build.VERSION.SDK_INT
      )
    }

    Function("startSessionNotice") {
      val ctx = context() ?: return@Function mapOf("ok" to false, "reason" to "no_context")
      try {
        ctx.startForegroundService(Intent(ctx, AetherSessionService::class.java))
        mapOf("ok" to true, "reason" to null)
      } catch (e: Exception) {
        mapOf("ok" to false, "reason" to (e.javaClass.simpleName + ": " + (e.message ?: "")))
      }
    }

    Function("stopSessionNotice") {
      val ctx = context() ?: return@Function false
      ctx.stopService(Intent(ctx, AetherSessionService::class.java))
    }

    OnDestroy {
      stopListening()
    }
  }

  private fun resetTally() {
    nativeCount = 0L
    firstTimestampNs = 0L
    lastTimestampNs = 0L
    nonMonotonic = 0L
    synchronized(batchT) {
      batchT.clear()
      batchV.clear()
      batchStartNs = 0L
    }
  }

  private fun stopListening() {
    sensorManager()?.unregisterListener(this)
    activeSensor = null
    flush()
  }

  private fun flush() {
    val payload: Map<String, Any?>
    synchronized(batchT) {
      if (batchT.isEmpty()) return
      payload = mapOf("t" to ArrayList(batchT), "v" to ArrayList(batchV), "width" to width)
      batchT.clear()
      batchV.clear()
      batchStartNs = 0L
    }
    try {
      sendEvent("onSamples", payload)
    } catch (_: Exception) {
      // The screen may not be listening; the native tally still records the sample.
    }
  }

  override fun onSensorChanged(event: SensorEvent) {
    val t = event.timestamp
    if (nativeCount == 0L) firstTimestampNs = t
    if (lastTimestampNs != 0L && t <= lastTimestampNs) nonMonotonic++
    lastTimestampNs = t
    nativeCount++

    var due = false
    synchronized(batchT) {
      if (batchT.isEmpty()) batchStartNs = t
      batchT.add(t.toDouble())
      for (i in 0 until width) {
        batchV.add(if (i < event.values.size) event.values[i].toDouble() else Double.NaN)
      }
      // Deliver to the screen about four times a second.
      if (t - batchStartNs >= 250_000_000L || batchT.size >= 256) due = true
    }
    if (due) flush()
  }

  override fun onAccuracyChanged(sensor: Sensor, accuracy: Int) {
    try {
      sendEvent("onAccuracy", mapOf("accuracy" to accuracy, "sensorName" to sensor.name))
    } catch (_: Exception) {
    }
  }
}
