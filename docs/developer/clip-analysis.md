# Clip Analysis

How Sortie looks at clips and suggests where they go. Everything runs on the user's computer and is off until they turn it on.

## Two Models, Two Jobs

| Model                 | Answers                                            | Runs in                              | Needs              |
| --------------------- | -------------------------------------------------- | ------------------------------------ | ------------------ |
| **Eye** (Desert Ant)  | What is in the clip, is it blurry, what is it like | The webview, WebAssembly in a worker | An 85 MB download  |
| **d1-2B** (Liquid AI) | Which of these folders does it belong in           | `llama-server`, started by the user  | llama.cpp and 2 GB |

Eye is required and d1 is optional. Eye cannot read a folder's description, and d1 gives no embedding to learn from, so neither replaces the other.

## Flow

```
analyzer.ts (one clip at a time, the clip on stage first)
  sampleFrames → Eye → describeClip → ai-store → library.ts → clip_library.json
              ↘ d1 (Rust choose_folder) → ai-store.decisions, this session only
suggest.ts combines them when a component asks. Nothing moves by itself.
```

`suggestDestination` uses the first of these that has an answer:

1. **Flaw**: the clip is blurry → trash, unless the user keeps such clips.
2. **Learned**: similar clips went to one place. What the user did outweighs what a model thinks.
3. **Decided**: d1 chose a folder by name and description.

No suggestion is a normal result. Do not lower a threshold to get more of them.

## Thresholds

The constants in `insight.ts`, `suggest.ts` and `similar.ts` come from about 15 short clips cut from real footage. Measure again when a model version changes.

| Constant              | Value | Seen on real footage                                                           |
| --------------------- | ----- | ------------------------------------------------------------------------------ |
| `BLUR_LIMIT`          | 0.06  | Sharp frames 0.09 to 0.99, defocused ones 0.01 or less                         |
| `MIN_SIMILARITY`      | 0.7   | Unrelated clips 0.40 to 0.69, the same kind of scene 0.78 to 0.88              |
| `SAME_SHOT`           | 0.9   | Two takes of one shot 0.98                                                     |
| `DECISION_CONFIDENCE` | 0.7   | Bare names like "A-Roll" gave wrong answers up to 0.69, described folders none |

Eye's own `blurry` tag needs its face detector, which takes as long as the rest together, so blur is read from `sharpness`. Its lighting, framing and accidental-shot judgements are not used: it called good clips accidental with over 0.9 confidence, so no cutoff helps.

## Rules

- **Release files before moving them.** Windows does not move an open file. Call `releaseClip` first, as `session.ts` does.
- **Frames never leave the computer.** `commands/decision.rs` accepts loopback addresses only, with no proxy and no redirects. Keep it that way.
- **A missing d1 server must not stop Eye.** Failures go to `ai-store.decisionError`, and d1 is not asked again until `retryDecisions()`.
- **Embeddings from different model versions do not compare.** Records carry `model`, and `suggest.ts` skips the others.

## Shipping Eye

`scripts/vite-eye-assets.ts` copies only Eye's runtime (22 MB) from a 327 MB package to `/ant-web/`. The CSP in `tauri.conf.json` allows `wasm-unsafe-eval`, Hugging Face for the weights and `events.desertant.com` for the licence check, which sends a random install ID, the app's ID and the model version.

Read the [Desert Ant Labs licence](https://license.desertant.com) before distributing builds. d1 is not shipped with the app. Its LFM Open License excludes commercial use by organisations with US$10 million or more in annual revenue.

## Trying d1

```bash
llama-server -hf LiquidAI/d1-2B-GGUF:Q8_0 -c 4096 -b 2048 -ub 2048
```

```bash
cd src-tauri && cargo test --lib real_server -- --ignored --nocapture
```

Set `SORTIE_DECISION_SERVER` for another address. Any model that `/v1/models` lists with `image` input and `decisions` output works.
