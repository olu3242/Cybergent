// Verifies every core requirement R01-R18 has at least one row in kit/Test_Matrix.csv.
const fs = require("fs");
const rows = fs.readFileSync("kit/Test_Matrix.csv", "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).slice(1).filter(Boolean);
const covered = new Set();
// The first two stable ID fields have no embedded commas. Accept both the
// historical unquoted form and the evidence finalizer's fully quoted CSV.
rows.forEach(r => (r.split(",")[1] || "").replace(/^"(.*)"$/, "$1").split(";").forEach(x => covered.add(x.trim())));
const missing = [];
for (let i = 1; i <= 18; i++) { const id = "R" + String(i).padStart(2, "0"); if (!covered.has(id)) missing.push(id); }
if (missing.length) { console.error("No test for: " + missing.join(", ")); process.exit(1); }
console.log("OK: R01-R18 all have tests (" + rows.length + " original case rows; execution evidence is recorded in kit/Evidence_Log.csv)");
