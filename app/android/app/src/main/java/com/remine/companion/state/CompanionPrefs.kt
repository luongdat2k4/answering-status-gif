package com.remine.companion.state

import android.content.Context
import android.content.SharedPreferences

object CompanionPrefs {
    private const val PREFS_NAME = "remine_companion_prefs"
    private const val KEY_ENABLED = "enabled"
    private const val KEY_SIZE = "size"
    private const val KEY_IDLE_OPACITY = "idle_opacity"
    private const val KEY_SHOW_SPEECH = "show_speech_bubble"
    private const val KEY_WHITELIST = "whitelist_packages"
    private const val KEY_GLOBAL_TYPING = "global_typing_mode"
    private const val KEY_POS_X = "pos_x"
    private const val KEY_POS_Y = "pos_y"
    private const val KEY_HAS_CUSTOM_POS = "has_custom_pos"

    val DEFAULT_WHITELIST = setOf(
        "com.zing.zalo",
        "com.facebook.orca",
        "org.telegram.messenger",
        "com.google.android.apps.bard",
        "com.openai.chatgpt"
    )

    private fun prefs(context: Context): SharedPreferences {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    fun isEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_ENABLED, false)

    fun setEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_ENABLED, enabled).apply()
    }

    fun getSize(context: Context): String =
        prefs(context).getString(KEY_SIZE, "medium") ?: "medium"

    fun setSize(context: Context, size: String) {
        prefs(context).edit().putString(KEY_SIZE, size).apply()
    }

    fun getIdleOpacity(context: Context): Float =
        prefs(context).getFloat(KEY_IDLE_OPACITY, 0.85f)

    fun setIdleOpacity(context: Context, opacity: Float) {
        prefs(context).edit().putFloat(KEY_IDLE_OPACITY, opacity.coerceIn(0.25f, 1.0f)).apply()
    }

    fun isShowSpeechBubble(context: Context): Boolean =
        prefs(context).getBoolean(KEY_SHOW_SPEECH, true)

    fun setShowSpeechBubble(context: Context, show: Boolean) {
        prefs(context).edit().putBoolean(KEY_SHOW_SPEECH, show).apply()
    }

    fun getWhitelistPackages(context: Context): Set<String> =
        prefs(context).getStringSet(KEY_WHITELIST, DEFAULT_WHITELIST) ?: DEFAULT_WHITELIST

    fun setWhitelistPackages(context: Context, packages: Set<String>) {
        prefs(context).edit().putStringSet(KEY_WHITELIST, packages.toSet()).apply()
    }

    fun isGlobalTypingMode(context: Context): Boolean =
        prefs(context).getBoolean(KEY_GLOBAL_TYPING, false)

    fun setGlobalTypingMode(context: Context, global: Boolean) {
        prefs(context).edit().putBoolean(KEY_GLOBAL_TYPING, global).apply()
    }

    fun hasCustomPosition(context: Context): Boolean =
        prefs(context).getBoolean(KEY_HAS_CUSTOM_POS, false)

    fun getPosX(context: Context, defaultX: Int): Int =
        prefs(context).getInt(KEY_POS_X, defaultX)

    fun getPosY(context: Context, defaultY: Int): Int =
        prefs(context).getInt(KEY_POS_Y, defaultY)

    fun savePosition(context: Context, x: Int, y: Int) {
        prefs(context).edit()
            .putBoolean(KEY_HAS_CUSTOM_POS, true)
            .putInt(KEY_POS_X, x)
            .putInt(KEY_POS_Y, y)
            .apply()
    }

    fun clearPosition(context: Context) {
        prefs(context).edit()
            .putBoolean(KEY_HAS_CUSTOM_POS, false)
            .remove(KEY_POS_X)
            .remove(KEY_POS_Y)
            .apply()
    }
}
