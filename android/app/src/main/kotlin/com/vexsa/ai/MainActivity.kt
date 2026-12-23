package com.vexsa.ai

import android.Manifest
import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var btnAlwaysOn: Button
    private lateinit var btnBatteryOpt: Button
    private lateinit var ttsSpeaker: EgyptianTtsSpeaker

    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingStartAfterPermission = false
    private var pendingWakeCommand: String? = null
    private var pageLoaded = false

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val micGranted = grants[Manifest.permission.RECORD_AUDIO] == true ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
        if (micGranted && pendingStartAfterPermission) {
            pendingStartAfterPermission = false
            startAlwaysOnInternal(speakConfirmation = true)
        } else if (!micGranted) {
            pendingStartAfterPermission = false
            Toast.makeText(
                this,
                "محتاجين إذن الميكروفون عشان فيكسا تسمعك وترد عليكي يا قمر",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = fileChooserCallback
        fileChooserCallback = null
        if (callback == null) return@registerForActivityResult
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        callback.onReceiveValue(uris)
    }

    private val wakeStateReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            when (intent.action) {
                VexsaWakeService.BROADCAST_STATE -> {
                    val running = intent.getBooleanExtra(VexsaWakeService.EXTRA_RUNNING, false)
                    updateAlwaysOnButton(running)
                    syncNativeStateToWebView(running)
                }
                VexsaWakeService.BROADCAST_WAKE_TRIGGERED -> {
                    val trailing = intent.getStringExtra(VexsaWakeService.EXTRA_TRAILING_COMMAND) ?: ""
                    deliverWakeToWebView(trailing)
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableWakeAndLockScreenDisplay()
        volumeControlStream = AudioManager.STREAM_MUSIC
        setContentView(R.layout.activity_main)

        ttsSpeaker = EgyptianTtsSpeaker(this).apply {
            onErrorCallback = { msg ->
                notifyWebViewTtsError(msg)
            }
        }
        ttsSpeaker.ensureSpeakerVolumeAudible()
        btnAlwaysOn = findViewById(R.id.btnAlwaysOnNative)
        btnBatteryOpt = findViewById(R.id.btnBatteryOptimize)
        webView = findViewById(R.id.vexsaWebView)

        setupWebView()
        setupButtons()
        setupBackNavigation()

        val filter = IntentFilter().apply {
            addAction(VexsaWakeService.BROADCAST_STATE)
            addAction(VexsaWakeService.BROADCAST_WAKE_TRIGGERED)
        }
        ContextCompat.registerReceiver(
            this,
            wakeStateReceiver,
            filter,
            ContextCompat.RECEIVER_NOT_EXPORTED
        )

        val savedAlwaysOn = VexsaWakeService.isAlwaysOnSaved(this)
        updateAlwaysOnButton(savedAlwaysOn)
        if (savedAlwaysOn && hasMicPermission()) {
            VexsaWakeService.startService(this)
        }

        val upgradePrefs = getSharedPreferences("vexsa_apk_upgrade", Context.MODE_PRIVATE)
        val lastVersionCode = upgradePrefs.getInt("last_version_code", 0)
        if (lastVersionCode != BuildConfig.VERSION_CODE) {
            webView.clearCache(true)
            webView.clearFormData()
            ttsSpeaker.clearCachedAudio()
            upgradePrefs.edit().putInt("last_version_code", BuildConfig.VERSION_CODE).apply()
        }

        handleWakeIntent(intent)
        webView.loadUrl(BuildConfig.VEXSA_URL)
    }

    override fun onResume() {
        super.onResume()
        volumeControlStream = AudioManager.STREAM_MUSIC
        ttsSpeaker.ensureSpeakerVolumeAudible()
        webView.onResume()
        webView.resumeTimers()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        enableWakeAndLockScreenDisplay()
        handleWakeIntent(intent)
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(wakeStateReceiver)
        } catch (_: Exception) {
        }
        ttsSpeaker.release()
        webView.destroy()
        super.onDestroy()
    }

    private fun enableWakeAndLockScreenDisplay() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
            val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
            km.requestDismissKeyguard(this, null)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                    WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
            )
        }
    }

    private fun handleWakeIntent(intent: Intent?) {
        if (intent == null) return
        if (intent.hasExtra(VexsaWakeService.EXTRA_TRAILING_COMMAND) ||
            intent.hasExtra(VexsaWakeService.EXTRA_WARM_REPLY)
        ) {
            val trailing = intent.getStringExtra(VexsaWakeService.EXTRA_TRAILING_COMMAND) ?: ""
            intent.removeExtra(VexsaWakeService.EXTRA_TRAILING_COMMAND)
            intent.removeExtra(VexsaWakeService.EXTRA_WARM_REPLY)
            deliverWakeToWebView(trailing)
        }
    }

    private fun setupButtons() {
        btnAlwaysOn.setOnClickListener {
            val running = VexsaWakeService.isAlwaysOnSaved(this)
            if (running) {
                VexsaWakeService.stopService(this)
                updateAlwaysOnButton(false)
                syncNativeStateToWebView(false)
            } else {
                requestPermissionsAndStartAlwaysOn()
            }
        }

        btnBatteryOpt.setOnClickListener {
            OemBatteryHelper.requestIgnoreBatteryOptimizations(this)
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString VexsaAndroidApp/1.0"
        }

        webView.addJavascriptInterface(VexsaAndroidBridge(), "VexsaAndroid")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url ?: return false
                val host = url.host ?: ""
                val vexsaHost = Uri.parse(BuildConfig.VEXSA_URL).host ?: ""
                return if (host == vexsaHost || host == "vexsaai.com" || host.endsWith(".vexsaai.com") || host.endsWith(".google.com") || host.endsWith(".supabase.co")) {
                    false
                } else {
                    startActivity(Intent(Intent.ACTION_VIEW, url))
                    true
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                pageLoaded = true
                val targetApkVersion = BuildConfig.VERSION_CODE
                view?.evaluateJavascript(
                    """
                    (function(){
                      try {
                        localStorage.removeItem('vexsa_tts_voice');
                        localStorage.removeItem('tts_voice');
                        localStorage.removeItem('vexsa_tts_voice_v1');
                        localStorage.removeItem('vexsa_tts_voice_v2');
                        localStorage.removeItem('vexsa_tts_voice_v3');
                        localStorage.removeItem('vexsa_tts_voice_v4');
                        localStorage.removeItem('vexsa_tts_voice_v5');
                        localStorage.removeItem('vexsa_tts_voice_v6');
                        localStorage.removeItem('vexsa_tts_voice_v7');
                        localStorage.removeItem('vexsa_tts_voice_v8');
                        localStorage.removeItem('vexsa_tts_voice_v9');
                        localStorage.removeItem('vexsa_selected_voice_uri_v1');
                        localStorage.setItem('vexsa_tts_voice_v10', 'Callirrhoe');
                        var v = String($targetApkVersion);
                        if (localStorage.getItem('vexsa_apk_cache_ver') !== v) {
                          localStorage.setItem('vexsa_apk_cache_ver', v);
                          var tasks = [];
                          if (window.caches && caches.keys) {
                            tasks.push(caches.keys().then(function(keys){
                              return Promise.all(keys.map(function(k){ return caches.delete(k); }));
                            }));
                          }
                          if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
                            tasks.push(navigator.serviceWorker.getRegistrations().then(function(regs){
                              return Promise.all(regs.map(function(r){ return r.unregister(); }));
                            }));
                          }
                          if (tasks.length > 0) {
                            Promise.all(tasks).finally(function(){ location.reload(); });
                          }
                        }
                      } catch (e) {}
                    })();
                    """.trimIndent(),
                    null
                )
                syncNativeStateToWebView(VexsaWakeService.isAlwaysOnSaved(this@MainActivity))
                val queuedWake = pendingWakeCommand
                if (queuedWake != null) {
                    pendingWakeCommand = null
                    deliverWakeToWebView(queuedWake)
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                val audioRequested = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                if (audioRequested && hasMicPermission()) {
                    request.grant(request.resources)
                } else if (audioRequested) {
                    requestPermissionsAndStartAlwaysOn()
                    request.deny()
                } else {
                    request.deny()
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = filePathCallback
                val chooser = fileChooserParams?.createIntent() ?: return false
                try {
                    fileChooserLauncher.launch(chooser)
                } catch (_: Exception) {
                    fileChooserCallback = null
                    return false
                }
                return true
            }
        }
    }

    private fun hasMicPermission(): Boolean {
        return ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
    }

    private fun requestPermissionsAndStartAlwaysOn() {
        val needed = mutableListOf<String>()
        if (!hasMicPermission()) {
            needed.add(Manifest.permission.RECORD_AUDIO)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            needed.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        if (needed.isNotEmpty()) {
            pendingStartAfterPermission = true
            permissionLauncher.launch(needed.toTypedArray())
        } else {
            startAlwaysOnInternal(speakConfirmation = true)
        }
    }

    private fun startAlwaysOnInternal(speakConfirmation: Boolean) {
        VexsaWakeService.startService(this)
        updateAlwaysOnButton(true)
        syncNativeStateToWebView(true)

        if (!OemBatteryHelper.isIgnoringBatteryOptimizations(this)) {
            OemBatteryHelper.requestIgnoreBatteryOptimizations(this)
        }

        if (speakConfirmation) {
            startService(
                Intent(this, VexsaWakeService::class.java).apply {
                    action = VexsaWakeService.ACTION_PAUSE_FOR_SPEECH
                }
            )
            ttsSpeaker.speak(ttsSpeaker.alwaysOnConfirmedReply) {
                if (VexsaWakeService.isAlwaysOnSaved(this)) {
                    startService(
                        Intent(this, VexsaWakeService::class.java).apply {
                            action = VexsaWakeService.ACTION_RESUME_LISTENING
                        }
                    )
                }
            }
        }
    }

    private fun updateAlwaysOnButton(active: Boolean) {
        runOnUiThread {
            if (active) {
                btnAlwaysOn.text = getString(R.string.always_on_active_label)
                btnAlwaysOn.backgroundTintList = ColorStateList.valueOf(
                    ContextCompat.getColor(this, R.color.vexsa_emerald)
                )
            } else {
                btnAlwaysOn.text = getString(R.string.keep_always_on_label)
                btnAlwaysOn.backgroundTintList = ColorStateList.valueOf(
                    ContextCompat.getColor(this, R.color.vexsa_accent)
                )
            }
        }
    }

    private fun syncNativeStateToWebView(active: Boolean) {
        if (!pageLoaded) return
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__vexsaNativeAlwaysOnChanged && window.__vexsaNativeAlwaysOnChanged($active);",
                null
            )
        }
    }

    private fun notifyWebViewTtsError(message: String) {
        if (!pageLoaded) return
        val quoted = JSONObject.quote(message)
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__vexsaNativeTtsError && window.__vexsaNativeTtsError($quoted);",
                null
            )
        }
    }

    private fun deliverWakeToWebView(trailingCommand: String) {
        if (!pageLoaded) {
            pendingWakeCommand = trailingCommand
            return
        }
        val quoted = JSONObject.quote(trailingCommand)
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__vexsaNativeWake && window.__vexsaNativeWake($quoted);",
                null
            )
        }
    }

    inner class VexsaAndroidBridge {
        @JavascriptInterface
        fun isNativeAndroid(): Boolean = true

        @JavascriptInterface
        fun isAlwaysOnRunning(): Boolean = VexsaWakeService.isAlwaysOnSaved(this@MainActivity)

        @JavascriptInterface
        fun startAlwaysOn() {
            runOnUiThread {
                requestPermissionsAndStartAlwaysOn()
            }
        }

        @JavascriptInterface
        fun stopAlwaysOn() {
            runOnUiThread {
                VexsaWakeService.stopService(this@MainActivity)
                updateAlwaysOnButton(false)
                syncNativeStateToWebView(false)
            }
        }

        @JavascriptInterface
        fun requestBatteryOptimization() {
            runOnUiThread {
                OemBatteryHelper.requestIgnoreBatteryOptimizations(this@MainActivity)
            }
        }

        @JavascriptInterface
        fun pauseWakeMicForSpeech() {
            if (!VexsaWakeService.isAlwaysOnSaved(this@MainActivity)) return
            startService(
                Intent(this@MainActivity, VexsaWakeService::class.java).apply {
                    action = VexsaWakeService.ACTION_PAUSE_FOR_SPEECH
                }
            )
        }

        @JavascriptInterface
        fun resumeWakeMic() {
            if (!VexsaWakeService.isAlwaysOnSaved(this@MainActivity)) return
            startService(
                Intent(this@MainActivity, VexsaWakeService::class.java).apply {
                    action = VexsaWakeService.ACTION_RESUME_LISTENING
                }
            )
        }

        @JavascriptInterface
        fun ensureAudioUnmuted() {
            ttsSpeaker.ensureSpeakerVolumeAudible()
        }

        @JavascriptInterface
        fun speak(text: String) {
            ttsSpeaker.speak(text)
        }

        @JavascriptInterface
        fun speakEgyptian(text: String) {
            ttsSpeaker.speak(text)
        }

        @JavascriptInterface
        fun speakFallbackTts(text: String, lang: String): Boolean {
            return try {
                ttsSpeaker.speakFallbackOnly(text, lang)
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun playTtsAudioBase64(base64Audio: String, mimeType: String): Boolean {
            return try {
                ttsSpeaker.playTtsAudioBase64(base64Audio, mimeType)
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun playGeminiWavBase64(base64Wav: String): Boolean {
            return try {
                ttsSpeaker.playGeminiWavBase64(base64Wav)
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun stopNativeSpeech() {
            ttsSpeaker.stop()
        }

        @JavascriptInterface
        fun setVoiceSettings(_voice: String, lang: String) {
            EgyptianTtsSpeaker.saveVoiceSettings(this@MainActivity, EgyptianTtsSpeaker.DEFAULT_GEMINI_TTS_VOICE, lang)
        }
    }
}
