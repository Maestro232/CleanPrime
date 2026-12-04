package com.hession.cleanprime.ui

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.preference.PreferenceManager
import com.hession.cleanprime.databinding.ActivityWatchBinding

class WatchActivity : AppCompatActivity() {
    private lateinit var binding: ActivityWatchBinding

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityWatchBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val prefs = PreferenceManager.getDefaultSharedPreferences(this)
        val manifestUrl = prefs.getString("manifest_url", "") ?: ""

        setupWebView()
        injectScript(manifestUrl)
        binding.webView.loadUrl("https://www.primevideo.com")
    }

    private fun setupWebView() {
        binding.webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
        }
        binding.webView.webChromeClient = WebChromeClient()
        binding.webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                // Re-inject on navigation if needed
            }
        }
    }

    private fun injectScript(manifestUrl: String) {
        // Placeholder: full multi-variant content script can be injected here
        // (same logic as CleanPrime-Edge content.js)
        val js = """
            console.log('CleanPrime Fire injected. Manifest: ${manifestUrl.replace("\"", "\\\"")}');
            // Full filter + picker logic from CleanPrime-Edge goes here
        """.trimIndent()
        binding.webView.evaluateJavascript(js, null)
    }

    override fun onBackPressed() {
        if (binding.webView.canGoBack()) binding.webView.goBack()
        else super.onBackPressed()
    }
}
