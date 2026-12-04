# Switch to supported AI models?

The gateway’s current model listing shows outdated models in chart analysis and the hosted AI scanner:

| Current model | Actual status | Recommended replacement |
| --- | --- | --- |
| Gemini 2.5 Flash | Retired and no longer supported | Gemini 3.8 Flash |
| Gemini 2.5 Pro | Retired and no longer supported | Gemini 3.8 Flash |
| Gemini 3.6 Flash | Retired and no longer supported | Gemini 3.8 Flash |
| Gemini 2.5 Flash Lite | Retired and no longer supported | Gemini 3.1 Flash Lite |
| GPT-5 Mini | Being phased out; still supported until December 11, 2026 (UTC) | GPT-5.6 Terra |

**Why these replacements:** Gemini 3.8 Flash supports chart images and reasoning with a speed/capability balance; Gemini 3.1 Flash Lite preserves a lightweight, economical option; GPT-5.6 Terra supports images and structured analysis as the OpenAI alternative. These are the gateway’s recommended successors, are available in this workspace, and are neither deprecated nor retired.

**Cost and behavior:** GPT-5.6 Terra costs 8× as much per input token and 6× per output token as GPT-5 Mini at the base tier. Gemini 3.8 Flash currently costs 3 credits per million input tokens and 15 per million output tokens; Gemini 3.1 Flash Lite costs 1 and 6 respectively. The listing does not provide the retired Gemini models’ prices, so their exact cost difference cannot be confirmed. Analysis wording, confidence estimates, and latency may change; no model guarantees profitable trades.

The supported GPT-6 Astra news calls will remain unchanged. Any approved update will cover only outdated model selections and the request handling needed for their replacements, with no changes to MT5 execution rules and no publishing.

No application code has been changed during this inspection.
