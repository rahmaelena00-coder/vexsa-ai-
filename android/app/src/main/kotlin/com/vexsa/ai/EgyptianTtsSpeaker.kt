package com.vexsa.ai

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import java.util.UUID
import kotlin.random.Random

class EgyptianTtsSpeaker(private val context: Context) : TextToSpeech.OnInitListener {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private var tts: TextToSpeech? = null
    private var ready = false
    private var pendingText: String? = null
    private var pendingOnComplete: (() -> Unit)? = null
    private var focusRequest: AudioFocusRequest? = null

    val warmWakeReplies = listOf(
        "أهلاً يا روحي! أيوة أنا معاكي، قوليلي عاملة إيه؟",
        "عيوني ليكي يا قمر! أنا فيكسا، احكيلي عايزة إيه؟",
        "يا حبيبتي أهلاً بيكي! سامعاكي كويس أوي، اتكلمي!",
        "أيوة يا قلبي، فيكسا معاكي علطول، خير احكيلي!"
    )

    val alwaysOnConfirmedReply =
        "تمام يا قمر! أنا صاحية وسامعاكي، أول ما تقولي يا فيكسا هرد عليكي فوراً حتى لو الشاشة مقفولة!"

    init {
        tts = TextToSpeech(context.applicationContext, this)
    }

    override fun onInit(status: Int) {
        if (status != TextToSpeech.SUCCESS) {
            ready = false
            return
        }
        val engine = tts ?: return
        val egypt = Locale("ar", "EG")
        val langResult = engine.setLanguage(egypt)
        if (langResult == TextToSpeech.LANG_MISSING_DATA || langResult == TextToSpeech.LANG_NOT_SUPPORTED) {
            engine.setLanguage(Locale("ar"))
        }
        // Warm, friendly conversational tone (not robotic)
        engine.setPitch(1.06f)
        engine.setSpeechRate(0.96f)
        engine.setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build()
        )
        ready = true

        val queued = pendingText
        val cb = pendingOnComplete
        pendingText = null
        pendingOnComplete = null
        if (!queued.isNullOrBlank()) {
            speak(queued, cb)
        }
    }

    fun pickWarmWakeReply(): String {
        return warmWakeReplies[Random.nextInt(warmWakeReplies.size)]
    }

    fun speak(text: String, onComplete: (() -> Unit)? = null) {
        val clean = text.trim()
        if (clean.isEmpty()) {
            mainHandler.post { onComplete?.invoke() }
            return
        }
        if (!ready) {
            pendingText = clean
            pendingOnComplete = onComplete
            return
        }
        val engine = tts ?: run {
            mainHandler.post { onComplete?.invoke() }
            return
        }

        requestTransientAudioFocus()
        val utteranceId = UUID.randomUUID().toString()
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String?) {}
            override fun onDone(id: String?) {
                if (id == utteranceId) {
                    abandonAudioFocus()
                    mainHandler.post { onComplete?.invoke() }
                }
            }

            @Deprecated("Deprecated in Java")
            override fun onError(id: String?) {
                if (id == utteranceId) {
                    abandonAudioFocus()
                    mainHandler.post { onComplete?.invoke() }
                }
            }

            override fun onError(id: String?, errorCode: Int) {
                if (id == utteranceId) {
                    abandonAudioFocus()
                    mainHandler.post { onComplete?.invoke() }
                }
            }
        })

        engine.speak(clean, TextToSpeech.QUEUE_FLUSH, null, utteranceId)
    }

    fun stop() {
        pendingText = null
        pendingOnComplete = null
        tts?.stop()
        abandonAudioFocus()
    }

    fun release() {
        stop()
        tts?.shutdown()
        tts = null
        ready = false
    }

    private fun requestTransientAudioFocus() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANT)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                .build()
            focusRequest = req
            audioManager.requestAudioFocus(req)
        } else {
            @Suppress("DEPRECATION")
            audioManager.requestAudioFocus(
                null,
                AudioManager.STREAM_MUSIC,
                AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
            )
        }
    }

    private fun abandonAudioFocus() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            focusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
            focusRequest = null
        } else {
            @Suppress("DEPRECATION")
            audioManager.abandonAudioFocus(null)
        }
    }
}
