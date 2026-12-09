"""Chapters 4 and 5 of the BashaBondhu report."""
import os

from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH

from docx_helpers import (
    add_body, add_bullets, add_caption, add_figure, add_table,
    page_break, DARK,
)

HERE = os.path.dirname(os.path.abspath(__file__))
FIG = os.path.join(HERE, "figures")
SHOT = os.path.join(HERE, "screens")


# --------------------------------------------------------------------------- chapter 4
def chapter4(doc):
    doc.add_heading("4. System Design", level=1)

    doc.add_heading("4.1 Design Goals and Principles", level=2)
    add_body(doc, "The design was guided by five goals. The system had to be **secure by default**, because "
                  "it stores identity documents and private conversations. It had to be **modular**, because "
                  "three developers were working in parallel and the code had to remain understandable when "
                  "someone else opened a file. It had to be **mobile-first**, because most tenants browse on "
                  "a phone. It had to support **real-time interaction** without requiring the team to operate "
                  "a message broker. And it had to be **cheap to deploy**, because the project had no "
                  "infrastructure budget.")
    add_body(doc, "Four principles followed from these goals. First, the client never talks to the database "
                  "directly; every read and write goes through the API, which applies authorisation and "
                  "validation. Second, the server is the source of truth for role, ownership, and date "
                  "validity; the interface may hide a button, but the API still checks the request. Third, "
                  "related data is embedded when it is always read with its parent (comments, visit requests, "
                  "offers) and referenced when it has its own lifecycle (users, listings, conversations). "
                  "Fourth, every external dependency is replaceable: the identity provider is behind a small "
                  "utility module, the database is behind Mongoose models, and the real-time layer is behind "
                  "a Socket.IO initialiser.")

    doc.add_heading("4.2 Deployment Architecture", level=2)
    add_body(doc, "The production system has four runtime parts. The browser loads a static React bundle from "
                  "Netlify's content-delivery network. The bundle calls an Express API on Render over HTTPS "
                  "and opens a WebSocket connection to the same service for chat and notifications. The API "
                  "reads and writes documents in MongoDB Atlas. Firebase Authentication and Google Identity "
                  "provide sign-in and email verification; the API verifies the resulting credentials before "
                  "it issues its own token.")
    add_body(doc, "Separating the static site from the API has practical benefits. Netlify can cache the "
                  "bundle at the edge and serve it quickly, while Render can restart or scale the API "
                  "independently. The API exposes a health endpoint, `/api/health`, which Render uses as a "
                  "health check. The Netlify configuration rewrites every unknown path to `index.html`, so "
                  "client-side routes such as `/marketplace` work after a refresh, and it adds "
                  "`X-Frame-Options`, `X-Content-Type-Options`, and a referrer policy to every response.")
    add_body(doc, "The architecture also keeps secrets in the right place. The Firebase web configuration and "
                  "the Google client ID are public browser values and are inlined at build time. The MongoDB "
                  "connection string, the JWT signing secret, and the Firebase service-account JSON remain "
                  "environment variables on Render. A leaked client bundle therefore does not expose the "
                  "database or the ability to mint tokens.")
    add_figure(doc, os.path.join(FIG, "fig_architecture.png"),
               "Final deployment architecture, showing the browser tier, the Netlify CDN, the Render API, "
               "MongoDB Atlas, and the identity services.", width=6.2)

    doc.add_heading("4.3 Layered View", level=2)
    add_body(doc, "The layered view explains how responsibilities are divided inside each runtime. The "
                  "presentation layer contains pages, reusable components, and API clients. The application "
                  "layer contains HTTP routes, middleware, and the real-time gateway. The domain and data "
                  "layer contains Mongoose models, business rules, and persistence.")
    add_figure(doc, os.path.join(FIG, "fig_layers.png"),
               "Layered view of the delivered system: presentation, application, and domain/data concerns.",
               width=6.2)
    add_body(doc, "The dependency direction is deliberately one-way. A page imports an API client; an API "
                  "client calls an endpoint; an endpoint uses a model. Models do not import pages, and the "
                  "client has no database driver. This discipline made it possible to test the API with "
                  "in-memory model doubles and to test the interface with mocked API clients, without "
                  "starting a real database or a browser.")

    doc.add_heading("4.4 Module Design", level=2)
    add_body(doc, "The application is divided into modules that follow the user journeys rather than the "
                  "technical layers alone. Each module owns its routes, its model or embedded schema, its "
                  "client pages, and its tests.")
    add_table(doc, ["Module", "Responsibility", "Main artefacts"], [
        ("Identity and access", "Registration, sign-in, email verification, password reset, JWT issuance, "
         "role and account-status checks.", "auth routes, `firebaseAuth.js`, `googleAuth.js`, `authToken.js`, "
         "`authenticate.js`, `Login.jsx`, `Register.jsx`"),
        ("Accommodation", "Create, edit, delete, list, and inspect rental listings; images; comments; "
         "watchlist.", "`Accommodation.js`, property routes, `Home.jsx`, `PropertyDetails.jsx`, "
         "`AddProperty.jsx`, `MyProperties.jsx`"),
        ("Requests", "Contact requests, dated visit requests, owner decisions, notifications.",
         "Embedded request schemas, `ContactRequests.jsx`, `VisitRequests.jsx`, `notificationApi.js`"),
        ("Chat", "Conversation creation, message persistence, unread counts, real-time delivery.",
         "`Conversation.js`, `ChatMessage.js`, `chatSocket.js`, `ChatInbox.jsx`, `ChatComposer.jsx`"),
        ("Marketplace", "Item publication, search, offers, orders, comments, status transitions.",
         "`MarketplaceItem.js`, marketplace routes, `Marketplace.jsx`, `MarketplaceItemDetails.jsx`, "
         "`SellMarketplaceItem.jsx`"),
        ("Administration", "Reports, moderation, users, warnings, suspensions, owner verification, summary.",
         "`PropertyReport.js`, `OwnerVerification.js`, admin routes, `Admin*.jsx`"),
        ("Shared UI", "Navigation, footer, watchlist button, report button, notification menu, identity card.",
         "`components/common/*`, `components/layout/*`"),
    ], widths=[1.2, 2.7, 2.3], caption="Module responsibilities and main artefacts", font_size=8.3)

    doc.add_heading("4.5 Data Model", level=2)
    add_body(doc, "MongoDB stores the system as seven principal collections. The User collection holds the "
                  "account, role, status, verification state, and watchlist. Accommodation holds the listing, "
                  "its images, comments, contact requests, and visit requests. MarketplaceItem holds the "
                  "item, images, comments, offers, and orders. Conversation and ChatMessage hold the chat "
                  "metadata and the messages. OwnerVerification holds the submitted identity document and "
                  "the review decision. PropertyReport holds a report against a listing.")
    add_figure(doc, os.path.join(FIG, "fig_er.png"),
               "Entity-relationship model of the final MongoDB database.", width=6.3)
    add_body(doc, "The model mixes embedding and referencing on purpose. Comments, replies, contact requests, "
                  "visit requests, offers, and orders are embedded because they are small, bounded, and "
                  "always displayed with their parent. Users, listings, conversations, and messages are "
                  "referenced because they are queried independently and can grow. The conversation key is "
                  "unique, so two users cannot accidentally create two conversations for the same listing. "
                  "ChatMessage has a compound index on `(conversationId, createdAt)` so that opening a "
                  "conversation returns messages in order without a full collection scan.")
    add_table(doc, ["Collection", "Key fields", "Why it is separate"], [
        ("User", "_id, fullName, email, firebaseUid, role, accountStatus, ownerVerificationStatus, watchlist",
         "Shared by every module and queried by identity and role."),
        ("Accommodation", "title, type, city, rent, rooms, status, gender, ownerId, images, comments, requests",
         "The central listing object and the target of most queries."),
        ("MarketplaceItem", "title, price, condition, status, sellerId, images, offers, orders, comments",
         "Independent lifecycle from accommodation and a different search surface."),
        ("Conversation", "conversationKey, listingType, listingId, participants, lastMessage, updatedAt",
         "Shared metadata for chat, with unread counts per participant."),
        ("ChatMessage", "conversationId, senderId, senderName, text, createdAt",
         "Append-only message log; indexed for chronological retrieval."),
        ("OwnerVerification", "ownerId, nidName, nidNumber, frontImage, backImage, status, reviewedBy",
         "Sensitive data that must not be embedded in the public user document."),
        ("PropertyReport", "propertyId, reporterId, category, details, status",
         "Moderation queue that administrators query independently of the listing."),
    ], widths=[1.15, 3.2, 1.95], caption="Principal collections and their roles", font_size=8.2)

    doc.add_heading("4.6 Interaction Design: A Dated Visit Request", level=2)
    add_body(doc, "The visit-request sequence is a good example of how the layers cooperate. The tenant picks "
                  "a date and time in the interface. The SPA sends an authenticated POST request. The API "
                  "verifies the token, loads the user, checks that the user is a tenant, loads the listing, "
                  "checks that the date is in the future, and appends a pending request to the listing. It "
                  "then emits a Socket.IO event to the owner's private room and returns the created request. "
                  "When the owner approves or rejects it, the embedded status changes and the tenant "
                  "receives a notification.")
    add_figure(doc, os.path.join(FIG, "fig_sequence.png"),
               "Sequence diagram for a dated property-visit request and the owner's decision.", width=6.2)

    doc.add_heading("4.7 Activity Design", level=2)
    add_body(doc, "The activity model shows two lanes that meet at the same listing. The owner lane covers "
                  "publication, validation, moderation, and status changes. The tenant lane covers discovery, "
                  "sign-in, requests, chat, and the decision to save or continue searching. The lanes share "
                  "the listing record, so when an owner marks a property as booked or rented, the public page "
                  "reflects the new status the next time it is loaded.")
    add_figure(doc, os.path.join(FIG, "fig_activity.png"),
               "Activity flow for listing, reviewing, and visiting a property.", width=6.1)

    doc.add_heading("4.8 API Design", level=2)
    add_body(doc, "The API follows REST conventions. Resource names are plural, the version is implicit in "
                  "the `/api` prefix, and every response is JSON with a `success` flag. Successful reads "
                  "return the resource or a named collection; errors return `success: false` and a message "
                  "that is safe to show to the user. Protected endpoints require `Authorization: Bearer "
                  "<token>`. The token contains the user id and expires after seven days.")
    add_body(doc, "Endpoints are grouped by feature. Public reads do not require a token, which allows the "
                  "home page and the marketplace to render before sign-in. Mutating endpoints always "
                  "require a token, and administrator endpoints additionally require the admin role. The API "
                  "does not expose a generic query language; filtering is expressed through explicit query "
                  "parameters such as `search`, and the server decides which fields are public.")
    add_table(doc, ["Group", "Examples", "Approximate count"], [
        ("Health", "GET /api/health", "1"),
        ("Authentication", "POST /api/auth/google/register, POST /api/auth/firebase/login", "4"),
        ("Profile and users", "GET /api/users/me, PUT /api/users/me, POST /api/users/me/profile-image", "8"),
        ("Accommodation", "GET /api/properties, POST /api/properties, comments, reports, requests", "18"),
        ("Images", "GET /api/property-images/:propertyId/:photoId", "4"),
        ("Chat", "GET /api/chats, POST /api/chats/start, GET/POST messages, Socket.IO", "5"),
        ("Marketplace", "GET /api/marketplace/items, offers, orders, items, images", "17"),
        ("Owner", "Contact requests, visit requests, verification", "5"),
        ("Administration", "Summary, users, warnings, status, posts, reports, verifications", "10"),
    ], widths=[1.3, 4.0, 1.2], caption="API groups and representative endpoints", font_size=8.2,
              center_cols=[2])

    doc.add_heading("4.9 Security Design", level=2)
    add_body(doc, "Security is treated as a set of layers rather than a single feature. At the identity layer, "
                  "Firebase verifies email ownership before an account can sign in, Google tokens are checked "
                  "against the configured client ID and the `email_verified` claim, and the API issues its "
                  "own JWT after it has created or found the user. At the transport layer, Netlify and Render "
                  "serve HTTPS, Helmet adds protective headers, CORS accepts only the configured client "
                  "origin, and rate limits slow down repeated authentication attempts. At the application "
                  "layer, every protected route resolves the user from the token, checks the account status, "
                  "and checks role and ownership before a mutation. At the data layer, Mongoose casts values "
                  "to the declared types, which blocks object-injection payloads that would otherwise reach "
                  "the query.")
    add_body(doc, "File uploads receive separate attention. The API accepts only JPEG, PNG, and WebP, limits "
                  "the number and size of files, and validates the first bytes of each file against the "
                  "expected signature. A file that claims to be an image but does not start with the JPEG, "
                  "PNG, or WebP magic number is rejected even if its MIME type says otherwise. Identity "
                  "documents are stored as binary data and served only through an authenticated administrator "
                  "endpoint; the public user serializer never includes the NID number or the image buffers.")
    add_body(doc, "The frontend contributes to security in a smaller but still important way. React escapes "
                  "rendered text by default, so a comment or message cannot inject script into another user's "
                  "page. The client stores the token and a small user summary in local storage, which is a "
                  "deliberate trade-off for a course project; a production system would prefer an HttpOnly "
                  "cookie and a refresh-token flow. The report notes this limitation rather than hiding it.")

    doc.add_heading("4.10 Interface Design", level=2)
    add_body(doc, "The interface uses a calm green palette, a serif display face for headings, and a "
                  "sans-serif face for body text. The home page opens with a featured-home carousel and a "
                  "search field, because the first task of a visitor is to see that real listings exist. "
                  "Cards show the type, location, rent, room count, and a watchlist control without "
                  "requiring a click. The registration screen asks for the role first, because tenant and "
                  "owner journeys diverge immediately after sign-in.")
    add_figure(doc, os.path.join(SHOT, "home.jpeg"),
               "Public landing page with the featured-home carousel, search entry point, and navigation.",
               width=6.1)
    add_body(doc, "The registration screen asks for the role first, because the tenant and owner "
                  "journeys diverge immediately after sign-in. It also states the email-verification "
                  "requirement before the account is created, so a new user is not surprised by the "
                  "confirmation step.")
    add_figure(doc, os.path.join(SHOT, "register.jpeg"),
               "Role-aware registration screen for tenant and owner accounts.", width=3.7)
    add_body(doc, "The marketplace reuses the same visual language but changes the card content to price, "
                  "condition, and seller. The how-to-use page explains the three journeys in plain language "
                  "and gives new users a route into the product without requiring them to infer the workflow "
                  "from the navigation bar.")
    add_body(doc, "The layout is responsive. At desktop width the navigation is a single row with a search "
                  "field; at tablet width the search field wraps; at phone width the menu collapses and the "
                  "cards become a single column. Forms use visible labels rather than placeholder-only "
                  "fields, errors appear next to the field that caused them, and the primary action is "
                  "always the most visually prominent control on the screen.")
    add_figure(doc, os.path.join(SHOT, "marketplace.jpeg"),
               "Marketplace page for room essentials, with item cards and search.", width=5.8)
    add_figure(doc, os.path.join(SHOT, "howto.jpeg"),
               "How-to-use page that introduces the tenant, owner, and marketplace journeys.", width=5.8)


# --------------------------------------------------------------------------- chapter 5
def chapter5(doc):
    doc.add_heading("5. Implementation", level=1)

    doc.add_heading("5.1 Technology Stack", level=2)
    add_body(doc, "The stack was chosen for familiarity, free-tier availability, and a good fit with the "
                  "team's JavaScript skills. Every major dependency is actively maintained and has "
                  "documentation that a new team member can follow.")
    add_table(doc, ["Layer", "Technology", "Reason for choice"], [
        ("Frontend", "React 19.3, React Router 6.30", "Component model, large ecosystem, client-side routing "
         "for a single-page application."),
        ("Build", "Create React App 5 (react-scripts), Vite/Vitest for tests", "Stable production build; "
         "fast Vitest runner and jsdom environment for component tests."),
        ("Styling", "Hand-written CSS with responsive breakpoints", "Full control over the visual identity; "
         "no design-system dependency to learn."),
        ("UI utilities", "Embla Carousel, Lucide icons, React Toastify", "Carousel behaviour, consistent "
         "icon set, and accessible toast notifications."),
        ("Backend", "Node.js, Express 4.21", "Minimal HTTP framework with a familiar middleware model."),
        ("Database", "MongoDB Atlas, Mongoose 8.9", "Document model fits listings with embedded comments and "
         "requests; Atlas provides a managed free tier."),
        ("Identity", "Firebase Authentication, Google Identity Services", "Verified email/password accounts, "
         "password reset, and federated Google sign-in without operating a mail server."),
        ("Authorisation", "JSON Web Token (jsonwebtoken 9)", "Stateless bearer tokens that the API can verify "
         "on every request."),
        ("Real-time", "Socket.IO 4.8 (server and client)", "WebSocket transport with fallback, rooms, and "
         "reconnection handling."),
        ("Uploads", "Multer 2.5 with memory storage", "Simple multipart parsing with explicit size and file "
         "count limits."),
        ("Security", "Helmet 8, express-rate-limit 7.5, CORS", "Headers, brute-force mitigation, and origin "
         "control with little code."),
        ("Testing", "Vitest 5, Testing Library, node:test, Supertest", "Fast frontend tests and HTTP-level "
         "backend tests without a running database."),
        ("Deployment", "Netlify, Render, MongoDB Atlas", "Free tiers, Git-based deployment, and a health-check "
         "endpoint."),
    ], widths=[1.0, 2.4, 2.8], caption="Technology stack and rationale", font_size=8.2)

    doc.add_heading("5.2 Repository Structure", level=2)
    add_body(doc, "The repository is split into a frontend application at the root and a backend application "
                  "under `backend/`. The frontend follows a feature-oriented structure: `src/pages` contains "
                  "route-level screens, `src/owner`, `src/tenant`, and `src/admin` contain role-specific "
                  "dashboards, `src/components` contains reusable UI, and `src/utils` contains the API clients "
                  "and storage helpers. The backend keeps `src/app.js` as the composition root, `src/models` "
                  "for schemas, `src/middleware` for authentication and uploads, `src/utils` for identity and "
                  "image validation, and `src/realtime` for the Socket.IO gateway.")
    add_body(doc, "The `createApp` function in `src/app.js` accepts dependencies such as the token signer, "
                  "token verifier, Firebase lookup, Google lookup, and model objects. Production passes the "
                  "real implementations; tests pass in-memory doubles. This single design decision is what "
                  "makes the 54 backend tests fast and deterministic: no test needs a live MongoDB cluster, "
                  "a Firebase project, or a Google account.")

    doc.add_heading("5.3 Authentication and Identity", level=2)
    add_body(doc, "A new user chooses a role and registers. For an email/password account, the browser creates "
                  "the Firebase user, sends a verification email, and waits for the user to confirm the "
                  "address. The browser then sends the Firebase ID token and the chosen role to "
                  "`POST /api/auth/firebase/register`. The API verifies the token with the Firebase Admin SDK, "
                  "checks that the email is verified, rejects an email that already belongs to another "
                  "provider, creates the MongoDB user, and returns an application JWT. Login follows the same "
                  "pattern but looks up the existing user and checks the account status.")
    add_body(doc, "Google sign-in is handled by Google Identity Services on the client. The browser receives "
                  "an access token and sends it to `POST /api/auth/google/register` or `/login`. The API "
                  "calls Google's token-info endpoint, verifies that the audience matches the configured "
                  "client ID and that the email is verified, and then creates or finds the user. The Google "
                  "path is deliberately separate from the Firebase path so that an account created with one "
                  "provider cannot silently take over an email owned by the other.")
    add_body(doc, "After authentication, every request carries the application JWT. The `authenticate` "
                  "middleware extracts the bearer token, verifies it with the shared secret, attaches the "
                  "user id to the request, and rejects expired or malformed tokens with a 401. Role checks "
                  "are applied inside the route handlers because the required role depends on the resource; "
                  "for example, any signed-in user can comment, but only the owner of a listing can change "
                  "its status.")

    doc.add_heading("5.4 Property Listings and Image Pipeline", level=2)
    add_body(doc, "An owner creates a listing from a single form that collects the title, description, type, "
                  "city, location, address, rent, room counts, facilities, gender policy, and up to six "
                  "photographs. The form validates required fields before submission, and the API repeats "
                  "the validation because a client-side check is never sufficient. The listing is stored in "
                  "the `accopost` collection with a reference to the owner and an `Available` status by "
                  "default.")
    add_body(doc, "Images are uploaded as multipart form data. Multer keeps them in memory, the API checks "
                  "the count, the per-file size, the total size, and the file signature, and then stores the "
                  "buffer and MIME type alongside the listing. The public listing response exposes image "
                  "URLs rather than buffers. A dedicated image endpoint streams the bytes with the correct "
                  "content type, so the browser can cache them and the JSON payload stays small.")
    add_body(doc, "Editing a listing reuses the same form and the same validation. The owner can change the "
                  "rent, the description, the photographs, or the status. Marking a listing as `Booked` or "
                  "`Rented` does not delete it; it remains visible with a clear status, which preserves the "
                  "owner's history and prevents broken links from old messages.")

    doc.add_heading("5.5 Search, Watchlist, Comments, and Reports", level=2)
    add_body(doc, "The public listing endpoint returns the current catalogue with public fields and a "
                  "verified flag derived from the owner's verification status. The client applies the "
                  "search and filter controls to the returned collection: city, rent range, accommodation "
                  "type, bedroom count, and gender policy. This keeps the API simple and makes filtering "
                  "instant, but it also means that the whole catalogue is transferred to the browser. For "
                  "the scale of a course project this is acceptable; a production version would move the "
                  "filters into MongoDB queries and add pagination, as noted in Chapter 10.")
    add_body(doc, "The watchlist is an array of listing ids on the user document. Toggling it is idempotent: "
                  "the API adds the id if it is absent and removes it if it is present, and returns the new "
                  "state. The interface updates the button immediately and reconciles with the server "
                  "response. Comments and replies are embedded in the listing, which makes it cheap to render "
                  "a property page with its discussion in one request. A signed-in user can also report a "
                  "listing with a category and a written explanation; the report is stored separately so that "
                  "administrators can review it without loading the listing.")

    doc.add_heading("5.6 Contact Requests, Visit Requests, and Notifications", level=2)
    add_body(doc, "A tenant who is interested in a property can request the owner's contact details or "
                  "propose a visit. Both actions create an embedded request with the requester's name, email, "
                  "status, and timestamps; a visit request also stores the proposed date. The API rejects a "
                  "visit date in the past, a request from a non-tenant, and a request against a listing that "
                  "does not exist. The owner sees the request in a dedicated dashboard, can approve or "
                  "reject it, and the tenant sees the decision in the property page and in the notification "
                  "menu.")
    add_body(doc, "Notifications are stored on the recipient's user document with a type, a short message, a "
                  "link, a read flag, and a timestamp. The notification menu fetches the unread items, marks "
                  "an item as read when it is opened, and shows a badge for the unread count. The design "
                  "avoids sending email for every event, which would require a transactional mail provider; "
                  "in-app notifications are enough for the workflows in scope.")

    doc.add_heading("5.7 Real-Time Chat", level=2)
    add_body(doc, "Chat is built around two collections. A Conversation stores the listing type, the listing "
                  "id, the two participants, the last message, the unread counts, and a unique conversation "
                  "key derived from the listing and the two user ids. A ChatMessage stores the conversation "
                  "id, the sender, the text, and the creation time. Starting a chat is idempotent: if the key "
                  "already exists, the existing conversation is returned.")
    add_body(doc, "The Socket.IO gateway authenticates the connection with the same JWT that protects the REST "
                  "API. Each user joins a private room named after the user id. When a message is sent, the "
                  "API persists it, updates the conversation's last message and unread counts, and emits the "
                  "message to the recipient's room. The inbox listens for the event and appends the message "
                  "without a full refresh. On reload, the client fetches the conversation and its messages "
                  "from the REST API, so the real-time layer is an accelerator rather than the only source "
                  "of truth.")
    add_body(doc, "The chat interface keeps the conversation list and the active thread on one screen at "
                  "desktop width and stacks them on mobile. Messages show the sender, the time, and a "
                  "delivery state; the composer disables the send button while a message is in flight and "
                  "restores the draft if the request fails.")

    doc.add_heading("5.8 Marketplace Offers and Orders", level=2)
    add_body(doc, "The marketplace lets an owner publish a room-essential item with a title, description, "
                  "price, condition, location, and up to six images. Buyers can search the catalogue, open "
                  "an item, comment, make an offer, or place an order at the asking price. Offers and orders "
                  "are embedded arrays with a buyer reference, an amount, a status, and timestamps. The "
                  "seller can accept or reject an offer and accept or complete an order; the item status "
                  "moves to `sold` when the seller completes a sale.")
    add_body(doc, "Payment is intentionally offline. The platform records the agreement but does not move "
                  "money, which avoids the need for a payment gateway, escrow, refunds, and reconciliation. "
                  "The interface states this clearly so that buyers do not expect an online checkout. The "
                  "design keeps the data model ready for a future payment integration without pretending "
                  "that the integration already exists.")

    doc.add_heading("5.9 Administration and Moderation", level=2)
    add_body(doc, "The administrator dashboard is a separate area with a summary page and focused screens for "
                  "users, posts, reports, and owner verifications. The summary shows counts of tenants, "
                  "owners, listings, marketplace items, pending reports, and pending verifications. The user "
                  "screen lists accounts, shows private details only to administrators, and provides actions "
                  "for a written warning and for suspension or reactivation. The report screen shows the "
                  "reported listing, the reporter, the category, the explanation, and the current status, and "
                  "lets the administrator mark the report reviewed or dismissed.")
    add_body(doc, "Owner verification is a two-step flow. The owner submits a name, an NID number, and two "
                  "images. The verification record is created with a `pending` status, and the public user "
                  "document exposes only the status, never the number or the images. An administrator can "
                  "open the documents through an authenticated endpoint, approve the record, or reject it "
                  "with a reason. Approval changes the owner's verification status, and the public listing "
                  "serializer turns that into the verified badge.")
    add_body(doc, "Moderation actions are deliberately recorded rather than destructive. Suspending an account "
                  "changes its status and prevents sign-in; it does not delete the user's listings or "
                  "messages. Removing a post changes its visibility but leaves the report and the audit "
                  "trail intact. This makes it possible to reverse a mistake and to explain a decision to the "
                  "affected user.")

    doc.add_heading("5.10 Design Patterns in the Implementation", level=2)
    add_body(doc, "The code uses a small number of patterns where they solve a real problem, rather than "
                  "applying patterns for their own sake.")
    add_table(doc, ["Pattern", "Where it appears", "Benefit"], [
        ("Strategy", "`imageValidation.js` selects a signature-checking function by MIME type.",
         "New image formats can be added without changing the caller; invalid types fail closed."),
        ("Factory / composition root", "`createApp` receives model, token, and identity dependencies.",
         "Production and tests share the same routes while swapping infrastructure."),
        ("Middleware chain", "Authentication, rate limiting, upload parsing, error handling.",
         "Cross-cutting concerns stay out of route bodies and are applied consistently."),
        ("Observer / publish-subscribe", "Socket.IO rooms for chat and visit notifications.",
         "The sender does not need to know which devices the recipient is using."),
        ("Serializer", "`serializeUser`, marketplace and property serializers.",
         "Public representations are built in one place, which reduces accidental data leaks."),
        ("Embedded document", "Comments, replies, requests, offers, orders.",
         "A parent screen is rendered with one query and the child data cannot drift."),
    ], widths=[1.3, 2.8, 2.1], caption="Design patterns used in the implementation", font_size=8.3)

    doc.add_heading("5.11 Deployment Pipeline", level=2)
    add_body(doc, "Deployment is Git-based and reproducible. The frontend is connected to Netlify, which runs "
                  "`npm run build`, publishes the `build` directory, and applies the redirects and headers in "
                  "`netlify.toml`. The backend is connected to Render, which installs dependencies in "
                  "`backend/`, starts `node server.js`, and checks `/api/health`. MongoDB Atlas provides the "
                  "database URI through an environment variable. Firebase and Google credentials are stored "
                  "as Render environment variables; the service account can be supplied as JSON or as a "
                  "base64-encoded value, which avoids committing a secret file.")
    add_body(doc, "The deployment sequence is: merge to the main branch, let Netlify and Render rebuild, "
                  "confirm the health endpoint, open the live site, and run a short smoke test of sign-in, "
                  "listing search, and chat. The smoke test is intentionally small because the automated "
                  "suite already covers the logic; its purpose is to catch configuration drift such as a "
                  "missing environment variable or a CORS origin that no longer matches the deployed domain.")
    add_body(doc, "The project uses separate development and production configuration. Local development "
                  "points the frontend at `http://localhost:5000` and uses a local or Atlas development "
                  "database. Production points at the Render URL and the Atlas production cluster. The "
                  "`.env.example` files document every required variable without containing a real secret, "
                  "which makes it possible for a new developer to set up the project without asking for "
                  "credentials.")

    doc.add_heading("5.12 Chapter Summary", level=2)
    add_body(doc, "This chapter described how the architecture is realised in code. It covered the "
                  "technology stack, the repository layout, the two identity paths, the property and image "
                  "pipeline, search and watchlist, requests and notifications, real-time chat, the "
                  "marketplace, administration, the design patterns that recur in the code, and the "
                  "deployment pipeline. The common thread is that every feature is built from the same four "
                  "pieces: a Mongoose model, a set of authorised routes, an API client, and a page or "
                  "component.")
    add_body(doc, "The implementation is deliberately conservative. It uses managed services for identity, "
                  "hosting, and persistence, and it avoids custom infrastructure that a small team cannot "
                  "operate. The next chapter explains how the work was divided into sprints and how the "
                  "schedule was controlled.")
