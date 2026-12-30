const fs = require("fs");
const path = require("path");
const testCases = require("./testCases");
const { analyzeComplaint } = require("../gemini");
const { validateComplaintText } = require("../utils/validators");

function percentile(sorted, p) {
    if (sorted.length === 0) return 0;
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return sorted[idx];
}

function pct(num, den) {
    return den > 0 ? ((num / den) * 100).toFixed(2) : "0.00";
}

async function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runEvaluation() {
    const validCases = testCases.filter((t) => t.expectedValid !== false);
    const invalidCases = testCases.filter((t) => t.expectedValid === false);

    let validAccepted = 0;
    let validRejectedLocal = 0;
    let validRejectedAi = 0;
    let categoryCorrect = 0;
    let urgencyCorrect = 0;
    let urgencyChecked = 0;
    let validAiEvaluated = 0;
    let fallbackCount = 0;

    let invalidRejectedLocal = 0;
    let invalidRejectedAi = 0;
    let invalidFalseAccept = 0;

    const aiLatencies = [];
    const localLatencies = [];
    const byLanguage = {};
    const byCategory = {};
    const details = [];

    console.log(`Starting JanSaathi AI Evaluation (${testCases.length} cases: ${validCases.length} valid, ${invalidCases.length} invalid)...\n`);

    for (let i = 0; i < testCases.length; i++) {
        const test = testCases[i];
        const lang = test.language || "English";
        const expectedValid = test.expectedValid !== false;

        if (expectedValid) {
            byLanguage[lang] = byLanguage[lang] || { total: 0, catCorrect: 0, urgCorrect: 0, urgTotal: 0 };
            byCategory[test.expectedCategory] = byCategory[test.expectedCategory] || { total: 0, correct: 0 };
        }

        // Layer 1: Local deterministic validation
        const t0 = Date.now();
        const localCheck = validateComplaintText(test.complaint);
        const localMs = Date.now() - t0;

        if (!localCheck.valid) {
            localLatencies.push(localMs);
            if (!expectedValid) {
                invalidRejectedLocal++;
                console.log(`[${i + 1}/${testCases.length}] PASS (rejected locally in ${localMs}ms) [${test.invalidType}] "${test.complaint.slice(0, 40)}"`);
                details.push({ index: i + 1, type: "invalid", stage: "local", passed: true, latencyMs: localMs, language: lang, complaint: test.complaint });
            } else {
                validRejectedLocal++;
                console.log(`[${i + 1}/${testCases.length}] FALSE REJECT (local) [${lang}] "${test.complaint.slice(0, 40)}" -> ${localCheck.message}`);
                details.push({ index: i + 1, type: "valid", stage: "local", passed: false, latencyMs: localMs, language: lang, complaint: test.complaint, note: localCheck.message });
            }
            continue;
        }

        // Layer 2: Gemini AI analysis + semantic validity check
        const aiStart = Date.now();
        const result = await analyzeComplaint(test.complaint, lang, "");
        const aiMs = Date.now() - aiStart;

        if (result.aiFallback) {
            fallbackCount++;
            console.log(`[${i + 1}/${testCases.length}] FALLBACK (${aiMs}ms) [${lang}] "${test.complaint.slice(0, 40)}"`);
            details.push({ index: i + 1, type: expectedValid ? "valid" : "invalid", stage: "fallback", passed: false, latencyMs: aiMs, language: lang, complaint: test.complaint });
            await sleep(250);
            continue;
        }

        aiLatencies.push(aiMs);

        if (!expectedValid) {
            if (result.isValidComplaint === false) {
                invalidRejectedAi++;
                console.log(`[${i + 1}/${testCases.length}] PASS (rejected by AI in ${aiMs}ms) [${test.invalidType}] "${test.complaint.slice(0, 40)}"`);
                details.push({ index: i + 1, type: "invalid", stage: "ai", passed: true, latencyMs: aiMs, language: lang, complaint: test.complaint });
            } else {
                invalidFalseAccept++;
                console.log(`[${i + 1}/${testCases.length}] FAIL (AI accepted invalid in ${aiMs}ms) [${test.invalidType}] "${test.complaint.slice(0, 40)}"`);
                details.push({ index: i + 1, type: "invalid", stage: "ai", passed: false, latencyMs: aiMs, language: lang, complaint: test.complaint, predictedCategory: result.category });
            }
        } else {
            if (result.isValidComplaint === false) {
                validRejectedAi++;
                console.log(`[${i + 1}/${testCases.length}] FALSE REJECT (AI in ${aiMs}ms) [${lang}] "${test.complaint.slice(0, 40)}"`);
                details.push({ index: i + 1, type: "valid", stage: "ai", passed: false, latencyMs: aiMs, language: lang, complaint: test.complaint, expectedCategory: test.expectedCategory });
            } else {
                validAccepted++;
                validAiEvaluated++;
                const predictedCat = String(result.category || "").toLowerCase();
                const expectedCat = String(test.expectedCategory || "").toLowerCase();
                const catOk = predictedCat === expectedCat;

                byLanguage[lang].total++;
                byCategory[expectedCat].total++;
                if (catOk) {
                    categoryCorrect++;
                    byLanguage[lang].catCorrect++;
                    byCategory[expectedCat].correct++;
                }

                let urgOk = null;
                if (test.expectedUrgency) {
                    urgencyChecked++;
                    byLanguage[lang].urgTotal++;
                    urgOk = String(result.urgency || "").toLowerCase() === test.expectedUrgency.toLowerCase();
                    if (urgOk) {
                        urgencyCorrect++;
                        byLanguage[lang].urgCorrect++;
                    }
                }

                console.log(
                    `[${i + 1}/${testCases.length}] ${catOk ? "CORRECT" : "WRONG"} (${aiMs}ms) [${lang}] cat: ${expectedCat}->${predictedCat} | urg: ${test.expectedUrgency}->${result.urgency}`
                );
                details.push({
                    index: i + 1,
                    type: "valid",
                    stage: "ai",
                    passed: catOk,
                    latencyMs: aiMs,
                    language: lang,
                    expectedCategory: expectedCat,
                    predictedCategory: predictedCat,
                    expectedUrgency: test.expectedUrgency,
                    predictedUrgency: result.urgency,
                    urgencyMatch: urgOk
                });
            }
        }

        // Gentle pacing to avoid hitting burst rate limits
        await sleep(200);
    }

    aiLatencies.sort((a, b) => a - b);
    const meanMs = aiLatencies.length > 0
        ? Math.round(aiLatencies.reduce((s, v) => s + v, 0) / aiLatencies.length)
        : 0;
    const minMs = aiLatencies[0] || 0;
    const p50Ms = percentile(aiLatencies, 50);
    const p95Ms = percentile(aiLatencies, 95);
    const maxMs = aiLatencies[aiLatencies.length - 1] || 0;

    const invalidTotalEvaluated = invalidRejectedLocal + invalidRejectedAi + invalidFalseAccept;
    const invalidRejectedTotal = invalidRejectedLocal + invalidRejectedAi;
    const validTotalAttempted = validAccepted + validRejectedLocal + validRejectedAi;

    const report = {
        generatedAt: new Date().toISOString(),
        datasetSize: testCases.length,
        validCasesCount: validCases.length,
        invalidCasesCount: invalidCases.length,
        fallbackResponses: fallbackCount,
        metrics: {
            categoryAccuracyPct: Number(pct(categoryCorrect, validAiEvaluated)),
            categoryCorrect,
            categoryEvaluated: validAiEvaluated,
            urgencyAccuracyPct: Number(pct(urgencyCorrect, urgencyChecked)),
            urgencyCorrect,
            urgencyEvaluated: urgencyChecked,
            validAcceptanceRatePct: Number(pct(validAccepted, validTotalAttempted)),
            validAccepted,
            validRejectedLocal,
            validRejectedAi,
            invalidRejectionRatePct: Number(pct(invalidRejectedTotal, invalidTotalEvaluated)),
            invalidRejectedTotal,
            invalidRejectedLocal,
            invalidRejectedAi,
            invalidFalseAccept,
            invalidEvaluated: invalidTotalEvaluated
        },
        latencyMs: {
            samples: aiLatencies.length,
            min: minMs,
            p50: p50Ms,
            mean: meanMs,
            p95: p95Ms,
            max: maxMs
        },
        byLanguage,
        byCategory,
        details
    };

    const jsonPath = path.join(__dirname, "latest-report.json");
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), "utf8");

    const mdLines = [
        "# JanSaathi AI Evaluation Report",
        "",
        `- **Generated:** ${report.generatedAt}`,
        `- **Dataset:** **${report.datasetSize} cases** (${report.validCasesCount} valid civic complaints across 9 languages + ${report.invalidCasesCount} invalid/gibberish/non-civic inputs)`,
        `- **Fallback responses (excluded from AI accuracy):** ${fallbackCount}`,
        "",
        "## Headline Metrics",
        "",
        "| Metric | Result | Detail |",
        "| --- | :---: | --- |",
        `| **Category Classification Accuracy** | **${report.metrics.categoryAccuracyPct.toFixed(2)}%** | ${categoryCorrect} / ${validAiEvaluated} valid AI-evaluated cases |`,
        `| **Urgency Classification Accuracy** | **${report.metrics.urgencyAccuracyPct.toFixed(2)}%** | ${urgencyCorrect} / ${urgencyChecked} cases |`,
        `| **Invalid-Input Rejection Rate** | **${report.metrics.invalidRejectionRatePct.toFixed(2)}%** | ${invalidRejectedTotal} / ${invalidTotalEvaluated} blocked (${invalidRejectedLocal} local, ${invalidRejectedAi} AI) |`,
        `| **Valid Complaint Acceptance Rate** | **${report.metrics.validAcceptanceRatePct.toFixed(2)}%** | ${validAccepted} / ${validTotalAttempted} accepted (${validRejectedLocal} local, ${validRejectedAi} AI false rejects) |`,
        `| **AI Latency — Median (p50)** | **${p50Ms} ms** | ${aiLatencies.length} Gemini calls |`,
        `| **AI Latency — Mean** | **${meanMs} ms** | min ${minMs} ms · p95 ${p95Ms} ms · max ${maxMs} ms |`,
        "",
        "## Per-Category Accuracy",
        "",
        "| Category | Correct / Total | Accuracy |",
        "| --- | :---: | :---: |",
        ...Object.entries(byCategory).map(([cat, s]) =>
            `| ${cat} | ${s.correct} / ${s.total} | ${pct(s.correct, s.total)}% |`
        ),
        "",
        "## Per-Language Accuracy",
        "",
        "| Language | Category Accuracy | Urgency Accuracy |",
        "| --- | :---: | :---: |",
        ...Object.entries(byLanguage).map(([l, s]) =>
            `| ${l} | ${s.catCorrect}/${s.total} (${pct(s.catCorrect, s.total)}%) | ${s.urgCorrect}/${s.urgTotal} (${pct(s.urgCorrect, s.urgTotal)}%) |`
        ),
        ""
    ];

    const mdPath = path.join(__dirname, "EVALUATION_REPORT.md");
    fs.writeFileSync(mdPath, mdLines.join("\n"), "utf8");

    console.log("\n================================================");
    console.log("JanSaathi AI Evaluation Complete");
    console.log("================================================");
    console.log(`Category Accuracy:      ${report.metrics.categoryAccuracyPct.toFixed(2)}% (${categoryCorrect}/${validAiEvaluated})`);
    console.log(`Urgency Accuracy:       ${report.metrics.urgencyAccuracyPct.toFixed(2)}% (${urgencyCorrect}/${urgencyChecked})`);
    console.log(`Invalid Rejection Rate: ${report.metrics.invalidRejectionRatePct.toFixed(2)}% (${invalidRejectedLocal} local + ${invalidRejectedAi} AI / ${invalidTotalEvaluated})`);
    console.log(`Valid Acceptance Rate:  ${report.metrics.validAcceptanceRatePct.toFixed(2)}% (${validAccepted}/${validTotalAttempted})`);
    console.log(`Latency (ms):           min=${minMs} | p50=${p50Ms} | mean=${meanMs} | p95=${p95Ms} | max=${maxMs}`);
    console.log(`Fallback Responses:     ${fallbackCount}`);
    console.log(`Saved JSON: ${jsonPath}`);
    console.log(`Saved MD:   ${mdPath}`);

    if (validAiEvaluated === 0) {
        process.exit(1);
    }
}

runEvaluation();
