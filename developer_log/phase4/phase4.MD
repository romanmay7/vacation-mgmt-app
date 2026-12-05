# Test Phase 4:

Run npm test in /backend to confirm existing + new leave-balance tests pass.

Log in as Alice: verify the Leave Balance card updates live when submitting a request, verify Working Days excludes Fri/Sat, and try requesting > 20 working days (confirm blocked).

Log in as Validator: inspect a request overlapping an already-approved vacation to confirm the Team Coverage Warning and Audit Trail Timeline appear in the modal, then test both Export CSV and Download .ics.