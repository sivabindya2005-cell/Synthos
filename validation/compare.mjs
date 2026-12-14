// Aggregate paired comparisons only. See validation/README.md.
import { creatinine, indexedEstimates, gCategory, version } from "../public/kidney-review/engine.js";

export const header = "study_key,age_years,sex_coefficient,scr,scr_unit,cystatin_c_mg_L,mgfr_mL_min_1_73m2,method";
const allowedMethods = ["iohexol", "inulin", "iothalamate", "51Cr-EDTA", "99mTc-DTPA"];
const decimal = /^(?:0|[1-9][0-9]*)(?:[.][0-9]+)?$/;
const minimumGroup = 10;
const round = n => Math.round(n * 10000) / 10000;
function quantile(sorted, p) {
  const index = (sorted.length - 1) * p;
  const left = Math.floor(index);
  return sorted[left] + (index - left) * (sorted[Math.ceil(index)] - sorted[left]);
}
function proportion(events, n) {
  if (n === 0) return null;
  const z = 1.959963984540054;
  const p = events / n;
  const centre = (p + z*z/(2*n)) / (1 + z*z/n);
  const width = z * Math.sqrt(p*(1-p)/n + z*z/(4*n*n)) / (1 + z*z/n);
  return {events, n, percent: round(100*p), wilson95Percent: [round(100*Math.max(0,centre-width)),round(100*Math.min(1,centre+width))]};
}

function summarize(rows, marker) {
  const n = rows.length;
  if (n < minimumGroup) return {n, suppressed:true};
  const errors = rows.map(r => r[marker] - r.ref).sort((a,b)=>a-b);
  const sum = errors.reduce((a,b)=>a+b,0);
  const hits = rows.filter(r => Math.abs(r[marker] - r.ref) <= 0.3*r.ref + 1e-10).length;
  const matches = rows.filter(r => gCategory(r[marker]) === gCategory(r.ref)).length;
  const thresholds = {};
  for (const cut of [15,30,45,60,90]) {
    let tp=0, fp=0, tn=0, fn=0;
    for (const row of rows) {
      if (row.ref < cut) {
        if (row[marker] < cut) tp++; else fn++;
      } else {
        if (row[marker] < cut) fp++; else tn++;
      }
    }
    thresholds["below"+cut] = {tp, fp, tn, fn, sensitivity:proportion(tp,tp+fn), specificity:proportion(tn,tn+fp)};
  }
  return {
    n, medianBias:round(quantile(errors,.5)), meanBias:round(sum/n),
    errorIQR: round(quantile(errors,.75)-quantile(errors,.25)),
    rmse:round(Math.sqrt(errors.reduce((total,d)=>total+d*d,0)/n)),
    p30:proportion(hits,n), categoryAgreement:proportion(matches,n), thresholds
  };
}

export function compareCSV(csv, source) {
  if (!["synthetic", "site"].includes(source)) throw Error("Specify the source.");
  if (typeof csv !== "string" || csv.length > 10000000) throw Error("Use a CSV of at most 10 MB.");
  const lines = csv.replace(/^\uFEFF/,"").replace(/\r\n/g,"\n").replace(/\n$/,"").split("\n");
  if (lines.shift() !== header) throw Error("Incorrect header. Use the exact template with no extra columns.");
  if (!lines.length || lines.length > 50000) throw Error("Provide 1 to 50,000 records.");
  const seen = new Set();
  let method;
  const rows = lines.map((line, index) => {
    const fail = reason => {throw Error("Line " + (index+2) + " — " + reason + ". No rows were analysed.");};
    const cells = line.split(",");
    if (cells.length !== 8) fail("unexpected column count");
    const [id, age, sex, scr, units, cys, measured, assay] = cells;
    if (!/^[0-9a-f]{32}$/.test(id) || seen.has(id)) fail("invalid or duplicate random study key");
    seen.add(id);
    if (source === "site" && id.startsWith("000000000000000000000000")) fail("reserved example key");
    if (!allowedMethods.includes(assay) || (method && method !== assay)) fail("unrecognised or mixed reference methods");
    method = assay;
    if (![age,scr,measured].every(v=>decimal.test(v)) || (cys && !decimal.test(cys))) fail("invalid or missing numeric field");
    if (!["mg/dL","umol/L","µmol/L"].includes(units)) fail("unrecognised creatinine unit");
    const ref = Number(measured);
    if (!(ref > 0 && ref <= 300)) fail("check indexed measured GFR range and units");
    let estimates;
    try {
      const mg = creatinine(Number(scr),units === "umol/L" ? "µmol/L" : units);
      estimates = indexedEstimates(Number(age), sex, mg, cys === "" ? null : Number(cys));
    } catch { fail("check age, sex coefficient, marker values and units"); }
    return { age:Number(age), sex, ref, ...estimates };
  });
  const pairs = rows.filter(row=>row.combined !== null);
  const groups = {};
  for (const [name, keep] of Object.entries({
    female: r=>r.sex==="female", male:r=>r.sex==="male",
    under65:r=>r.age<65, age65Plus:r=>r.age>=65,
    measuredBelow30:r=>r.ref<30, measured30toUnder60:r=>r.ref>=30&&r.ref<60, measured60Plus:r=>r.ref>=60
  })) {
    groups[name] = {cr:summarize(rows.filter(keep),"cr"), combined:summarize(pairs.filter(keep),"combined")};
  }
  return {
    source, version, method, status:"Research comparison only. No clinical clearance.",
    units:"mL/min/1.73 m²", errorDefinition:"estimate minus measured GFR",
    total:rows.length, missingCystatin:rows.length-pairs.length,
    creatinine:summarize(rows,"cr"), pairedCreatinine:summarize(pairs,"cr"),
    pairedCombined:summarize(pairs,"combined"), groups
  };
}
