package com.remine.companion.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import coil.ImageLoader
import coil.decode.GifDecoder
import coil.decode.ImageDecoderDecoder
import coil.request.ImageRequest
import com.remine.companion.MainActivity
import com.remine.companion.R
import com.remine.companion.state.CompanionPrefs
import com.remine.companion.state.CompanionRuntime
import com.remine.companion.state.CompanionState
import kotlin.math.abs

class RemineOverlayService : Service() {

    companion object {
        const val ACTION_START = "com.remine.companion.action.START"
        const val ACTION_STOP = "com.remine.companion.action.STOP"
        const val ACTION_UPDATE_CONFIG = "com.remine.companion.action.UPDATE_CONFIG"
        const val ACTION_RESET_POSITION = "com.remine.companion.action.RESET_POSITION"

        private const val CHANNEL_ID = "remine_overlay_channel"
        private const val NOTIFICATION_ID = 1001

        fun start(context: Context) {
            val intent = Intent(context, RemineOverlayService::class.java).apply {
                action = ACTION_START
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            val intent = Intent(context, RemineOverlayService::class.java).apply {
                action = ACTION_STOP
            }
            context.startService(intent)
        }

        fun updateConfig(context: Context) {
            val intent = Intent(context, RemineOverlayService::class.java).apply {
                action = ACTION_UPDATE_CONFIG
            }
            context.startService(intent)
        }

        fun resetPosition(context: Context) {
            val intent = Intent(context, RemineOverlayService::class.java).apply {
                action = ACTION_RESET_POSITION
            }
            context.startService(intent)
        }
    }

    private lateinit var windowManager: WindowManager
    private lateinit var imageLoader: ImageLoader
    private val mainHandler = Handler(Looper.getMainLooper())

    private var rootView: LinearLayout? = null
    private var speechView: TextView? = null
    private var gifView: ImageView? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private var loadedAssetFile: String? = null

    private val stateListener: (CompanionState, Boolean) -> Unit = { state, visible ->
        mainHandler.post {
            applyStateAndConfig(state, visible)
        }
    }

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        imageLoader = ImageLoader.Builder(this)
            .components {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    add(ImageDecoderDecoder.Factory())
                } else {
                    add(GifDecoder.Factory())
                }
            }
            .build()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                removeOverlayView()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_RESET_POSITION -> {
                CompanionPrefs.clearPosition(this)
                resetOverlayToDefaultPosition()
                return START_STICKY
            }
            ACTION_UPDATE_CONFIG -> {
                if (rootView != null) {
                    applyStateAndConfig(CompanionRuntime.currentState, CompanionRuntime.overlayVisible)
                }
                return START_STICKY
            }
            else -> {
                startForeground(NOTIFICATION_ID, buildNotification())
                if (Settings.canDrawOverlays(this)) {
                    ensureOverlayView()
                    CompanionRuntime.setOverlayVisible(true)
                    CompanionRuntime.addStateListener(stateListener)
                    applyStateAndConfig(CompanionRuntime.currentState, CompanionRuntime.overlayVisible)
                } else {
                    stopForeground(STOP_FOREGROUND_REMOVE)
                    stopSelf()
                    return START_NOT_STICKY
                }
                return START_STICKY
            }
        }
    }

    override fun onDestroy() {
        CompanionRuntime.removeStateListener(stateListener)
        removeOverlayView()
        imageLoader.shutdown()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun ensureOverlayView() {
        if (rootView != null) return

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
        }

        val bubble = TextView(this).apply {
            setTextColor(Color.parseColor("#18181B"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(dp(10), dp(4), dp(10), dp(4))
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadius = dp(12).toFloat()
                setStroke(dp(1), Color.parseColor("#E4E4E7"))
            }
            elevation = dp(3).toFloat()
        }

        val bubbleParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            bottomMargin = dp(4)
        }
        container.addView(bubble, bubbleParams)

        val image = ImageView(this).apply {
            scaleType = ImageView.ScaleType.FIT_CENTER
        }
        val sizePx = dp(sizeToDp(CompanionPrefs.getSize(this)))
        container.addView(image, LinearLayout.LayoutParams(sizePx, sizePx))

        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val defaultPos = computeDefaultCoords(sizePx)
        val startX = if (CompanionPrefs.hasCustomPosition(this)) {
            CompanionPrefs.getPosX(this, defaultPos.first)
        } else {
            defaultPos.first
        }
        val startY = if (CompanionPrefs.hasCustomPosition(this)) {
            CompanionPrefs.getPosY(this, defaultPos.second)
        } else {
            defaultPos.second
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = startX
            y = startY
        }

        attachDragListener(container, params)

        rootView = container
        speechView = bubble
        gifView = image
        layoutParams = params

        windowManager.addView(container, params)
    }

    private fun attachDragListener(view: View, params: WindowManager.LayoutParams) {
        var initialX = 0
        var initialY = 0
        var initialTouchX = 0f
        var initialTouchY = 0f
        var moved = false

        view.setOnTouchListener { _, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    initialTouchX = event.rawX
                    initialTouchY = event.rawY
                    moved = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - initialTouchX).toInt()
                    val dy = (event.rawY - initialTouchY).toInt()
                    if (abs(dx) > 4 || abs(dy) > 4) {
                        moved = true
                    }
                    val metrics = resources.displayMetrics
                    params.x = (initialX + dx).coerceIn(0, (metrics.widthPixels - view.width).coerceAtLeast(0))
                    params.y = (initialY + dy).coerceIn(0, (metrics.heightPixels - view.height).coerceAtLeast(0))
                    try {
                        windowManager.updateViewLayout(view, params)
                    } catch (_: IllegalArgumentException) {
                        // View already detached
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (moved) {
                        CompanionPrefs.savePosition(this, params.x, params.y)
                    }
                    true
                }
                else -> false
            }
        }
    }

    private fun resetOverlayToDefaultPosition() {
        val view = rootView ?: return
        val params = layoutParams ?: return
        val sizePx = dp(sizeToDp(CompanionPrefs.getSize(this)))
        val (defX, defY) = computeDefaultCoords(sizePx)
        params.x = defX
        params.y = defY
        try {
            windowManager.updateViewLayout(view, params)
        } catch (_: IllegalArgumentException) {
            // Ignore
        }
    }

    private fun applyStateAndConfig(state: CompanionState, visible: Boolean) {
        val root = rootView ?: return
        val bubble = speechView ?: return
        val image = gifView ?: return

        val enabled = CompanionPrefs.isEnabled(this)
        root.visibility = if (enabled && visible) View.VISIBLE else View.GONE

        val showBubble = CompanionPrefs.isShowSpeechBubble(this)
        bubble.visibility = if (showBubble) View.VISIBLE else View.GONE
        if (showBubble) {
            bubble.text = state.speech
        }

        val targetSizePx = dp(sizeToDp(CompanionPrefs.getSize(this)))
        val imgLp = image.layoutParams
        if (imgLp.width != targetSizePx || imgLp.height != targetSizePx) {
            imgLp.width = targetSizePx
            imgLp.height = targetSizePx
            image.layoutParams = imgLp
        }

        root.alpha = if (state == CompanionState.IDLE) {
            CompanionPrefs.getIdleOpacity(this)
        } else {
            1.0f
        }

        if (loadedAssetFile != state.assetFile) {
            loadedAssetFile = state.assetFile
            val request = ImageRequest.Builder(this)
                .data("file:///android_asset/companion/${state.assetFile}")
                .target(image)
                .build()
            imageLoader.enqueue(request)
        }
    }

    private fun removeOverlayView() {
        val view = rootView ?: return
        try {
            windowManager.removeView(view)
        } catch (_: IllegalArgumentException) {
            // Already removed
        }
        rootView = null
        speechView = null
        gifView = null
        layoutParams = null
        loadedAssetFile = null
    }

    private fun computeDefaultCoords(sizePx: Int): Pair<Int, Int> {
        val metrics = resources.displayMetrics
        val x = (metrics.widthPixels - sizePx - dp(16)).coerceAtLeast(0)
        val y = (metrics.heightPixels * 0.62f).toInt().coerceAtLeast(dp(48))
        return x to y
    }

    private fun sizeToDp(size: String): Int = when (size) {
        "small" -> 64
        "large" -> 112
        else -> 88
    }

    private fun dp(value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Remine Floating Companion",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Giữ nhân vật Remine hiển thị trên màn hình"
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(): Notification {
        val openIntent = Intent(this, MainActivity::class.java)
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Remine đang hoạt động")
            .setContentText("Nhân vật đồng hành đang sẵn sàng")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .build()
    }
}
