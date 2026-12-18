package com.remine.companion.state

import android.os.Handler
import android.os.Looper

enum class AiSignal {
    IDLE,
    THINKING,
    WRITING
}

class StateMachine(
    private val userTypingTimeoutMs: Long = 1500L,
    private val doneTimeoutMs: Long = 2200L,
    private val onStateChange: (CompanionState) -> Unit
) {
    private val handler = Handler(Looper.getMainLooper())
    private var state: CompanionState = CompanionState.IDLE

    private val userTypingTimeoutRunnable = Runnable {
        if (state == CompanionState.USER_TYPING) {
            setState(CompanionState.IDLE)
        }
    }

    private val doneTimeoutRunnable = Runnable {
        if (state == CompanionState.DONE) {
            setState(CompanionState.IDLE)
        }
    }

    fun getState(): CompanionState = state

    fun onUserTyping() {
        if (state == CompanionState.THINKING || state == CompanionState.WRITING) {
            return
        }
        clearDoneTimer()
        setState(CompanionState.USER_TYPING)
        clearUserTypingTimer()
        handler.postDelayed(userTypingTimeoutRunnable, userTypingTimeoutMs)
    }

    fun onPromptSubmitted() {
        clearUserTypingTimer()
        clearDoneTimer()
        if (state != CompanionState.WRITING) {
            setState(CompanionState.THINKING)
        }
    }

    fun onMessageSent() {
        clearUserTypingTimer()
        clearDoneTimer()
        setState(CompanionState.DONE)
        handler.postDelayed(doneTimeoutRunnable, doneTimeoutMs)
    }

    fun onAiSignal(signal: AiSignal) {
        if (signal == AiSignal.THINKING || signal == AiSignal.WRITING) {
            clearUserTypingTimer()
            clearDoneTimer()
            setState(if (signal == AiSignal.THINKING) CompanionState.THINKING else CompanionState.WRITING)
            return
        }

        if (state == CompanionState.THINKING || state == CompanionState.WRITING) {
            clearUserTypingTimer()
            clearDoneTimer()
            setState(CompanionState.DONE)
            handler.postDelayed(doneTimeoutRunnable, doneTimeoutMs)
        }
    }

    fun reset() {
        clearUserTypingTimer()
        clearDoneTimer()
        setState(CompanionState.IDLE)
    }

    fun destroy() {
        clearUserTypingTimer()
        clearDoneTimer()
    }

    private fun setState(next: CompanionState) {
        if (state == next) return
        state = next
        onStateChange(next)
    }

    private fun clearUserTypingTimer() {
        handler.removeCallbacks(userTypingTimeoutRunnable)
    }

    private fun clearDoneTimer() {
        handler.removeCallbacks(doneTimeoutRunnable)
    }
}
