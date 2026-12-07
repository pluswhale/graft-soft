# Known Issues and Workarounds (Internal)

Internal list of open issues for support agents. Customer-facing status is on the status page.

## Timeline view shows wrong dates in some time zones

Affects users in time zones with a half-hour offset, such as India (UTC+5:30). Tasks with a due date can appear one day early in the Timeline view. The List view shows the correct date. Workaround: ask the user to use the List view for due dates. Engineering ticket ENG-4127, fix planned for the next release.

## Slack integration posts duplicate messages

Happens when the same channel is connected to two projects with overlapping rules. Workaround: disconnect one of the projects from the channel in **Settings → Integrations → Slack**.

## Large CSV imports time out

Imports with more than 3,000 rows sometimes time out, even though the limit is 5,000 rows. Workaround: split the file into parts of 2,000 rows or fewer.

## iOS app logs users out after an update

Some users on iOS 19 are logged out after the app updates. Logging in again fixes it, and no data is lost. Tell the user this is expected for this release.
