package com.remine.companion.service

import android.accessibilityservice.AccessibilityService
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import com.remine.companion.detector.AppCategory
import com.remine.companion.detector.AppDetector
import com.remine.companion.state.CompanionPrefs
import com.remine.companion.state.CompanionRuntime
import com.remine.companion.state.CompanionState
import com.remine.companion.state.StateMachine

class RemineAccessibilityService : AccessibilityService() {

    companion object {
        private const val AI_INSPECT_THROTTLE_MS = 250L
        private const val SEND_WINDOW_MS = 4000L

        private val IGNORED_WINDOW_PACKAGES = setOf(
            "com.android.systemui",
            "com.google.android.inputmethod.latin",
            "com.touchtype.swiftkey",
            "com.samsung.android.honeyboard",
            "com.jb.gokeyboard"
        )
    }

    private lateinit var stateMachine: StateMachine
    private val handler = Handler(Looper.getMainLooper())

    private var activePackage: String = ""
    private var lastAiInspectMs: Long = 0L
    private var lastAiContentChangedMs: Long = 0L
    private var lastAiTextLength: Int = 0
    private var lastTypingMs: Long = 0L
    private var lastTypedLength: Int = 0

    private val aiInspectRunnable = Runnable {
        inspectActiveAiWindow()
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        stateMachine = StateMachine { nextState ->
            CompanionRuntime.updateState(nextState, isCurrentAppAllowed())
            if (activePackage.isNotBlank()) {
                CompanionRuntime.logEvent(activePackage, nextState, "STATE -> ${nextState.key}")
            }
        }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        if (!CompanionPrefs.isEnabled(this)) {
            CompanionRuntime.setOverlayVisible(false)
            return
        }

        val pkg = event.packageName?.toString()?.takeIf { it.isNotBlank() } ?: return
        if (IGNORED_WINDOW_PACKAGES.contains(pkg)) return

        when (event.eventType) {
            AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED -> {
                if (pkg != activePackage) {
                    activePackage = pkg
                    CompanionRuntime.setCurrentPackage(pkg)
                    lastAiTextLength = 0
                    lastTypedLength = 0
                    stateMachine.reset()
                }
                val allowed = isCurrentAppAllowed()
                CompanionRuntime.setOverlayVisible(allowed)
                if (allowed) {
                    CompanionRuntime.logEvent(pkg, stateMachine.getState(), "WINDOW_CHANGED")
                }
            }

            AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED -> {
                if (!isCurrentAppAllowed()) return
                val source = event.source
                val isEditable = source?.isEditable == true || event.className?.contains("EditText") == true
                if (!isEditable) return

                val currentTextLen = event.text.joinToString("").length
                val now = System.currentTimeMillis()

                if (currentTextLen > 0) {
                    lastTypingMs = now
                    lastTypedLength = currentTextLen
                    stateMachine.onUserTyping()
                } else if (lastTypedLength > 0 && (now - lastTypingMs) <= SEND_WINDOW_MS) {
                    lastTypedLength = 0
                    handleSubmitted(pkg)
                }
            }

            AccessibilityEvent.TYPE_VIEW_CLICKED -> {
                if (!isCurrentAppAllowed()) return
                val now = System.currentTimeMillis()
                if (lastTypedLength > 0 && (now - lastTypingMs) <= SEND_WINDOW_MS && AppDetector.isSendButton(event.source)) {
                    lastTypedLength = 0
                    handleSubmitted(pkg)
                }
            }

            AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED -> {
                if (!isCurrentAppAllowed()) return
                if (AppDetector.getCategory(activePackage) != AppCategory.AI) return

                val now = System.currentTimeMillis()
                lastAiContentChangedMs = now
                if (now - lastAiInspectMs >= AI_INSPECT_THROTTLE_MS) {
                    lastAiInspectMs = now
                    inspectActiveAiWindow()
                } else {
                    handler.removeCallbacks(aiInspectRunnable)
                    handler.postDelayed(aiInspectRunnable, AI_INSPECT_THROTTLE_MS)
                }
            }
        }
    }

    override fun onInterrupt() {
        handler.removeCallbacks(aiInspectRunnable)
        if (::stateMachine.isInitialized) {
            stateMachine.reset()
        }
    }

    override fun onDestroy() {
        handler.removeCallbacks(aiInspectRunnable)
        if (::stateMachine.isInitialized) {
            stateMachine.destroy()
        }
        super.onDestroy()
    }

    private fun handleSubmitted(pkg: String) {
        when (AppDetector.getCategory(pkg)) {
            AppCategory.AI -> {
                stateMachine.onPromptSubmitted()
                CompanionRuntime.logEvent(pkg, CompanionState.THINKING, "PROMPT_SUBMITTED")
            }
            AppCategory.MESSAGING, AppCategory.OTHER -> {
                stateMachine.onMessageSent()
                CompanionRuntime.logEvent(pkg, CompanionState.DONE, "MESSAGE_SENT")
            }
        }
    }

    private fun inspectActiveAiWindow() {
        val root = rootInActiveWindow ?: return
        val now = System.currentTimeMillis()
        val (signal, nextLen) = AppDetector.inspectAiSignal(
            rootNode = root,
            previousTextLength = lastAiTextLength,
            lastContentChangedMs = lastAiContentChangedMs,
            nowMs = now
        )
        lastAiTextLength = nextLen
        stateMachine.onAiSignal(signal)
    }

    private fun isCurrentAppAllowed(): Boolean {
        if (activePackage == packageName) return false
        if (CompanionPrefs.isGlobalTypingMode(this)) return true
        if (activePackage.isBlank()) return false
        return CompanionPrefs.getWhitelistPackages(this).contains(activePackage)
    }
}
