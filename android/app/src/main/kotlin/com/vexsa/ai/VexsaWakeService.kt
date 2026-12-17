package com.vexsa.ai

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.app.NotificationCompat

class VexsaWakeService : Service() {

    companion object {
        const val PREFS_NAME = "vexsa_native_prefs"
        const val KEY_ALWAYS_ON = "always_on_enabled"

        const val ACTION_START = "com.vexsa.ai.ACTION_START_WAKE_SERVICE"
        const val ACTION_STOP = "com.vexsa.ai.ACTION_STOP_WAKE_SERVICE"
        const val ACTION_PAUSE_FOR_SPEECH = "com.vexsa.ai.ACTION_PAUSE_FOR_SPEECH"
        const val ACTION_RESUME_LISTENING = "com.vexsa.ai.ACTION_RESUME_LISTENING"

        const val BROADCAST_STATE = "com.vexsa.ai.ALWAYS_ON_STATE"
        const val BROADCAST_WAKE_TRIGGERED = "com.vexsa.ai.WAKE_TRIGGERED"
        const val EXTRA_RUNNING = "extra_running"
        const val EXTRA_TRAILING_COMMAND = "extra_trailing_command"
        const val EXTRA_WARM_REPLY = "extra_warm_reply"

        private const val NOTIFICATION_ID = 1001
        private const val WAKE_NOTIFICATION_ID = 1002

        fun isAlwaysOnSaved(context: Context): Boolean {
            return context.getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .getBoolean(KEY_ALWAYS_ON, false)
        }

        fun setAlwaysOnSaved(context: Context, enabled: Boolean) {
            context.getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_ALWAYS_ON, enabled)
                .apply()
        }

        fun startService(context: Context) {
            setAlwaysOnSaved(context, true)
            val intent = Intent(context, VexsaWakeService::class.java).apply {
                action = ACTION_START
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stopService(context: Context) {
            setAlwaysOnSaved(context, false)
            val intent = Intent(context, VexsaWakeService::class.java).apply {
                action = ACTION_STOP
            }
            context.startService(intent)
        }
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private var partialWakeLock: PowerManager.WakeLock? = null
    private var speechRecognizer: SpeechRecognizer? = null
    private var ttsSpeaker: EgyptianTtsSpeaker? = null

    private var isServiceRunning = false
    private var isPausedForSpeech = false
    private var lastTriggerMs = 0L

    private val restartRunnable = Runnable {
        if (isServiceRunning && !isPausedForSpeech) {
            startListeningCycle()
        }
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannels()
        ttsSpeaker = EgyptianTtsSpeaker(this)
        acquirePartialWakeLock()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                setAlwaysOnSaved(this, false)
                shutdownService()
                return START_NOT_STICKY
            }
            ACTION_PAUSE_FOR_SPEECH -> {
                isPausedForSpeech = true
                destroyRecognizer()
                return START_STICKY
            }
            ACTION_RESUME_LISTENING -> {
                isPausedForSpeech = false
                scheduleRestart(350)
                return START_STICKY
            }
        }

        val notification = buildForegroundNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        isServiceRunning = true
        isPausedForSpeech = false
        setAlwaysOnSaved(this, true)
        broadcastState(true)
        scheduleRestart(150)

        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        // Re-schedule immediately on Xiaomi/Realme/Samsung if user swipes the app away
        if (isAlwaysOnSaved(this)) {
            val restartIntent = Intent(applicationContext, VexsaWakeService::class.java).apply {
                action = ACTION_START
            }
            val flags = PendingIntent.FLAG_ONE_SHOT or PendingIntent.FLAG_IMMUTABLE
            val pendingIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                PendingIntent.getForegroundService(applicationContext, 1, restartIntent, flags)
            } else {
                PendingIntent.getService(applicationContext, 1, restartIntent, flags)
            }
            val alarmManager = getSystemService(Context.ALARM_SERVICE) as AlarmManager
            alarmManager.set(
                AlarmManager.ELAPSED_REALTIME_WAKEUP,
                SystemClock.elapsedRealtime() + 1200,
                pendingIntent
            )
        }
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        isServiceRunning = false
        broadcastState(false)
        mainHandler.removeCallbacksAndMessages(null)
        destroyRecognizer()
        ttsSpeaker?.release()
        ttsSpeaker = null
        releasePartialWakeLock()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun shutdownService() {
        isServiceRunning = false
        broadcastState(false)
        mainHandler.removeCallbacksAndMessages(null)
        destroyRecognizer()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun acquirePartialWakeLock() {
        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        if (partialWakeLock?.isHeld == true) return
        partialWakeLock = pm.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            "VexsaAI::WakeWordPartialLock"
        ).apply {
            setReferenceCounted(false)
            acquire()
        }
    }

    private fun releasePartialWakeLock() {
        try {
            if (partialWakeLock?.isHeld == true) {
                partialWakeLock?.release()
            }
        } catch (_: Exception) {
        }
        partialWakeLock = null
    }

    private fun wakeUpScreenBriefly() {
        try {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            @Suppress("DEPRECATION")
            val screenLock = pm.newWakeLock(
                PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
                    PowerManager.ACQUIRE_CAUSES_WAKEUP or
                    PowerManager.ON_AFTER_RELEASE,
                "VexsaAI::YaVexaScreenWake"
            )
            screenLock.acquire(8_000L)
        } catch (_: Exception) {
            // Some Android 14+ OEM ROMs ignore deprecated wake flags and rely on fullScreenIntent + showWhenLocked
        }
    }

    private fun scheduleRestart(delayMs: Long) {
        mainHandler.removeCallbacks(restartRunnable)
        if (isServiceRunning && !isPausedForSpeech) {
            mainHandler.postDelayed(restartRunnable, delayMs)
        }
    }

    private fun destroyRecognizer() {
        mainHandler.removeCallbacks(restartRunnable)
        try {
            speechRecognizer?.cancel()
            speechRecognizer?.destroy()
        } catch (_: Exception) {
        }
        speechRecognizer = null
    }

    private fun startListeningCycle() {
        if (!isServiceRunning || isPausedForSpeech) return
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            scheduleRestart(4000)
            return
        }

        destroyRecognizer()
        val recognizer = SpeechRecognizer.createSpeechRecognizer(this)
        speechRecognizer = recognizer

        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onEvent(eventType: Int, params: Bundle?) {}

            override fun onError(error: Int) {
                if (!isServiceRunning || isPausedForSpeech) return
                val delay = when (error) {
                    SpeechRecognizer.ERROR_RECOGNIZER_BUSY,
                    SpeechRecognizer.ERROR_AUDIO -> 900L
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> {
                        shutdownService()
                        return
                    }
                    else -> 250L
                }
                scheduleRestart(delay)
            }

            override fun onPartialResults(partialResults: Bundle?) {
                val list = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val result = WakeWordMatcher.matchCandidates(list)
                if (result.matched && result.trailingCommand.isNotEmpty()) {
                    handleWakeWordMatched(result.trailingCommand)
                }
            }

            override fun onResults(results: Bundle?) {
                val list = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val result = WakeWordMatcher.matchCandidates(list)
                if (result.matched) {
                    handleWakeWordMatched(result.trailingCommand)
                } else {
                    scheduleRestart(220)
                }
            }
        })

        val recIntent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar-EG")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ar-EG")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
        }

        try {
            recognizer.startListening(recIntent)
        } catch (_: Exception) {
            scheduleRestart(1000)
        }
    }

    private fun handleWakeWordMatched(trailingCommand: String) {
        val now = SystemClock.elapsedRealtime()
        if (now - lastTriggerMs < 2600L) return
        lastTriggerMs = now

        isPausedForSpeech = true
        destroyRecognizer()
        wakeUpScreenBriefly()

        val warmReply = ttsSpeaker?.pickWarmWakeReply()
            ?: "أهلاً يا روحي! أيوة أنا معاكي، قوليلي عاملة إيه؟"

        launchVexsaOnWake(trailingCommand, warmReply)

        if (trailingCommand.isEmpty()) {
            ttsSpeaker?.speak(warmReply) {
                isPausedForSpeech = false
                scheduleRestart(400)
            }
        } else {
            // Let WebView Vexsa reply to the spoken command right away, then resume wake listener
            mainHandler.postDelayed({
                isPausedForSpeech = false
                scheduleRestart(1200)
            }, 3500)
        }
    }

    private fun launchVexsaOnWake(trailingCommand: String, warmReply: String) {
        val broadcast = Intent(BROADCAST_WAKE_TRIGGERED).apply {
            setPackage(packageName)
            putExtra(EXTRA_TRAILING_COMMAND, trailingCommand)
            putExtra(EXTRA_WARM_REPLY, warmReply)
        }
        sendBroadcast(broadcast)

        val launchIntent = Intent(this, MainActivity::class.java).apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP
            )
            putExtra(EXTRA_TRAILING_COMMAND, trailingCommand)
            putExtra(EXTRA_WARM_REPLY, warmReply)
        }

        try {
            startActivity(launchIntent)
        } catch (_: Exception) {
            // Fallback full-screen wake notification for background start restrictions
            val fullScreenPending = PendingIntent.getActivity(
                this,
                WAKE_NOTIFICATION_ID,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val wakeNotification = NotificationCompat.Builder(
                this,
                getString(R.string.wake_trigger_channel_id)
            )
                .setSmallIcon(R.drawable.ic_vexsa_mic)
                .setContentTitle(getString(R.string.wake_notification_title))
                .setContentText(warmReply)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setAutoCancel(true)
                .setFullScreenIntent(fullScreenPending, true)
                .build()

            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(WAKE_NOTIFICATION_ID, wakeNotification)
        }
    }

    private fun broadcastState(running: Boolean) {
        val intent = Intent(BROADCAST_STATE).apply {
            setPackage(packageName)
            putExtra(EXTRA_RUNNING, running)
        }
        sendBroadcast(intent)
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        val persistentChannel = NotificationChannel(
            getString(R.string.wake_channel_id),
            getString(R.string.wake_channel_name),
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            setShowBadge(false)
        }
        nm.createNotificationChannel(persistentChannel)

        val wakeChannel = NotificationChannel(
            getString(R.string.wake_trigger_channel_id),
            getString(R.string.wake_trigger_channel_name),
            NotificationManager.IMPORTANCE_HIGH
        )
        nm.createNotificationChannel(wakeChannel)
    }

    private fun buildForegroundNotification(): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        val openPending = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = Intent(this, VexsaWakeService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPending = PendingIntent.getService(
            this,
            2,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, getString(R.string.wake_channel_id))
            .setSmallIcon(R.drawable.ic_vexsa_mic)
            .setContentTitle(getString(R.string.wake_notification_title))
            .setContentText(getString(R.string.wake_notification_text))
            .setContentIntent(openPending)
            .setOngoing(true)
            .setSilent(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .addAction(0, getString(R.string.wake_stop_action), stopPending)
            .build()
    }
}
