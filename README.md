# Tech Exactly Time Tracker - Admin panel (prototype)

Front end only, with sample data. No server, sign-in or real approvals yet.
Changes are kept in this browser's local storage.

In the product this panel is a section of the company platform: people sign in with their platform account, and
people, roles and projects come from the platform.

## Run
    npm ci
    npm run dev      # http://127.0.0.1:5176

## Who can do what
| | Employee | Project Manager | Human Resources | Company Admin |
|---|---|---|---|---|
| Own requests, hours, timeline, attendance, screenshots | Yes | Yes | Yes | Yes |
| See other people's records | | Their projects | Everyone | Everyone |
| Approve / reject manual time (never their own) | | Their projects | Yes | Yes |
| Select all and clear rejected requests | | Their projects | Yes | Yes |
| Attendance rules and tracker settings | | | Yes | Yes |
| Delete screenshots | | | Yes | Yes |
| Delete approved time requests | | | Yes | Yes |
| Change project or task of own time (Time editor) | Yes | Yes | Yes | Yes |
| Change it for other people | | Their projects | Yes | Yes |
| Delete time entries (Time editor) | | Own and their projects | Yes | Yes |
| Add tasks and assign people to them | | Yes | Yes | Yes |
| Per-project screenshot blur | | | | Yes |

Nobody creates or edits projects here; they come from the platform. A Project Manager's projects are those whose
team they are on. For other people they see time, requests and screenshots on those projects only; attendance shows the
whole day.

These checks run in the browser only. The server must enforce them again.

## Rules assumed
- A request can be edited or withdrawn only while pending; a decision is final. Editing is done here, not on the desktop app.
- The company folder is for work outside any project. It starts empty; tasks are added to it as needed. Elsewhere it is Project, then Task.
- Every project starts with four tasks (Requirement, Design, Development, Testing); more can be added.
- Each task has its own list of people. A new task starts with everyone selected. "Update people" changes every task of a project at once.
- Tracker settings: idle limit 1 to 60 minutes (default 5); screenshot every 1, 5, 10, 15 or 30 minutes (default 10); blur off; working hours 09:00 to 18:00.
- Attendance skips Saturday and Sunday only for roles that do not work weekends.
- Screenshots are never deleted automatically.
- Time added by HR is approved automatically.
- Human Resources and Company Admin can delete screenshots. The tracked time stays.
- Human Resources and Company Admin can delete an approved time request. That time stops counting and the slot becomes free.
- Time editor: only the project and task can change, never the times, and only to tasks assigned to the person whose time it is. A deleted entry stops counting and its screenshots are hidden.
- Exports: Excel, CSV and PDF.
- Requests can be for any past date. They cannot be in the future or overlap tracked or requested time.
- Pending time never counts. Approved time counts in hours and attendance.
- Attendance: full day from 8h, early leave from 6.5h, half day from 4h (editable).

## Filters
Members (Project Manager, HR and Admin), Projects, Tasks, Method (tracker or manual), Status and date range, depending on the page. Your role decides whose records are visible; filters only narrow them.

## Nudge test bench (TE Process)
`public/nudge-test.html` is a standalone test page for TE Process's Nudge feature (Slack DM reminders
about open work). It is not part of this admin panel. Once published it is at `<pages-url>/nudge-test.html`.
Click **Use Demo Slack** to try it with no Slack connection; the messages appear in an on-page inbox.
Never commit a Slack token.
