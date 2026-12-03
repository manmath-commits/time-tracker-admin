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
| See everyone's records | | | Yes | Yes |
| Approve / reject manual time (never their own) | | | Yes | Yes |
| Attendance rules and tracker settings | | | Yes | Yes |
| Delete screenshots | | | Yes | Yes |
| Delete approved time requests | | | Yes | Yes |
| Assign tasks | | Yes | | Yes |
| Per-project screenshot blur | | | | Yes |

Nobody creates or edits projects here; they come from the platform.

These checks run in the browser only. The server must enforce them again.

## Rules assumed
- A request can be edited or withdrawn only while pending; a decision is final. Editing is done here, not on the desktop app.
- Every company has a default project named after it. Time is tracked against assigned tasks only.
- Tracker settings: idle limit 1 to 60 minutes (default 5); screenshot every 1, 5, 10, 15 or 30 minutes (default 10); blur off; working hours 09:00 to 18:00.
- Attendance skips Saturday and Sunday only for roles that do not work weekends.
- Screenshots are never deleted automatically.
- Time added by HR is approved automatically.
- Human Resources and Company Admin can delete screenshots. The tracked time stays.
- Human Resources and Company Admin can delete an approved time request. That time stops counting and the slot becomes free.
- Exports: Excel, CSV and PDF.
- Requests go back at most 7 days (setting: 1 to 30) and cannot overlap tracked or requested time.
- Pending time never counts. Approved time counts in hours and attendance.
- Attendance: full day from 8h, early leave from 6.5h, half day from 4h (editable).

## Filters
Members (HR and Admin only), Projects, Tasks, Method (tracker or manual), Status and date range, depending on the page. Your role decides whose records are visible; filters only narrow them.
