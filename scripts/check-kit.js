// Verifies every core requirement R01-R18 has at least one row in kit/Test_Matrix.csv.
const fs = require("fs");
const rows = fs.readFileSync("kit/Test_Matrix.csv", "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).slice(1).filter(Boolean);
const covered = new Set();
rows.forEach(r => (r.split(",")[1] || "").split(";").forEach(x => covered.add(x.trim())));
const missing = [];
for (let i = 1; i <= 18; i++) { const id = "R" + String(i).padStart(2, "0"); if (!covered.has(id)) missing.push(id); }
if (missing.length) { console.error("No test for: " + missing.join(", ")); process.exit(1); }
console.log("OK: R01-R18 all have tests (" + rows.length + " test rows; all NOT RUN)");
