# JanSaathi AI Evaluation Report

- **Generated:** 2026-12-30T13:31:39.159Z
- **Dataset:** **58 cases** (46 valid civic complaints across 9 languages + 12 invalid/gibberish/non-civic inputs)
- **Fallback responses (excluded from AI accuracy):** 10

## Headline Metrics

| Metric | Result | Detail |
| --- | :---: | --- |
| **Category Classification Accuracy** | **94.59%** | 35 / 37 valid AI-evaluated cases |
| **Urgency Classification Accuracy** | **81.08%** | 30 / 37 cases |
| **Invalid-Input Rejection Rate** | **100.00%** | 11 / 11 blocked (6 local, 5 AI) |
| **Valid Complaint Acceptance Rate** | **100.00%** | 37 / 37 accepted (0 local, 0 AI false rejects) |
| **AI Latency — Median (p50)** | **1303 ms** | 42 Gemini calls |
| **AI Latency — Mean** | **2509 ms** | min 745 ms · p95 7493 ms · max 7694 ms |

## Per-Category Accuracy

| Category | Correct / Total | Accuracy |
| --- | :---: | :---: |
| water | 8 / 8 | 100.00% |
| roads | 6 / 6 | 100.00% |
| electricity | 5 / 5 | 100.00% |
| health | 6 / 6 | 100.00% |
| sanitation | 7 / 7 | 100.00% |
| other | 3 / 5 | 60.00% |

## Per-Language Accuracy

| Language | Category Accuracy | Urgency Accuracy |
| --- | :---: | :---: |
| English | 23/25 (92.00%) | 19/25 (76.00%) |
| Hindi | 1/1 (100.00%) | 1/1 (100.00%) |
| Telugu | 0/0 (0.00%) | 0/0 (0.00%) |
| Tamil | 2/2 (100.00%) | 2/2 (100.00%) |
| Bengali | 2/2 (100.00%) | 1/2 (50.00%) |
| Marathi | 2/2 (100.00%) | 2/2 (100.00%) |
| Kannada | 2/2 (100.00%) | 2/2 (100.00%) |
| Gujarati | 1/1 (100.00%) | 1/1 (100.00%) |
| Malayalam | 2/2 (100.00%) | 2/2 (100.00%) |
