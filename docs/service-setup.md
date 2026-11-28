# Relay service setup

When both SuperTokens connection variables are set, Relay uses SuperTokens sessions. Existing password accounts migrate after a successful password sign-in. Google and OTP remain disabled until their provider credentials and delivery services are configured. Do not invite staff through a public OAuth link until approval and provider flows have been tested with your team.

## SuperTokens Managed

Create one Managed deployment for Relay. Save its Core connection URI as `SUPERTOKENS_CONNECTION_URI` and API key as `SUPERTOKENS_API_KEY` in the local `.env`; never put either in a `VITE_` variable or source control. Configure a production domain only after Relay has HTTPS hosting. Google sign-in needs a Google OAuth client with callback URLs matching the eventual Relay domain. Relay disables public email/password signup. A successful Google or OTP login with a verified email creates a pending access request; the Super Admin approves it in Settings and assigns a company and role. A matching email address alone cannot link a social identity to an existing password account.

Email/password, passwordless email and phone OTP, social login, sessions and the user dashboard are listed as core features by SuperTokens. Production SMS delivery requires a separately configured provider. MFA and account linking are paid add-ons on the current Managed pricing page. Do not enable paid recipes by default. Email OTP and recovery also require production email delivery configuration.

## Supabase

Create one Supabase project and copy the **session pooler** PostgreSQL connection string from Connect into `RELAY_DATABASE_URL` in `.env`. This is a server credential. Do not use a browser anon key for server persistence. The app creates `relay_private.workspace` when it starts. After making a secure backup, use the guarded import command in the README to move existing local data. Check the imported user, project, task, and timesheet counts before allowing edits.

Supabase Free is suitable for development and a pilot. It has a 500 MB database limit, no automatic backups, and can pause after low activity. Arrange restorable backups and a non-pausing plan before relying on it for company timesheets.

## Cutover checks

1. Verify every existing account signs in or completes a controlled password reset.
2. Verify unknown Google, email OTP, and phone OTP identities see only a pending approval screen, not any Relay data.
3. Verify an admin can approve a request with the correct company and role; rejected or inactive identities have no access.
4. Verify logging out and revoking a session deny subsequent API requests.
5. Verify workspace and timesheet data is backed up and can be restored.
