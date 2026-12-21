package com.vexsa.ai

import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.media.MediaPlayer
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import android.util.Base64
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.Locale
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import kotlin.random.Random

/**
 * Server-backed TTS speaker defaulting to Microsoft Azure Neural Egyptian Arabic "ar-EG-SalmaNeural",
 * supporting Shakir (ar-EG-ShakirNeural) and optional Aoede (Gemini), with silent fallback to Android Google TTS.
 */
class EgyptianTtsSpeaker(private val context: Context) {
    companion object {
        const val DEFAULT_GEMINI_TTS_VOICE = "Puck"
        const val DEFAULT_LANG_PREF = "auto"
        const val DEFAULT_PITCH = 1.0
        const val DEFAULT_RATE = 0.85

        private const val GOOGLE_TTS_PACKAGE = "com.google.android.tts"
        private const val PREFS_NAME = "vexsa_tts_prefs"
        private const val KEY_VOICE = "tts_voice_v9"
        private const val KEY_LANG = "tts_lang"

        private val ALLOWED_VOICES = mapOf(
            "puck" to "Puck",
            "leda" to "Leda",
            "aoede" to "Aoede",
            "zephyr" to "Zephyr",
            "callirrhoe" to "Callirrhoe",
            "kore" to "Kore"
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
            val clean = raw?.trim()?.lowercase(Locale.ROOT) ?: return DEFAULT_GEMINI_TTS_VOICE
            return ALLOWED_VOICES[clean] ?: DEFAULT_GEMINI_TTS_VOICE
        }

        fun normalizeLangPref(raw: String?): String {
            val clean = raw?.trim()?.replace('_', '-') ?: return DEFAULT_LANG_PREF
            if (clean in ALLOWED_LANGS) return clean
            val lower = clean.lowercase(Locale.ROOT)
            return when {
                lower == "auto" -> "auto"
                lower.startsWith("ar") -> "ar-EG"
                lower.startsWith("fr") -> "fr-FR"
                lower.startsWith("en") -> "en-US"
                Regex("^[a-z]{2,3}(-[a-z0-9]{2,4})?$").matches(lower) -> clean
                else -> DEFAULT_LANG_PREF
            }
        }

        fun detectLocaleForText(text: String, fallbackLocale: String): String {
            val clean = text.trim()
            if (clean.isEmpty()) return fallbackLocale
            if (Regex("[\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF]").containsMatchIn(clean)) return "ar-EG"
            if (Regex("[\\u0400-\\u04FF]").containsMatchIn(clean)) return "ru-RU"
            if (Regex("[\\u0370-\\u03FF]").containsMatchIn(clean)) return "el-GR"
            if (Regex("[\\u3040-\\u30FF]").containsMatchIn(clean)) return "ja-JP"
            if (Regex("[\\uAC00-\\uD7AF]").containsMatchIn(clean)) return "ko-KR"
            if (Regex("[\\u4E00-\\u9FFF]").containsMatchIn(clean)) return "zh-CN"
            if (Regex("[\\u0900-\\u097F]").containsMatchIn(clean)) return "hi-IN"
            if (Regex("[ğışİ]").containsMatchIn(clean) ||
                Regex("\\b(merhaba|selam|teşekkür|nasılsın|lütfen|evet|hayır)\\b", RegexOption.IGNORE_CASE).containsMatchIn(clean)) return "tr-TR"
            if (Regex("ß").containsMatchIn(clean) ||
                Regex("\\b(hallo|guten|danke|bitte|wie\\s+geht|ich\\s+bin|nicht)\\b", RegexOption.IGNORE_CASE).containsMatchIn(clean)) return "de-DE"
            if (Regex("[œæàâèêëîïôùûÿ]", RegexOption.IGNORE_CASE).containsMatchIn(clean) ||
                Regex("\\b(bonjour|salut|merci|comment|je\\s+suis)\\b", RegexOption.IGNORE_CASE).containsMatchIn(clean)) return "fr-FR"
            if (Regex("[¿¡ñ]", RegexOption.IGNORE_CASE).containsMatchIn(clean) ||
                Regex("\\b(hola|gracias|por\\s+favor|buenos)\\b", RegexOption.IGNORE_CASE).containsMatchIn(clean)) return "es-ES"
            if (Regex("[a-zA-Z]").containsMatchIn(clean)) return "en-US"
            return fallbackLocale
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
            if (prefs.contains("tts_voice_v7") || prefs.contains("tts_voice_v6") || prefs.contains("tts_voice_v5") || prefs.contains("tts_voice_v4") || prefs.contains("tts_voice_v3") || prefs.contains("tts_voice_v2") || prefs.contains("tts_voice_v1")) {
                prefs.edit()
                    .remove("tts_voice_v1")
                    .remove("tts_voice_v2")
                    .remove("tts_voice_v3")
                    .remove("tts_voice_v4")
                    .remove("tts_voice_v5")
                    .remove("tts_voice_v6")
                    .remove("tts_voice_v7")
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
    private var activeAudioTrack: AudioTrack? = null
    private var activeTempFile: File? = null
    @Volatile private var activeConnection: HttpURLConnection? = null
    private var focusRequest: AudioFocusRequest? = null

    private var fallbackTts: TextToSpeech? = null
    @Volatile private var fallbackTtsReady = false
    @Volatile private var fallbackInitInProgress = false
    @Volatile private var activeTtsEnginePackage: String? = null
    private val pendingFallbackActions = mutableListOf<() -> Unit>()
    private val fallbackLock = Any()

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

    private fun isPackageInstalled(packageName: String): Boolean {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.packageManager.getPackageInfo(
                    packageName,
                    PackageManager.PackageInfoFlags.of(0)
                )
            } else {
                @Suppress("DEPRECATION")
                context.packageManager.getPackageInfo(packageName, 0)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun drainPendingFallbackActions(ready: Boolean) {
        val actions = synchronized(fallbackLock) {
            val copy = pendingFallbackActions.toList()
            pendingFallbackActions.clear()
            fallbackInitInProgress = false
            copy
        }
        if (ready) {
            actions.forEach { action -> mainHandler.post(action) }
        } else {
            actions.forEach { action -> mainHandler.post(action) }
        }
    }

    private fun ensureFallbackTts(onReady: (() -> Unit)? = null) {
        synchronized(fallbackLock) {
            if (fallbackTtsReady && fallbackTts != null) {
                if (onReady != null) mainHandler.post(onReady)
                return
            }
            if (onReady != null) {
                pendingFallbackActions.add(onReady)
            }
            if (fallbackInitInProgress) return
            fallbackInitInProgress = true
        }

        mainHandler.post {
            val initDefaultEngine: () -> Unit = {
                try {
                    fallbackTts?.shutdown()
                } catch (_: Exception) {
                }
                fallbackTts = null
                try {
                    fallbackTts = TextToSpeech(context.applicationContext) { fallbackStatus ->
                        if (fallbackStatus == TextToSpeech.SUCCESS && fallbackTts != null) {
                            fallbackTtsReady = true
                            activeTtsEnginePackage = fallbackTts?.defaultEngine
                            fallbackTts?.setAudioAttributes(buildSpeechAudioAttributes())
                            Log.i("VexsaTTS", "Fallback TTS initialized with default engine=$activeTtsEnginePackage")
                            drainPendingFallbackActions(true)
                        } else {
                            fallbackTtsReady = false
                            activeTtsEnginePackage = null
                            Log.e("VexsaTTS", "Fallback TTS failed to initialize (status=$fallbackStatus)")
                            drainPendingFallbackActions(false)
                        }
                    }
                } catch (e: Exception) {
                    fallbackTtsReady = false
                    activeTtsEnginePackage = null
                    Log.e("VexsaTTS", "Fallback TTS constructor exception: ${e.message}")
                    drainPendingFallbackActions(false)
                }
            }

            if (isPackageInstalled(GOOGLE_TTS_PACKAGE)) {
                try {
                    fallbackTts = TextToSpeech(context.applicationContext, { status ->
                        if (status == TextToSpeech.SUCCESS && fallbackTts != null) {
                            fallbackTtsReady = true
                            activeTtsEnginePackage = GOOGLE_TTS_PACKAGE
                            fallbackTts?.setAudioAttributes(buildSpeechAudioAttributes())
                            Log.i("VexsaTTS", "Fallback TTS initialized with Google TTS ($GOOGLE_TTS_PACKAGE)")
                            drainPendingFallbackActions(true)
                        } else {
                            Log.w("VexsaTTS", "Google TTS init returned status=$status, retrying default engine")
                            fallbackTtsReady = false
                            initDefaultEngine()
                        }
                    }, GOOGLE_TTS_PACKAGE)
                } catch (e: Exception) {
                    Log.w("VexsaTTS", "Google TTS init threw ${e.message}, retrying default engine")
                    initDefaultEngine()
                }
            } else {
                Log.w("VexsaTTS", "$GOOGLE_TTS_PACKAGE not installed, using system default TTS engine")
                initDefaultEngine()
            }
        }
    }

    private fun pickInstalledFemaleVoice(tts: TextToSpeech, targetLocale: Locale): Voice? {
        val voices = try {
            tts.voices ?: return null
        } catch (_: Exception) {
            return null
        }
        if (voices.isEmpty()) return null

        val norm = targetLocale.toLanguageTag().replace('_', '-').lowercase(Locale.ROOT)
        val baseLang = targetLocale.language.lowercase(Locale.ROOT)

        val installedForLang = voices.filter { v ->
            val vLang = v.locale?.language?.lowercase(Locale.ROOT) ?: ""
            val features = try { v.features ?: emptySet() } catch (_: Exception) { emptySet() }
            val notInstalled = features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)
            vLang == baseLang && !notInstalled
        }
        if (installedForLang.isEmpty()) return null

        fun score(v: Voice): Int {
            val vLocale = v.locale?.toLanguageTag()?.lowercase(Locale.ROOT) ?: ""
            val vName = v.name.lowercase(Locale.ROOT)
            val isMale = MALE_VOICE_TOKENS.any { vName.contains(it) }
            val isFemale = FEMALE_VOICE_TOKENS.any { vName.contains(it) }

            var s = 0
            if (vLocale == norm) s += 100 else s += 60
            if (isFemale) s += 55
            if (!isMale) s += 25 else s -= 120
            if (v.quality >= Voice.QUALITY_HIGH) s += 15
            if (!v.isNetworkConnectionRequired) s += 10
            return s
        }

        return installedForLang.maxByOrNull { score(it) }
    }

    private fun resolveBestInstalledLocale(tts: TextToSpeech, targetLang: String): Pair<Locale, Int> {
        val pref = normalizeLangPref(targetLang)
        val candidates = when (pref) {
            "ar-EG" -> listOf(
                Locale("ar", "EG"),
                Locale("ar", "SA"),
                Locale("ar"),
                Locale.US
            )
            "fr-FR" -> listOf(Locale.FRANCE, Locale.FRENCH, Locale.US)
            else -> listOf(Locale.US, Locale.ENGLISH)
        }
        for (loc in candidates) {
            val avail = try {
                tts.isLanguageAvailable(loc)
            } catch (_: Exception) {
                TextToSpeech.LANG_NOT_SUPPORTED
            }
            if (avail >= TextToSpeech.LANG_AVAILABLE) {
                val res = try {
                    tts.setLanguage(loc)
                } catch (_: Exception) {
                    TextToSpeech.LANG_NOT_SUPPORTED
                }
                if (res >= TextToSpeech.LANG_AVAILABLE) {
                    return Pair(loc, res)
                }
            }
        }
        val fallbackLoc = tts.defaultVoice?.locale ?: Locale.getDefault()
        val fallbackRes = try {
            tts.setLanguage(fallbackLoc)
        } catch (_: Exception) {
            TextToSpeech.LANG_NOT_SUPPORTED
        }
        return Pair(fallbackLoc, fallbackRes)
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
                val tts = fallbackTts
                if (!fallbackTtsReady || tts == null) {
                    val enginesCount = try { fallbackTts?.engines?.size ?: 0 } catch (_: Exception) { 0 }
                    val msg = "Android TTS engine not ready (engines=$enginesCount, pkg=${activeTtsEnginePackage ?: "none"})"
                    Log.w("VexsaTTS", msg)
                    onComplete?.invoke()
                    return@post
                }
                try {
                    val installedEngines = try { tts.engines ?: emptyList() } catch (_: Exception) { emptyList() }
                    if (installedEngines.isEmpty() && !isPackageInstalled(GOOGLE_TTS_PACKAGE)) {
                        Log.w("VexsaTTS", "No Android TTS engine installed on device")
                        onComplete?.invoke()
                        return@post
                    }

                    tts.setAudioAttributes(buildSpeechAudioAttributes())
                    val (activeLocale, langResult) = resolveBestInstalledLocale(tts, targetLang)
                    val femaleVoice = pickInstalledFemaleVoice(tts, activeLocale)
                    if (femaleVoice != null) {
                        try {
                            tts.voice = femaleVoice
                        } catch (_: Exception) {
                        }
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

                    // Attempt 1: Selected locale + installed female voice
                    var speakRes = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
                    // Attempt 2: Retry using engine default voice for activeLocale (without custom Voice override)
                    if (speakRes == TextToSpeech.ERROR) {
                        tts.setLanguage(activeLocale)
                        speakRes = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
                    }
                    // Attempt 3: Retry with Locale.US if regional voice data was incomplete
                    if (speakRes == TextToSpeech.ERROR && activeLocale.language != "en") {
                        tts.setLanguage(Locale.US)
                        speakRes = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
                    }

                    if (speakRes == TextToSpeech.ERROR) {
                        abandonAudioFocus()
                        val msg = "Android TTS speak() failed (engine=${activeTtsEnginePackage ?: "default"}, locale=${activeLocale.toLanguageTag()}, langAvail=$langResult)"
                        Log.w("VexsaTTS", msg)
                        if (myGen == playGeneration.get()) onComplete?.invoke()
                    }
                } catch (e: Exception) {
                    abandonAudioFocus()
                    val msg = e.message ?: "Android Google TTS playback failed"
                    Log.w("VexsaTTS", "Android TTS exception: $msg")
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
        val baseLang = if (!langOverride.isNullOrBlank()) {
            normalizeLangPref(langOverride)
        } else {
            resolveSpeechLocale(context)
        }
        val targetLang = detectLocaleForText(clean, if (baseLang == "auto") resolveSpeechLocale(context) else baseLang)
        speakViaGoogleFallback(clean, targetLang, myGen, onComplete)
        return true
    }

    private fun sanitizeForSpeech(text: String): String {
        val raw = text.trim()
        if (raw.length <= 3000) return raw
        val slice = raw.substring(0, 3000)
        val stopIdx = maxOf(
            slice.lastIndexOf('.'),
            slice.lastIndexOf('!'),
            slice.lastIndexOf('?'),
            slice.lastIndexOf('؟')
        )
        return if (stopIdx >= 1500) slice.substring(0, stopIdx + 1).trim()
        else slice.substringBeforeLast(' ', slice).trim()
    }

    @Volatile private var lastHttpStatus: Int = 0
    @Volatile private var lastErrorDetail: String = ""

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
        val targetLang = detectLocaleForText(clean, resolveSpeechLocale(context))

        executor.execute {
            lastHttpStatus = 0
            lastErrorDetail = ""
            val audioFile = fetchGeminiWav(clean, selectedVoice, targetLang)
            if (myGen != playGeneration.get()) {
                audioFile?.delete()
                return@execute
            }

            if (audioFile != null && audioFile.length() > 44L) {
                playWavFile(audioFile, myGen, onComplete) {
                    if (myGen == playGeneration.get()) {
                        Log.w("VexsaTTS", "Audio decode failed, falling back silently to Android Google TTS")
                        speakViaGoogleFallback(clean, targetLang, myGen, onComplete)
                    }
                }
            } else {
                Log.w("VexsaTTS", "Server TTS unavailable ($lastHttpStatus: $lastErrorDetail), falling back silently to Google TTS")
                speakViaGoogleFallback(clean, targetLang, myGen, onComplete)
            }
        }
    }

    fun playTtsAudioBase64(base64Audio: String, mimeType: String? = null): Boolean {
        if (base64Audio.isBlank()) return false
        return try {
            val cleanB64 = base64Audio.substringAfter("base64,", base64Audio)
            val bytes = Base64.decode(cleanB64, Base64.DEFAULT)
            if (bytes.size <= 44) return false
            val isWav = bytes.size >= 12 &&
                bytes[0] == 'R'.code.toByte() &&
                bytes[1] == 'I'.code.toByte() &&
                bytes[2] == 'F'.code.toByte() &&
                bytes[3] == 'F'.code.toByte()
            val ext = if (!isWav && (mimeType?.contains("mpeg", ignoreCase = true) == true || mimeType?.contains("mp3", ignoreCase = true) == true || !isWav)) {
                ".mp3"
            } else {
                ".wav"
            }
            val myGen = playGeneration.incrementAndGet()
            stopActivePlaybackOnly()
            ensureSpeakerVolumeAudible()
            val outFile = File.createTempFile("vexsa_tts_web_", ext, context.cacheDir)
            outFile.writeBytes(bytes)
            playWavFile(outFile, myGen, null) {
                Log.w("VexsaTTS", "Native playback failed for web audio clip")
            }
            true
        } catch (e: Exception) {
            Log.e("VexsaTTS", "playTtsAudioBase64 decode failed: ${e.message}")
            false
        }
    }

    fun playGeminiWavBase64(base64Wav: String): Boolean {
        return playTtsAudioBase64(base64Wav, null)
    }

    private fun parseServerErrorDetail(statusCode: Int, errBody: String): String {
        if (errBody.isBlank()) return "HTTP $statusCode: TTS request failed"
        if (errBody.contains("<!doctype", ignoreCase = true) || errBody.contains("<html", ignoreCase = true)) {
            return "HTTP $statusCode: TTS server temporarily unavailable"
        }
        return try {
            val json = JSONObject(errBody)
            val msg = json.optString("error").ifBlank { json.optString("message") }.trim()
            if (msg.isNotEmpty()) "HTTP $statusCode: $msg" else "HTTP $statusCode: ${errBody.take(220)}"
        } catch (_: Exception) {
            "HTTP $statusCode: ${errBody.take(220)}"
        }
    }

    private fun fetchGeminiWav(text: String, voice: String, lang: String): File? {
        var conn: HttpURLConnection? = null
        return try {
            val endpoint = URL("${BuildConfig.VEXSA_URL.trimEnd('/')}/api/tts")
            conn = (endpoint.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 9000
                readTimeout = 20000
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
                    conn.errorStream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }?.take(600) ?: ""
                } catch (_: Exception) {
                    ""
                }
                lastErrorDetail = parseServerErrorDetail(lastHttpStatus, errBody)
                Log.w(
                    "VexsaTTS",
                    "APK /api/tts unavailable HTTP $lastHttpStatus url=$endpoint detail=$lastErrorDetail"
                )
                return null
            }

            val contentType = conn.getHeaderField("Content-Type")?.lowercase(Locale.ROOT) ?: ""
            if (contentType.contains("text/html") || contentType.contains("application/json")) {
                return null
            }

            val returnedVoice = conn.getHeaderField("X-TTS-Voice")?.trim()
            val validVoices = setOf(
                "puck",
                "leda",
                "aoede",
                "zephyr",
                "callirrhoe",
                "kore",
                "ar-sa-zariyahneural",
                "en-us-arianeural"
            )
            if (!returnedVoice.isNullOrEmpty() && !returnedVoice.equals(DEFAULT_GEMINI_TTS_VOICE, ignoreCase = true) && returnedVoice.lowercase(Locale.ROOT) !in validVoices) {
                return null
            }

            val ext = if (contentType.contains("mpeg") || contentType.contains("mp3")) ".mp3" else ".wav"
            val outFile = File.createTempFile("vexsa_tts_", ext, context.cacheDir)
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
        val isMp3 = file.name.endsWith(".mp3", ignoreCase = true)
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
                        if (isMp3) {
                            cleanupTempFile(file)
                            abandonAudioFocus()
                            onDecodeFailed()
                        } else {
                            playWavViaAudioTrack(file, myGen, onComplete, onDecodeFailed)
                        }
                        true
                    }
                    prepare()
                    start()
                }
                mediaPlayer = player
            } catch (_: Exception) {
                if (isMp3) {
                    cleanupTempFile(file)
                    abandonAudioFocus()
                    onDecodeFailed()
                } else {
                    playWavViaAudioTrack(file, myGen, onComplete, onDecodeFailed)
                }
            }
        }
    }

    private fun playWavViaAudioTrack(
        file: File,
        myGen: Int,
        onComplete: (() -> Unit)?,
        onDecodeFailed: () -> Unit
    ) {
        executor.execute {
            if (myGen != playGeneration.get() || !file.exists()) {
                cleanupTempFile(file)
                return@execute
            }
            var track: AudioTrack? = null
            try {
                val bytes = file.readBytes()
                if (bytes.size <= 44) {
                    cleanupTempFile(file)
                    mainHandler.post {
                        abandonAudioFocus()
                        onDecodeFailed()
                    }
                    return@execute
                }
                val isRiff = bytes[0] == 'R'.code.toByte() && bytes[1] == 'I'.code.toByte() &&
                    bytes[2] == 'F'.code.toByte() && bytes[3] == 'F'.code.toByte()
                var sampleRate = 24000
                var channels = 1
                var dataOffset = 0
                var dataSize = bytes.size

                if (isRiff && bytes.size >= 44) {
                    val hdr = ByteBuffer.wrap(bytes, 0, 44).order(ByteOrder.LITTLE_ENDIAN)
                    channels = hdr.getShort(22).toInt().coerceIn(1, 2)
                    sampleRate = hdr.getInt(24).coerceIn(8000, 48000)
                    var pos = 12
                    while (pos + 8 <= bytes.size) {
                        val chunkId = String(bytes, pos, 4, Charsets.US_ASCII)
                        val chunkSize = ByteBuffer.wrap(bytes, pos + 4, 4).order(ByteOrder.LITTLE_ENDIAN).int
                        if (chunkId == "data") {
                            dataOffset = pos + 8
                            dataSize = chunkSize.coerceIn(0, bytes.size - dataOffset)
                            break
                        }
                        val nextPos = pos + 8 + chunkSize + (chunkSize and 1)
                        if (nextPos <= pos) break
                        pos = nextPos
                    }
                    if (dataOffset == 0) {
                        dataOffset = 44
                        dataSize = bytes.size - 44
                    }
                }

                if (dataSize <= 0) {
                    cleanupTempFile(file)
                    mainHandler.post {
                        abandonAudioFocus()
                        onDecodeFailed()
                    }
                    return@execute
                }

                val channelMask = if (channels == 2) AudioFormat.CHANNEL_OUT_STEREO else AudioFormat.CHANNEL_OUT_MONO
                val minBuf = AudioTrack.getMinBufferSize(sampleRate, channelMask, AudioFormat.ENCODING_PCM_16BIT)
                val bufSize = maxOf(minBuf, 4096)

                track = AudioTrack.Builder()
                    .setAudioAttributes(buildSpeechAudioAttributes())
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(sampleRate)
                            .setChannelMask(channelMask)
                            .build()
                    )
                    .setBufferSizeInBytes(bufSize)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build()

                activeAudioTrack = track
                ensureSpeakerVolumeAudible()
                track.setVolume(1.0f)
                track.play()

                var offset = dataOffset
                val end = dataOffset + dataSize
                val chunkLen = 4096
                while (offset < end && myGen == playGeneration.get()) {
                    val toWrite = minOf(chunkLen, end - offset)
                    val written = track.write(bytes, offset, toWrite)
                    if (written <= 0) break
                    offset += written
                }

                try {
                    if (myGen == playGeneration.get()) track.stop()
                } catch (_: Exception) {
                }
                track.release()
                if (activeAudioTrack === track) activeAudioTrack = null
                cleanupTempFile(file)
                mainHandler.post {
                    abandonAudioFocus()
                    if (myGen == playGeneration.get()) {
                        onComplete?.invoke()
                    }
                }
            } catch (e: Exception) {
                Log.e("VexsaTTS", "AudioTrack playback failed: ${e.message}")
                try {
                    track?.release()
                } catch (_: Exception) {
                }
                if (activeAudioTrack === track) activeAudioTrack = null
                cleanupTempFile(file)
                mainHandler.post {
                    abandonAudioFocus()
                    if (myGen == playGeneration.get()) {
                        onDecodeFailed()
                    }
                }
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
        try {
            activeAudioTrack?.let { at ->
                if (at.playState == AudioTrack.PLAYSTATE_PLAYING) {
                    at.pause()
                    at.flush()
                }
                at.release()
            }
        } catch (_: Exception) {
        }
        activeAudioTrack = null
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
                if ((file.name.startsWith("vexsa_gemini_") || file.name.startsWith("vexsa_tts_")) &&
                    (file.name.endsWith(".wav") || file.name.endsWith(".mp3"))
                ) {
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
