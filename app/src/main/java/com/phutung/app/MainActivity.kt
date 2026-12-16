package com.phutung.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import java.io.File

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var cameraImageUri: Uri? = null
    private var pendingCameraLaunch = false
    private var pendingContent: String? = null

    private val cameraPermLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (pendingCameraLaunch) {
            pendingCameraLaunch = false
            if (granted) {
                launchCameraCapture()
            } else {
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = null
                cameraImageUri = null
            }
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris: Array<Uri>? = if (result.resultCode == Activity.RESULT_OK) {
            val data = result.data
            when {
                data?.clipData != null -> {
                    val clip = data.clipData!!
                    Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                }
                data?.data != null -> arrayOf(data.data!!)
                cameraImageUri != null -> arrayOf(cameraImageUri!!)
                else -> null
            }
        } else {
            null
        }
        fileChooserCallback?.onReceiveValue(uris)
        fileChooserCallback = null
        cameraImageUri = null
    }

    private fun launchCameraCapture() {
        try {
            val imgFile = File(cacheDir, "pt_${System.currentTimeMillis()}.jpg")
            val uri = FileProvider.getUriForFile(this, "${packageName}.fileprovider", imgFile)
            cameraImageUri = uri
            val camIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            }
            fileChooserLauncher.launch(camIntent)
        } catch (_: Exception) {
            fileChooserCallback?.onReceiveValue(null)
            fileChooserCallback = null
            cameraImageUri = null
        }
    }

    private val createDocLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uri = result.data?.data
        val content = pendingContent
        pendingContent = null
        if (uri != null && content != null) {
            try {
                (contentResolver.openOutputStream(uri, "wt") ?: contentResolver.openOutputStream(uri))?.use { out ->
                    out.write(content.toByteArray(Charsets.UTF_8))
                }
            } catch (_: Exception) {}
        }
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun saveFile(name: String, mimeType: String, content: String) {
            pendingContent = content
            val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = mimeType.substringBefore(';').ifBlank { "application/octet-stream" }
                putExtra(Intent.EXTRA_TITLE, name)
            }
            runOnUiThread { createDocLauncher.launch(intent) }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.parseColor("#1565c0")
        try {
            val cutoff = System.currentTimeMillis() - 86_400_000L
            cacheDir.listFiles { f -> f.name.startsWith("pt_") && f.name.endsWith(".jpg") && f.lastModified() < cutoff }
                ?.forEach { it.delete() }
        } catch (_: Exception) {}

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            settings.cacheMode = WebSettings.LOAD_NO_CACHE
            clearCache(true)
            addJavascriptInterface(AndroidBridge(), "AndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    val url = request.url.toString()
                    if (url.startsWith("https://appassets.androidplatform.net/")) return false
                    try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (_: Exception) {}
                    return true
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView,
                    filePathCallback: ValueCallback<Array<Uri>>,
                    fileChooserParams: FileChooserParams
                ): Boolean {
                    fileChooserCallback?.onReceiveValue(null)
                    fileChooserCallback = filePathCallback
                    cameraImageUri = null

                    return try {
                        if (fileChooserParams.isCaptureEnabled) {
                            if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA)
                                == PackageManager.PERMISSION_GRANTED
                            ) {
                                launchCameraCapture()
                            } else {
                                pendingCameraLaunch = true
                                cameraPermLauncher.launch(Manifest.permission.CAMERA)
                            }
                        } else {
                            val accept = fileChooserParams.acceptTypes
                                .filter { it.isNotBlank() && it.contains("/") }
                                .toTypedArray()
                            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                                addCategory(Intent.CATEGORY_OPENABLE)
                                type = if (accept.size == 1) accept[0] else "*/*"
                                if (accept.size > 1) {
                                    putExtra(Intent.EXTRA_MIME_TYPES, accept)
                                }
                                if (fileChooserParams.mode == FileChooserParams.MODE_OPEN_MULTIPLE) {
                                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                                }
                            }
                            fileChooserLauncher.launch(intent)
                        }
                        true
                    } catch (_: Exception) {
                        fileChooserCallback = null
                        cameraImageUri = null
                        false
                    }
                }
            }
        }

        setContentView(webView)
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){var pv=document.getElementById('photoView');if(pv&&!pv.classList.contains('hide')){pv.classList.add('hide');return '1';}var m=document.getElementById('modal');if(m&&!m.classList.contains('hide')){closeM();return '1';}return '0';})()"
                ) { res ->
                    if (res != "\"1\"") {
                        if (webView.canGoBack()) webView.goBack() else finish()
                    }
                }
            }
        })
    }
}
