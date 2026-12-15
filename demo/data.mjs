// Invented projects for the demo: no real company, person or change.
export const repos = [
  {
    "name": "billing-api",
    "sessions": [
      {
        "slug": "retry-failed-charges",
        "daysAgo": 0,
        "time": "10:40",
        "title": "Retry failed card charges with backoff",
        "summary": "A declined charge is retried three times over three days before the invoice is marked unpaid.",
        "goal": "Stop losing subscriptions to temporary declines.",
        "feature": "Payments",
        "author": "Amara",
        "type": "feature",
        "verified": "untested",
        "tags": [
          "payments",
          "retries"
        ],
        "files": [
          "src/payments/retry.ts",
          "src/payments/charge.ts",
          "src/jobs/nightly.ts"
        ],
        "changed": [
          "A retry schedule of 1, 6 and 72 hours.",
          "Invoices stay `open` while retries are pending."
        ],
        "why": "Most declines are temporary, such as a daily card limit.",
        "decisions": [
          "No retry for a card reported stolen.",
          "Retries run from the nightly job, not a new queue."
        ],
        "verify": "Decline a test card and run the nightly job three times.",
        "questions": [
          "Should the customer get an email on the first decline, or only the last?"
        ]
      },
      {
        "slug": "round-tax-per-line",
        "daysAgo": 1,
        "time": "16:05",
        "title": "Round tax per invoice line, not on the total",
        "summary": "Invoice totals now match the sum of their lines.",
        "goal": "Fix the one-cent mismatch that support kept seeing.",
        "feature": "Invoices",
        "author": "Tobi",
        "type": "fix",
        "verified": "tested",
        "tags": [
          "invoices",
          "tax"
        ],
        "files": [
          "src/invoices/total.ts",
          "test/total.test.ts"
        ],
        "changed": [
          "Tax is rounded on each line before adding up."
        ],
        "why": "The total was rounded once, so it could differ from the lines by a cent.",
        "decisions": [
          "Round half to even, as the accounting export does."
        ],
        "verify": "Run `pnpm test`: the new cases cover the reported invoices.",
        "questions": []
      },
      {
        "slug": "csv-export",
        "daysAgo": 3,
        "time": "11:20",
        "title": "Export invoices as CSV",
        "summary": "Finance can download a month of invoices as one CSV file.",
        "goal": "Replace the monthly copy and paste.",
        "feature": "Exports",
        "author": "Lena",
        "type": "feature",
        "verified": "partly",
        "tags": [
          "export",
          "invoices"
        ],
        "files": [
          "src/invoices/export.ts",
          "src/routes/export.ts"
        ],
        "changed": [
          "A `GET /invoices/export?month=` endpoint.",
          "Amounts are written in the invoice's currency."
        ],
        "why": "Finance rebuilt the list by hand every month.",
        "decisions": [
          "Stream the file, so a large month does not fill memory."
        ],
        "verify": "Download last month and compare the row count with the dashboard.",
        "questions": [
          "Do refunds belong in the same file or a second one?"
        ]
      },
      {
        "slug": "webhook-signatures",
        "daysAgo": 9,
        "time": "14:30",
        "title": "Verify payment provider webhooks",
        "summary": "Unsigned or replayed webhooks are now rejected.",
        "goal": "Close a gap found in review.",
        "feature": "Payments",
        "author": "Amara",
        "type": "fix",
        "verified": "tested",
        "tags": [
          "payments",
          "security"
        ],
        "files": [
          "src/payments/webhook.ts",
          "test/webhook.test.ts"
        ],
        "changed": [
          "Signatures are checked before the body is parsed.",
          "Events older than five minutes are refused."
        ],
        "why": "Anyone who knew the address could mark an invoice paid.",
        "decisions": [
          "Keep the old secret valid for a day when rotating."
        ],
        "verify": "`pnpm test webhook`.",
        "questions": []
      },
      {
        "slug": "proration",
        "daysAgo": 16,
        "time": "09:50",
        "title": "Prorate plan changes by the day",
        "summary": "Upgrading mid-month charges only for the days left.",
        "goal": "Make upgrades fair enough to offer in the app.",
        "feature": "Payments",
        "author": "Tobi",
        "type": "feature",
        "verified": "tested",
        "tags": [
          "payments",
          "plans"
        ],
        "files": [
          "src/plans/prorate.ts",
          "test/prorate.test.ts"
        ],
        "changed": [
          "Proration by whole days, in the account's time zone."
        ],
        "why": "Customers were asked to wait for the next month to upgrade.",
        "decisions": [
          "By day, not by second: easier to explain on an invoice."
        ],
        "verify": "`pnpm test prorate`.",
        "questions": []
      }
    ],
    "pages": [
      {
        "path": "README.md",
        "daysAgo": 20,
        "text": "# Billing API\nCharges cards, raises invoices and exports them for finance.\n\n> Sample data for the Lior demo.\n\nSee [how retries work](docs/retries.md).\n"
      },
      {
        "path": "docs/retries.md",
        "daysAgo": 1,
        "text": "# How charge retries work\nA declined charge is tried again after 1, 6 and 72 hours. After that the invoice is marked unpaid.\n\n| Attempt | After |\n| --- | --- |\n| 1 | 1 hour |\n| 2 | 6 hours |\n| 3 | 72 hours |\n"
      }
    ]
  },
  {
    "name": "web-app",
    "sessions": [
      {
        "slug": "usage-chart",
        "daysAgo": 0,
        "time": "09:15",
        "title": "Add a usage chart to the dashboard",
        "summary": "The dashboard shows API calls per day for the last month.",
        "goal": "Answer the most common support question in the product.",
        "feature": "Dashboard",
        "author": "Lena",
        "type": "feature",
        "verified": "partly",
        "tags": [
          "dashboard",
          "charts"
        ],
        "files": [
          "src/pages/dashboard.tsx",
          "src/components/usage-chart.tsx",
          "src/api/usage.ts"
        ],
        "changed": [
          "A daily bar chart with the plan limit drawn across it.",
          "An empty state for new accounts."
        ],
        "why": "Customers could not see how close they were to their limit.",
        "decisions": [
          "Draw the chart with SVG, without a chart library."
        ],
        "verify": "Open the dashboard with a test account that has traffic.",
        "questions": [
          "Should days over the limit be highlighted?"
        ]
      },
      {
        "slug": "slow-settings",
        "daysAgo": 2,
        "time": "15:45",
        "title": "Fix the slow settings page",
        "summary": "Settings now loads in under a second for large teams.",
        "goal": "Teams over 200 people waited ten seconds.",
        "feature": "Settings",
        "author": "Amara",
        "type": "fix",
        "verified": "untested",
        "tags": [
          "performance",
          "settings"
        ],
        "files": [
          "src/pages/settings.tsx",
          "src/api/members.ts"
        ],
        "changed": [
          "Members are loaded 50 at a time.",
          "The role list is fetched once."
        ],
        "why": "Each row asked the server for the role list.",
        "decisions": [
          "Paginate rather than virtualise: simpler, and search still works."
        ],
        "verify": "Open settings for the large test team.",
        "questions": [
          "Does the CSV download of members still include everyone?"
        ]
      },
      {
        "slug": "dark-mode",
        "daysAgo": 6,
        "time": "13:10",
        "title": "Add dark mode",
        "summary": "The app follows the system theme and has a switch.",
        "goal": "Most requested on the feedback board.",
        "feature": "Appearance",
        "author": "Tobi",
        "type": "feature",
        "verified": "tested",
        "tags": [
          "ui",
          "theme"
        ],
        "files": [
          "src/theme.css",
          "src/components/theme-switch.tsx"
        ],
        "changed": [
          "Colours moved to variables.",
          "The choice is remembered in a cookie."
        ],
        "why": "Developers use the app at night.",
        "decisions": [
          "A cookie rather than local storage, so the first paint is right."
        ],
        "verify": "Switch themes and reload.",
        "questions": []
      },
      {
        "slug": "onboarding-checklist",
        "daysAgo": 12,
        "time": "10:00",
        "title": "Start an onboarding checklist",
        "summary": "New accounts see three steps to their first API call.",
        "goal": "Get new accounts to a first call on day one.",
        "feature": "Onboarding",
        "author": "Lena",
        "type": "feature",
        "verified": "partly",
        "tags": [
          "onboarding"
        ],
        "files": [
          "src/components/checklist.tsx"
        ],
        "changed": [
          "A checklist on the dashboard. Step three is not wired up yet."
        ],
        "why": "Half of new accounts never made a call.",
        "decisions": [
          "Hide it after the first successful call."
        ],
        "verify": "Sign up a new account.",
        "questions": [
          "Where should step three's test call be sent?"
        ],
        "status": "partial",
        "branch": "onboarding"
      }
    ],
    "pages": [
      {
        "path": "README.md",
        "daysAgo": 18,
        "text": "# Web app\nThe customer dashboard: usage, team settings and onboarding.\n\n> Sample data for the Lior demo.\n"
      },
      {
        "path": "docs/theming.md",
        "daysAgo": 6,
        "text": "# Theming\nColours are CSS variables in `src/theme.css`. Add new ones there, for both themes.\n"
      }
    ]
  },
  {
    "name": "auth-service",
    "sessions": [
      {
        "slug": "rate-limit-signin",
        "daysAgo": 0,
        "time": "08:50",
        "title": "Rate limit sign-in attempts",
        "summary": "Five wrong passwords lock the address for fifteen minutes.",
        "goal": "Slow down password guessing.",
        "feature": "Rate limiting",
        "author": "Tobi",
        "type": "feature",
        "verified": "tested",
        "tags": [
          "security",
          "rate-limit"
        ],
        "files": [
          "src/signin/limit.ts",
          "src/signin/handler.ts",
          "test/limit.test.ts"
        ],
        "changed": [
          "Counted per address and per account.",
          "The same message for a locked and a wrong password."
        ],
        "why": "The logs showed thousands of guesses a night.",
        "decisions": [
          "Keep counts in the database we already have, not a new cache."
        ],
        "verify": "`pnpm test limit`.",
        "questions": []
      },
      {
        "slug": "session-rotation",
        "daysAgo": 4,
        "time": "17:25",
        "title": "Rotate the session id after sign-in",
        "summary": "A stolen pre-sign-in cookie is now useless.",
        "goal": "Fix a session fixation finding.",
        "feature": "Sign-in",
        "author": "Amara",
        "type": "fix",
        "verified": "untested",
        "tags": [
          "security",
          "sessions"
        ],
        "files": [
          "src/session/rotate.ts",
          "src/signin/handler.ts"
        ],
        "changed": [
          "A new session id is issued on sign-in and on password change."
        ],
        "why": "The id survived sign-in, so a planted cookie kept working.",
        "decisions": [
          "Sign out other devices on password change only."
        ],
        "verify": "Sign in and compare the cookie before and after.",
        "questions": [
          "Should an email change rotate it too?"
        ]
      },
      {
        "slug": "passkeys-spike",
        "daysAgo": 11,
        "time": "11:40",
        "title": "Try passkeys for sign-in",
        "summary": "A working prototype, not ready to ship.",
        "goal": "Find out what passkeys would take.",
        "feature": "Sign-in",
        "author": "Lena",
        "type": "spike",
        "verified": "untested",
        "tags": [
          "passkeys",
          "spike"
        ],
        "files": [
          "spikes/passkeys/server.ts"
        ],
        "changed": [
          "Registration and sign-in with one device."
        ],
        "why": "Customers have started asking.",
        "decisions": [
          "Keep passwords as the fallback."
        ],
        "verify": "Run the prototype and register your own device.",
        "questions": [
          "How do people recover an account with a lost device?"
        ],
        "status": "partial",
        "branch": "spike/passkeys"
      },
      {
        "slug": "token-expiry",
        "daysAgo": 19,
        "time": "15:00",
        "title": "Expire reset links after one hour",
        "summary": "Password reset links can be used once, within an hour.",
        "goal": "Old links in inboxes were still valid.",
        "feature": "Sign-in",
        "author": "Tobi",
        "type": "fix",
        "verified": "tested",
        "tags": [
          "security"
        ],
        "files": [
          "src/reset/token.ts",
          "test/token.test.ts"
        ],
        "changed": [
          "Links expire after an hour and after first use."
        ],
        "why": "A link from months ago still worked.",
        "decisions": [
          "One hour, matching the session warning."
        ],
        "verify": "`pnpm test token`.",
        "questions": []
      }
    ],
    "pages": [
      {
        "path": "README.md",
        "daysAgo": 22,
        "text": "# Auth service\nSign-in, sessions and password resets for the other services.\n\n> Sample data for the Lior demo.\n"
      },
      {
        "path": "docs/security.md",
        "daysAgo": 4,
        "text": "# Security notes\n- Sign-in is limited to five attempts.\n- The session id changes at sign-in.\n- Reset links work once, for one hour.\n"
      }
    ]
  }
];
