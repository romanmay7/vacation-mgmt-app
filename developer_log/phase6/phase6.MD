# Phase 6 prompt

Refactor our backend part to use Common Event Framework pattern instead of relying on commoneventframework package. Combine Node’s native node:http module for network routing with node:events (EventEmitter) to decouple incoming requests from our business logic. Add "controllers" folder instead of "handlers" folder. Add specific controllers according our business logic. There register listeners for specific domain events. Passing the res object (or a response callback) inside the event payload allows the handler to reply directly, or you can emit a follow-up response event. Use Central Event Bus ("eventBus.js"). Use native http entry point - "server.js" that parses requests and emits events. Use node:http to parse incoming URLs, methods, and JSON bodies, then translate them into domain events. Ensure every parts of our system works well with new architecture. Our README.MD should also be updated reflect these recent changes in architecture. Highlight these as well - Key Architectural Benefits & Caveats

- Zero Dependencies: Uses built-in Node.js modules (node:http and node:events), keeping startup fast and avoiding external framework overhead.
- Decoupled Side Effects: Multiple listeners can react to the same event (e.g., sending an email, writing an audit log, or updating a cache) without modifying the core controller.

Save this prompt in our "developer_log" folder in "phase6".

# Implementation notes

- TypeScript sources: `backend/src/eventBus.ts`, `backend/src/server.ts` (compile to `dist/eventBus.js` and `dist/server.js`).
- `handlers/` replaced by `controllers/` (`authController`, `vacationController`, `auditController`).
- `commoneventframework` removed from `backend/package.json`.
- Audit logging is a follow-up listener on `vacation.created|updated|approved|rejected`.
