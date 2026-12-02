import { createFileRoute } from "@tanstack/react-router";
import { androidAppResponse } from "@/lib/android-app";

// Android-phone-only TradeNest app, served on the existing tradenestea.app
// domain at https://tradnestea.app/android (no separate host or DNS needed).
export const Route = createFileRoute("/android")({
  head: () => ({
    meta: [
      { title: "TradeNest EA Android" },
      { name: "description", content: "TradeNest EA Android workspace with neon robot interfaces, Neural Scanner and account management." },
      { property: "og:title", content: "TradeNest EA Android" },
      { property: "og:description", content: "TradeNest EA Android workspace with neon robot interfaces, Neural Scanner and account management." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  server: {
    handlers: {
      GET: async () => androidAppResponse(),
    },
  },
});
