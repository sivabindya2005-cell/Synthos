# Adult kidney function review for India

**Status — evaluation only. Do not enter patient information or use results for care.**

This revision adds a separate browser page at `/kidney-review/index.html`. It is for clinicians evaluating fictional adult cases. It has no live patient mode, no diagnosis, no drug or dose selection, no referral automation and no EHR connection. The rest of Synthos remains educational, including older calculators and exports. A check box records user intent in memory. It cannot tell whether entered numbers are fictional.

## Run the evaluation

With the branch checked out and Node 24 available, run `npm run test:renal`. These tests have no package dependencies. For an isolated local evaluation, run `python3 -m http.server 3000 --bind 127.0.0.1 --directory public` and visit `http://127.0.0.1:3000/kidney-review/index.html`. An HTTP server is required for JavaScript modules. This local option does not test Express response headers. Also run the full build and test the actual Express deployment before any pilot.

| Synthetic scenario | Expected outcome |
| --- | --- |
| Stable adult | 84.8 mL/min/1.73 m² with both markers, G2 and A1. The creatinine-only estimate is also shown. |
| Acute rise | Creatinine rises from 1.0 to 1.3 mg/dL over 48 hours. Withhold eGFR and flag a possible acute change. |
| Near a boundary | 44.7 mL/min/1.73 m², G3b and A2. Rounding to a whole number before assigning a category would change the category. |

## What the outputs mean

The [2021 CKD-EPI equations](https://doi.org/10.1056/NEJMoa2102953) [6] use creatinine alone or creatinine with cystatin C. Check coefficients against the [NIDDK adult equations](https://www.niddk.nih.gov/health-information/professionals/clinical-tools-patient-management/kidney-disease/laboratory-evaluation/glomerular-filtration-rate/estimating). Input in µmol/L is divided by 88.4. Units for eGFR are mL/min/1.73 m². Standardized assays and a steady state are assumed. The combined result is displayed first when both markers are available. Neither output measures clearance directly.

[2024 KDIGO CKD guidance](https://kdigo.org/guidelines/ckd-evaluation-and-management/) informs G and A bands. A missing urine ACR stays unknown. G bands use unrounded values. Check both the categories and displayed rounding with the site lab. Establish chronicity separately. One eGFR or ACR cannot diagnose CKD.

[2012 KDIGO AKI guidance](https://kdigo.org/guidelines/acute-kidney-injury/) informs the two creatinine-rise checks. For a pair in µmol/L the 48-hour absolute threshold is 26.5 µmol/L. Mixed units are normalized to mg/dL. A rise of 26.5 to below 26.52 µmol/L within 48 hours can satisfy just the rounded SI criterion. Withhold the estimate for manual review in every unit system. The borderline hold itself is not a diagnosis. A 1.5-fold rise within seven days is also flagged. The earlier result may not be the true baseline. This screen cannot assess urine output, detect every episode, establish a diagnosis or exclude AKI. The hold for a recent large **fall** is a conservative software precaution, not an AKI criterion. Age and numeric limits in the code are input guards, not physiological reference intervals. Verify the latest applicable guidance before release.

Review local evidence, including [Yadav et al., Kidney International Reports 2024, 9, 3414–3426](https://pubmed.ncbi.nlm.nih.gov/?term=Evaluation+of+Race-Neutral+Glomerular+Filtration+Rate+Estimating+Equations+in+an+Indian+Population) [1]. No local performance claim or India-specific multiplier is justified by this software test. The model constants, caveats and clinical context checks need independent review.

## Hospital comparison

Use the [offline comparison kit](../validation/README.md) in an approved hospital environment. Keep source data and reports at the site. A method comparison alone cannot establish fitness for clinical use.

## Clinical release decision

All items start open. A successful test run does not release the product. Evidence must identify a site, release commit, reviewers, dates and unresolved deviations. Do not commit patient data or identifiable examples to this repository.

| Area and owner | Required evidence before use | Current status |
| --- | --- | --- |
| Intended use — clinical lead | Signed scope, users, exclusions, supported assays, operating procedures, critical findings escalation, downtime process | Open |
| Calculation — lab lead | Compare independently generated reference cases across sex coefficients, age ranges, both units, marker combinations, rounding boundaries and invalid inputs. Document every discrepancy. | Open |
| Transportability — nephrology and biostatistics | Predefine the target population, reference method, sample size, subgroup and uncertainty analyses, missing data handling and acceptance criteria. Use a representative approved Indian cohort independent of development. | Open |
| Clinical safety — clinical governance | Have clinicians adjudicate acute holds, missed acute changes, threshold disagreements, misleading category labels, missing ACR, unstable physiology, pregnancy, dialysis and marker interference. Document residual risk and escalation. | Open |
| Usability — frontline reviewers | Observe clinicians on the actual devices and languages used at site. Check unit entry, reading of dates, stale data after edits, copy/paste, accessibility, result interpretation and recognition of unavailable results. | Open |
| India regulatory review — qualified local counsel | Assess intended use and applicability of the Medical Devices Rules, 2017 and current CDSCO requirements. Document classification, quality system, required licences or exemptions and approvals before enabling use. | Open |
| Privacy and security — site privacy and security leads | Review the DPDP Act and rules in force, applicable institutional and state requirements, processing basis, notices, purpose limits, retention, data rights, incident response and processor agreements. Check ABDM requirements if integrating with that ecosystem. | Open |
| Deployment — engineering and site IT | Verify authenticated clinician identity, role and site isolation, access revocation, encrypted transport, protected audit trails, backups, rollback, dependency inventory and independent security tests. Verify the actual deployed origins and settings. | Open |
| Approval — accountable site authority | Record the clinical safety case, approvals and any ethics or consent requirements. After lawful approval undertake supervised silent evaluation before relying on outputs. Establish monitoring and stop criteria. | Open |

For clinical performance, distinguish agreement with an independently implemented equation from agreement with measured GFR. Quantify bias, precision, P30 (proportion of estimates within 30% of measured GFR), and misclassification near relevant thresholds with confidence intervals. Compare creatinine-only and combined estimates separately. Review subgroup performance including older adults and patients with altered body composition. For AKI signals evaluate false negatives and false positives against expert review of complete clinical time courses, including urine output. Agree on criteria before looking at results.

## Deployment tests and limitations

- The evaluation page imports only local assets. It does not import Firebase, send form values to APIs, create reports or save cases. It uses an independent content policy that denies connections and form submissions. Browser or infrastructure logs, extensions, screenshots and manual copying remain outside this protection. Never put inputs in URLs.
- Check Express GET and HEAD on the route and assets. Verify no-store, no-referrer, framing denied and POST rejected. Verify a missing asset returns 404 rather than the general application. Confirm the page is reachable directly after a production build.
- In real desktop and mobile browsers, observe network traffic while reviewing and editing each fixture. Expect no additional requests from calculation. Check for missing units, reset, back navigation, disabled JavaScript, zoom, keyboard use and result focus. Test that altered results disappear immediately.
- The test suite exercises numerical arithmetic and a simulated DOM. It does not verify actual browser behaviour, infrastructure, clinical performance or regulatory compliance. The existing Firebase deployment and legacy AI and telemetry routes are outside this evaluation surface. Isolate those systems before any proposal to process patient data.
- Stop the pilot and notify the site lead on unexpected data transfer, inappropriate release of withheld results, material discrepancy or risk of patient harm. Preserve only approved audit evidence, revert to the established clinical workflow and repeat affected validation before restarting.
