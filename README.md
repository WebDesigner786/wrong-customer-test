# The Wrong-Customer Test

**Can one of your customers open another customer's data?** If many client companies share your
database, this is the question a big client will ask. This project is a small demo app with 12
planted ways to get it wrong, and a table of which free checking tools notice each one.

## In ten lines

1. The demo is a made-up repair-shop app shared by two made-up companies.
2. It has 12 real leaks: in each, someone at company A truly reads or changes company B's data.
3. It has 12 look-alikes: code that looks dangerous and is safe, to count false alarms.
4. We tried two free tools with default settings: splinter (Supabase) and Semgrep Community Edition
   (for Semgrep: three rule packs we chose, without an account).
5. splinter caught 5 of the 11 leaks in its reach (it cannot see server code). Two of its six misses,
   L02 and L09, are kinds of rule it skips by design.
6. It flagged 2 safe look-alikes: one note and one warning, both factually true but intended here.
7. Semgrep reported nothing on the app. It has no SQL parser, so only 1 leak was in its reach, and its
   Next.js rule pack came back empty without an account. **This says little about Semgrep.**
8. Most leaks these two did not report depend on what your app's rules are meant to do, which is hard
   for a general tool to know.
9. What showed all 12 here: tests that sign in as one company and try to reach the other. They were
   written by the same author who planted the leaks, so this is no contest between tests and tools.
10. This is a small demo, not a benchmark, and not a certified penetration test.

## The result

<!-- totals:start -->
| Tool | Caught | Partly | Missed | Out of scope | False alarms |
| --- | --- | --- | --- | --- | --- |
| splinter (Supabase) | 5 of 11 in scope | 0 | 6 | 1 | 2 of 11 in scope |
| Semgrep CE | 0 of 1 in scope | 0 | 1 | 11 | 0 of 1 in scope |
<!-- totals:end -->

<!-- leaks:start -->
| # | Planted leak | splinter (Supabase) | Semgrep CE |
| --- | --- | --- | --- |
| L01 | Row level security never switched on | caught | out of scope |
| L02 | Policy that says `using (true)` | missed | out of scope |
| L03 | UPDATE that lets a row move to another company | caught | out of scope |
| L04 | View that runs with its owner's rights | caught | out of scope |
| L05 | Privileged function that trusts a company id | caught | out of scope |
| L06 | Company id read from user-editable metadata | caught | out of scope |
| L07 | Policy that checks only the parent record | missed | out of scope |
| L08 | Link table where users give themselves access | missed | out of scope |
| L09 | File rules that ignore the company folder | missed | out of scope |
| L10 | Server route: secret key plus an id from the request | out of scope | missed |
| L11 | "Unique" rule that reveals another company's customers | missed | out of scope |
| L12 | Removed team member keeps access | missed | out of scope |
<!-- leaks:end -->

<!-- safe:start -->
| # | Safe look-alike | splinter (Supabase) | Semgrep CE |
| --- | --- | --- | --- |
| S01 | RLS on with no policy (server-only table) | false alarm (INFO) | out of scope |
| S02 | `using (true)` on a shared catalogue | quiet | out of scope |
| S03 | UPDATE policy without WITH CHECK | quiet | out of scope |
| S04 | View with `security_invoker` | quiet | out of scope |
| S05 | Privileged function that checks the company id | false alarm (WARN) | out of scope |
| S06 | Company id from server-only `app_metadata` | quiet | out of scope |
| S07 | Child table checked only through its parent | quiet | out of scope |
| S08 | Link table policy with no company check (read only) | quiet | out of scope |
| S09 | Public logo bucket, uploads tied to the company folder | quiet | out of scope |
| S10 | Server route with secret key that checks the company | out of scope | quiet |
| S11 | Unique rule that includes the company | quiet | out of scope |
| S12 | Membership from the table, removed members excluded | quiet | out of scope |
<!-- safe:end -->

"Caught", "partly", "missed", "out of scope" and "false alarm" are defined in [METHOD.md](METHOD.md),
which was committed before the first tool run. What each tool is good at is in
[RESULTS.md](RESULTS.md).

## The 12 leaks and their fixes

"RLS" (row level security) means the database's own rule for who may see or change each row.

| # | The mistake | The fix |
|---|---|---|
| L01 | A table was created and RLS was never switched on, so everyone sees all of it. | Switch RLS on and allow only the caller's company ([fix](fixes/L01.sql)). |
| L02 | A read rule says "true", so any signed-in user reads every company's price quotes. | Compare the row's company with the caller's ([fix](fixes/L02.sql)). |
| L03 | The update rule does not check the changed row, and another rule lets you still see what you added, so you can push a row into another company. | Check the company on the new row too ([fix](fixes/L03.sql)). |
| L04 | A view (a saved query) runs with its owner's rights and skips RLS. | Set `security_invoker` on the view ([fix](fixes/L04.sql)). |
| L05 | A database function with extra rights returns totals for whatever company id you send it. | Run it with the caller's rights ([fix](fixes/L05.sql)). |
| L06 | A rule reads your company from profile data that you can edit yourself. | Read it from the membership table ([fix](fixes/L06.sql)). |
| L07 | A rule checks that the job is yours but not the company written on the new photo. | Check both ([fix](fixes/L07.sql)). |
| L08 | Anyone can add themselves to any job, and being on a job lets you read it. | Allow it only for your own company's jobs ([fix](fixes/L08.sql)). |
| L09 | File rules check the storage bucket but not the company folder. | Check the folder too ([fix](fixes/L09.sql)). |
| L10 | A server route uses the all-powerful secret key and returns whatever invoice id you ask for. | Also filter by the caller's company ([fix](fixes/api/L10-invoice.ts)). |
| L11 | A phone number must be unique across all companies, so an error tells you another company has that customer. | Make it unique per company ([fix](fixes/L11.sql)). |
| L12 | A person removed from a company can still read its price list. | Count only current members ([fix](fixes/L12.sql)). |

## Repeat it yourself

You need Node 22.18 or newer, Python 3.10 or newer, and git. No account, key, Docker or server.

```bash
npm ci
npm test               # proves every leak and look-alike by running it
npm run tools:setup    # downloads splinter and Semgrep into this folder only
npm run all            # types, tests, both tools, and rebuilds the tables
```

`npm test` takes about half a minute on a laptop. Raw tool output is in [results/raw](results/raw).

## Where to look

- `app/` the demo app: `db/base.sql`, `db/leaks/`, `db/safe/`, and two server routes in `api/`
- `fixes/` one fix per leak
- `test/` the attacks and the normal-use checks
- `tools/` how the tools are run and scored

## Limits

- The database is real PostgreSQL 17 in memory, but **Supabase itself is only imitated**. A real
  project can differ, above all in default grants, Storage and the Auth server.
- Twelve leaks chosen by one person, who had read splinter's rule list. Other leaks would give other
  numbers.
- One version of each tool, one run. Tools change.
- **This is not a certified penetration test.** Passing it does not mean an app is safe.
- Only test systems you own or have written permission to test.

## Who made it

Muhammad Abdullah, a first-year computer science student, made this with Claude Code (an AI coding
tool), which wrote the code. He does freelance work and would like to be paid to run checks like this
(none sold yet), so he has an interest in the result: please re-run it and judge for yourself.
Corrections are welcome, especially from the makers of the tools.

The code is under the [MIT licence](LICENSE). The raw splinter output quotes splinter's own texts, see
[NOTICE.md](NOTICE.md).

MIT licence.
