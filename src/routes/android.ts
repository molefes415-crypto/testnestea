import { createFileRoute } from "@tanstack/react-router";
import { androidAppResponse } from "@/lib/android-app";

// Android-phone-only TradeNest app, served on the existing tradenestea.app
// domain at https://tradnestea.app/android (no separate host or DNS needed).
export const Route = createFileRoute("/android")({
  server: {
    handlers: {
      GET: async () => androidAppResponse(),
    },
  },
});
