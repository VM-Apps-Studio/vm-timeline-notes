package com.vmappsstudio.timelinenotes

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.widget.Toast
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

object AppUpdateChecker {
    const val APP_KEY = "vm-timeline-notes"
    const val MANIFEST_URL =
        "https://raw.githubusercontent.com/VM-Apps-Studio/vm-app-releases/main/versions.json"

    private val KNOWN_KEYS = listOf(
        "vm-timeline-notes",
        "VM-Timeline-Notes",
        "Vm-Timeline-Notes",
        "vmtimelinenotes",
        "VMTimelineNotes",
        "vm_timeline_notes",
        "timeline-notes"
    )

    private const val PREFS = "vm_update_prefs"
    private const val KEY_PENDING_APK = "pending_apk_path"
    private const val KEY_PENDING_LANG = "pending_lang"

    private val executor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val isChecking = AtomicBoolean(false)
    private val isDownloading = AtomicBoolean(false)
    private var launchCheckDone = false

    data class UpdateInfo(
        val versionCode: Long,
        val versionName: String,
        val apkUrl: String,
        val notes: String
    )

    fun onAppStart(activity: Activity) {
        if (launchCheckDone) return
        launchCheckDone = true
        val lang = currentLang(activity)
        checkForUpdates(activity, lang, manual = false)
    }

    fun onResume(activity: Activity) {
        val prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val pendingPath = prefs.getString(KEY_PENDING_APK, null) ?: return
        val file = File(pendingPath)
        if (!file.exists()) {
            prefs.edit().remove(KEY_PENDING_APK).apply()
            return
        }
        val canInstall = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            activity.packageManager.canRequestPackageInstalls()
        } else {
            true
        }
        if (canInstall) {
            prefs.edit().remove(KEY_PENDING_APK).apply()
            launchInstaller(activity, file, prefs.getString(KEY_PENDING_LANG, "hi") ?: "hi")
        }
    }

    fun checkForUpdates(activity: Activity, lang: String, manual: Boolean) {
        val isHindi = lang.startsWith("hi", ignoreCase = true)
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putString(KEY_PENDING_LANG, if (isHindi) "hi" else "en").apply()

        if (!isChecking.compareAndSet(false, true)) return
        if (manual) {
            toast(activity, if (isHindi) "अपडेट की जाँच हो रही है…" else "Checking for updates…")
        }

        val appContext = activity.applicationContext
        val currentCode = getCurrentVersionCode(appContext)

        executor.execute {
            try {
                val jsonText = fetchText(MANIFEST_URL)
                val info = parseLatestUpdate(jsonText, isHindi)
                mainHandler.post {
                    if (activity.isFinishing || activity.isDestroyed) return@post
                    if (info != null && info.versionCode > currentCode && info.apkUrl.isNotBlank()) {
                        showUpdateDialog(activity, info, isHindi)
                    } else if (manual) {
                        toast(
                            activity,
                            if (isHindi) "आप पहले से नवीनतम वर्ज़न पर हैं।" else "You're already on the latest version."
                        )
                    }
                }
            } catch (_: Exception) {
                mainHandler.post {
                    if (manual && !activity.isFinishing && !activity.isDestroyed) {
                        toast(
                            activity,
                            if (isHindi) "अपडेट जाँच नहीं हो सकी। इंटरनेट जाँचें।" else "Could not check for updates. Check your connection."
                        )
                    }
                }
            } finally {
                isChecking.set(false)
            }
        }
    }

    private fun parseLatestUpdate(rawJson: String, isHindi: Boolean): UpdateInfo? {
        val root = JSONObject(rawJson)
        val apps = root.optJSONObject("apps") ?: root
        var best: UpdateInfo? = null

        for (key in KNOWN_KEYS) {
            val obj = apps.optJSONObject(key) ?: continue
            val code = obj.optLong("versionCode", -1L)
            val name = obj.optString("versionName", "").ifBlank { obj.optString("version", "") }
            val url = obj.optString("apkUrl", "").ifBlank { obj.optString("downloadUrl", "") }
            val rawNotes = obj.optString("releaseNotes", "").ifBlank { obj.optString("notes", "") }
            if (code > 0 && url.isNotBlank()) {
                if (best == null || code > best.versionCode) {
                    best = UpdateInfo(
                        versionCode = code,
                        versionName = if (name.isNotBlank()) name else "Build $code",
                        apkUrl = url,
                        notes = formatUserFacingNotes(rawNotes, isHindi)
                    )
                }
            }
        }
        return best
    }

    fun formatUserFacingNotes(raw: String, isHindi: Boolean): String {
        val fallback = if (isHindi) {
            "सुधार और प्रदर्शन अपडेट के साथ नया वर्ज़न उपलब्ध है।"
        } else {
            "A new version with improvements and stability fixes is available."
        }
        if (raw.isBlank()) return fallback

        val techPattern = Regex(
            """\b[a-zA-Z0-9_./-]+\.(kt|kts|gradle|java|js|ts|css|html|xml|yml|yaml|json|md|sh)\b|\b[0-9a-f]{7,40}\b|#\d+""",
            RegexOption.IGNORE_CASE
        )
        val prefixPattern = Regex("""^(v?\d+\.\d+\.\d+[^:]*:\s*|(feat|fix|chore|refactor|perf|ci|docs)(\([^)]*\))?:\s*)""", RegexOption.IGNORE_CASE)

        val cleanedLines = raw.lines()
            .map { it.trim().removePrefix("-").removePrefix("*").trim() }
            .map { it.replace(prefixPattern, "").trim() }
            .filter { line -> line.isNotBlank() && !techPattern.containsMatchIn(line) }
            .take(5)

        return if (cleanedLines.isEmpty()) fallback else cleanedLines.joinToString("\n• ", prefix = "• ")
    }

    private fun showUpdateDialog(activity: Activity, info: UpdateInfo, isHindi: Boolean) {
        val title = if (isHindi) "नया अपडेट उपलब्ध" else "Update Available"
        val message = if (isHindi) {
            "वर्ज़न ${info.versionName} (Build ${info.versionCode}) उपलब्ध है।\n\n${info.notes}"
        } else {
            "Version ${info.versionName} (Build ${info.versionCode}) is available.\n\n${info.notes}"
        }
        val positive = if (isHindi) "डाउनलोड और इंस्टॉल" else "Download & Install"
        val negative = if (isHindi) "बाद में" else "Later"

        AlertDialog.Builder(activity)
            .setTitle(title)
            .setMessage(message)
            .setCancelable(true)
            .setNegativeButton(negative, null)
            .setPositiveButton(positive) { _, _ ->
                startDownloadAndInstall(activity, info, isHindi)
            }
            .show()
    }

    private fun startDownloadAndInstall(activity: Activity, info: UpdateInfo, isHindi: Boolean) {
        val updatesDir = File(activity.cacheDir, "updates").apply { mkdirs() }
        val finalApk = File(updatesDir, "${APP_KEY}-${info.versionCode}.apk")
        val partFile = File(updatesDir, "${APP_KEY}-${info.versionCode}.apk.part")

        if (isValidApk(activity, finalApk)) {
            requestPermissionOrInstall(activity, finalApk, isHindi)
            return
        }
        if (!isDownloading.compareAndSet(false, true)) return

        toast(activity, if (isHindi) "अपडेट डाउनलोड हो रहा है…" else "Downloading update…")

        executor.execute {
            try {
                if (partFile.exists()) partFile.delete()
                val conn = (URL(info.apkUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15000
                    readTimeout = 30000
                    instanceFollowRedirects = true
                }
                conn.connect()
                if (conn.responseCode !in 200..299) {
                    throw IllegalStateException("HTTP ${conn.responseCode}")
                }
                BufferedInputStream(conn.inputStream).use { input ->
                    FileOutputStream(partFile).use { output ->
                        val buffer = ByteArray(16 * 1024)
                        var count: Int
                        while (input.read(buffer).also { count = it } != -1) {
                            output.write(buffer, 0, count)
                        }
                        output.flush()
                    }
                }
                conn.disconnect()

                if (!isValidApk(activity, partFile)) {
                    partFile.delete()
                    throw IllegalStateException("Invalid APK")
                }
                if (finalApk.exists()) finalApk.delete()
                if (!partFile.renameTo(finalApk)) {
                    partFile.copyTo(finalApk, overwrite = true)
                    partFile.delete()
                }

                mainHandler.post {
                    if (!activity.isFinishing && !activity.isDestroyed) {
                        requestPermissionOrInstall(activity, finalApk, isHindi)
                    }
                }
            } catch (_: Exception) {
                partFile.delete()
                mainHandler.post {
                    if (!activity.isFinishing && !activity.isDestroyed) {
                        toast(
                            activity,
                            if (isHindi) "अपडेट डाउनलोड नहीं हो सका।" else "Update download failed."
                        )
                    }
                }
            } finally {
                isDownloading.set(false)
            }
        }
    }

    private fun requestPermissionOrInstall(activity: Activity, apkFile: File, isHindi: Boolean) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()) {
            activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putString(KEY_PENDING_APK, apkFile.absolutePath)
                .putString(KEY_PENDING_LANG, if (isHindi) "hi" else "en")
                .apply()

            toast(
                activity,
                if (isHindi) {
                    "कृपया 'अज्ञात ऐप्स इंस्टॉल करें' अनुमति दें। वापस आने पर इंस्टॉल अपने-आप शुरू होगा।"
                } else {
                    "Please allow 'Install unknown apps'. Installation will resume when you return."
                },
                Toast.LENGTH_LONG
            )
            val intent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${activity.packageName}")
            )
            activity.startActivity(intent)
            return
        }
        launchInstaller(activity, apkFile, if (isHindi) "hi" else "en")
    }

    private fun launchInstaller(activity: Activity, apkFile: File, lang: String) {
        val isHindi = lang.startsWith("hi", ignoreCase = true)
        try {
            val uri = FileProvider.getUriForFile(
                activity,
                "${activity.packageName}.fileprovider",
                apkFile
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(intent)
        } catch (_: Exception) {
            toast(
                activity,
                if (isHindi) "इंस्टॉलर नहीं खुल सका।" else "Could not open installer."
            )
        }
    }

    private fun isValidApk(context: Context, file: File): Boolean {
        if (!file.exists() || file.length() < 100_000L) return false
        val info = getPackageArchiveInfoCompat(context.packageManager, file.absolutePath) ?: return false
        return info.packageName == context.packageName
    }

    private fun getPackageArchiveInfoCompat(pm: PackageManager, path: String): PackageInfo? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getPackageArchiveInfo(path, PackageManager.PackageInfoFlags.of(0))
        } else {
            @Suppress("DEPRECATION")
            pm.getPackageArchiveInfo(path, 0)
        }
    }

    private fun getCurrentVersionCode(context: Context): Long {
        val pkgInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.packageManager.getPackageInfo(
                context.packageName,
                PackageManager.PackageInfoFlags.of(0)
            )
        } else {
            @Suppress("DEPRECATION")
            context.packageManager.getPackageInfo(context.packageName, 0)
        }
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            pkgInfo.longVersionCode
        } else {
            @Suppress("DEPRECATION")
            pkgInfo.versionCode.toLong()
        }
    }

    private fun fetchText(urlString: String): String {
        val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10000
            readTimeout = 10000
            setRequestProperty("Cache-Control", "no-cache")
        }
        return try {
            if (conn.responseCode !in 200..299) throw IllegalStateException("HTTP ${conn.responseCode}")
            conn.inputStream.bufferedReader().use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun currentLang(context: Context): String {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_PENDING_LANG, "hi") ?: "hi"
    }

    private fun toast(context: Context, message: String, duration: Int = Toast.LENGTH_SHORT) {
        Toast.makeText(context, message, duration).show()
    }
}
