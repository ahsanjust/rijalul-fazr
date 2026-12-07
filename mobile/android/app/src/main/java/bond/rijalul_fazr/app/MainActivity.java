package bond.rijalul_fazr.app;

import android.Manifest;
import android.app.DownloadManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {

    private static final long SLOW_NETWORK_HINT_DELAY_MS = 6000L;
    private static final long OVERLAY_FADE_DURATION_MS = 180L;

    private final Handler uiHandler = new Handler(Looper.getMainLooper());
    private FrameLayout loadingOverlay;
    private TextView loadingStatusText;
    private Button retryButton;
    private boolean overlayDismissed = false;
    private final Runnable showRetryRunnable = () -> {
        if (!overlayDismissed && retryButton != null && loadingStatusText != null) {
            loadingStatusText.setText("সংযোগ ধীর মনে হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...");
            retryButton.setVisibility(View.VISIBLE);
        }
    };

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Style status bar cleanly to match Rijalul Fazr emerald surface
        getWindow().setStatusBarColor(Color.parseColor("#0e3f2d"));
        WindowInsetsControllerCompat insetsController =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (insetsController != null) {
            insetsController.setAppearanceLightStatusBars(false);
        }

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            configureWebView(webView);
            installLoadingOverlay(webView);
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public void onPageLoaded(WebView view) {
                    dismissLoadingOverlay();
                }

                @Override
                public void onReceivedError(WebView view) {
                    dismissLoadingOverlay();
                }
            });
        }
    }

    @Override
    public void onPause() {
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    public void onStop() {
        CookieManager.getInstance().flush();
        super.onStop();
    }

    @Override
    public void onDestroy() {
        uiHandler.removeCallbacks(showRetryRunnable);
        super.onDestroy();
    }

    private int dp(int value) {
        return Math.round(
            TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                getResources().getDisplayMetrics()
            )
        );
    }

    private void installLoadingOverlay(WebView webView) {
        ViewParent parent = webView.getParent();
        if (!(parent instanceof ViewGroup)) {
            return;
        }
        ViewGroup container = (ViewGroup) parent;

        FrameLayout overlay = new FrameLayout(this);
        overlay.setBackgroundColor(Color.parseColor("#0e3f2d"));
        overlay.setClickable(true);
        overlay.setFocusable(true);

        LinearLayout centerBox = new LinearLayout(this);
        centerBox.setOrientation(LinearLayout.VERTICAL);
        centerBox.setGravity(Gravity.CENTER_HORIZONTAL);
        centerBox.setPadding(dp(24), dp(24), dp(24), dp(24));

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher_round);
        logo.setContentDescription(getString(R.string.app_name));
        LinearLayout.LayoutParams logoParams = new LinearLayout.LayoutParams(dp(76), dp(76));
        logoParams.bottomMargin = dp(16);
        centerBox.addView(logo, logoParams);

        TextView title = new TextView(this);
        title.setText("রিজালুল-ফজর");
        title.setTextColor(Color.parseColor("#f4f7f5"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 21);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        centerBox.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("JUST IKSS");
        subtitle.setTextColor(Color.parseColor("#a7d7c5"));
        subtitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        subtitle.setLetterSpacing(0.12f);
        subtitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subtitleParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        subtitleParams.topMargin = dp(4);
        subtitleParams.bottomMargin = dp(24);
        centerBox.addView(subtitle, subtitleParams);

        ProgressBar spinner = new ProgressBar(this);
        spinner.setIndeterminate(true);
        spinner.setIndeterminateTintList(ColorStateList.valueOf(Color.parseColor("#34d399")));
        LinearLayout.LayoutParams spinnerParams = new LinearLayout.LayoutParams(dp(34), dp(34));
        spinnerParams.bottomMargin = dp(12);
        centerBox.addView(spinner, spinnerParams);

        TextView statusText = new TextView(this);
        statusText.setText("চালু হচ্ছে...");
        statusText.setTextColor(Color.parseColor("#d6efe5"));
        statusText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        statusText.setGravity(Gravity.CENTER);
        centerBox.addView(statusText);

        Button retry = new Button(this);
        retry.setText("আবার চেষ্টা করুন");
        retry.setAllCaps(false);
        retry.setTextColor(Color.parseColor("#0e3f2d"));
        retry.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        retry.setTypeface(Typeface.DEFAULT_BOLD);
        retry.setPadding(dp(20), dp(10), dp(20), dp(10));
        GradientDrawable retryBg = new GradientDrawable();
        retryBg.setColor(Color.parseColor("#f4f3ee"));
        retryBg.setCornerRadius(dp(999));
        retry.setBackground(retryBg);
        retry.setVisibility(View.GONE);
        retry.setOnClickListener(v -> {
            retry.setVisibility(View.GONE);
            statusText.setText("আবার লোড হচ্ছে...");
            uiHandler.removeCallbacks(showRetryRunnable);
            uiHandler.postDelayed(showRetryRunnable, SLOW_NETWORK_HINT_DELAY_MS);
            webView.reload();
        });
        LinearLayout.LayoutParams retryParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        retryParams.topMargin = dp(18);
        centerBox.addView(retry, retryParams);

        FrameLayout.LayoutParams centerParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER
        );
        overlay.addView(centerBox, centerParams);

        container.addView(
            overlay,
            new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        );

        this.loadingOverlay = overlay;
        this.loadingStatusText = statusText;
        this.retryButton = retry;
        uiHandler.postDelayed(showRetryRunnable, SLOW_NETWORK_HINT_DELAY_MS);
    }

    private void dismissLoadingOverlay() {
        uiHandler.post(() -> {
            if (overlayDismissed || loadingOverlay == null) {
                return;
            }
            overlayDismissed = true;
            uiHandler.removeCallbacks(showRetryRunnable);

            FrameLayout target = loadingOverlay;
            target.animate()
                .alpha(0f)
                .setDuration(OVERLAY_FADE_DURATION_MS)
                .withEndAction(() -> {
                    ViewParent parent = target.getParent();
                    if (parent instanceof ViewGroup) {
                        ((ViewGroup) parent).removeView(target);
                    }
                    loadingOverlay = null;
                    loadingStatusText = null;
                    retryButton = null;
                })
                .start();
        });
    }

    private void configureWebView(WebView webView) {
        WebSettings settings = webView.getSettings();
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(webView, true);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.addJavascriptInterface(new RfAndroidBridge(), "RfAndroidBridge");

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(
                String url,
                String userAgent,
                String contentDisposition,
                String mimeType,
                long contentLength
            ) {
                if (url == null) return;
                String suggestedName = URLUtil.guessFileName(url, contentDisposition, mimeType);
                if (url.startsWith("blob:") || url.startsWith("data:")) {
                    String safeUrl = url.replace("\\", "\\\\").replace("'", "\\'");
                    String safeName = suggestedName.replace("\\", "\\\\").replace("'", "\\'");
                    String safeMime = (mimeType != null ? mimeType : "application/octet-stream")
                        .replace("'", "");
                    String script =
                        "(function(){" +
                        "  fetch('" + safeUrl + "')" +
                        "    .then(function(r){ return r.blob(); })" +
                        "    .then(function(blob){" +
                        "      var reader = new FileReader();" +
                        "      reader.onloadend = function(){" +
                        "        var res = String(reader.result || '');" +
                        "        var idx = res.indexOf(',');" +
                        "        if (idx > -1 && window.RfAndroidBridge) {" +
                        "          window.RfAndroidBridge.saveBase64File(res.slice(idx + 1), '" + safeName + "', blob.type || '" + safeMime + "');" +
                        "        }" +
                        "      };" +
                        "      reader.readAsDataURL(blob);" +
                        "    });" +
                        "})();";
                    webView.post(() -> webView.evaluateJavascript(script, null));
                    return;
                }

                if (!ensureLegacyStoragePermission()) {
                    return;
                }

                try {
                    DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                    if (mimeType != null && !mimeType.isEmpty()) {
                        request.setMimeType(mimeType);
                    }
                    String cookies = CookieManager.getInstance().getCookie(url);
                    if (cookies != null) {
                        request.addRequestHeader("Cookie", cookies);
                    }
                    if (userAgent != null) {
                        request.addRequestHeader("User-Agent", userAgent);
                    }
                    request.setTitle(suggestedName);
                    request.setDescription("রিজালুল-ফজর ডাউনলোড");
                    request.setNotificationVisibility(
                        DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                    );
                    request.setDestinationInExternalPublicDir(
                        Environment.DIRECTORY_DOWNLOADS,
                        suggestedName
                    );
                    DownloadManager dm =
                        (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    if (dm != null) {
                        dm.enqueue(request);
                        runOnUiThread(() ->
                            Toast.makeText(
                                MainActivity.this,
                                "ডাউনলোড শুরু হয়েছে: " + suggestedName,
                                Toast.LENGTH_SHORT
                            ).show()
                        );
                    }
                } catch (Exception ignored) {
                    runOnUiThread(() ->
                        Toast.makeText(
                            MainActivity.this,
                            "ফাইলটি ডাউনলোড করা যায়নি",
                            Toast.LENGTH_SHORT
                        ).show()
                    );
                }
            }
        });
    }

    private class RfAndroidBridge {
        @JavascriptInterface
        public void notifyAppReady() {
            dismissLoadingOverlay();
        }

        @JavascriptInterface
        public boolean saveBase64File(String base64Data, String rawFilename, String rawMimeType) {
            try {
                if (base64Data == null || base64Data.isEmpty()) {
                    return false;
                }
                if (!ensureLegacyStoragePermission()) {
                    return false;
                }
                String safeFilename = sanitizeFilename(rawFilename);
                String mimeType =
                    (rawMimeType != null && !rawMimeType.trim().isEmpty())
                        ? rawMimeType.trim()
                        : "application/octet-stream";

                byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                writeBytesToDownloads(bytes, safeFilename, mimeType);

                runOnUiThread(() ->
                    Toast.makeText(
                        MainActivity.this,
                        "Downloads ফোল্ডারে সেভ হয়েছে: " + safeFilename,
                        Toast.LENGTH_LONG
                    ).show()
                );
                return true;
            } catch (Exception ex) {
                runOnUiThread(() ->
                    Toast.makeText(
                        MainActivity.this,
                        "ফাইল সেভ করতে সমস্যা হয়েছে",
                        Toast.LENGTH_SHORT
                    ).show()
                );
                return false;
            }
        }

        @JavascriptInterface
        public boolean saveTextFile(String textContent, String rawFilename, String rawMimeType) {
            if (textContent == null) return false;
            String base64 = Base64.encodeToString(
                textContent.getBytes(StandardCharsets.UTF_8),
                Base64.NO_WRAP
            );
            return saveBase64File(base64, rawFilename, rawMimeType);
        }
    }

    private void writeBytesToDownloads(byte[] bytes, String filename, String mimeType)
        throws Exception {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
            values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) {
                throw new IllegalStateException("MediaStore insert returned null");
            }
            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                if (out == null) {
                    throw new IllegalStateException("OutputStream returned null");
                }
                out.write(bytes);
                out.flush();
            }
            return;
        }

        File downloadsDir =
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        if (!downloadsDir.exists()) {
            downloadsDir.mkdirs();
        }
        File outFile = new File(downloadsDir, filename);
        try (FileOutputStream fos = new FileOutputStream(outFile)) {
            fos.write(bytes);
            fos.flush();
        }
    }

    private boolean ensureLegacyStoragePermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return true;
        }
        if (
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.WRITE_EXTERNAL_STORAGE
            ) == PackageManager.PERMISSION_GRANTED
        ) {
            return true;
        }
        runOnUiThread(() -> {
            ActivityCompat.requestPermissions(
                MainActivity.this,
                new String[] { Manifest.permission.WRITE_EXTERNAL_STORAGE },
                1001
            );
            Toast.makeText(
                MainActivity.this,
                "ডাউনলোডের জন্য স্টোরেজ অনুমতি দিয়ে আবার চেষ্টা করুন",
                Toast.LENGTH_LONG
            ).show();
        });
        return false;
    }

    private static String sanitizeFilename(String raw) {
        String base = (raw == null || raw.trim().isEmpty()) ? "rijalul-fazr-file" : raw.trim();
        return base.replaceAll("[\\\\/:*?\"<>|]", "_");
    }
}
