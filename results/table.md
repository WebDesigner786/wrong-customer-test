| Tool | Caught | Partly | Missed | Out of scope | False alarms |
| --- | --- | --- | --- | --- | --- |
| splinter (Supabase) | 5 of 11 in scope | 0 | 6 | 1 | 2 of 11 in scope |
| Semgrep CE | 0 of 1 in scope | 0 | 1 | 11 | 0 of 1 in scope |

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

| # | splinter (Supabase): rules that fired | Semgrep CE: rules that fired |
| --- | --- | --- |
| L01 | `rls_disabled_in_public` | - |
| L03 | `rls_policy_always_true` | - |
| L04 | `security_definer_view` | - |
| L05 | `anon_security_definer_function_executable`, `authenticated_security_definer_function_executable` | - |
| L06 | `rls_references_user_metadata` | - |
| S01 | `rls_enabled_no_policy` | - |
| S05 | `anon_security_definer_function_executable`, `authenticated_security_definer_function_executable` | - |

- splinter (Supabase): still reports after the fix: none. Security findings on the correct base app: none.
- Semgrep CE: still reports after the fix: none. Security findings on the correct base app: none.
