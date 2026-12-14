# Synthos release checks

This is an educational prototype. Use synthetic cases only. No regulatory classification, privacy compliance or clinical validation is established. Review all older product and documentation claims before release.

## Firebase

1. Confirm ownership of the project in firebase-applet-config.json and the named Firestore database. Do not create or use a default database by mistake.
2. In Firebase Authentication enable Google, set a support email and add the exact trusted hostname under Authorized domains. Do not authorize a shared wildcard. Use a stable production hostname for release.
3. Compare live rules and indexes with firebase.json and the two Firestore files. Preserve unrelated indexes. Assign privileged roles via custom claims using a trusted Admin SDK environment. Never put service credentials in the browser. Existing profile roles no longer authorize access.
4. Test rules in the emulator before deploying. Check a signed-out request, two ordinary users and a reviewer. Deny cross-account case reads by ordinary users, owner changes, self-promotion, and audit modification. Verify intentional reviewer access and audit retention against your privacy requirements.
5. From an authenticated Firebase CLI run `firebase deploy --only firestore --project mythic-pottery-w9brs` after review. Wait for indexes to finish building.
6. From a trusted HTTPS origin, sign in with Google. Verify users/{uid}, save and reload a synthetic case, then sign out and verify a second account cannot see the first case. Test blocked popups, offline sync, deletion and reauthentication. Audit logs are retained. Account deletion spans multiple operations and can partially fail.

## Verification

Use Node 24 and Bun. Run `bun install --frozen-lockfile`, `bun run lint`, `bun run test`, `node --import tsx regression.mjs`, `bun run build` and `bun run start`. AI functions require separate server credentials. Do not send identifiable data to third parties.

The regression checks cover selected arithmetic and model boundaries. Independent pharmacist review of parameters, units, dosing logic, interactions, exports, sampling time, model assumptions and evidence dates is still required. A range comparison does not establish toxicity or efficacy. The workstation and guided simulation use different models. Avoid using either for individual care.
