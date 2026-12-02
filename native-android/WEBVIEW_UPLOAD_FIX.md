# Android WebView chart-upload fix

The supplied `app/src/main/java/com/example/tradenestea/MainActivity.kt` is a full replacement for the WebView activity you provided. It keeps your existing `activity_main` layout, `TradeNestEATheme`, PayFast external-browser handling, progress/error views, back navigation and file picker.

The restart was caused by `webView.reload()` inside `onResume()`. Android calls `onResume()` when the gallery closes, so that line reloaded TradeNest and discarded the chart. The replacement calls only `webView.onResume()` and dispatches a focus event for the page's existing return/access checks; it never reloads the page.

Also merge the activity attributes from `app/src/main/AndroidManifest.xml` into your existing manifest. In particular:

```xml
android:configChanges="orientation|screenSize|screenLayout|keyboardHidden|uiMode"
```

Keep your existing payment/deep-link intent filters. No storage permission is needed because Android's document picker grants temporary access to the selected image.

The website also keeps the open scanner and selected screenshot in session-only storage, so it can recover if Android still recreates the page. New Analysis clears the screenshot. Publish the website changes and rebuild the APK with the replacement activity; updating only one side leaves part of the recovery unavailable.
