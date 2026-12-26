# Method (written before any tool was run)

Date: 27 December 2026. This file, the matching rules (`tools/expected.json`) and the scoring script
(`tools/report.mjs`) are committed before the first tool run. The git history shows the order.
Any later change to them is visible in that history and listed in `RESULTS.md`.

## Who made this, and why you should know

Muhammad Abdullah, a first-year computer science student, built it with Claude Code (an AI coding
assistant). **He would like to be paid to run checks like this (none sold yet)**, so he has an interest
in showing that tools do not catch everything. Weigh the results with that in mind, and re-run them yourself.

The same author chose the leaks, wrote the matching rules, and had read the published rule list of
splinter before writing them. So this is not a blind test. It is a small demo set, not a benchmark of
how often real apps have these mistakes.

## The question

A multi-tenant app keeps many client companies in one Postgres database. Can a signed-in person at
company A read or change company B's data? Which free tools point at the mistake that allows it?

## The test app

- An invented repair-shop job tracker with two invented companies and three roles.
- 12 planted leaks and 12 safe look-alikes (code that looks risky and is correct).
- Each leak was proven by running it: a company A user really reads or changes company B data.
  Each look-alike was proven safe by trying the same thing. Each leak has a fix, proven to close it
  without breaking normal use (`npm test`).
- "Reads" includes learning that a record exists (L11).

### Why these twelve

They cover different layers, so one kind of check cannot find them all by the same trick: table setup
(L01), policy expressions (L02, L03, L07), views (L04), privileged functions (L05), trust in the
login token (L06), a link table that grants access (L08), file storage (L09), server code (L10),
a database constraint (L11) and the life of a team member (L12). All follow warnings in the official
documents below or ordinary app features. Realtime channels are left out, because an in-memory
imitation of Supabase Realtime would not say much about the real service.

## What is imitated

The database is PostgreSQL 17.5 compiled to run in memory (PGlite 0.3.16). There is no Supabase.
`app/db/platform.sql` imitates: the roles `anon`, `authenticated`, `service_role`; `auth.users`,
`auth.uid()`, `auth.jwt()`, `auth.role()`; `storage.buckets`, `storage.objects`,
`storage.foldername()`; and the automatic grants on new objects that existing Supabase projects have
(Supabase is moving to opt-in grants, see the Data API document). `shim/supabase-js.ts` imitates the
client library for the two server routes: the "token" is just a user id, and the secret key is the
`service_role` database role. No HTTP API, no Storage service, no real Auth server.

## Tools and versions

| Tool | Publisher | Version | What it reads |
|---|---|---|---|
| [splinter](https://github.com/supabase/splinter), the lints behind Supabase's database advisors | Supabase | commit `cc529aa9` (17 Nov 2026) | the database catalog |
| [Semgrep Community Edition](https://github.com/semgrep/semgrep) | Semgrep | 1.190.0, packs `p/default`, `p/typescript`, `p/nextjs` | source files |

Default settings. No rule was written, changed or switched off. One run on the planted app and one on
the fixed app. Semgrep runs with metrics off and local rule files, so no code leaves the machine.
The rule packs are downloaded on the day of setup and can change later; `npm run tools:setup` prints
their SHA-256. The hashes used for the published results are in `results/rule-packs.txt`.

Note added after the run: the packs were downloaded without a Semgrep account. `p/nextjs` came back
with no rules in it, and the other two reported rules not included.

## Scoring (applied by a script, only to security findings)

A finding belongs to an item when it names that item's database object, or (Semgrep) its file.
splinter lints in the PERFORMANCE category are not counted.

For a planted leak:

- **caught**: a finding on it describes the planted mistake, so that following its advice would close
  the leak. For splinter the accepted lint names per leak are in `tools/expected.json`. For Semgrep the
  rule name or message must speak about authorization, access control, ownership, the service role
  or row level security.
- **partly**: a finding points at the object, for some other reason.
- **missed**: the tool reads the kind of input that holds the mistake, and says nothing about it.
- **out of scope**: the mistake is not in anything the tool analyses. splinter cannot see server code
  (L10). Semgrep's [supported languages](https://semgrep.dev/docs/supported-languages) do not include
  SQL, so SQL leaks are out of scope for it. If a tool reports them anyway, the report counts.

For a safe look-alike:

- **false alarm**: any security finding on it, at any level. The level (ERROR, WARN, INFO) is shown,
  because an INFO note is far less costly than an ERROR.

Also recorded: leaks still reported after the fix, and security findings on the correct base app.

## Not tested

| Tool | Reason |
|---|---|
| [Supabase dashboard advisors](https://supabase.com/docs/guides/database/database-advisors) | Needs an account and a project. It runs splinter lints, which are tested |
| [Supabase RLS tester](https://supabase.com/changelog/45233-feature-preview-rls-tester) | Dashboard feature, needs a project |
| [`supabase db lint`](https://supabase.com/docs/reference/cli/supabase-db-lint) | Needs a running Supabase or Postgres server; it checks function errors rather than access |
| [Lovable security checks](https://docs.lovable.dev/features/security) | Needs an account and uploading the code |
| [Aikido](https://www.aikido.dev/) | Needs an account and code upload |
| [Snyk Code](https://docs.snyk.io/scan-with-snyk/snyk-code) | Needs an account and code upload |
| [CodeQL](https://codeql.github.com/docs/codeql-overview/about-codeql/) | Large install, and its [licence](https://github.com/github/codeql-cli-binaries/blob/main/LICENSE.md) limits free use; not run |
| [rlsgrid](https://pypi.org/project/rlsgrid/) and other small RLS testing packages | We did not install small packages we had not vetted |
| [pgTAP](https://pgtap.org/) | A framework for writing your own tests, not a checker |
| [Squawk](https://squawkhq.com/) | Aimed at safe database migrations, not at who can see which row |

Not being tested says nothing about how good a tool is.

## Sources (read 27 December 2026)

- Supabase: [Row level security](https://supabase.com/docs/guides/database/postgres/row-level-security),
  [database advisors](https://supabase.com/docs/guides/database/database-advisors),
  [storage access control](https://supabase.com/docs/guides/storage/security/access-control),
  [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization),
  [API keys](https://supabase.com/docs/guides/api/api-keys),
  [securing the Data API](https://supabase.com/docs/guides/api/securing-your-api),
  [database functions](https://supabase.com/docs/guides/database/functions)
- PostgreSQL 17: [row security](https://www.postgresql.org/docs/17/ddl-rowsecurity.html),
  [CREATE POLICY](https://www.postgresql.org/docs/17/sql-createpolicy.html),
  [CREATE VIEW](https://www.postgresql.org/docs/17/sql-createview.html)

This is not a certified penetration test. Only our own code was checked.
