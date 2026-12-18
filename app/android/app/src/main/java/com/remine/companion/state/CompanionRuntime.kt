package com.remine.companion.state

import java.util.concurrent.CopyOnWriteArrayList

data class DebugLogEntry(
    val timestamp: Long,
    val packageName: String,
    val state: CompanionState,
    val event: String
)

object CompanionRuntime {
    private const val MAX_LOGS = 50

    @Volatile
    var currentState: CompanionState = CompanionState.IDLE
        private set

    @Volatile
    var currentPackage: String = ""
        private set

    @Volatile
    var overlayVisible: Boolean = false
        private set

    private val logs = CopyOnWriteArrayList<DebugLogEntry>()
    private val stateListeners = CopyOnWriteArrayList<(CompanionState, Boolean) -> Unit>()

    fun addStateListener(listener: (CompanionState, Boolean) -> Unit) {
        stateListeners.add(listener)
        listener(currentState, overlayVisible)
    }

    fun removeStateListener(listener: (CompanionState, Boolean) -> Unit) {
        stateListeners.remove(listener)
    }

    fun updateState(state: CompanionState, visible: Boolean = overlayVisible) {
        currentState = state
        overlayVisible = visible
        stateListeners.forEach { it(state, visible) }
    }

    fun setOverlayVisible(visible: Boolean) {
        if (overlayVisible == visible) return
        overlayVisible = visible
        stateListeners.forEach { it(currentState, visible) }
    }

    fun setCurrentPackage(pkg: String) {
        currentPackage = pkg
    }

    fun logEvent(packageName: String, state: CompanionState, event: String) {
        logs.add(0, DebugLogEntry(System.currentTimeMillis(), packageName, state, event))
        while (logs.size > MAX_LOGS) {
            logs.removeAt(logs.size - 1)
        }
    }

    fun getLogs(): List<DebugLogEntry> = logs.toList()

    fun clearLogs() {
        logs.clear()
    }
}
