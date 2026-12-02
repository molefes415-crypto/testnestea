import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./app/src/main/java/com/example/tradenestea/MainActivity.kt', import.meta.url), 'utf8');

describe('TradeNest WebView chart picker', () => {
  it('does not restart the page when Android returns from the gallery', () => {
    const resume = source.match(/override fun onResume\(\) \{([\s\S]*?)\n    \}/)?.[1];
    expect(resume).toBeDefined();
    expect(resume).not.toContain('webView.reload()');
    expect(resume).not.toContain('webView.loadUrl(');
    expect(resume).toContain('webView.onResume()');
    expect(resume).toContain("window.dispatchEvent(new Event('focus'))");
  });

  it('returns the selected content URI to the WebView and releases its callback', () => {
    const result = source.match(/override fun onActivityResult\([\s\S]*?\n    \}/)?.[0];
    expect(result).toContain('WebChromeClient.FileChooserParams.parseResult(resultCode, data)');
    expect(result).toContain('filePathCallback?.onReceiveValue(result)');
    expect(result).toContain('filePathCallback = null');
  });

  it('restores WebView state without loading the start URL over it', () => {
    expect(source).toContain('webView.restoreState(savedInstanceState)');
    expect(source).toContain('webView.saveState(outState)');
    expect(source).toContain('settings.domStorageEnabled = true');
    expect(source).toContain('settings.allowContentAccess = true');
  });
});
