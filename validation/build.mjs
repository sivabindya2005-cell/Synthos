// Run with Node 24 after editing the engine, analysis or HTML source.
import { readFileSync, writeFileSync } from "node:fs";
const read = path => readFileSync(new URL(path,import.meta.url),"utf8").replace(/\r\n/g,"\n");
const engine = read("../public/kidney-review/engine.js");
const comparison = read("compare.mjs");
const source = [engine, comparison].join("\n").replaceAll("export ","").replace(/^import .*$/gm,"");
const code = '"use strict";\n' + source + "\nconst syntheticCSV = " + JSON.stringify(read("synthetic.csv")) + ";\n" + read("offline.js");
if (/<\/script/i.test(code)) throw Error("Invalid script contents");
const generated = read("shell.html").replace("/* GENERATED_CODE */", () => code);
if (process.argv.includes("--check")) {
  if (generated !== read("SYNTHOS-India-comparison.html")) throw Error("Rebuild the offline file.");
} else {
  writeFileSync(new URL("SYNTHOS-India-comparison.html",import.meta.url),generated);
}
