# Test Phase 5:
Run npm test in /backend and verify all existing tests plus the new sign-up/validation/role-enforcement tests pass.

Test POST /api/auth/register via curl:

Valid sign-up returns 201/200 with token and user.role === "REQUESTER".

Duplicate email returns 409.

Invalid email/short password/missing name returns 400.

Payload containing "role": "VALIDATOR" still creates a "REQUESTER".

In the browser at /login, click the link to /signup, test client-side validation errors (empty fields, mismatched passwords, weak password), then register a brand-new user and confirm you land on /my-vacations with a working session.