const testCases = require("./testCases");
const { analyzeComplaint } = require("../gemini");

async function runEvaluation() {
    let correctCategory = 0;
    let correctUrgency = 0;
    let urgencyChecked = 0;
    let fallbackCount = 0;
    let failedCount = 0;
    let totalLatencyMs = 0;
    const byLanguage = {};

    console.log("Starting JanSaathi AI evaluation (category + urgency + multilingual)...\n");

    for (let i = 0; i < testCases.length; i++) {
        const test = testCases[i];
        const lang = test.language || "English";
        byLanguage[lang] = byLanguage[lang] || { total: 0, correct: 0 };

        try {
            const started = Date.now();
            const result = await analyzeComplaint(test.complaint, lang);
            totalLatencyMs += Date.now() - started;

            if (result.aiFallback) {
                fallbackCount++;
                console.log(`Test ${i + 1} [${lang}]: FALLBACK (skipped from AI accuracy)`);
                continue;
            }

            const predicted = String(result.category || "").toLowerCase();
            const expected = String(test.expectedCategory || "").toLowerCase();
            const isCorrect = predicted === expected;

            byLanguage[lang].total++;
            if (isCorrect) {
                correctCategory++;
                byLanguage[lang].correct++;
            }

            if (test.expectedUrgency) {
                urgencyChecked++;
                if (String(result.urgency || "").toLowerCase() === test.expectedUrgency.toLowerCase()) {
                    correctUrgency++;
                }
            }

            console.log(
                `Test ${i + 1} [${lang}] | Expected: ${expected} | Predicted: ${predicted} | Urgency: ${result.urgency} | ${isCorrect ? "CORRECT" : "WRONG"}`
            );
        } catch (error) {
            failedCount++;
            console.log(`Test ${i + 1} [${lang}] failed: ${error.message}`);
        }
    }

    const evaluated = testCases.length - fallbackCount - failedCount;
    const categoryAccuracy = evaluated > 0 ? (correctCategory / evaluated) * 100 : 0;
    const urgencyAccuracy = urgencyChecked > 0 ? (correctUrgency / urgencyChecked) * 100 : 0;
    const avgLatencyMs = evaluated > 0 ? Math.round(totalLatencyMs / evaluated) : 0;

    console.log("\n==================================");
    console.log("JanSaathi AI Evaluation Complete");
    console.log("==================================");
    console.log(`Total Tests: ${testCases.length}`);
    console.log(`Evaluated by AI: ${evaluated}`);
    console.log(`Fallback Responses: ${fallbackCount}`);
    console.log(`Errored Tests: ${failedCount}`);
    console.log(`Category Accuracy: ${categoryAccuracy.toFixed(2)}% (${correctCategory}/${evaluated})`);
    if (urgencyChecked > 0) {
        console.log(`Urgency Accuracy: ${urgencyAccuracy.toFixed(2)}% (${correctUrgency}/${urgencyChecked})`);
    }
    console.log(`Average Latency: ${avgLatencyMs} ms`);
    console.log("By Language:");
    for (const [lang, stats] of Object.entries(byLanguage)) {
        const pct = stats.total > 0 ? ((stats.correct / stats.total) * 100).toFixed(1) : "0.0";
        console.log(`  - ${lang}: ${stats.correct}/${stats.total} (${pct}%)`);
    }

    if (evaluated === 0) {
        console.error("No tests were evaluated by Gemini. Check GEMINI_API_KEY and network access.");
        process.exit(1);
    }
}

runEvaluation();
