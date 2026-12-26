# Results

Run on 27 December 2026. Rules: [METHOD.md](METHOD.md). Raw output: [results/raw](results/raw).
Every table below is written by `tools/report.mjs`, not by hand.

<!-- totals:start -->
| Tool | Caught | Partly | Missed | Out of scope | False alarms |
| --- | --- | --- | --- | --- | --- |
| splinter (Supabase) | 5 of 11 in scope | 0 | 6 | 1 | 2 of 11 in scope |
| Semgrep CE | 0 of 1 in scope | 0 | 1 | 11 | 0 of 1 in scope |
<!-- totals:end -->

## Which rules fired

<!-- behind:start -->
| # | splinter (Supabase): rules that fired | Semgrep CE: rules that fired |
| --- | --- | --- |
| L01 | `rls_disabled_in_public` | - |
| L03 | `rls_policy_always_true` | - |
| L04 | `security_definer_view` | - |
| L05 | `anon_security_definer_function_executable`, `authenticated_security_definer_function_executable` | - |
| L06 | `rls_references_user_metadata` | - |
| S01 | `rls_enabled_no_policy` | - |
| S05 | `anon_security_definer_function_executable`, `authenticated_security_definer_function_executable` | - |

- splinter (Supabase): still reports after the fix: none. Security findings outside the 24 items: none.
- Semgrep CE: still reports after the fix: none. Security findings outside the 24 items: none.
<!-- behind:end -->

## What each tool is good at

**splinter** is fast, needs only the database, and caught the mistakes that are visible in the shape
of the schema: a table with RLS off (L01), an always-true write check (L03), a view that skips RLS
(L04), a privileged function open to callers (L05) and a rule that trusts user-editable data (L06).
Several of these are among the easiest mistakes to make. Its advice for each would have closed the
leak.

Its misses have understandable reasons:

- L02: splinter's lint source says it leaves `using (true)` on reads out on purpose, because public
  read access is often intended (its documentation page reads differently). Our look-alike S02 is such
  a case, and it stayed quiet.
- L07, L08, L12: the rule is there and looks reasonable. It is wrong only compared with what the app
  is meant to do.
- L09: splinter's policy lints do not look at Storage rules, apart from listing on public buckets.
- L11: a unique constraint is normal. Whether "unique across all companies" leaks something depends
  on what the column means.

Its two false alarms are mild, and both state something true. S01 is an INFO note that a table has RLS and no policy, which is worth
a look and is intended here. S05 has two warnings: anyone, signed in or
not, can call a privileged function. It
cannot read the check inside the function, so the safe function (S05) and the leaky one (L05) get the
same warning. After the L05 fix, the warning for L05 is gone and the one for S05 stays.

**Semgrep Community Edition** is a source code scanner. On a deliberately unsafe control file it
reported findings, so it was working. On this app it ran 211 applicable rules out of 1,075 loaded and
reported nothing, including on the route that returns any company's invoice (L10). That route has no
injection or dangerous call. What is missing is an ownership check, which needs knowledge of who owns
an invoice. Three packs were requested, without a Semgrep account. `p/nextjs` came
back empty (the download reported 6 rules not included), and the other two also reported rules not
included. A signed-in scan may have more rules; we did not test it. We found no rule mentioning
Supabase in the rules we had. Its strength lies in code
patterns such as injection, which this app does not plant, so **this test says little about Semgrep's
overall value**.

## A finding about PostgreSQL itself

The first version of L03 did not leak, and our own test caught that. The update rule said
`with check (true)`, and the read rule allowed only the caller's company. PostgreSQL also checks a
changed row against the read rule when the update has to read a column, so
`update ... set company_id = B where id = 1` was refused. An update with no column filter still moved
the row. Two tests in `test/isolation.test.ts` show both. L03 as published adds a believable second
condition to the read rule ("you can also see what you added"), and then it leaks.

So a warning on `with check (true)` is right to give, but it does not by itself prove that data can be
moved through the API. Separately, writing no `WITH CHECK` at all (S03) is safe here, because
PostgreSQL then reuses `USING`.

## What could differ on real Supabase

- **Grants.** We imitate the automatic grants of existing projects. With opt-in grants, a table that
  was never granted cannot be reached, and lints about anonymous access could differ.
- **Storage (L09, S09).** Only the database rules are imitated, not the Storage service, its public
  file addresses or signed links.
- **Auth (L06, L10, S06).** Tokens are not signed or checked. On Supabase a changed `user_metadata`
  value appears after the token is refreshed.
  S06 is safe only while the server updates `app_metadata` when a member is removed; an old token
  keeps the old value until it is refreshed (L12 again).
- **Extensions.** splinter's GraphQL lints need `pg_graphql`, which is not present here.
- **Advisors in the dashboard** may run a newer splinter than the commit used here.

## Limits

One run per tool, one small app, leaks chosen by an author who had read splinter's rules and who would like to
be paid to run such checks. Paid and account-based tools were not tested (list in METHOD.md), so nothing here
says they would miss these leaks.

## Changes after the first tool run

- `tools/run.mjs`: added a control scan (`tools/canary.ts`) after Semgrep's first result was zero, to
  prove it was working. No leak, look-alike, matching rule or tool setting changed.
- `results/raw` was regenerated by the same tools and settings.
- After an independent review of the text (no leak, look-alike, matching rule, setting or number
  changed): the empty `p/nextjs` pack is now stated, the reasons for L02 and L09 are corrected, claims
  about "tools" in general are limited to these two, and two sentences in `METHOD.md` were reworded
  (the owner's interest, and why small packages were not installed) and one note was added there.
- The control scan now stores only rule name, place and level, not Semgrep's rule texts.
- Later on 27 December: the author line in `README.md` and `METHOD.md` was shortened. No leak, look-alike,
  matching rule, tool setting or result changed.
