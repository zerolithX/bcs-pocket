package com.zerolithx.bcspocket3;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        // Hardened v2.5.1: all data is compiled into the bundle, so the
        // WebView needs no content-provider access and no cross-file /
        // universal file-URL access. Only the packaged asset page loads.
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        // Needed for the packaged module bundle under file:///android_asset;
        // universal access (any origin reading files) stays OFF.
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // Offline app: only packaged assets may load; block any
                // external navigation attempt.
                return url == null || !url.startsWith("file:///android_asset/");
            }
        });
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);
        // Always load fresh: restoring a saved WebView state can resurrect a
        // stale "Loading questions…" page from a killed process (v2.1 bug).
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) web.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        // Let the SPA handle back first (exam -> quit dialog, other
        // screens -> home). Only exit when it returns false (home).
        if (web != null) {
            web.evaluateJavascript(
                "window.__bcsHandleBack ? window.__bcsHandleBack() : false",
                value -> {
                    if (!"true".equals(value)) {
                        MainActivity.super.onBackPressed();
                    }
                });
        } else {
            super.onBackPressed();
        }
    }
}
