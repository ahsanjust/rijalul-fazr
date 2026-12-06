package bond.rijalul_fazr.app;

import android.app.DownloadManager;
import android.content.ContentValues;
import android.content.Context;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {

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
            configureWebView(getBridge().getWebView());
        }
    }

    private void configureWebView(WebView webView) {
        WebSettings settings = webView.getSettings();
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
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
        public boolean saveBase64File(String base64Data, String rawFilename, String rawMimeType) {
            try {
                if (base64Data == null || base64Data.isEmpty()) {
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

    private static String sanitizeFilename(String raw) {
        String base = (raw == null || raw.trim().isEmpty()) ? "rijalul-fazr-file" : raw.trim();
        return base.replaceAll("[\\\\/:*?\"<>|]", "_");
    }
}
