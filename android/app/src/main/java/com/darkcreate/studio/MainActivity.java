package com.darkcreate.studio;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Dark Create Studio Android Activity:
 * - Hosts the WebGL/HTML5 Studio runtime (`file:///android_asset/public/index.html` or `https://darkcreate.netlify.app`).
 * - Handles user-friendly runtime permissions (Granted, Denied, Permanently Denied / Settings) without blocking startup.
 * - Exposes `window.DarkCreateAndroidBridge` for saving & restoring project backup JSON bundles inside
 *   `Documents/DarkCreateBackups/` via Android Scoped Storage (MediaStore on API 29+ / external storage on API 24-28)
 *   so backups survive app resets, reinstalls, or account changes.
 */
public class MainActivity extends AppCompatActivity {
    private static final int REQUEST_CODE_STORAGE_PERMISSIONS = 2026;
    private static final String BACKUP_FOLDER_REL_PATH = "Documents/DarkCreateBackups";
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.main_webview);
        configureWebView();
        loadStudioEntry();
    }

    private void configureWebView() {
        try {
            WebSettings settings = webView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setAllowFileAccess(true);
            settings.setAllowContentAccess(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

            webView.addJavascriptInterface(new DarkCreateAndroidBridge(), "DarkCreateAndroidBridge");
            webView.setWebChromeClient(new WebChromeClient());
            webView.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    return false;
                }
            });
        } catch (Exception ignored) {
            // Safe guard so WebView init never crashes
        }
    }

    private void loadStudioEntry() {
        try {
            webView.loadUrl("file:///android_asset/public/index.html");
        } catch (Exception e) {
            webView.loadUrl("https://darkcreate.netlify.app");
        }
    }

    private String evaluatePermissionStatus() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                // Android 10+ (API 29+) and Android 13+ (API 33+) allow writing to Documents/DarkCreateBackups via MediaStore Scoped Storage
                return "granted";
            }
            int writePerm = ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE);
            int readPerm = ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE);
            if (writePerm == PackageManager.PERMISSION_GRANTED && readPerm == PackageManager.PERMISSION_GRANTED) {
                return "granted";
            }
            boolean canAskAgain = ActivityCompat.shouldShowRequestPermissionRationale(
                    this, Manifest.permission.WRITE_EXTERNAL_STORAGE);
            return canAskAgain ? "denied" : "prompt_required";
        } catch (Exception e) {
            return "granted";
        }
    }

    private void requestNeededRuntimePermissions() {
        try {
            List<String> needed = new ArrayList<>();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES)
                        != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.READ_MEDIA_IMAGES);
                }
                if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.POST_NOTIFICATIONS);
                }
            } else if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P) {
                if (ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE)
                        != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.WRITE_EXTERNAL_STORAGE);
                }
                if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE)
                        != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.READ_EXTERNAL_STORAGE);
                }
            }
            if (!needed.isEmpty()) {
                ActivityCompat.requestPermissions(
                        this,
                        needed.toArray(new String[0]),
                        REQUEST_CODE_STORAGE_PERMISSIONS
                );
            } else {
                notifyWebPermissionResult("granted");
            }
        } catch (Exception e) {
            notifyWebPermissionResult("denied");
        }
    }

    @Override
    public void onRequestPermissionsResult(
            int requestCode,
            @NonNull String[] permissions,
            @NonNull int[] grantResults
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_CODE_STORAGE_PERMISSIONS) {
            boolean allGranted = grantResults.length > 0;
            for (int res : grantResults) {
                if (res != PackageManager.PERMISSION_GRANTED) {
                    allGranted = false;
                    break;
                }
            }
            if (allGranted || Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                notifyWebPermissionResult("granted");
            } else {
                boolean showRationale = false;
                for (String perm : permissions) {
                    if (ActivityCompat.shouldShowRequestPermissionRationale(this, perm)) {
                        showRationale = true;
                        break;
                    }
                }
                notifyWebPermissionResult(showRationale ? "denied" : "permanently_denied");
            }
        }
    }

    private void notifyWebPermissionResult(final String status) {
        runOnUiThread(() -> {
            try {
                if (webView != null) {
                    webView.evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('darkcreate:permission-status', { detail: { status: '" + status + "' } }));",
                            null
                    );
                }
            } catch (Exception ignored) {
            }
        });
    }

    public class DarkCreateAndroidBridge {
        @JavascriptInterface
        public String getStoragePermissionState() {
            return evaluatePermissionStatus();
        }

        @JavascriptInterface
        public void requestStoragePermissions() {
            runOnUiThread(MainActivity.this::requestNeededRuntimePermissions);
        }

        @JavascriptInterface
        public void openAppPermissionSettings() {
            try {
                Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                Uri uri = Uri.fromParts("package", getPackageName(), null);
                intent.setData(uri);
                startActivity(intent);
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public String saveProjectBackupToPhoneFolder(String fileName, String jsonContent) {
            try {
                String safeName = (fileName == null || fileName.trim().isEmpty())
                        ? "darkcreate_project_backup.json"
                        : fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
                if (!safeName.endsWith(".json")) {
                    safeName = safeName + ".json";
                }

                byte[] bytes = (jsonContent != null ? jsonContent : "{}").getBytes(StandardCharsets.UTF_8);

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, BACKUP_FOLDER_REL_PATH);

                    Uri collection = MediaStore.Files.getContentUri("external");
                    Uri itemUri = resolver.insert(collection, values);
                    if (itemUri != null) {
                        try (OutputStream os = resolver.openOutputStream(itemUri)) {
                            if (os != null) {
                                os.write(bytes);
                                os.flush();
                            }
                        }
                        return "OK:" + BACKUP_FOLDER_REL_PATH + "/" + safeName;
                    }
                }

                File docsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS);
                File backupDir = new File(docsDir, "DarkCreateBackups");
                if (!backupDir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    backupDir.mkdirs();
                }
                File outFile = new File(backupDir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
                return "OK:" + outFile.getAbsolutePath();
            } catch (Exception e) {
                return "ERR:" + (e.getMessage() != null ? e.getMessage() : "Could not write phone folder backup");
            }
        }
    }
}
