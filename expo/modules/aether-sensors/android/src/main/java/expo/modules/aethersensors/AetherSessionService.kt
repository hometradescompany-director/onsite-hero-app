package expo.modules.aethersensors

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

/**
 * Keeps the process alive during an observation session, and only behind a
 * visible, ongoing notification. It collects nothing itself: the sensor
 * listener lives in AetherSensorsModule. No notification, no session.
 */
class AetherSessionService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val manager = getSystemService(NotificationManager::class.java)
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_ID, "Observation session", NotificationManager.IMPORTANCE_LOW)
    )

    val launch = packageManager.getLaunchIntentForPackage(packageName)
    val contentIntent = if (launch != null) {
      PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    } else {
      null
    }

    val notification: Notification = Notification.Builder(this, CHANNEL_ID)
      .setContentTitle("Aether session is recording")
      .setContentText("Reading this phone's motion and field sensors. Open to stop.")
      .setSmallIcon(android.R.drawable.ic_menu_compass)
      .setOngoing(true)
      .setContentIntent(contentIntent)
      .build()

    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
    running = true
    // Never restarted by the system on its own: a killed session stays killed.
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    running = false
    super.onDestroy()
  }

  companion object {
    const val CHANNEL_ID = "aether_session"
    const val NOTIFICATION_ID = 7301

    @Volatile
    var running: Boolean = false
  }
}
