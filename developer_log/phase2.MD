
# Run npm test in /backend and verify all unit/integration tests pass.

# Restart /backend and verify the calendar endpoint with a valid token:

Bash
curl -H "Authorization: Bearer <TOKEN>" \
  "http://localhost:3000/api/vacations/calendar?from=2026-12-01&to=2026-12-31"
Confirm REJECTED requests do not appear in the JSON output.

(base) romanmayersyahoo.com@Romans-MacBook-Pro vacation-mgmt-app % curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@company.com","password":"Password123!"}'
{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0NWZhMDVlMS0wOWZhLTQzZWEtOTMzMi1iNzJlZjAyMDk3ODciLCJyb2xlIjoiUkVRVUVTVEVSIiwiaWF0IjoxNzk2NDg3ODE5LCJleHAiOjE3OTY1MzEwMTl9.9SMlZsbolCQ1Jf_8jyC-Z_oX6GaHjyN-JB3s8TlyKF4","user":{"id":"45fa05e1-09fa-43ea-9332-b72ef0209787","name":"Alice Nguyen","email":"alice@company.com","role":"REQUESTER","annualAllowanceDays":20,"createdAt":"2026-12-05T16:04:04.908Z"}}% 

curl -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0NWZhMDVlMS0wOWZhLTQzZWEtOTMzMi1iNzJlZjAyMDk3ODciLCJyb2xlIjoiUkVRVUVTVEVSIiwiaWF0IjoxNzk2NDg3ODE5LCJleHAiOjE3OTY1MzEwMTl9.9SMlZsbolCQ1Jf_8jyC-Z_oX6GaHjyN-JB3s8TlyKF4" \
  "http://localhost:3000/api/vacations/calendar?from=2026-12-01&to=2026-12-31"


  [{"id":"6a976feb-f659-4fe1-9be7-031c894fa15c","userId":"45fa05e1-09fa-43ea-9332-b72ef0209787","startDate":"2026-12-08","endDate":"2026-12-12","reason":"Family visit","status":"APPROVED","validatorComment":"Approved. Coverage is in place.","reviewedById":"f72b2d95-b92c-4197-83d5-728c6a469e5a","createdAt":"2026-12-05T16:21:53.872Z","updatedAt":"2026-12-05T16:21:53.872Z","user":{"id":"45fa05e1-09fa-43ea-9332-b72ef0209787","name":"Alice Nguyen"}},{"id":"4a670917-9a79-49d2-9bb0-44f75888859f","userId":"f6b1e96a-ad34-47e3-bd4b-ba96ed7e187a","startDate":"2026-12-15","endDate":"2026-12-16","reason":"Medical appointment","status":"PENDING","validatorComment":null,"reviewedById":null,"createdAt":"2026-12-05T16:21:53.872Z","updatedAt":"2026-12-05T16:21:53.872Z","user":{"id":"f6b1e96a-ad34-47e3-bd4b-ba96ed7e187a","name":"Bob Ramirez"}},{"id":"0842ef4f-07e0-4ed0-8591-c34b0efbcd94","userId":"45fa05e1-09fa-43ea-9332-b72ef0209787","startDate":"2026-12-22","endDate":"2026-12-24","reason":"Holiday travel","status":"PENDING","validatorComment":null,"reviewedById":null,"createdAt":"2026-12-05T16:21:53.872Z","updatedAt":"2026-12-05T16:21:53.872Z","user":{"id":"45fa05e1-09fa-43ea-9332-b72ef0209787","name":"Alice Nguyen"}},{"id":"4767e5b7-3b07-442c-8511-8c6cd471711d","userId":"70596cba-8552-4aae-9166-30051dc31910","startDate":"2026-12-28","endDate":"2026-12-31","reason":"Year-end rest","status":"APPROVED","validatorComment":"Approved.","reviewedById":"f72b2d95-b92c-4197-83d5-728c6a469e5a","createdAt":"2026-12-05T16:21:53.872Z","updatedAt":"2026-12-05T16:21:53.872Z","user":{"id":"70596cba-8552-4aae-9166-30051dc31910","name":"Charlie Patel"}}]%  