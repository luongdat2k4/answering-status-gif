package com.remine.companion.detector

import android.view.accessibility.AccessibilityNodeInfo
import com.remine.companion.state.AiSignal

enum class AppCategory {
    AI,
    MESSAGING,
    OTHER
}

object AppDetector {
    private val AI_PACKAGES = setOf(
        "com.google.android.apps.bard",
        "com.openai.chatgpt",
        "com.anthropic.claude",
        "ai.perplexity.app.android",
        "com.microsoft.copilot"
    )

    private val MESSAGING_PACKAGES = setOf(
        "com.zing.zalo",
        "com.facebook.orca",
        "org.telegram.messenger",
        "com.whatsapp",
        "com.viber.voip",
        "jp.naver.line.android",
        "com.discord"
    )

    private val STOP_KEYWORDS = listOf(
        "stop generating",
        "stop response",
        "stop",
        "dừng tạo",
        "dừng lại",
        "dừng"
    )

    private val THINKING_KEYWORDS = listOf(
        "thinking",
        "reasoning",
        "đang suy nghĩ",
        "suy nghĩ"
    )

    private val SEND_KEYWORDS = listOf(
        "send",
        "gửi"
    )

    fun getCategory(packageName: String): AppCategory = when {
        AI_PACKAGES.contains(packageName) -> AppCategory.AI
        MESSAGING_PACKAGES.contains(packageName) -> AppCategory.MESSAGING
        else -> AppCategory.OTHER
    }

    fun isSendButton(node: AccessibilityNodeInfo?): Boolean {
        if (node == null) return false
        val text = node.text?.toString()?.lowercase()?.trim().orEmpty()
        val desc = node.contentDescription?.toString()?.lowercase()?.trim().orEmpty()
        val id = node.viewIdResourceName?.lowercase().orEmpty()

        return SEND_KEYWORDS.any { text == it || desc.contains(it) } ||
            id.contains("send") || id.contains("btn_send")
    }

    /**
     * Traverses the active window node tree (bounded depth/nodes) to infer
     * whether an AI app (Gemini / ChatGPT) is thinking, writing, or idle.
     */
    fun inspectAiSignal(
        rootNode: AccessibilityNodeInfo?,
        previousTextLength: Int,
        lastContentChangedMs: Long,
        nowMs: Long
    ): Pair<AiSignal, Int> {
        if (rootNode == null) return AiSignal.IDLE to previousTextLength

        var hasStopButton = false
        var hasThinkingHint = false
        var totalTextLength = 0
        var visited = 0
        val queue = ArrayDeque<AccessibilityNodeInfo>()
        queue.add(rootNode)

        while (queue.isNotEmpty() && visited < 180) {
            val node = queue.removeFirst()
            visited++

            val desc = node.contentDescription?.toString()?.lowercase()?.trim().orEmpty()
            val text = node.text?.toString()?.lowercase()?.trim().orEmpty()
            val id = node.viewIdResourceName?.lowercase().orEmpty()

            if (!node.isEditable) {
                totalTextLength += text.length
            }

            if ((node.isClickable || id.contains("stop")) &&
                STOP_KEYWORDS.any { desc.contains(it) || text == it || id.contains("stop") }
            ) {
                hasStopButton = true
            }

            if (THINKING_KEYWORDS.any { text.contains(it) || desc.contains(it) }) {
                hasThinkingHint = true
            }

            for (i in 0 until node.childCount) {
                node.getChild(i)?.let { queue.add(it) }
            }
        }

        val signal = when {
            hasThinkingHint -> AiSignal.THINKING
            hasStopButton && totalTextLength > previousTextLength -> AiSignal.WRITING
            hasStopButton && (nowMs - lastContentChangedMs) < 1200L -> AiSignal.WRITING
            hasStopButton -> AiSignal.THINKING
            else -> AiSignal.IDLE
        }
        return signal to totalTextLength
    }
}
