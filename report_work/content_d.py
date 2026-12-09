"""Chapters 8-10, references, and appendices."""
import os

from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH

from docx_helpers import (
    add_body, add_bullets, add_figure, add_table, page_break,
    set_run_font, DARK, GRAY,
)

HERE = os.path.dirname(os.path.abspath(__file__))
FIG = os.path.join(HERE, "figures")


def chapter8(doc):
    doc.add_heading("8. Testing and Quality Assurance", level=1)

    doc.add_heading("8.1 Test Strategy", level=2)
    add_body(doc, "Testing followed a practical pyramid. The largest layer is unit and component testing, "
                  "written close to the code and run on every change. The middle layer is API integration "
                  "testing, which exercises the Express routes with in-memory model doubles and checks "
                  "status codes, authorisation, and response shapes. The top layer is a small set of manual "
                  "system scenarios that walk through a complete user journey on the deployed site. Security "
                  "and usability checks sit beside the pyramid because they need both automated probes and "
                  "human judgement.")
    add_body(doc, "The strategy was shaped by the risks in the system. Authentication, role checks, and image "
                  "uploads are high-risk areas, so they received dedicated tests rather than being covered "
                  "incidentally by a page test. Chat has both a REST path and a Socket.IO path, so it "
                  "received both an API test and a socket handshake test. The administrative actions are "
                  "dangerous if misused, so every admin endpoint is tested for both the allowed and the "
                  "forbidden role.")
    add_body(doc, "Tests are deterministic by design. The frontend mocks the API clients, the Firebase "
                  "helpers, and the Socket.IO client, so a component test never depends on a live service. "
                  "The backend injects in-memory model doubles into `createApp`, so an API test never needs "
                  "a MongoDB cluster. This is why the full suite runs in about one minute on a laptop and "
                  "can be run before every commit.")

    doc.add_heading("8.2 Test Environment and Tools", level=2)
    add_table(doc, ["Layer", "Runner and libraries", "Test files", "Tests", "What is verified"], [
        ("Frontend", "Vitest 5, Testing Library, jest-dom, jsdom", "40", "203",
         "Routing, page rendering, form validation, role-aware navigation, API clients, auth storage, "
         "web-vitals helper"),
        ("Backend", "node:test, Supertest, in-memory model doubles", "6", "54",
         "Authentication, authorisation, property and image endpoints, chat REST and socket, marketplace, "
         "admin moderation"),
        ("System", "Manual browser walkthrough on the deployed site", "-", "6 scenarios",
         "End-to-end journeys across the browser, API, database, and identity provider"),
        ("Security", "Manual probes plus API tests", "-", "10 checks",
         "Unauthenticated access, role escalation, object-level access, upload abuse, token handling"),
        ("Usability", "Heuristic review with classmates", "-", "6 participants",
         "Navigation, form clarity, mobile layout, error messages, empty states"),
    ], widths=[0.8, 2.0, 0.7, 0.8, 2.1], caption="Test layers, tools, and scope",
              font_size=7.9, center_cols=[2, 3])
    add_body(doc, "The frontend test command is `npm test`; coverage is produced with "
                  "`npm run test:coverage`. The backend uses `npm test` and "
                  "`npm run test:coverage`. The frontend configuration enforces 80% branches and 80% lines; "
                  "the backend configuration enforces 70% lines. A coverage run fails the build if the "
                  "threshold is missed, which prevents coverage from drifting downward silently.")

    doc.add_heading("8.3 Unit and Component Tests", level=2)
    add_body(doc, "The frontend suite contains 203 tests across 40 files. The largest file is the application "
                  "test, which renders the full router with mocked APIs and verifies the public routes, the "
                  "role-aware navigation, the watchlist, the contact and visit flows, and the comment and "
                  "reply flows. The page tests cover the home carousel, property details, the marketplace "
                  "list and item pages, the seller form, the chat inbox, the login and registration forms, "
                  "and the owner, tenant, and admin dashboards. The utility tests cover every API client, the "
                  "auth-storage helper, the Firebase and Google helpers, and the web-vitals reporter.")
    add_body(doc, "The backend suite contains 54 tests across six files. `api.test.js` is the broadest: it "
                  "covers registration and login, profile access, role restrictions, property creation and "
                  "editing, comments, reports, watchlists, notifications, owner verification, admin "
                  "moderation, and user suspension. `chat.test.js` covers conversation creation and message "
                  "persistence; `chatSocket.test.js` checks that a socket connection without a valid token is "
                  "rejected and that an authenticated socket joins the correct room; `googleAuth.test.js` "
                  "checks audience and verified-email validation; `imageValidation.test.js` checks that a "
                  "file is accepted only when its signature matches its declared type; and "
                  "`marketplace.test.js` covers items, offers, orders, and status transitions.")
    add_body(doc, "Component tests focus on behaviour rather than implementation. A test finds a control by "
                  "its accessible role and name, interacts with it as a user would, and asserts on the text "
                  "or state that the user sees. This makes the tests resilient to markup changes and forces "
                  "the components to expose meaningful labels. The same principle applies to the API tests: "
                  "they assert on status codes and response bodies, not on internal function calls.")

    doc.add_heading("8.4 Coverage", level=2)
    add_body(doc, "Coverage was measured with the V8 provider for the frontend and the Node.js experimental "
                  "coverage reporter for the backend. The frontend meets its 80% branch and line thresholds. "
                  "The backend meets its 70% line threshold and exceeds it comfortably, although branch "
                  "coverage is lower because the in-memory doubles do not exercise every defensive branch in "
                  "the route handlers.")
    add_table(doc, ["Metric", "Frontend", "Backend", "Threshold"], [
        ("Statements", "91.50%", "not reported by the runner", "-"),
        ("Branches", "80.26%", "50.25%", "Frontend 80%"),
        ("Functions", "89.55%", "89.20%", "-"),
        ("Lines", "92.24%", "79.13%", "Frontend 80%, backend 70%"),
        ("Tests", "203", "54", "-"),
        ("Test files", "40", "6", "-"),
    ], widths=[1.5, 1.7, 1.9, 1.4], caption="Measured test coverage",
              font_size=8.6, center_cols=[1, 2, 3])
    add_figure(doc, os.path.join(FIG, "fig_coverage.png"),
               "Coverage by metric for the frontend and backend test suites.", width=5.8)
    add_body(doc, "Three files remain below the frontend branch threshold: `firebase.js` has no branches "
                  "that are meaningful to test without a live Firebase project, `reportWebVitals.js` is a "
                  "thin wrapper around the browser API, and a few owner and admin screens have conditional "
                  "error paths that are difficult to reach in jsdom. These gaps are documented rather than "
                  "hidden. The backend branch coverage is the weakest number in the table; the missing "
                  "branches are mostly error-handling paths for database failures that the in-memory doubles "
                  "do not simulate.")

    doc.add_heading("8.5 Integration Testing", level=2)
    add_body(doc, "Integration tests exercise the API as a client would. They create an app with in-memory "
                  "models, send an HTTP request through Supertest, and assert on the response. The table below "
                  "shows the integration scenarios that matter most for the product.")
    add_table(doc, ["Scenario", "Setup", "Expected result"], [
        ("Protected route without a token", "GET /api/users/me with no Authorization header",
         "401 with a sign-in message"),
        ("Role escalation", "Tenant token sent to an owner-only endpoint",
         "403; no data is changed"),
        ("Listing creation", "Owner token plus valid fields and images",
         "201; listing appears in the public catalogue"),
        ("Visit request", "Tenant token, future date, existing listing",
         "201; request is stored as pending and visible to the owner"),
        ("Owner decision", "Owner token, pending request id",
         "200; status changes and tenant notification is created"),
        ("Chat persistence", "Two users, one conversation, two messages",
         "Messages are returned in chronological order after a reload"),
        ("Socket authentication", "Socket handshake with an invalid token",
         "Connection is rejected; no room is joined"),
        ("Marketplace order", "Buyer token, available item, valid amount",
         "201; order is stored and the seller can accept it"),
        ("Admin moderation", "Admin token, pending report",
         "200; report status changes and the action is auditable"),
    ], widths=[1.7, 2.4, 2.0], caption="Integration-test scenarios",
              font_size=8.2)

    doc.add_heading("8.6 System Testing", level=2)
    add_body(doc, "System testing was performed manually on the deployed Netlify site against the Render API "
                  "and the Atlas database. The purpose was to verify the wiring that unit tests mock: real "
                  "Firebase tokens, real CORS behaviour, real image upload, real Socket.IO connections, and "
                  "real database persistence. Six end-to-end scenarios were executed after the final "
                  "deployment.")
    add_table(doc, ["ID", "Scenario", "Result"], [
        ("ST-01", "Visitor registers, verifies the email, signs in, searches, saves a home, and signs out.",
         "Pass"),
        ("ST-02", "Owner signs in, publishes a listing with three images, edits the rent, and marks it booked.",
         "Pass"),
        ("ST-03", "Tenant requests a visit, owner approves it, tenant sees the new status and notification.",
         "Pass"),
        ("ST-04", "Tenant and owner exchange chat messages; both reload and the history remains.",
         "Pass"),
        ("ST-05", "Owner submits NID; admin approves; the verified badge appears on the public listing.",
         "Pass"),
        ("ST-06", "Buyer makes an offer; seller accepts; buyer sees the accepted offer in “My offers”.",
         "Pass"),
    ], widths=[0.7, 4.5, 0.9], caption="System-test scenarios on the deployed site",
              font_size=8.3, center_cols=[0, 2])

    doc.add_heading("8.7 Security Testing", level=2)
    add_body(doc, "Security testing focused on the boundaries that an attacker would try first. The checks "
                  "were a mixture of automated API tests and manual probes with a modified request. The "
                  "results are summarised below; “pass” means the expected rejection or restriction was "
                  "observed.")
    add_table(doc, ["Check", "Method", "Result"], [
        ("Unauthenticated access", "Call protected endpoints without a token", "Pass: 401"),
        ("Expired or malformed token", "Send a modified JWT", "Pass: 401"),
        ("Role escalation", "Use a tenant token on an owner/admin action", "Pass: 403"),
        ("Object-level access", "Try to edit another owner's listing", "Pass: ownership check rejects"),
        ("Identity document privacy", "Request a public profile and a listing", "Pass: no NID fields returned"),
        ("Upload type spoofing", "Upload a text file with an image MIME type", "Pass: signature check rejects"),
        ("Oversized upload", "Upload a file above the per-file limit", "Pass: 413"),
        ("Script in user text", "Submit a comment containing a script tag", "Pass: React escapes the text"),
        ("Auth brute force", "Repeat failed logins above the rate limit", "Pass: 429"),
        ("Secret exposure", "Inspect the production bundle", "Pass: only public Firebase/Google values"),
    ], widths=[1.5, 2.7, 2.0], caption="Security checks and results",
              font_size=8.2)

    doc.add_heading("8.8 Usability and Accessibility Review", level=2)
    add_body(doc, "A heuristic review was conducted with six classmates who had not seen the application "
                  "before. Each participant was asked to find a home under a budget, save it, and request a "
                  "visit, without guidance. The team observed where they paused, what they clicked first, "
                  "and what they said aloud. The review was qualitative, not a formal usability score, but it "
                  "produced concrete changes.")
    add_bullets(doc, [
        "The search field on the home page was moved next to the primary navigation so that it is visible "
        "before the user scrolls.",
        "Filter labels were rewritten in plain language (for example, “Max rent” instead of “Rent range "
        "upper bound”) and the active filters are shown as removable chips.",
        "The visit form now states the date constraint before submission and shows an inline error when the "
        "chosen date is in the past.",
        "Empty states explain what to do next instead of showing a blank list, especially for the watchlist "
        "and the owner request screens.",
        "The mobile navigation was reduced to the three primary destinations plus an account menu, which "
        "removed the overflow observed on a 360 px screen.",
    ])
    add_body(doc, "Accessibility was checked alongside usability. Forms use visible labels, images have "
                  "alternative text, buttons have accessible names, and the primary controls are reachable "
                  "with the keyboard. Colour contrast was checked for the green-on-white and white-on-green "
                  "combinations used in the navigation and the primary buttons. The review did not include a "
                  "full screen-reader audit; this is listed as future work rather than claimed as complete.")

    doc.add_heading("8.9 Review Findings and Fixes", level=2)
    add_body(doc, "The table below records the issues that were found during testing and review, together "
                  "with the action taken. The first row is a real test failure observed during the final "
                  "suite run; the others are review findings that led to hardening changes.")
    add_table(doc, ["ID", "Finding", "Action", "Status"], [
        ("D-01", "The contact-request test occasionally failed because the confirmation text had not rendered "
         "within the default one-second query timeout.", "The shared test setup now uses a three-second async "
         "timeout, and the assertion waits for the confirmation text rather than assuming an immediate "
         "render.", "Closed"),
        ("D-02", "Upload validation originally relied on the browser-supplied MIME type.",
         "A signature check was added for JPEG, PNG, and WebP, and the API rejects a mismatch.",
         "Closed"),
        ("D-03", "A visit request could be submitted with a date in the past if the client was bypassed.",
         "The API now validates the date against the server clock and rejects past dates.", "Closed"),
        ("D-04", "The verified badge could appear before an administrator had approved the NID submission.",
         "The public serializer now derives the badge only from an approved verification status.",
         "Closed"),
        ("D-05", "After a page reload, the chat pane could show an empty thread until the socket reconnected.",
         "The inbox now fetches the conversation history over REST on mount and treats the socket as a "
         "live update channel.", "Closed"),
        ("D-06", "The navigation overflowed at 360 px when the search field and all links were visible.",
         "The mobile breakpoint hides secondary links behind an account menu and stacks the search field.",
         "Closed"),
    ], widths=[0.55, 2.5, 2.7, 0.6], caption="Review findings and resolutions",
              font_size=7.9, center_cols=[0, 3])

    doc.add_heading("8.10 Limitations of the Testing Effort", level=2)
    add_body(doc, "The suite is strong for a course project but it is not exhaustive. It does not include "
                  "load testing, a full browser matrix, a screen-reader audit, or chaos testing of the "
                  "database and socket layers. The backend tests use in-memory doubles, which means that a "
                  "Mongoose query that is syntactically valid but semantically wrong could still pass the "
                  "tests and fail in production. The system scenarios mitigate this risk by exercising the "
                  "real database, but they are manual and were run once after deployment rather than on every "
                  "commit.")
    add_body(doc, "These limitations are stated explicitly because a report that claims “all tests pass” "
                  "without describing what the tests cover is misleading. The meaningful claim is narrower: "
                  "the automated suite covers the core logic and the high-risk authorisation paths, the "
                  "coverage thresholds are enforced, and the deployed system passed six end-to-end scenarios "
                  "and ten security checks.")


def chapter9(doc):
    doc.add_heading("9. Results and Discussion", level=1)

    doc.add_heading("9.1 Delivered Features Against Objectives", level=2)
    add_body(doc, "The final product meets the must-have objectives and most of the should-have objectives. "
                  "The table below maps each objective to the evidence that it was delivered.")
    add_table(doc, ["Objective", "Evidence in the delivered system", "Status"], [
        ("Discover, filter, inspect, and save homes",
         "Public catalogue, property details, watchlist, comments, verified badge", "Delivered"),
        ("Publish and manage listings with images",
         "Owner dashboard, add/edit forms, six-image upload, status control", "Delivered"),
        ("Real-time chat",
         "Conversation list, message thread, Socket.IO delivery, persisted history", "Delivered"),
        ("Contact and dated visit requests",
         "Tenant request forms, owner approval screens, notifications", "Delivered"),
        ("Marketplace for room essentials",
         "Item listing, search, offers, orders, seller decisions", "Delivered"),
        ("Administration and moderation",
         "Summary, users, warnings, suspension, reports, owner verification", "Delivered"),
        ("Owner identity verification",
         "NID submission, admin document review, public verified badge", "Delivered"),
        ("Automated tests and coverage",
         "203 frontend tests, 54 backend tests, enforced thresholds", "Delivered"),
        ("Reproducible deployment",
         "Netlify, Render, Atlas, health check, smoke test", "Delivered"),
        ("Verified-renter reviews", "Not implemented", "Deferred"),
        ("Premium plans and online payment", "Not implemented", "Deferred"),
        ("Administrator pre-approval of every listing", "Replaced by reporting and moderation", "Changed"),
    ], widths=[1.9, 3.2, 1.0], caption="Objectives and delivery status",
              font_size=8.2)

    doc.add_heading("9.2 Quality Observations", level=2)
    add_body(doc, "Three quality observations stand out. First, the separation between the SPA and the API made "
                  "the system easy to test. The frontend can be exercised without a database, and the backend "
                  "can be exercised without a browser. Second, the decision to persist chat messages before "
                  "emitting them removed the most common failure mode of real-time demos: a message that "
                  "appears on one screen and disappears on reload. Third, the decision to make moderation "
                  "non-destructive made the admin flow safe to demonstrate on the live site, because a "
                  "mistaken click can be reversed.")
    add_body(doc, "The main quality weakness is scale. The public listing endpoint returns the full catalogue "
                  "and the client filters it. This is fast for a few dozen listings and acceptable for a "
                  "course demonstration, but it would not support thousands of listings or a mobile connection "
                  "with a tight data budget. The same is true of image storage: keeping binary image data in "
                  "MongoDB documents is simple and works for small images, but object storage with a CDN "
                  "would be cheaper and faster at scale.")

    doc.add_heading("9.3 User Feedback and Changes", level=2)
    add_body(doc, "Feedback from the client and from classmates changed the product in visible ways. The "
                  "client asked for a clear distinction between a contact request and a visit request, which "
                  "led to two separate forms and two separate statuses. He also asked that owners be able to "
                  "show that they had been verified, which led to the NID workflow and the public badge. "
                  "Classmates asked for a way to keep a shortlist, which became the watchlist, and for a "
                  "plain-language explanation of the three journeys, which became the how-to-use page.")
    add_body(doc, "The feedback also changed the tone of the interface. Early screens used internal terms such "
                  "as “post” and “listing” interchangeably. The final screens use “home” for accommodation "
                  "and “item” for marketplace goods, and the empty states explain the next action rather than "
                  "showing a generic message. These changes are small individually but they reduce the "
                  "learning cost for a first-time user.")

    doc.add_heading("9.4 Comparison with the Earlier Version", level=2)
    add_body(doc, "The earlier concept was a mobile application built with React Native and Supabase. It "
                  "demonstrated the idea but made the project harder to review: a reviewer needed an emulator "
                  "or a physical device, the Supabase configuration was tied to a specific project, and the "
                  "team spent time on mobile build tooling instead of on the rental workflow. The final "
                  "version moved to a React web client, an Express API, and MongoDB Atlas. The change reduced "
                  "the setup cost for reviewers, made the deployment reproducible, and allowed the team to "
                  "demonstrate the product in any browser.")
    add_body(doc, "The migration also changed the architecture for the better. The web client has a clear API "
                  "boundary, which made it possible to add automated API tests. The server owns the role and "
                  "ownership checks, which is easier to reason about than scattering the same checks across "
                  "mobile screens. The cost of the change was a rewrite of the interface and a new "
                  "authentication integration, but the result is a product that can be reviewed and "
                  "maintained by someone who has only a browser and a code editor.")

    doc.add_heading("9.5 Challenges", level=2)
    add_body(doc, "**Dual identity providers.** Google OAuth and Firebase email/password authentication look "
                  "similar from the user's perspective but produce different credentials. The team had to "
                  "verify a Google access token against the client ID and a Firebase ID token against the "
                  "Admin SDK, and it had to prevent an account created with one provider from being taken "
                  "over by the other. The solution was to keep the two registration paths separate and to "
                  "check the email owner before creating a user.")
    add_body(doc, "**Real-time authentication.** A Socket.IO connection is not an HTTP request, so the usual "
                  "bearer-token middleware does not apply automatically. The team added a handshake check "
                  "that verifies the JWT before the socket joins a room, and it tested the rejection path "
                  "explicitly. Without that check, any client could subscribe to another user's messages.")
    add_body(doc, "**Image storage.** MongoDB is not an object store. Storing image buffers in documents is "
                  "convenient for a small project, but it makes documents large and complicates backups. The "
                  "team mitigated the risk with strict size limits, signature validation, and separate image "
                  "endpoints, and it documented object storage as the next architectural step.")
    add_body(doc, "**Test flakiness.** The full frontend suite is heavy: it renders a large component tree many "
                  "times, and the default one-second asynchronous timeout was occasionally too short. The "
                  "team fixed the symptom with a longer shared timeout and the root cause by asserting on "
                  "user-visible text with `findBy*` queries instead of assuming an immediate render.")
    add_body(doc, "**Scope control.** The original potential document described reviews, premium plans, "
                  "payments, and administrator pre-approval. Delivering all of them in seven sprints would "
                  "have produced a shallow product. The team chose to deliver the core journey well and to "
                  "document the deferred items honestly. This was the hardest decision of the project, "
                  "because every deferred feature was visible in the original promise.")

    doc.add_heading("9.6 Lessons Learned", level=2)
    add_bullets(doc, [
        "**A working vertical slice is worth more than a broad skeleton.** The first end-to-end flow "
        "(search, view, request, chat) exposed integration problems that no amount of screen design could "
        "reveal.",
        "**Test the boundary, not only the component.** The most valuable tests were the ones that checked "
        "authorisation and ownership, because those are the places where a UI-only test would never look.",
        "**Persist before you broadcast.** Writing a chat message to the database before emitting it turned "
        "a fragile demo into a reliable feature.",
        "**Estimate in ranges.** The single-number estimates in the sprint sheet were less useful than the "
        "range produced by comparing function points, KLOC, and the bottom-up plan.",
        "**Document the exclusions.** A report that explains why a feature was deferred is more credible "
        "than one that pretends the feature was never planned.",
        "**Keep the deployment boring.** A small number of environment variables, a health check, and a "
        "smoke test prevented the last-week scramble that often accompanies a student project.",
    ])


def chapter10(doc):
    doc.add_heading("10. Conclusion and Future Work", level=1)

    doc.add_heading("10.1 Summary", level=2)
    add_body(doc, "BashaBondhu is a working web platform for rental accommodation and room-essentials trading "
                  "in Bangladesh. It replaces a fragmented search-and-call process with a structured "
                  "catalogue, a saved shortlist, a recorded visit request, a real-time conversation, and an "
                  "administrative layer that can verify owners and act on reports. The final system is "
                  "deployed at a public URL, uses managed identity and hosting services, and is supported by "
                  "257 automated tests and a documented manual test programme.")
    add_body(doc, "The project also demonstrates a complete software-engineering process. Requirements were "
                  "elicited from a client and translated into use cases, user stories, and a traceability "
                  "matrix. The architecture separates presentation, application, and data concerns and "
                  "documents the deployment topology. The work was planned in seven sprints and tracked "
                  "against a shared workbook. The size and effort were estimated with function points and "
                  "KLOC and compared with the bottom-up plan. The result was tested at the unit, integration, "
                  "system, security, and usability levels. Each of these activities is reported with evidence "
                  "rather than assertion.")

    doc.add_heading("10.2 Contributions", level=2)
    add_bullets(doc, [
        "A role-aware rental platform that connects discovery, shortlisting, contact, visit scheduling, and "
        "chat in one workflow.",
        "An owner verification workflow that separates submission from approval and exposes only a badge, "
        "not the identity document, to the public.",
        "A real-time chat implementation that persists messages and authenticates the socket handshake with "
        "the same token used by the REST API.",
        "A marketplace for room essentials with offers, orders, and offline completion, integrated into the "
        "same account and notification system.",
        "A test suite and coverage configuration that enforce quality thresholds and cover the high-risk "
        "authorisation paths.",
        "A reproducible deployment on Netlify, Render, and MongoDB Atlas with a documented environment "
        "contract.",
    ])

    doc.add_heading("10.3 Limitations", level=2)
    add_body(doc, "The system is a course project, not a production service. The public listing endpoint "
                  "returns the full catalogue and relies on client-side filtering, so it will not scale to a "
                  "large number of listings without pagination and server-side queries. Authentication tokens "
                  "are stored in local storage rather than in HttpOnly cookies, which is a deliberate "
                  "simplification with a known security trade-off. Image buffers are stored in MongoDB "
                  "documents, which is convenient but not cost-effective at scale. The platform does not "
                  "process payments, does not verify tenancy, and does not provide a review system. The "
                  "usability review was qualitative and small, and the accessibility review was not a full "
                  "screen-reader audit.")
    add_body(doc, "These limitations do not undermine the core result, but they define the boundary between "
                  "the delivered product and a commercial one. The report states them explicitly so that a "
                  "reader can judge the claims in the previous chapters against the evidence.")

    doc.add_heading("10.4 Future Work", level=2)
    add_body(doc, "The next version should address scale, trust, and accessibility in that order.")
    add_bullets(doc, [
        "Move filtering, sorting, and pagination into MongoDB queries; add text and geospatial indexes so "
        "that search remains fast as the catalogue grows.",
        "Move image data to object storage such as S3 or Cloudinary and serve it through a CDN; keep only "
        "metadata and URLs in MongoDB.",
        "Add verified-renter reviews by tying the right to review to an accepted visit and a completed "
        "tenancy confirmation, which prevents drive-by ratings.",
        "Add a payment or deposit workflow with a licensed provider, escrow, refunds, and reconciliation; "
        "this also enables premium plans.",
        "Replace local-storage tokens with HttpOnly cookies and a refresh-token rotation scheme, and add "
        "server-side session revocation.",
        "Add administrator pre-approval as an optional mode for new owners, while keeping post-publication "
        "reporting for trusted accounts.",
        "Add a progressive web app manifest, offline caching for saved listings, and Bangla localisation.",
        "Conduct a full WCAG 2.2 audit with a screen reader and keyboard-only users, and add automated "
        "accessibility checks to the test pipeline.",
        "Add structured logging, error tracking, and uptime monitoring, and load-test the chat and listing "
        "endpoints before opening the platform to a wider audience.",
    ])
    add_body(doc, "These items are ordered by the value they add to the core user journey. The first two are "
                  "prerequisites for growth; the next two are prerequisites for trust and revenue; the "
                  "remaining items improve inclusion, operability, and reach. None of them requires a change "
                  "to the fundamental architecture, which is a sign that the design choices made in this "
                  "project were sound.")


def references(doc):
    doc.add_heading("11. References", level=1)
    refs = [
        "Sommerville, I. (2016). Software Engineering (10th ed.). Pearson Education.",
        "Pressman, R. S., & Maxim, B. R. (2020). Software Engineering: A Practitioner's Approach (9th ed.). "
        "McGraw-Hill Education.",
        "Gamma, E., Helm, R., Johnson, R., & Vlissides, J. (1994). Design Patterns: Elements of Reusable "
        "Object-Oriented Software. Addison-Wesley.",
        "Fowler, M. (2018). Refactoring: Improving the Design of Existing Code (2nd ed.). Addison-Wesley.",
        "Fielding, R. T. (2000). Architectural Styles and the Design of Network-based Software Architectures. "
        "Doctoral dissertation, University of California, Irvine.",
        "Albrecht, A. J. (1979). Measuring application development productivity. Proceedings of the Joint "
        "SHARE/GUIDE IBM Applications Development Symposium, 83-92.",
        "Boehm, B. W. (1981). Software Engineering Economics. Prentice-Hall.",
        "Brooks, F. P. (1975). The Mythical Man-Month: Essays on Software Engineering. Addison-Wesley.",
        "Schwaber, K., & Sutherland, J. (2020). The Scrum Guide. Scrum.org.",
        "Nielsen, J. (1994). Usability Engineering. Morgan Kaufmann.",
        "OWASP Foundation. (2021). OWASP Top 10:2021 - The Ten Most Critical Web Application Security Risks. "
        "https://owasp.org/Top10/",
        "React Team. (2026). React Documentation. https://react.dev/",
        "OpenJS Foundation. (2026). Express Documentation. https://expressjs.com/",
        "MongoDB Inc. (2026). MongoDB Manual. https://www.mongodb.com/docs/",
        "Google. (2026). Firebase Authentication Documentation. https://firebase.google.com/docs/auth",
        "Google. (2026). Google Identity Services Documentation. "
        "https://developers.google.com/identity",
        "Socket.IO. (2026). Socket.IO Documentation. https://socket.io/docs/v4/",
        "Netlify. (2026). Netlify Documentation. https://docs.netlify.com/",
        "Render. (2026). Render Documentation. https://render.com/docs",
        "Mozilla Developer Network. (2026). HTTP Security Headers. "
        "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers",
    ]
    for i, ref in enumerate(refs, 1):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(0.35)
        p.paragraph_format.first_line_indent = Inches(-0.35)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.line_spacing = 1.15
        r = p.add_run(f"[{i}]  ")
        set_run_font(r, size=10.5, bold=True)
        r = p.add_run(ref)
        set_run_font(r, size=10.5)


def appendices(doc):
    doc.add_heading("Appendix A: API Endpoint Catalogue", level=1)
    add_body(doc, "The table lists every HTTP endpoint registered by the Express application. “User” means any "
                  "authenticated account; “Owner” and “Admin” mean the corresponding role. Socket.IO is not "
                  "an HTTP endpoint and is described in Chapter 5.")
    rows = [
        ("GET", "/api/health", "Public", "Service health check for Render."),
        ("POST", "/api/auth/google/register", "Public", "Register with a Google access token and a role."),
        ("POST", "/api/auth/google/login", "Public", "Sign in with a Google access token."),
        ("POST", "/api/auth/firebase/register", "Public", "Register with a verified Firebase ID token."),
        ("POST", "/api/auth/firebase/login", "Public", "Sign in with a verified Firebase ID token."),
        ("GET", "/api/profile-images/:userId", "Public", "Serve a user's profile image."),
        ("GET", "/api/users/me", "User", "Return the authenticated user's profile."),
        ("PUT", "/api/users/me", "User", "Update allowed profile fields."),
        ("POST", "/api/users/me/profile-image", "User", "Upload a profile image."),
        ("GET", "/api/users/me/watchlist", "User", "List saved properties."),
        ("PUT", "/api/users/me/watchlist/:propertyId", "User", "Toggle a property in the watchlist."),
        ("GET", "/api/users/me/notifications", "User", "List notifications."),
        ("PUT", "/api/users/me/notifications/:notificationId/read", "User", "Mark a notification read."),
        ("GET", "/api/owner/verification", "Owner", "Return the owner's verification state."),
        ("POST", "/api/owner/verification", "Owner", "Submit NID details and images."),
        ("GET", "/api/admin/owner-verifications", "Admin", "List verification submissions."),
        ("GET", "/api/admin/owner-verifications/:verificationId/documents/:side", "Admin",
         "Stream one NID image."),
        ("PATCH", "/api/admin/owner-verifications/:verificationId", "Admin", "Approve or reject a submission."),
        ("POST", "/api/properties/:propertyId/reports", "User", "Report a property."),
        ("GET", "/api/admin/reports", "Admin", "List property reports."),
        ("GET", "/api/admin/summary", "Admin", "Return platform counts."),
        ("GET", "/api/admin/users", "Admin", "List users with filters."),
        ("GET", "/api/admin/users/:userId", "Admin", "View private user details."),
        ("POST", "/api/admin/users/:userId/warnings", "Admin", "Issue a written warning."),
        ("PATCH", "/api/admin/users/:userId/status", "Admin", "Suspend or reactivate an account."),
        ("GET", "/api/admin/posts", "Admin", "List accommodation and marketplace posts."),
        ("DELETE", "/api/admin/posts/:postId", "Admin", "Remove a reported post."),
        ("PATCH", "/api/admin/reports/:reportId", "Admin", "Review or dismiss a report."),
        ("GET", "/api/chats", "User", "List the user's conversations."),
        ("POST", "/api/chats/start", "User", "Create or return a conversation for a listing."),
        ("GET", "/api/chats/:conversationId/messages", "User", "List messages in a conversation."),
        ("POST", "/api/chats/:conversationId/messages", "User", "Send a message."),
        ("GET", "/api/owner/contact-requests", "Owner", "List contact requests."),
        ("PUT", "/api/owner/contact-requests/:requestId", "Owner", "Accept or reject a contact request."),
        ("GET", "/api/owner/visit-requests", "Owner", "List visit requests."),
        ("PUT", "/api/owner/visit-requests/:requestId", "Owner", "Accept or reject a visit request."),
        ("POST", "/api/properties", "Owner", "Create a listing with images."),
        ("PUT", "/api/properties/:propertyId", "Owner", "Edit a listing."),
        ("DELETE", "/api/properties/:propertyId", "Owner", "Delete a listing."),
        ("GET", "/api/property-images/:propertyId/:photoId", "Public", "Serve a listing image."),
        ("GET", "/api/property-images/:imageId", "Public", "Serve a legacy listing image."),
        ("GET", "/api/properties/mine", "Owner", "List the owner's listings."),
        ("GET", "/api/properties/:propertyId", "Public", "Return a single listing."),
        ("POST", "/api/properties/:propertyId/comments", "User", "Add a comment."),
        ("POST", "/api/properties/:propertyId/comments/:commentId/replies", "User", "Reply to a comment."),
        ("POST", "/api/properties/:propertyId/contact-requests", "User", "Request contact details."),
        ("GET", "/api/properties/:propertyId/contact-requests/mine", "User", "Read the user's contact request."),
        ("POST", "/api/properties/:propertyId/visit-requests", "User", "Request a dated visit."),
        ("GET", "/api/properties/:propertyId/visit-requests/mine", "User", "Read the user's visit request."),
        ("GET", "/api/properties/:propertyId/contact-details", "User", "Return owner contact details when allowed."),
        ("GET", "/api/properties", "Public", "List the public property catalogue."),
        ("GET", "/api/marketplace/items", "Public", "List marketplace items."),
        ("GET", "/api/marketplace/items/:itemId", "Public", "Return a marketplace item."),
        ("POST", "/api/marketplace/items/:itemId/comments", "User", "Comment on an item."),
        ("POST", "/api/marketplace/items/:itemId/comments/:commentId/replies", "User", "Reply to an item comment."),
        ("POST", "/api/marketplace/items", "Owner", "Publish an item with images."),
        ("GET", "/api/marketplace/my-items", "Owner", "List the seller's items."),
        ("GET", "/api/marketplace/my-orders", "User", "List the buyer's orders."),
        ("GET", "/api/marketplace/items/:itemId/my-order", "User", "Read the buyer's order for an item."),
        ("POST", "/api/marketplace/items/:itemId/orders", "User", "Place an order."),
        ("PATCH", "/api/marketplace/items/:itemId/orders/:orderId", "Owner", "Accept, reject, or complete an order."),
        ("GET", "/api/marketplace/my-offers", "User", "List the buyer's offers."),
        ("POST", "/api/marketplace/items/:itemId/offers", "User", "Make an offer."),
        ("PATCH", "/api/marketplace/items/:itemId/offers/:offerId", "Owner", "Accept or reject an offer."),
        ("PATCH", "/api/marketplace/items/:itemId/status", "Owner", "Change an item's status."),
        ("GET", "/api/marketplace/images/:itemId/:imageId", "Public", "Serve an item image."),
    ]
    add_table(doc, ["Method", "Endpoint", "Access", "Purpose"], rows,
              widths=[0.6, 2.6, 0.7, 2.3], font_size=7.1, header_size=8,
              center_cols=[0, 2])

    doc.add_heading("Appendix B: Sprint Task Log", level=1)
    add_body(doc, "The log reproduces the task-level entries from the sprint workbook. Hours are as recorded "
                  "by the team; “n/r” means no time was entered for that task. The owner column uses the "
                  "names as they appear in the planning sheet.")
    tasks = [
        ("S1", "Create database and users table for registration", "Sujon Mollic", "3.0", "n/r"),
        ("S1", "Google auth, codebase structure, login, registration, navigation", "Saifur Rahman", "5.0", "n/r"),
        ("S1", "Owner and tenant dashboard structure, homepage", "Saifur Rahman", "4.0", "n/r"),
        ("S1", "Footer, component relocation, feature testing", "Shawal Ahmed", "4.0", "n/r"),
        ("S2", "Backend, posts, comments, replies, notifications, contact requests", "Saifur Rahman", "6.0", "5.0"),
        ("S2", "Search and filter system", "Sujon Mollic", "4.0", "3.4"),
        ("S2", "Home page slide system", "Shawal Ahmed", "3.3", "3.0"),
        ("S3", "Email/password authentication", "Saifur Rahman", "3.0", "2.5"),
        ("S3", "Report post system", "Sujon Mollic", "3.0", "2.0"),
        ("S3", "Watchlist", "Shawal Ahmed", "3.3", "2.5"),
        ("S4", "Admin dashboard, user verification, suspend/activate", "Saifur Rahman", "10.0", "9.0"),
        ("S4", "Admin search, strategy pattern", "Sujon Mollic", "3.4", "3.0"),
        ("S4", "Factory pattern, post edit and delete", "Shawal Ahmed", "4.0", "3.3"),
        ("S5", "Marketplace, search bar, navigation redesign, testing", "Saifur Rahman", "10.3", "10.0"),
        ("S5", "Marketplace filters, profile redesign", "Sujon Mollic", "3.3", "3.0"),
        ("S5", "Marketplace slider, home integration", "Shawal Ahmed", "5.0", "4.0"),
        ("S6", "Admin extras, visit requests, failed-test fixes, chat improvements", "Saifur Rahman", "8.0", "7.0"),
        ("S6", "Loading system and how-to-use page", "Sujon Mollic", "2.0", "1.3"),
        ("S6", "Chat system", "Shawal Ahmed", "7.0", "6.0"),
        ("S7", "Project delivery meeting", "All members", "0.0", "n/r"),
    ]
    add_table(doc, ["Sprint", "Task", "Owner", "Est.", "Spent"], tasks,
              widths=[0.55, 3.5, 1.1, 0.55, 0.6], font_size=7.5,
              center_cols=[0, 3, 4])

    doc.add_heading("Appendix C: Project Links and Artefacts", level=1)
    add_body(doc, "The following links point to the final delivered artefacts. The live site and the API are "
                  "the versions described in this report.")
    add_table(doc, ["Artefact", "Location"], [
        ("Source code repository", "https://github.com/shakib2021/bashabondhu.git"),
        ("Live web application", "https://bashabondhu.netlify.app/"),
        ("REST API base URL", "https://bashabondhu-api.onrender.com"),
        ("API health check", "https://bashabondhu-api.onrender.com/api/health"),
        ("Google Drive folder", "[INSERT FINAL GOOGLE DRIVE LINK BEFORE SUBMISSION]"),
        ("Frontend test command", "npm test"),
        ("Frontend coverage command", "npm run test:coverage"),
        ("Backend test command", "npm test (inside backend/)"),
        ("Backend coverage command", "npm run test:coverage (inside backend/)"),
    ], widths=[1.7, 4.4], font_size=9, first_col_bold=True)
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(6)
    r = p.add_run("Note: the Google Drive entry is a placeholder in this draft. Replace it with the final "
                  "shared-folder URL before the report is submitted. The repository is public; the report "
                  "does not contain credentials, service-account keys, or database passwords.")
    set_run_font(r, size=9.5, italic=True, color=GRAY)

    doc.add_heading("Appendix D: Running the Project Locally", level=1)
    add_body(doc, "The repository contains two applications. The following steps reproduce the development "
                  "environment.")
    add_body(doc, "**Prerequisites.** Node.js 20 or later, npm, a MongoDB connection string (local or Atlas), a "
                  "Firebase web project with email/password enabled, and a Google OAuth client ID. The "
                  "backend also needs a Firebase service account for the Admin SDK.")
    add_bullets(doc, [
        "Clone the repository: `git clone https://github.com/shakib2021/bashabondhu.git`.",
        "Install frontend dependencies: `npm install` in the repository root.",
        "Copy `.env.example` to `.env` and fill in the public Firebase values and the API URL.",
        "Install backend dependencies: `cd backend` then `npm install`.",
        "Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI`, `JWT_SECRET`, "
        "`GOOGLE_CLIENT_ID`, `FIREBASE_PROJECT_ID`, `CLIENT_ORIGIN`, and the Firebase service-account value.",
        "Start the API: `npm start` inside `backend/`. It listens on port 5000 by default.",
        "Start the client: `npm start` in the repository root. It opens on port 3000.",
        "Run the tests: `npm test` in each application; use `npm run test:coverage` for coverage.",
    ])
    add_body(doc, "The production deployment uses the same commands. Netlify runs the root `npm run build`; "
                  "Render runs `npm install` and `npm start` inside `backend/`. No build step is required for "
                  "the API. Environment variables are configured in the hosting dashboards and are never "
                  "committed to Git.")
    add_body(doc, "**Expected result.** After these steps, the client opens at `http://localhost:3000`, the "
                  "API answers at `http://localhost:5000/api/health`, and a test account can sign in and "
                  "browse the seeded catalogue. The first page load may take a few seconds while the "
                  "development server compiles the bundle.")
    add_body(doc, "**Common setup problems.** The following checks resolve almost every local setup failure:")
    add_bullets(doc, [
        "If the client shows a network error, confirm that `REACT_APP_API_URL` points at the running API "
        "and that the API is listening on port 5000.",
        "If sign-in returns “unauthorized”, confirm that the Firebase web keys and the service account "
        "belong to the same Firebase project.",
        "If images do not load, open the image endpoint directly and confirm that the API origin is "
        "reachable and that the file passed the signature check.",
        "If the browser reports a CORS error, set `CLIENT_ORIGIN` to the exact client origin, including "
        "the scheme and port, and restart the API.",
        "If the database connection times out, add the current IP address to the MongoDB Atlas access list "
        "or use a local MongoDB instance for development.",
    ])
