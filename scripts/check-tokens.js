// Verifies brand/colors.json and brand/colors.css agree. Exit 1 on drift.
const fs = require("fs");
const doc = JSON.parse(fs.readFileSync("brand/colors.json", "utf8"));
const json = Object.assign({}, doc.color, doc.diagram || {});
const css = fs.readFileSync("brand/colors.css", "utf8").toLowerCase().replace(/\s+/g, "");
let bad = 0;
for (const [k, v] of Object.entries(json)) {
  if (!css.includes("--" + k + ":" + v.value.toLowerCase())) { console.error("DRIFT: --" + k); bad++; }
}
if (bad) process.exit(1);
console.log("OK: " + Object.keys(json).length + " tokens in sync");
