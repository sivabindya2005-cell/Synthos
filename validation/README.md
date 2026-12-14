# SYNTHOS India | Hospital method comparison

**Study status — no clinical observations analysed.** Site review, approvals and clinical performance are pending. Use the kit only for a supervised retrospective study. It cannot certify a product or issue a patient result.

## Start here

1. Have site IT review this release and log its Git commit. Download the [self-contained comparison page](SYNTHOS-India-comparison.html) using **Download raw file**. Preserve the .html extension. The other files are for review, reproducibility and testing.
2. Save it in a restricted, non-synchronised folder on a hospital-managed workstation. Use a current browser with extensions, cloud sync and network access disabled. Open the saved file directly. The site file control stays disabled on web origins. If local files are prohibited, follow hospital IT policy.
3. Select **Run synthetic check**. Look for 12 records, 2 missing cystatin C values and 10 of 12 creatinine estimates within 30% of the reference. In the matched subset expect 8 of 10 for creatinine and 9 of 10 for combined. These are invented data to test installation and must never enter study results.
4. After approval and source verification, tick the authorisation box, select the locally prepared CSV and compute the aggregate report. A malformed file stops the entire analysis. Investigate errors against source records inside the site. Retain the log of exclusions, corrections and original denominators separately. Never adjust measurements merely to pass an input guard.
5. Save the aggregate JSON to the approved folder. Clear the page and close the browser. No patient-level export or automatic transmission is implemented. Local files, browser history, temporary memory, backups and downloads remain subject to site controls. Do not upload rows or reports to GitHub, a public service or chat. Small or overlapping cells can allow re-identification even with suppression. Obtain disclosure review before any sharing.

## Before selecting records

The nephrology, laboratory and statistics leads should finalise the [study record](study-record.md) before inspecting outcomes. Confirm ethics committee determination, lawful basis, any required consent or waiver, site permissions and data handling requirements. A hospital's ability to run this program does not constitute approval.

**Primary question.** How accurately does 2021 CKD-EPI creatinine estimate independently measured GFR in the intended stable adult clinical population at this site? Compare both equations in the same participants with valid cystatin C as a secondary question. This protocol does not test AKI detection, urine ACR, safety of dosing, user decisions, or the rest of the application.

- Select a representative consecutive or prespecified random series. Use a held-out cohort. Avoid relying only on healthy donors. Record the setting, sampling window, who received mGFR and possible selection bias. Select one visit per person using a prespecified rule blinded to the error.
- Include clinically stable adults with standardized creatinine, optional standardized cystatin C, and independent, quality-controlled tracer clearance indexed to 1.73 m². Prefer simultaneous sampling. Define the allowable timing and stability window with the lab before extraction. Exclude acute illness or changing renal function, pregnancy, dialysis, important marker interference and other out-of-scope states using the same criteria as the review. Document all exclusions. No additional procedures on patients are requested by this kit.
- Confirm method, sample timing, creatinine traceability to IDMS, cystatin C traceability to ERM-DA471/IFCC, tracer protocol, quality assurance, indexing and units. Prespecify handling of missing or invalid measurements. Do not use another eGFR equation, unindexed GFR, camera-only renography or urine creatinine clearance as the reference. Analyse each tracer protocol separately.
- The hospital must perform eligibility checks, deduplication, timing and reference verification before analysis. The program cannot verify these against original records. Do not include more than one record per person, even under different keys. The site should retain its screening log separately.

## CSV format

Use the [empty header](template.csv) or examine the [synthetic sample](synthetic.csv). Supply only the eight columns shown, in order. Use UTF-8, decimal points and unquoted comma-delimited fields with no extra spaces. Up to 50,000 rows or 10 MB. Rows containing extra fields are rejected. The application cannot verify de-identification.

| Field | Required content |
| --- | --- |
| study_key | Site-generated random 32-character lowercase hexadecimal study key, consistent for a participant within the study. Keep the linkage separate. Never use hospital IDs, names or reversible encodings of identifiers. |
| age_years | Completed years at sampling, 18–120 |
| sex_coefficient | female or male for the published equation. Do not guess if the coefficient is uncertain. Follow the prespecified eligibility procedure. |
| scr | Standardized serum creatinine. Software range 0.1–30 mg/dL after conversion |
| scr_unit | mg/dL or umol/L (µmol/L also accepted) |
| cystatin_c_mg_L | Standardized cystatin C in mg/L, 0.1–20. Leave blank if unavailable. No imputation. |
| mgfr_mL_min_1_73m2 | Independently measured GFR in mL/min/1.73 m², greater than zero and at most 300 |
| method | One of iohexol, inulin, iothalamate, 51Cr-EDTA or 99mTc-DTPA using a validated clearance protocol |

These limits are software input guards. Document their impact on representativeness. Use only the local study data on the approved workstation.

## Statistical analysis

- **Primary accuracy measure** is P30, the fraction within ±30% of positive measured GFR including equality. Report the numerator, denominator and two-sided 95% Wilson interval. The interval assumes independent participants. Estimate uncertainty separately if sampling is clustered.
- **Error** is eGFR minus mGFR. Positive bias means overestimation. The report includes mean and median bias, error interquartile range using linear interpolation, and RMSE in mL/min/1.73 m². Use site-approved statistics software for participant-level bootstrap intervals for continuous errors and paired differences. Those intervals are not produced by this kit.
- Report creatinine performance in all eligible adults and separately in the subset with cystatin C. Compare the latter with the combined equation on those exact rows. Investigate missingness. Do not infer superiority from separate confidence intervals.
- For each of 15, 30, 45, 60 and 90, positive means strictly below the threshold. A false negative means measured GFR is below the threshold and the estimate is at or above it. Report counts, sensitivity and specificity with Wilson intervals. A missing denominator yields null. Inspect G-category agreement using unrounded values. Prioritise clinically consequential errors with blinded adjudication. G categories alone do not diagnose CKD.
- Subgroups are descriptive by sex coefficient, age below or at least 65 years, and measured GFR below 30, 30 to below 60, or at least 60. Only groups with at least ten observations have performance estimates. This is a display safeguard, not adequate sample size or a privacy guarantee. Review residual small cells and complementary groups locally.
- Plan sample size before extraction. As an illustration, estimating a single independent proportion with an approximate 95% half-width of 5 percentage points at the conservative planning value 0.5 gives ceil(1.96² × 0.25 / 0.05²) = 385 evaluable participants. This is not an approval criterion. Separately power clinically important subgroups, paired analyses and sensitivity denominators. Allow for missingness and site clustering.
- Set minimum accuracy, acceptable bias, maximum missed threshold crossings and confidence bounds in the signed protocol. Never choose cutoffs after viewing results. Insufficient precision or missing evidence is inconclusive. Keep the product out of use until all clinical, regulatory, operational and security reviews are complete.

## Why local validation matters

Kumar et al. studied 130 Indian adults with inulin clearance and reported overestimation by the creatinine equations evaluated in that 2018 study [3](https://consensus.app/papers/kumar-yadav-existing-creatininebased-equations-overestimate/w:9e773eed-96ba-40f8-a520-1f55d90b98cd/). Those data predate the 2021 equations. Yadav et al. describe an Indian study protocol using iohexol clearance and a separate validation cohort [4](https://consensus.app/papers/yadav-ghosh-development-and-validation-of-an-accurate/w:f1f77d78-f925-4194-9377-6ba4cf9605aa/). Neither publication validates Synthos. See [the renal review methods and release requirements](../docs/renal-review.md).

## Reproducibility

The study and review share the exact indexed calculation function in [engine.js](../public/kidney-review/engine.js). The study reads pre-screened records and deliberately does not invoke the interactive clinical context checks. The offline file embeds these sources. Run `node validation/build.mjs` after source changes and `npm run test:renal` with Node 24 to verify the embedded copy and regression tests. Keep the tested commit frozen throughout analysis. The synthetic file and test scripts contain no hospital records.
