# Troubleshooting

Solutions to the most common problems. If these steps do not help, contact support from **Help → Contact support**.

## I did not get the invite email

Ask the person who invited you to check the email address. Then check your spam folder. Some company email filters block our emails; ask your IT team to allow emails from notifications@orbitask.example. The workspace admin can also copy an invite link and send it to you directly.

## I cannot log in

If you use a password, click **Forgot password** on the login page. The reset link is valid for 1 hour.

If your company uses single sign-on (SSO), you must log in through your identity provider. Password login is turned off for SSO workspaces. If SSO fails, contact your IT team first: they manage SSO access.

After 10 failed login attempts, the account is locked for 15 minutes.

## Sync is slow or tasks do not update

1. Check your connection and refresh the page.
2. Make sure you use a supported browser: the latest two versions of Chrome, Firefox, Safari or Edge.
3. Turn off browser extensions that block scripts, then try again.
4. In the desktop app, use **Help → Clear cache and restart**.

Our status page at status.orbitask.example shows known incidents.

## File upload fails

The maximum file size is 250 MB per file on paid plans and 25 MB on the Free plan. If the workspace storage is full, uploads are blocked until you delete files or upgrade the plan.

## The CSV import shows errors

Check that the file is UTF-8 encoded and has a header row with a `title` column. Dates must use YYYY-MM-DD. Rows with errors are skipped, and you get a report with the line numbers.

## Integrations stopped working

Integrations stop when the person who connected them leaves the workspace or loses admin rights. An owner or admin should reconnect the integration in **Settings → Integrations**.
