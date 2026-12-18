package com.remine.companion.plugin

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.remine.companion.service.RemineOverlayService
import com.remine.companion.state.CompanionPrefs
import com.remine.companion.state.CompanionRuntime

@CapacitorPlugin(name = "RemineCompanion")
class RemineCompanionPlugin : Plugin() {

    companion object {
        private val MESSAGING_PACKAGES = setOf(
            "com.zing.zalo",
            "com.facebook.orca",
            "org.telegram.messenger",
            "com.whatsapp",
            "com.viber.voip",
            "jp.naver.line.android",
            "com.discord"
        )
        private val AI_PACKAGES = setOf(
            "com.google.android.apps.bard",
            "com.openai.chatgpt",
            "com.anthropic.claude",
            "ai.perplexity.app.android",
            "com.microsoft.copilot"
        )
    }

    @PluginMethod
    fun getPermissionsStatus(call: PluginCall) {
        val ctx = context
        val overlayGranted = Settings.canDrawOverlays(ctx)
        val accessibilityGranted = isAccessibilityServiceEnabled(ctx)
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
        val batteryGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            pm.isIgnoringBatteryOptimizations(ctx.packageName)
        } else {
            true
        }

        val result = JSObject().apply {
            put("overlay", overlayGranted)
            put("accessibility", accessibilityGranted)
            put("batteryOptimization", batteryGranted)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun requestOverlayPermission(call: PluginCall) {
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${context.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun openAccessibilitySettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun requestIgnoreBatteryOptimization(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val intent = Intent(
                Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                Uri.parse("package:${context.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }
        call.resolve()
    }

    @PluginMethod
    fun getInstalledApps(call: PluginCall) {
        val pm = context.packageManager
        val packages = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getInstalledApplications(PackageManager.ApplicationInfoFlags.of(0))
        } else {
            @Suppress("DEPRECATION")
            pm.getInstalledApplications(0)
        }

        val appsArray = JSArray()
        val seen = HashSet<String>()

        packages
            .filter { info ->
                info.packageName != context.packageName &&
                    pm.getLaunchIntentForPackage(info.packageName) != null &&
                    ((info.flags and ApplicationInfo.FLAG_SYSTEM) == 0 ||
                        MESSAGING_PACKAGES.contains(info.packageName) ||
                        AI_PACKAGES.contains(info.packageName))
            }
            .map { info ->
                val label = pm.getApplicationLabel(info).toString()
                val pkg = info.packageName
                val category = when {
                    AI_PACKAGES.contains(pkg) -> "ai"
                    MESSAGING_PACKAGES.contains(pkg) -> "messaging"
                    else -> "other"
                }
                val isSuggested = CompanionPrefs.DEFAULT_WHITELIST.contains(pkg)
                Triple(pkg, label, Pair(category, isSuggested))
            }
            .sortedWith(compareByDescending<Triple<String, String, Pair<String, Boolean>>> { it.third.second }.thenBy { it.second })
            .forEach { (pkg, label, meta) ->
                if (seen.add(pkg)) {
                    appsArray.put(
                        JSObject().apply {
                            put("packageName", pkg)
                            put("label", label)
                            put("category", meta.first)
                            put("isSuggested", meta.second)
                        }
                    )
                }
            }

        call.resolve(JSObject().put("apps", appsArray))
    }

    @PluginMethod
    fun updateConfig(call: PluginCall) {
        val ctx = context
        call.getBoolean("enabled")?.let { CompanionPrefs.setEnabled(ctx, it) }
        call.getString("size")?.let { CompanionPrefs.setSize(ctx, it) }
        call.getDouble("idleOpacity")?.let { CompanionPrefs.setIdleOpacity(ctx, it.toFloat()) }
        call.getBoolean("showSpeechBubble")?.let { CompanionPrefs.setShowSpeechBubble(ctx, it) }
        call.getBoolean("globalTypingMode")?.let { CompanionPrefs.setGlobalTypingMode(ctx, it) }

        call.getArray("whitelistPackages")?.let { arr ->
            val set = mutableSetOf<String>()
            for (i in 0 until arr.length()) {
                arr.optString(i)?.takeIf { it.isNotBlank() }?.let { set.add(it) }
            }
            CompanionPrefs.setWhitelistPackages(ctx, set)
        }

        if (CompanionPrefs.isEnabled(ctx)) {
            RemineOverlayService.updateConfig(ctx)
        }
        call.resolve()
    }

    @PluginMethod
    fun startService(call: PluginCall) {
        CompanionPrefs.setEnabled(context, true)
        if (Settings.canDrawOverlays(context)) {
            RemineOverlayService.start(context)
        }
        call.resolve()
    }

    @PluginMethod
    fun stopService(call: PluginCall) {
        CompanionPrefs.setEnabled(context, false)
        RemineOverlayService.stop(context)
        call.resolve()
    }

    @PluginMethod
    fun resetPosition(call: PluginCall) {
        RemineOverlayService.resetPosition(context)
        call.resolve()
    }

    @PluginMethod
    fun getDebugLogs(call: PluginCall) {
        val logsArray = JSArray()
        CompanionRuntime.getLogs().forEach { entry ->
            logsArray.put(
                JSObject().apply {
                    put("timestamp", entry.timestamp)
                    put("packageName", entry.packageName)
                    put("state", entry.state.key)
                    put("event", entry.event)
                }
            )
        }
        val result = JSObject().apply {
            put("currentPackage", CompanionRuntime.currentPackage)
            put("currentState", CompanionRuntime.currentState.key)
            put("logs", logsArray)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun clearDebugLogs(call: PluginCall) {
        CompanionRuntime.clearLogs()
        call.resolve()
    }

    private fun isAccessibilityServiceEnabled(context: Context): Boolean {
        val enabledServices = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false

        val expected = ComponentName(
            context.packageName,
            "com.remine.companion.service.RemineAccessibilityService"
        ).flattenToString()

        return enabledServices
            .split(':')
            .any { it.equals(expected, ignoreCase = true) }
    }
}
