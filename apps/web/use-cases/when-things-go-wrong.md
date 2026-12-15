# When things go wrong

The conventions for these cases are in [the index](README.md#conventions).

## use_case_storage_unavailable

The site cannot load or save the user's grimoires and passages.

- **Prerequisites:** [`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link).
- **Steps:**
  - The user opens their grimoires or a passage, or tries to save something.
  - The site shows a short, plain message saying it cannot reach its storage right now.
- **Outcome:** the page shows that message in place of its content. Anything the user tried to save is not there once the storage is back, not even in part. The site's log records the problem.
- **Next:**
  - [`use_case_view_library`](library-and-grimoires.md#use_case_view_library): try again later.
