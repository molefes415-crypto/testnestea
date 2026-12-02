// The Android-only TradeNest app lives on the same tradenestea.app origin at
// /android. Its page is a standalone document (own <head>, scripts and styles),
// so it is returned as raw HTML instead of being rendered through React.
// The HTML is loaded lazily so the 434 KB document never enters the client
// bundle of the main app.
export async function androidAppResponse(): Promise<Response> {
  const { default: html } = await import("@/android-app/tradenest-android.html?raw");
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
