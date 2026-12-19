package com.vexsa.ai

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.Looper
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import kotlin.random.Random

/**
 * Gemini TTS speaker locked to female Gemini voices (default: "Aoede").
 * Never falls back to Android system / default Google TTS voices.
 */
class EgyptianTtsSpeaker(private val context: Context) {
    companion object {
        const val DEFAULT_GEMINI_TTS_VOICE = "Aoede"
        const val DEFAULT_LANG_PREF = "auto"
        const val DEFAULT_PITCH = 1.0
        const val DEFAULT_RATE = 0.85

        private const val PREFS_NAME = "vexsa_tts_prefs"
        private const val KEY_VOICE = "tts_voice"
        private const val KEY_LANG = "tts_lang"

        private val ALLOWED_VOICES = mapOf(
            "aoede" to "Aoede",
            "kore" to "Kore",
            "leda" to "Leda",
            "zephyr" to "Zephyr"
        )

        private val ALLOWED_LANGS = setOf("auto", "ar-EG", "en-US", "fr-FR")

        fun normalizeVoice(raw: String?): String {
            val key = raw?.trim()?.lowercase(Locale.ROOT) ?: return DEFAULT_GEMINI_TTS_VOICE
            return ALLOWED_VOICES[key] ?: DEFAULT_GEMINI_TTS_VOICE
        }

        fun normalizeLangPref(raw: String?): String {
            val clean = raw?.trim() ?: return DEFAULT_LANG_PREF
            if (clean in ALLOWED_LANGS) return clean
            val lower = clean.replace('_', '-').lowercase(Locale.ROOT)
            return when {
                lower.startsWith("ar") -> "ar-EG"
                lower.startsWith("fr") -> "fr-FR"
                lower.startsWith("en") -> "en-US"
                else -> DEFAULT_LANG_PREF
            }
        }

        fun saveVoiceSettings(context: Context, voice: String?, lang: String?) {
            val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit()
                .putString(KEY_VOICE, normalizeVoice(voice))
                .putString(KEY_LANG, normalizeLangPref(lang))
                .apply()
        }

        fun loadVoice(context: Context): String {
            val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            return normalizeVoice(prefs.getString(KEY_VOICE, DEFAULT_GEMINI_TTS_VOICE))
        }

        fun loadLangPref(context: Context): String {
            val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            return normalizeLangPref(prefs.getString(KEY_LANG, DEFAULT_LANG_PREF))
        }

        fun resolveSpeechLocale(context: Context): String {
            val pref = loadLangPref(context)
            if (pref != "auto") return pref
            val deviceLang = Locale.getDefault().language.lowercase(Locale.ROOT)
            return when {
                deviceLang.startsWith("ar") -> "ar-EG"
                deviceLang.startsWith("fr") -> "fr-FR"
                else -> "en-US"
            }
        }
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private val executor = Executors.newSingleThreadExecutor()
    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val playGeneration = AtomicInteger(0)

    private var mediaPlayer: MediaPlayer? = null
    private var activeTempFile: File? = null
    @Volatile private var activeConnection: HttpURLConnection? = null
    private var focusRequest: AudioFocusRequest? = null

    private val arabicWakeReplies = listOf(
        "أهلاً يا روحي! أيوة أنا معاكي، قوليلي عاملة إيه؟",
        "عيوني ليكي يا قمر! أنا فيكسا، احكيلي عايزة إيه؟",
        "يا حبيبتي أهلاً بيكي! سامعاكي كويس أوي، اتكلمي!",
        "أيوة يا قلبي، فيكسا معاكي علطول، خير احكيلي!"
    )

    private val englishWakeReplies = listOf(
        "Hey! I'm Vexsa and I'm listening. What can I help you with?",
        "Hi there! Vexsa is right here, tell me what you need!",
        "Hello! I hear you loud and clear, go ahead!"
    )

    private val frenchWakeReplies = listOf(
        "Coucou ! C'est Vexsa, je t'écoute. Comment puis-je t'aider ?",
        "Salut ! Je suis là, dis-moi ce dont tu as besoin !",
        "Bonjour ! Je t'entends très bien, je t'écoute !"
    )

    val warmWakeReplies: List<String>
        get() = when (resolveSpeechLocale(context)) {
            "ar-EG" -> arabicWakeReplies
            "fr-FR" -> frenchWakeReplies
            else -> englishWakeReplies
        }

    val alwaysOnConfirmedReply: String
        get() = when (resolveSpeechLocale(context)) {
            "ar-EG" -> "تمام يا قمر! أنا صاحية وسامعاكي، أول ما تقولي يا فيكسا هرد عليكي فوراً حتى لو الشاشة مقفولة!"
            "fr-FR" -> "Parfait ! Je suis prête et je t'écoute. Dis Ya Vexa et je te réponds tout de suite !"
            else -> "All set! I'm awake and listening. Just say Ya Vexa and I'll reply right away!"
        }

    fun pickWarmWakeReply(): String {
        val list = warmWakeReplies
        return list[Random.nextInt(list.size)]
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

        val selectedVoice = loadVoice(context)
        val targetLang = resolveSpeechLocale(context)

        executor.execute {
            val wavFile = fetchGeminiWav(clean, selectedVoice, targetLang)
            if (myGen != playGeneration.get()) {
                wavFile?.delete()
                return@execute
            }

            if (wavFile != null && wavFile.length() > 44L) {
                playWavFile(wavFile, myGen, onComplete) {
                    if (myGen == playGeneration.get()) {
                        mainHandler.post { onComplete?.invoke() }
                    }
                }
            } else {
                // Strictly never fall back to default Google/Android TTS voice
                mainHandler.post { onComplete?.invoke() }
            }
        }
    }

    private fun fetchGeminiWav(text: String, voice: String, lang: String): File? {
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
                put("lang", lang)
                put("voice", voice)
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

            val returnedVoice = conn.getHeaderField("X-TTS-Voice")?.trim()
            if (!returnedVoice.isNullOrEmpty() && !returnedVoice.equals(voice, ignoreCase = true)) {
                return null
            }

            val outFile = File.createTempFile("vexsa_gemini_", ".wav", context.cacheDir)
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
