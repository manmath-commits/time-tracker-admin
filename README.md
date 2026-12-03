# Tech Exactly Time Tracker - Admin panel (prototype)

Front end only, with sample data. No server, sign-in or real approvals yet.
Changes are kept in this browser's local storage.

## Run
    npm ci
    npm run dev      # http://127.0.0.1:5176

## Who can do what
| | Employee | Project manager | HR | Admin |
|---|---|---|---|---|
| Own requests, hours, timeline, attendance, screenshots | Yes | Yes | Yes | Yes |
| See everyone's records | | | Yes | Yes |
| Approve / reject manual time (never their own) | | | Yes | Yes |
| Attendance rules and screenshot settings | | | Yes | Yes |
| Assign tasks | | Yes | | Yes |
| Create projects, per-project blur | | | | Yes |

These checks run in the browser only. The server must enforce them again.

## Rules assumed
- A request can be edited or withdrawn only while pending; a decision is final.
- Time added by HR is approved automatically.
- HR and Admin can delete screenshots. The tracked time stays.
- Exports: Excel, CSV and PDF.
- Requests go back at most 7 days and cannot overlap tracked or requested time.
- Pending time never counts. Approved time counts in hours and attendance.
- Attendance: full day from 8h, early leave from 6.5h, half day from 4h (editable).

## Filters
Members (HR and Admin only), Projects, Tasks, Method (tracker or manual), Status and date range, depending on the page. Your role decides whose records are visible; filters only narrow them.
