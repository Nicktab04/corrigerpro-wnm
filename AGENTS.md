<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Subscription entitlement is derived from the stored expiry at access time, not a recurring job; this revokes access exactly without idle database polling. Null expiry preserves legacy manually granted paid access only.
- Student profile inserts are approved by a database trigger, never by client privilege; subscription guards and admin revocation remain independent.
- Use studentDestination for completed-profile navigation so legacy pending profiles enter the app while explicit revocation remains enforced.
- Resolve post-auth navigation from roles and the loaded profile through studentDestination; this sends new students to their information form without an intermediate dashboard redirect.
- Snapshot subscription months on payment creation and extend from the later of confirmation or existing expiry; this preserves the purchased duration and remaining time on renewal.
- Protect subscription fields with profile guards, and use admin-only set_student_plan for manual timed grants; students must never extend their own access.
- Limit subscription-based signed storage links to the remaining entitlement lifetime and close the in-app viewer at expiry; document purchases and free files remain unaffected.
- Account deletion is an authenticated server function that revalidates the caller and checks roles before hard-deleting Auth; cascades remove personal records, while shared document uploads are preserved with service ownership.
- Document downloads fetch private files through the authenticated storage client and deliver local blobs without navigation; use a prepared-file click when activation expires and the native file sheet on iOS to preserve mobile saving.
- Wave payments navigate only in the current tab after saving the request; restore its proof dialog from account-scoped session storage on return to avoid mobile blank tabs.
- Push notifications use Firebase via the connector gateway from authenticated server functions; device tokens live in push_tokens so sends target only the student's devices.
- Show the push invitation from the shared app shell for non-admin users, with account-scoped per-login session history; this covers registration and existing logins without repeating on navigation or token refresh. Native permission requests remain click-driven.
- Downloads burn the CorrigéPro watermark into PDFs (pdf-lib) and images (canvas) client-side in prepareDocumentDownload; stored originals stay clean so the viewer overlay and re-marking stay consistent.
- Signup and recovery share password-validation and PasswordFields; keep password policy feedback consistent, and handle PASSWORD_RECOVERY in the root before post-login navigation so reset links stay on the public reset page.
- Payment amounts and profile Gmail are set by database triggers, never trusted from the client; this blocks price and identity tampering.
- Important actions are logged by database triggers into admin-only audit_logs (no client insert); admin visits log via log_admin_login, which flags non-admins as suspicious.
- Device heartbeats are authenticated, recorded only for visible pages, and create deduplicated warnings rather than automatically revoking access; browser identifiers are heuristic signals, not proof of identity.
- Wave approval requires an admin-verified unique transaction reference through verify_wave_payment; the database approval trigger prevents bypassing that check via review_payment.
- Payment insert guards clear client-supplied verification metadata, and proof submission checks the private object exists before accepting its path.
- Once an administrator has a verified MFA factor, has_role requires AAL2 for that administrator's own privileges; checks of other users' roles preserve role identity for account-deletion safety.
