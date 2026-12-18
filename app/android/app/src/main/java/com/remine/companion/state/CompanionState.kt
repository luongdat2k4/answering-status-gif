package com.remine.companion.state

enum class CompanionState(
    val key: String,
    val assetFile: String,
    val speech: String
) {
    IDLE("idle", "waiting_user_input.gif", "Đang chờ bạn nè..."),
    USER_TYPING("user_typing", "user_typing.gif", "Đang nghe bạn gõ..."),
    THINKING("thinking", "ai_thingking.gif", "Đang suy nghĩ..."),
    WRITING("writing", "ai_typing.gif", "Đang viết nè..."),
    DONE("done", "ai_complete_answer.gif", "Xong rồi!");

    companion object {
        fun fromKey(key: String?): CompanionState {
            return entries.firstOrNull { it.key == key } ?: IDLE
        }
    }
}
