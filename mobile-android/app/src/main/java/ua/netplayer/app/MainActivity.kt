package ua.netplayer.app

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.app.DownloadManager
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import ua.netplayer.app.BuildConfig
import android.widget.EditText
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.OnBackPressedDispatcher
import androidx.core.content.FileProvider
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : ComponentActivity() {

    companion object {
        const val DEFAULT_URL = "http://192.168.1.161:8090/?embedded=1"
    }

    private lateinit var root: FrameLayout
    private lateinit var web: WebView
    private var customView: View? = null
    private var customCallback: WebChromeClient.CustomViewCallback? = null

    /* місток для кнопок ↗/⤓: WebView не має Web Share API — поділ і збереження
       робить рідний Android (вибір Telegram/Viber/WhatsApp/пошти, DownloadManager) */
    inner class WebBridge {
        @JavascriptInterface
        fun shareText(title: String, url: String) {
            val i = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, title)
                putExtra(Intent.EXTRA_TEXT, "$title\n$url")
            }
            runOnUiThread { startActivity(Intent.createChooser(i, null)) }
        }

        @JavascriptInterface
        fun shareFile(name: String, url: String, link: String) {
            Thread {
                try {
                    val conn = URL(url).openConnection() as HttpURLConnection
                    conn.connectTimeout = 10000; conn.readTimeout = 60000
                    /* ім'я лишаємо РОДНЕ (кирилицю не ламаємо) — так у Telegram/Viber
                       файл видно під справжньою назвою; id-каталог виключає колізії */
                    val safe = name.replace(Regex("[\\\\/:*?\"<>|\\r\\n\\t]"), "_").trim().take(140)
                    val dir = File(cacheDir, "share/" + System.currentTimeMillis())
                    dir.mkdirs()
                    val f = File(dir, if (safe.contains(".")) safe else safe + ".jpg")
                    conn.inputStream.use { inp -> f.outputStream().use { inp.copyTo(it) } }
                    val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", f)
                    val i = Intent(Intent.ACTION_SEND).apply {
                        type = contentResolver.getType(uri) ?: "image/jpeg"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    runOnUiThread { startActivity(Intent.createChooser(i, null)) }
                } catch (e: Exception) {
                    android.util.Log.e("NETPLAYER", "shareFile fail: $e")
                    shareText(name, link) /* у найгіршому разі — хоча б посилання */
                }
            }.start()
        }

        @JavascriptInterface
        fun saveFile(name: String, url: String) {
            try {
                val req = DownloadManager.Request(Uri.parse(url)).apply {
                    setTitle(name)
                    setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
                    setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                }
                (getSystemService(DOWNLOAD_SERVICE) as DownloadManager).enqueue(req)
            } catch (e: Exception) {
                android.util.Log.e("NETPLAYER", "saveFile fail: $e")
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.addFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS)

        root = FrameLayout(this)
        web = WebView(this)
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            userAgentString = userAgentString + " NetPlayerApp/" + BuildConfig.VERSION_NAME
        }
        web.setBackgroundColor(0xFF0B0B10.toInt())
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true)
        web.addJavascriptInterface(WebBridge(), "NetPlayer")
        /* кеш поділу (часом по сотнях МБ) чистимо при кожному запуску */
        Thread { File(cacheDir, "share").deleteRecursively() }.start()

        web.webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                if (customView != null) { callback.onCustomViewHidden(); return }
                customView = view
                customCallback = callback
                view.layoutParams = FrameLayout.LayoutParams(-1, -1)
                root.addView(view)
                web.visibility = View.GONE
            }
            override fun onHideCustomView() {
                customView?.let { root.removeView(it) }
                customView = null
                customCallback = null
                web.visibility = View.VISIBLE
            }
        }

        web.webViewClient = object : WebViewClient() {
            override fun onReceivedError(view: WebView?, req: WebResourceRequest?, err: WebResourceError?) {
                if (req?.isForMainFrame == true) askServerUrl(getString(R.string.server_unreachable))
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (customView != null) {
                    customCallback?.onCustomViewHidden()
                } else if (web.canGoBack()) {
                    web.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        load()
        hideSystemUi()
    }

    @Suppress("DEPRECATION")
    private fun hideSystemUi() {
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(android.view.WindowInsets.Type.systemBars())
                it.systemBarsBehavior =
                    android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_STABLE)
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemUi()
    }

    private fun currentUrl(): String =
        getPreferences(MODE_PRIVATE).getString("url", DEFAULT_URL) ?: DEFAULT_URL

    private fun load() {
        val url = currentUrl().trim()
        web.loadUrl(if (url.startsWith("http")) url else "http://$url")
    }

    private fun askServerUrl(title: String) {
        val input = EditText(this)
        input.setText(currentUrl())
        input.setSingleLine()
        AlertDialog.Builder(this)
            .setTitle(title)
            .setView(input)
            .setPositiveButton(R.string.save) { _, _ ->
                val v = input.text.toString().trim()
                if (v.isNotEmpty()) {
                    getPreferences(MODE_PRIVATE).edit().putString("url", v).apply()
                    load()
                }
            }
            .setNegativeButton(R.string.back) { d, _ -> d.cancel() }
            .show()
    }

    override fun onResume() {
        super.onResume()
        // довге натискання на порожнє місце зверху = зміна адреси сервера
        root.setOnLongClickListener { askServerUrl(getString(R.string.server_address)); true }
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }
}
