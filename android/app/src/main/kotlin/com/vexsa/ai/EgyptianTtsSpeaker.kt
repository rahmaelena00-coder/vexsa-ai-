package com.vexsa.ai

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import kotlin.random.Random

class EgyptianTtsSpeaker(private val context: Context) : TextToSpeech.OnInitListener {
    companion object {
        const val DEFAULT_GEMINI_TTS_VOICE = "Aoede"
        const val DEFAULT_SPEECH_LANG = "ar-EG"
        const val DEFAULT_PITCH = 1.0
        const val DEFAULT_RATE = 0.85
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private val executor = Executors.newSingleThreadExecutor()
    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val playGeneration = AtomicInteger(0)

    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var mediaPlayer: MediaPlayer? = null
    private var activeTempFile: File? = null
    @Volatile private var activeConnection: HttpURLConnection? = null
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
            ttsReady = false
            return
        }
        val engine = tts ?: return
        val egypt = Locale("ar", "EG")
        val langResult = engine.setLanguage(egypt)
        if (langResult == TextToSpeech.LANG_MISSING_DATA || langResult == TextToSpeech.LANG_NOT_SUPPORTED) {
            engine.setLanguage(Locale("ar"))
        }
        engine.setPitch(1.06f)
        engine.setSpeechRate(0.96f)
        engine.setAudioAttributes(buildSpeechAudioAttributes())
        ttsReady = true
    }

    fun pickWarmWakeReply(): String {
        return warmWakeReplies[Random.nextInt(warmWakeReplies.size)]
    }

    fun speak(text: String, onComplete: (() -> Unit)? = null) {
        val raw = text.trim()
        val clean = if (raw.length <= 500) raw else {
            val slice = raw.substring(0, 500)
            val stopIdx = maxOf(
                slice.lastIndexOf('.'),
                slice.lastIndexOf('!'),
                slice.lastIndexOf('?'),
                slice.lastIndexOf('؟')
            )
            if (stopIdx >= 220) slice.substring(0, stopIdx + 1).trim()
            else slice.substringBeforeLast(' ', slice).trim()
        }
        if (clean.isEmpty()) {
            mainHandler.post { onComplete?.invoke() }
            return
        }

        val myGen = playGeneration.incrementAndGet()
        stopActivePlaybackOnly()

        executor.execute {
            val wavFile = fetchAoedeWav(clean)
            if (myGen != playGeneration.get()) {
                wavFile?.delete()
                return@execute
            }

            if (wavFile != null && wavFile.length() > 44L) {
                playWavFile(wavFile, myGen, onComplete) {
                    // Fallback to system TTS if MediaPlayer fails to decode
                    if (myGen == playGeneration.get()) {
                        speakFallbackSystemTts(clean, myGen, onComplete)
                    }
                }
            } else {
                // Offline/network fallback so Vexsa still answers in Arabic
                speakFallbackSystemTts(clean, myGen, onComplete)
            }
        }
    }

    private fun fetchAoedeWav(text: String): File? {
        var conn: HttpURLConnection? = null
        return try {
            val endpoint = URL("${BuildConfig.VEXSA_URL.trimEnd('/')}/api/tts")
            conn = (endpoint.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 5000
                readTimeout = 5000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            }
            activeConnection = conn

            val payload = JSONObject().apply {
                put("text", text)
                put("lang", DEFAULT_SPEECH_LANG)
                put("voice", DEFAULT_GEMINI_TTS_VOICE)
                put("pitch", DEFAULT_PITCH)
                put("rate", DEFAULT_RATE)
            }

            conn.outputStream.use { os ->
                os.write(payload.toString().toByteArray(Charsets.UTF_8))
                os.flush()
            }

            if (conn.responseCode != HttpURLConnection.HTTP_OK) {
                return null
            }

            val outFile = File.createTempFile("vexsa_aoede_", ".wav", context.cacheDir)
            conn.inputStream.use { input ->
                outFile.outputStream().use { output ->
                    input.copyTo(output)
                }
            }
            if (outFile.length() > 44L) outFile else {
                outFile.delete()
                null
            }
        } catch (_: Exception) {
            null
        } finally {
            if (activeConnection === conn) activeConnection = null
            conn?.disconnect()
        }
    }

    private fun playWavFile(
        file: File,
        myGen: Int,
        onComplete: (() -> Unit)?,
        onDecodeFailed: () -> Unit
    ) {
        mainHandler.post {
            if (myGen != playGeneration.get()) {
                file.delete()
                return@post
            }
            try {
                requestTransientAudioFocus()
                activeTempFile = file
                val player = MediaPlayer().apply {
                    setAudioAttributes(buildSpeechAudioAttributes())
                    setDataSource(file.absolutePath)
                    setOnCompletionListener { mp ->
                        mp.release()
                        if (mediaPlayer === mp) mediaPlayer = null
                        cleanupTempFile(file)
                        abandonAudioFocus()
                        if (myGen == playGeneration.get()) {
                            onComplete?.invoke()
                        }
                    }
                    setOnErrorListener { mp, _, _ ->
                        mp.release()
                        if (mediaPlayer === mp) mediaPlayer = null
                        cleanupTempFile(file)
                        abandonAudioFocus()
                        onDecodeFailed()
                        true
                    }
                    prepare()
                    start()
                }
                mediaPlayer = player
            } catch (_: Exception) {
                cleanupTempFile(file)
                abandonAudioFocus()
                onDecodeFailed()
            }
        }
    }

    private fun speakFallbackSystemTts(
        clean: String,
        myGen: Int,
        onComplete: (() -> Unit)?
    ) {
        mainHandler.post {
            if (myGen != playGeneration.get()) return@post
            val engine = tts
            if (!ttsReady || engine == null) {
                onComplete?.invoke()
                return@post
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
    }

    fun stop() {
        playGeneration.incrementAndGet()
        stopActivePlaybackOnly()
        abandonAudioFocus()
    }

    private fun stopActivePlaybackOnly() {
        try {
            activeConnection?.disconnect()
        } catch (_: Exception) {
        }
        activeConnection = null
        mainHandler.post {
            try {
                mediaPlayer?.let { mp ->
                    if (mp.isPlaying) mp.stop()
                    mp.release()
                }
            } catch (_: Exception) {
            }
            mediaPlayer = null
            activeTempFile?.let { cleanupTempFile(it) }
            activeTempFile = null
            tts?.stop()
        }
    }

    private fun cleanupTempFile(file: File) {
        try {
            if (file.exists()) file.delete()
        } catch (_: Exception) {
        }
    }

    fun release() {
        stop()
        executor.shutdownNow()
        tts?.shutdown()
        tts = null
        ttsReady = false
    }

    private fun buildSpeechAudioAttributes(): AudioAttributes {
        return AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ASSISTANT)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
    }

    private fun requestTransientAudioFocus() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(buildSpeechAudioAttributes())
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
