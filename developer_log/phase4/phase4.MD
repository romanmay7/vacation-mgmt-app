# Test Phase 3:

Start /frontend (npm run dev) and open http://localhost:5173.

Auth Guard Check: Manually navigate to /calendar, /my-vacations, and /validator while logged out — confirm every route redirects to /login.

Requester Flow (alice@company.com):

Submit a valid vacation request, try submitting an overlapping or past-date request (verify clear error message), edit the pending request, and cancel a test request.

Open /calendar: verify today is highlighted, Approved vs Pending colors are distinct, Rejected is hidden, and clicking an item shows details with no Approve/Reject buttons.

Validator Flow (validator@company.com):

Filter by PENDING and by user, test pagination, reject a request without a comment (verify blocked), reject with a comment, and approve another request directly from the /calendar modal.