package com.vedaspark.spotlight360;

import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.appcompat.app.AppCompatDelegate;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Force Light UI mode so OS Dark Mode never flips status/nav bar icons invisible (white-on-white)
        AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_NO);
        setTheme(R.style.AppTheme_NoActionBar);
        super.onCreate(savedInstanceState);

        applySystemBarVisibility();
        setupSafeAreaInsets();
        configureWebViewMediaSettings();
    }

    @Override
    public void onStart() {
        super.onStart();
        applySystemBarVisibility();
        configureWebViewMediaSettings();
    }

    @Override
    public void onResume() {
        super.onResume();
        applySystemBarVisibility();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applySystemBarVisibility();
        }
    }

    private void applySystemBarVisibility() {
        try {
            Window window = getWindow();
            View decorView = window.getDecorView();

            window.clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
            window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);
            window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);

            // Keep root window background solid white for crisp contrast with dark system bar icons
            decorView.setBackgroundColor(Color.WHITE);

            // Status bar: white background + dark icons (supported on API 23+, minSdk is 24)
            window.setStatusBarColor(Color.WHITE);

            // Navigation bar (3-button / gesture): white + dark icons on API 27+; dark + white icons on API 24-26
            boolean supportsLightNavBar = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1;
            window.setNavigationBarColor(supportsLightNavBar ? Color.WHITE : Color.parseColor("#0F172A"));

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                window.setNavigationBarDividerColor(Color.parseColor("#E2E8F0"));
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                window.setStatusBarContrastEnforced(false);
                window.setNavigationBarContrastEnforced(false);
            }

            // Place app strictly between status bar and navigation bar (never overlap or hide)
            WindowCompat.setDecorFitsSystemWindows(window, true);

            WindowInsetsControllerCompat insetsController =
                WindowCompat.getInsetsController(window, decorView);
            if (insetsController != null) {
                insetsController.show(WindowInsetsCompat.Type.systemBars());
                insetsController.setAppearanceLightStatusBars(true);
                insetsController.setAppearanceLightNavigationBars(supportsLightNavBar);
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private void setupSafeAreaInsets() {
        try {
            View contentView = findViewById(android.R.id.content);
            if (contentView != null) {
                contentView.setBackgroundColor(Color.WHITE);
                ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
                    Insets insets = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                    );
                    v.setPadding(insets.left, insets.top, insets.right, insets.bottom);
                    return WindowInsetsCompat.CONSUMED;
                });
                ViewCompat.requestApplyInsets(contentView);
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private void configureWebViewMediaSettings() {
        try {
            if (this.bridge != null && this.bridge.getWebView() != null) {
                WebView webView = this.bridge.getWebView();
                webView.setFitsSystemWindows(false);
                WebSettings settings = webView.getSettings();
                settings.setMediaPlaybackRequiresUserGesture(false);
                settings.setDomStorageEnabled(true);
                settings.setDatabaseEnabled(true);
                settings.setAllowFileAccess(true);
                settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
                settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    settings.setForceDark(WebSettings.FORCE_DARK_OFF);
                }

                // Clear WebView HTTP/disk cache whenever the installed APK versionCode changes (preserves user login in DOMStorage)
                try {
                    PackageInfo pInfo = getPackageManager().getPackageInfo(getPackageName(), 0);
                    long currentVersionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                        ? pInfo.getLongVersionCode()
                        : (long) pInfo.versionCode;
                    SharedPreferences prefs = getSharedPreferences("spotlight_app_meta", MODE_PRIVATE);
                    long lastVersionCode = prefs.getLong("last_version_code", -1L);
                    if (lastVersionCode != currentVersionCode) {
                        webView.clearCache(true);
                        prefs.edit().putLong("last_version_code", currentVersionCode).apply();
                    }
                } catch (Exception ignored) {
                }
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
