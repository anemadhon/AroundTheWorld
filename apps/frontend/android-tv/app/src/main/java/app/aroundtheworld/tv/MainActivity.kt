package app.aroundtheworld.tv

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.KeyEvent
import android.webkit.JavascriptInterface
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity

class MainActivity : ComponentActivity() {
    private lateinit var webView: WebView

    // Ganti ke IP LAN Mac saat dev (misal http://192.168.1.10:3000/tv) atau URL produksi HTTPS
    private val appUrl = "http://10.0.2.2:3000/tv"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false // Izinkan suara otomatis ramah anak!
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            webViewClient = WebViewClient()
            addJavascriptInterface(TvBridge(), "AndroidTvBridge")
            isFocusable = true
            isFocusableInTouchMode = true
            requestFocus()
        }

        setContentView(webView)
        webView.loadUrl(appUrl)
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN) {
            val jsKey = when (event.keyCode) {
                KeyEvent.KEYCODE_DPAD_UP -> "ArrowUp"
                KeyEvent.KEYCODE_DPAD_DOWN -> "ArrowDown"
                KeyEvent.KEYCODE_DPAD_LEFT -> "ArrowLeft"
                KeyEvent.KEYCODE_DPAD_RIGHT -> "ArrowRight"
                KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER -> "Enter"
                KeyEvent.KEYCODE_BACK -> "Escape"
                KeyEvent.KEYCODE_1 -> "1"
                KeyEvent.KEYCODE_2 -> "2"
                KeyEvent.KEYCODE_3 -> "3"
                KeyEvent.KEYCODE_4 -> "4"
                else -> null
            }
            if (jsKey != null) {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new KeyboardEvent('keydown', { key: '$jsKey', bubbles: true }));",
                    null
                )
                if (jsKey == "Enter") {
                    webView.evaluateJavascript("document.activeElement && document.activeElement.click();", null)
                }
                return true
            }
        }
        return super.dispatchKeyEvent(event)
    }

    inner class TvBridge {
        @JavascriptInterface
        fun exitApp() {
            runOnUiThread { finish() }
        }
    }
}
