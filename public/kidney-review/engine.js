// SYNTHOS adult renal review. Pure functions, no network or persistence.
// See docs/renal-review.md for intended use, sources and validation boundaries.
export const version = "IN-renal-0.2";
export const creatinineUnits = ["mg/dL", "µmol/L"];
export const acrUnits = ["mg/g", "mg/mmol"];

function numberInRange(value, name, min, max) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(name + " is missing or outside this prototype's input range (" + min + "–" + max + "). Verify the value and units.");
  }
  return value;
}

export function creatinine(value, unit) {
  if (!creatinineUnits.includes(unit)) throw new RangeError("Select a serum creatinine unit.");
  const mg = unit === "µmol/L" ? value / 88.4 : value;
  if (typeof value !== 'number') throw new RangeError("Enter a numeric serum creatinine.");
  return numberInRange(mg, "Serum creatinine in mg/dL", 0.1, 30);
}

export function gCategory(egfr) {
  numberInRange(egfr, "eGFR", 0, Number.MAX_VALUE);
  return egfr >= 90 ? "G1" : egfr >= 60 ? "G2" : egfr >= 45 ? "G3a" :
    egfr >= 30 ? "G3b" : egfr >= 15 ? "G4" : "G5";
}

export function albuminCategory(value, unit) {
  if (!acrUnits.includes(unit)) throw new RangeError("Select the urine ACR unit.");
  numberInRange(value, "Urine ACR", 0, 100000);
  // KDIGO bands in each native unit are approximate equivalents.
  const [low, high] = unit === "mg/g" ? [30, 300] : [3, 30];
  return value < low ? "A1" : value <= high ? "A2" : "A3";
}

// Shared arithmetic for the review and approved offline method comparisons.
// Eligibility is checked separately in each workflow.
export function indexedEstimates(age, sex, mg, cys) {
  numberInRange(age, "Age in years", 18, 120);
  if (!Number.isInteger(age) || !["male", "female"].includes(sex)) throw new RangeError("Check age and sex coefficient.");
  numberInRange(mg, "Serum creatinine in mg/dL", 0.1, 30);
  if (cys != null) numberInRange(cys, "Cystatin C in mg/L", 0.1, 20);
  // Race-free 2021 CKD-EPI equations (Inker et al.). Standardized assays only.
  const female = sex === "female";
  const q = mg / (female ? 0.7 : 0.9);
  const cr = 142 * Math.min(q, 1) ** (female ? -0.241 : -0.302) *
    Math.max(q, 1) ** -1.2 * 0.9938 ** age * (female ? 1.012 : 1);
  const combined = cys == null ? null : 135 *
    Math.min(q, 1) ** (female ? -0.219 : -0.144) * Math.max(q, 1) ** -0.544 *
    Math.min(cys / 0.8, 1) ** -0.323 * Math.max(cys / 0.8, 1) ** -0.778 *
    0.9961 ** age * (female ? 0.963 : 1);
  return { cr, combined };
}

export function review(input) {
  if (!input || input.use !== "synthetic") throw new Error("Only synthetic evaluation cases are supported.");
  const { age, sex, context, scr, scrUnit, prior, hours, acr, acrUnit, cys } = input;
  numberInRange(age, "Age in years", 18, 120);
  if (!Number.isInteger(age)) throw new RangeError("Use completed years for age.");
  if (!["female", "male"].includes(sex)) throw new RangeError("Select the sex coefficient for this equation.");
  if (!["stable", "unstable", "pregnancy", "dialysis", "atypical", "unknown"].includes(context)) {
    throw new RangeError("Review clinical context first.");
  }
  const mg = creatinine(scr, scrUnit);
  const A = acr == null ? null : albuminCategory(acr, acrUnit);
  if (cys != null) numberInRange(cys, "Cystatin C in mg/L", 0.1, 20);
  const reasons = [];
  const notes = [];
  let change = null;
  if (prior != null || hours != null) {
    numberInRange(hours, "Time between samples in hours", 0.01, 87600);
    const previous = creatinine(prior, input.priorUnit);
    const delta = mg - previous;
    const ratio = mg / previous;
    change = { delta, ratio, hours };
    // Absorb floating point error at exact thresholds, not display rounding.
    // 0.3 mg/dL converts to 26.52 µmol/L, slightly above the rounded SI cutoff.
    const si = scrUnit === "µmol/L" && input.priorUnit === "µmol/L";
    const atSI = delta * 88.4 >= 26.5 - 1e-10;
    const atMg = delta >= 0.3 - 1e-10;
    const rise48 = hours <= 48 && (si ? atSI : atMg);
    if (hours <= 48 && atSI && !atMg && !si) {
      reasons.push("Creatinine change is at the rounded SI boundary. Verify original units, precision and timing promptly before interpreting this result.");
    }
    const rise7 = hours <= 168 && ratio >= 1.5 - 1e-10;
    if (rise48 || rise7) {
      reasons.push("Possible acute kidney injury. The creatinine rise meets " +
        [rise48 && (si ? "≥26.5 µmol/L within 48 hours" : "≥0.3 mg/dL within 48 hours"), rise7 && "≥1.5 times baseline within 7 days"]
          .filter(Boolean).join(" and ") + ". Prompt clinical assessment is needed.");
    }
    if (hours <= 168 && (delta <= -0.3 + 1e-10 || ratio <= 2 / 3 + 1e-10)) {
      reasons.push("Recent fall in creatinine. Check for a non-steady state before interpreting filtration estimates.");
    }
    if (hours > 168) notes.push("The prior result is outside the seven-day acute change window.");
  } else {
    notes.push("No prior creatinine supplied. An acute change cannot be evaluated.");
  }
  const exclusions = {
    unstable: "Possible acute illness, reduced urine output or changing kidney function.",
    pregnancy: "Pregnancy is outside the scope of these equations.",
    dialysis: "Kidney replacement therapy requires a separate assessment.",
    atypical: "Unusual muscle mass, amputation or marker interference may bias estimation.",
    unknown: "Stability and suitability have not been confirmed."
  };
  if (context !== "stable") reasons.push(exclusions[context]);
  notes.push("Two blood results cannot exclude acute kidney injury. Review symptoms, urine output and the full time course.");
  if (reasons.length) return { status: "withheld", reasons, change, notes, version };
  const { cr, combined } = indexedEstimates(age, sex, mg, cys);
  const estimate = combined ?? cr;
  const G = gCategory(estimate);
  if (combined !== null && gCategory(cr) !== G) {
    notes.push("The two estimates fall in different G categories. Review potential marker bias and confirm before interpretation.");
  }
  if (combined === null) notes.push("Creatinine only. Consider combined testing or measured GFR when greater accuracy is needed.");
  if (A === null) notes.push("Albuminuria is unknown. Missing ACR does not imply A1.");
  if (G === "G5" || G === "G4" || A === "A3") {
    notes.unshift("Marked abnormality in this example. Review promptly with a qualified clinician and assess urgency in context.");
  }
  if ([15,30,45,60,90].some(cut => Math.abs(estimate - cut) < 1)) {
    notes.unshift("Near a category boundary. The category uses the unrounded estimate. Do not rely on a rounded cut-off.");
  }
  return { status: "estimated", version, mg, cr, combined, estimate, G, A, change, notes };
}
