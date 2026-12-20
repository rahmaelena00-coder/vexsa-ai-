package com.vexsa.ai

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import kotlin.random.Random

/**
 * Gemini TTS speaker defaulting to female Gemini voice "Aoede".
 * Falls back to a female Google Android TextToSpeech voice if Gemini TTS fails or times out
 * so the assistant never stays silent.
 */
class EgyptianTtsSpeaker(private val context: Context) {
    companion object {
        const val DEFAULT_GEMINI_TTS_VOICE = "Aoede"
        const val DEFAULT_LANG_PREF = "auto"
        const val DEFAULT_PITCH = 1.0
        const val DEFAULT_RATE = 0.85

        private const val GOOGLE_TTS_PACKAGE = "com.google.android.tts"
        private const val PREFS_NAME = "vexsa_tts_prefs"
        private const val KEY_VOICE = "tts_voice_v4"
        private const val KEY_LANG = "tts_lang"

        private val ALLOWED_VOICES = mapOf(
            "aoede" to "Aoede",
            "kore" to "Kore",
            "zephyr" to "Zephyr",
            "leda" to "Leda"
        )

        private val ALLOWED_LANGS = setOf("auto", "ar-EG", "en-US", "fr-FR")

        private val MALE_VOICE_TOKENS = listOf(
            "male", "ard", "maged", "majed", "tarik", "omar", "hamed", "shakir",
            "bassel", "ahmed", "ali", "tpd", "iol", "iom", "rjs", "gba", "gbb", "gbd",
            "frd", "frb", "enc", "end"
        )

        private val FEMALE_VOICE_TOKENS = listOf(
            "female", "wavenet-a", "wavenet-c", "wavenet-d", "wavenet-e", "wavenet-f",
            "neural2-a", "neural2-c", "neural2-e", "neural2-f", "neural2-g", "neural2-h",
            "ara", "arz", "salma", "laila", "layla", "hoda", "amira", "zariyah", "fatima",
            "samantha", "jenny", "aria", "amelie", "marie", "celine", "iob", "sfb", "sfg-f",
            "tpf", "tpc", "gba-f", "en-us-x-sfg", "en-us-x-tpf"
        )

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
            if (prefs.contains("tts_voice_v3") || prefs.contains("tts_voice_v2") || prefs.contains("tts_voice_v1")) {
                prefs.edit()
                    .remove("tts_voice_v1")
                    .remove("tts_voice_v2")
                    .remove("tts_voice_v3")
                    .apply()
            }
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

    private var fallbackTts: TextToSpeech? = null
    @Volatile private var fallbackTtsReady = false
    @Volatile private var fallbackInitInProgress = false
    private var pendingFallbackAction: (() -> Unit)? = null

    init {
        ensureSpeakerVolumeAudible()
        ensureFallbackTts()
    }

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

    private fun ensureFallbackTts(onReady: (() -> Unit)? = null) {
        if (fallbackTtsReady && fallbackTts != null) {
            onReady?.invoke()
            return
        }
        if (onReady != null) {
            pendingFallbackAction = onReady
        }
        if (fallbackInitInProgress) return
        fallbackInitInProgress = true

        mainHandler.post {
            try {
                val initListener = TextToSpeech.OnInitListener { status ->
                    fallbackInitInProgress = false
                    if (status == TextToSpeech.SUCCESS) {
                        fallbackTtsReady = true
                        fallbackTts?.setAudioAttributes(buildSpeechAudioAttributes())
                        val action = pendingFallbackAction
                        pendingFallbackAction = null
                        action?.invoke()
                    } else {
                        fallbackTtsReady = false
                        // Retry with default system engine if Google TTS package was unavailable
                        if (fallbackTts != null) {
                            try {
                                fallbackTts?.shutdown()
                            } catch (_: Exception) {
                            }
                            fallbackTts = null
                        }
                        try {
                            fallbackTts = TextToSpeech(context.applicationContext) { fallbackStatus ->
                                fallbackTtsReady = fallbackStatus == TextToSpeech.SUCCESS
                                if (fallbackTtsReady) {
                                    fallbackTts?.setAudioAttributes(buildSpeechAudioAttributes())
                                    val action = pendingFallbackAction
                                    pendingFallbackAction = null
                                    action?.invoke()
                                } else {
                                    pendingFallbackAction = null
                                }
                            }
                        } catch (_: Exception) {
                            pendingFallbackAction = null
                        }
                    }
                }
                fallbackTts = TextToSpeech(context.applicationContext, initListener, GOOGLE_TTS_PACKAGE)
            } catch (_: Exception) {
                fallbackInitInProgress = false
                try {
                    fallbackTts = TextToSpeech(context.applicationContext) { status ->
                        fallbackTtsReady = status == TextToSpeech.SUCCESS
                        if (fallbackTtsReady) {
                            fallbackTts?.setAudioAttributes(buildSpeechAudioAttributes())
                            val action = pendingFallbackAction
                            pendingFallbackAction = null
                            action?.invoke()
                        } else {
                            pendingFallbackAction = null
                        }
                    }
                } catch (_: Exception) {
                    pendingFallbackAction = null
                }
            }
        }
    }

    private fun pickFemaleVoiceForLocale(tts: TextToSpeech, targetLang: String): Voice? {
        val voices = try {
            tts.voices ?: return null
        } catch (_: Exception) {
            return null
        }
        if (voices.isEmpty()) return null

        val norm = targetLang.replace('_', '-').lowercase(Locale.ROOT)
        val baseLang = norm.substringBefore('-')

        fun score(v: Voice): Int {
            val vLocale = v.locale?.toLanguageTag()?.lowercase(Locale.ROOT) ?: ""
            val vLang = v.locale?.language?.lowercase(Locale.ROOT) ?: ""
            val vName = v.name.lowercase(Locale.ROOT)
            val isMale = MALE_VOICE_TOKENS.any { vName.contains(it) }
            val isFemale = FEMALE_VOICE_TOKENS.any { vName.contains(it) }

            var s = 0
            if (vLocale == norm) s += 100
            else if (vLang == baseLang) s += 70
            else if (vLang == "en") s += 10
            if (isFemale) s += 55
            if (!isMale) s += 25 else s -= 120
            if (v.quality >= Voice.QUALITY_HIGH) s += 15
            if (!v.isNetworkConnectionRequired) s += 5
            return s
        }

        val matching = voices.filter {
            val vLang = it.locale?.language?.lowercase(Locale.ROOT) ?: ""
            vLang == baseLang
        }
        val pool = if (matching.isNotEmpty()) matching else voices.toList()
        return pool.maxByOrNull { score(it) }
    }

    private fun speakViaGoogleFallback(
        text: String,
        targetLang: String,
        myGen: Int,
        onComplete: (() -> Unit)?
    ) {
        ensureFallbackTts {
            mainHandler.post {
                if (myGen != playGeneration.get()) return@post
                val tts = fallbackTts ?: run {
                    onComplete?.invoke()
                    return@post
                }
                try {
                    val locale = when (normalizeLangPref(targetLang)) {
                        "ar-EG" -> Locale("ar", "EG")
                        "fr-FR" -> Locale.FRANCE
                        else -> Locale.US
                    }
                    tts.setAudioAttributes(buildSpeechAudioAttributes())
                    val langResult = tts.setLanguage(locale)
                    if (langResult == TextToSpeech.LANG_MISSING_DATA ||
                        langResult == TextToSpeech.LANG_NOT_SUPPORTED
                    ) {
                        val baseLocale = Locale(locale.language)
                        val baseResult = tts.setLanguage(baseLocale)
                        if (baseResult == TextToSpeech.LANG_MISSING_DATA ||
                            baseResult == TextToSpeech.LANG_NOT_SUPPORTED
                        ) {
                            tts.setLanguage(Locale.US)
                        }
                    }

                    val femaleVoice = pickFemaleVoiceForLocale(tts, targetLang)
                    if (femaleVoice != null) {
                        tts.voice = femaleVoice
                    }

                    tts.setPitch(1.08f)
                    tts.setSpeechRate(0.95f)
                    ensureSpeakerVolumeAudible()
                    requestTransientAudioFocus()

                    val utteranceId = "vexsa_${UUID.randomUUID()}"
                    tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                        override fun onStart(id: String?) {}
                        override fun onDone(id: String?) {
                            if (id == utteranceId) {
                                mainHandler.post {
                                    abandonAudioFocus()
                                    if (myGen == playGeneration.get()) onComplete?.invoke()
                                }
                            }
                        }
                        @Deprecated("Deprecated in Java")
                        override fun onError(id: String?) {
                            if (id == utteranceId) {
                                mainHandler.post {
                                    abandonAudioFocus()
                                    if (myGen == playGeneration.get()) onComplete?.invoke()
                                }
                            }
                        }
                    })

                    val params = Bundle().apply {
                        putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC)
                        putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f)
                    }
                    val speakRes = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
                    if (speakRes == TextToSpeech.ERROR) {
                        abandonAudioFocus()
                        onErrorCallback?.invoke("Android Google TTS speak() returned ERROR")
                        if (myGen == playGeneration.get()) onComplete?.invoke()
                    }
                } catch (e: Exception) {
                    abandonAudioFocus()
                    onErrorCallback?.invoke(e.message ?: "Android Google TTS playback failed")
                    if (myGen == playGeneration.get()) onComplete?.invoke()
                }
            }
        }
    }

    var onErrorCallback: ((String) -> Unit)? = null

    fun speakFallbackOnly(text: String, langOverride: String? = null, onComplete: (() -> Unit)? = null): Boolean {
        val clean = sanitizeForSpeech(text)
        if (clean.isEmpty()) {
            mainHandler.post { onComplete?.invoke() }
            return false
        }
        val myGen = playGeneration.incrementAndGet()
        stopActivePlaybackOnly()
        ensureSpeakerVolumeAudible()
        val targetLang = if (!langOverride.isNullOrBlank()) {
            normalizeLangPref(langOverride)
        } else {
            resolveSpeechLocale(context)
        }
        speakViaGoogleFallback(clean, targetLang, myGen, onComplete)
        return true
    }

    private fun sanitizeForSpeech(text: String): String {
        val raw = text.trim()
        if (raw.length <= 500) return raw
        val slice = raw.substring(0, 500)
        val stopIdx = maxOf(
            slice.lastIndexOf('.'),
            slice.lastIndexOf('!'),
            slice.lastIndexOf('?'),
            slice.lastIndexOf('؟')
        )
        return if (stopIdx >= 220) slice.substring(0, stopIdx + 1).trim()
        else slice.substringBeforeLast(' ', slice).trim()
    }

    @Volatile private var lastHttpStatus: Int = 0

    fun speak(text: String, onComplete: (() -> Unit)? = null) {
        val clean = sanitizeForSpeech(text)
        if (clean.isEmpty()) {
            mainHandler.post { onComplete?.invoke() }
            return
        }

        val myGen = playGeneration.incrementAndGet()
        stopActivePlaybackOnly()
        ensureSpeakerVolumeAudible()

        val selectedVoice = loadVoice(context)
        val targetLang = resolveSpeechLocale(context)

        executor.execute {
            lastHttpStatus = 0
            val wavFile = fetchGeminiWav(clean, selectedVoice, targetLang)
            if (myGen != playGeneration.get()) {
                wavFile?.delete()
                return@execute
            }

            if (wavFile != null && wavFile.length() > 44L) {
                playWavFile(wavFile, myGen, onComplete) {
                    if (myGen == playGeneration.get()) {
                        onErrorCallback?.invoke("Gemini Aoede audio decode failed — using Google voice")
                        speakViaGoogleFallback(clean, targetLang, myGen, onComplete)
                    }
                }
            } else {
                // Gemini Aoede failed or timed out -> fall back to female Google TTS so Vexsa never stays silent.
                // Do not show 429 quota popups to the user.
                if (lastHttpStatus != 429) {
                    onErrorCallback?.invoke("Gemini Aoede voice unavailable — using female Google TTS")
                }
                speakViaGoogleFallback(clean, targetLang, myGen, onComplete)
            }
        }
    }

    private fun fetchGeminiWav(text: String, voice: String, lang: String): File? {
        var conn: HttpURLConnection? = null
        return try {
            val endpoint = URL("${BuildConfig.VEXSA_URL.trimEnd('/')}/api/tts")
            conn = (endpoint.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 9000
                readTimeout = 9000
                useCaches = false
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                setRequestProperty("Cache-Control", "no-cache, no-store")
                setRequestProperty("X-Vexsa-Client", "android-apk-v${BuildConfig.VERSION_CODE}")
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

            lastHttpStatus = conn.responseCode
            if (lastHttpStatus != HttpURLConnection.HTTP_OK) {
                val errBody = try {
                    conn.errorStream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }?.take(500) ?: ""
                } catch (_: Exception) {
                    ""
                }
                android.util.Log.e(
                    "VexsaTTS",
                    "APK /api/tts failed HTTP $lastHttpStatus url=$endpoint body=$errBody"
                )
                return null
            }

            val contentType = conn.getHeaderField("Content-Type")?.lowercase(Locale.ROOT) ?: ""
            if (contentType.contains("text/html") || contentType.contains("application/json")) {
                return null
            }

            val returnedVoice = conn.getHeaderField("X-TTS-Voice")?.trim()
            val validVoices = setOf("leda", "kore", "zephyr", "callirrhoe", "aoede")
            if (!returnedVoice.isNullOrEmpty() && !returnedVoice.equals(voice, ignoreCase = true) && returnedVoice.lowercase(Locale.ROOT) !in validVoices) {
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
                ensureSpeakerVolumeAudible()
                requestTransientAudioFocus()
                activeTempFile = file
                val player = MediaPlayer().apply {
                    setAudioAttributes(buildSpeechAudioAttributes())
                    setDataSource(file.absolutePath)
                    setVolume(1.0f, 1.0f)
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
            try {
                fallbackTts?.stop()
            } catch (_: Exception) {
            }
        }
    }

    fun clearCachedAudio() {
        try {
            context.cacheDir?.listFiles()?.forEach { file ->
                if (file.name.startsWith("vexsa_gemini_") && file.name.endsWith(".wav")) {
                    file.delete()
                }
            }
        } catch (_: Exception) {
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
        mainHandler.post {
            try {
                fallbackTts?.shutdown()
            } catch (_: Exception) {
            }
            fallbackTts = null
            fallbackTtsReady = false
        }
        executor.shutdownNow()
    }

    fun ensureSpeakerVolumeAudible() {
        try {
            audioManager.mode = AudioManager.MODE_NORMAL
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                audioManager.adjustStreamVolume(
                    AudioManager.STREAM_MUSIC,
                    AudioManager.ADJUST_UNMUTE,
                    0
                )
            }
            val cur = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC)
            val max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
            if (cur == 0 && max > 0) {
                audioManager.setStreamVolume(
                    AudioManager.STREAM_MUSIC,
                    (max * 0.6f).toInt().coerceAtLeast(1),
                    0
                )
            }
        } catch (_: Exception) {
        }
    }

    private fun buildSpeechAudioAttributes(): AudioAttributes {
        return AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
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
