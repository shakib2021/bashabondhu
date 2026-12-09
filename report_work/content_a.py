"""Front matter and chapters 1-5 of the BashaBondhu report."""
import os

from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

from docx_helpers import (
    add_body, add_bullets, add_caption, add_figure, add_table, add_toc,
    add_list_of, page_break, front_heading, horizontal_rule,
    set_run_font, DARK, GREEN, GOLD, GRAY, WHITE, DARK_HEX, LIGHT_HEX,
    GOLD_HEX,
)

HERE = os.path.dirname(os.path.abspath(__file__))
FIG = os.path.join(HERE, "figures")
SHOT = os.path.join(HERE, "screens")

TEAM = [
    ("Saifur Rahman (Lead)", "2023-3-60-156"),
    ("Shawal Ahmed", "2023-3-60-311"),
    ("Sujon Mollic", "2023-3-60-559"),
]


# --------------------------------------------------------------------------- cover
def cover(doc):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(18)

    front_heading(doc, "EAST WEST UNIVERSITY", size=22, space_after=2)
    front_heading(doc, "Department of Computer Science and Engineering", size=12.5,
                  color=GRAY, space_after=4)
    horizontal_rule(doc, color=GOLD_HEX, size=14, space=8)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run("CSE 412: Software Engineering")
    set_run_font(r, size=12, bold=True, color=GRAY)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(22)
    r = p.add_run("FINAL PROJECT REPORT")
    set_run_font(r, size=11.5, bold=True, color=GOLD)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run("BashaBondhu")
    set_run_font(r, size=40, bold=True, color=DARK)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run("A Web Platform for Rental Accommodation and\nRoom-Essentials Trading in Bangladesh")
    set_run_font(r, size=14, italic=True, color=GREEN)

    horizontal_rule(doc, color=GOLD_HEX, size=10, space=10)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(10)
    r = p.add_run("Group 5  |  Team SSS-brother")
    set_run_font(r, size=11, bold=True, color=GRAY)

    # submitted by
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run("Submitted by")
    set_run_font(r, size=11, bold=True, color=DARK)

    table = doc.add_table(rows=0, cols=2)
    table.autofit = False
    for name, sid in TEAM:
        row = table.add_row()
        for idx, value in enumerate((name, sid)):
            cell = row.cells[idx]
            cell.width = Inches(3.1 if idx == 0 else 2.2)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.line_spacing = 1.0
            r = p.add_run(value)
            set_run_font(r, size=10.5, bold=(idx == 0))

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run("Submitted to")
    set_run_font(r, size=11, bold=True, color=DARK)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_after = Pt(1)
    p.paragraph_format.line_spacing = 1.15
    r = p.add_run("Dr Mohammad Mahdi Hassan\nAssociate Professor, Department of Computer Science and Engineering\nEast West University")
    set_run_font(r, size=10.5)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(12)
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run("Client")
    set_run_font(r, size=11, bold=True, color=DARK)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_after = Pt(1)
    p.paragraph_format.line_spacing = 1.15
    r = p.add_run("Sayonto Bashak\nDhaka, Bangladesh")
    set_run_font(r, size=10.5)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(18)
    r = p.add_run("December 2026")
    set_run_font(r, size=10.5, bold=True, color=GRAY)


# --------------------------------------------------------------------------- certificate
def certificate(doc):
    page_break(doc)
    front_heading(doc, "Certificate of Approval", size=17, space_after=18)

    add_body(doc, "This is to certify that the project entitled **“BashaBondhu: A Web Platform for Rental "
                  "Accommodation and Room-Essentials Trading in Bangladesh”** has been carried out by "
                  "Saifur Rahman (2023-3-60-156), Shawal Ahmed (2023-3-60-311), and Sujon Mollic "
                  "(2023-3-60-559) of Group 5, under my supervision, in partial fulfilment of the "
                  "requirements of the course CSE 412: Software Engineering, Department of Computer "
                  "Science and Engineering, East West University.")
    add_body(doc, "The report has been examined and is found to be satisfactory. The work presented here "
                  "is original, was completed within the stated scope, and has not been submitted elsewhere "
                  "for the award of any other degree or diploma.")
    add_body(doc, "The client, Sayonto Bashak, has reviewed the delivered web application and confirmed "
                  "that it addresses the accommodation-search and room-essentials needs discussed during "
                  "the requirement-elicitation meetings.")

    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(70)

    table = doc.add_table(rows=4, cols=2)
    table.autofit = False
    entries = [
        ("____________________________", "____________________________"),
        ("Dr Mohammad Mahdi Hassan", "Sayonto Bashak"),
        ("Supervisor", "Client"),
        ("Department of CSE, East West University", "Dhaka, Bangladesh"),
    ]
    for ridx, (left, right) in enumerate(entries):
        for cidx, value in enumerate((left, right)):
            cell = table.rows[ridx].cells[cidx]
            cell.width = Inches(3.0)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.line_spacing = 1.1
            r = p.add_run(value)
            set_run_font(r, size=10, bold=(ridx == 1))


# --------------------------------------------------------------------------- declaration
def declaration(doc):
    page_break(doc)
    front_heading(doc, "Declaration", size=17, space_after=18)

    add_body(doc, "We, the undersigned members of Group 5, declare that the final project report titled "
                  "**“BashaBondhu: A Web Platform for Rental Accommodation and Room-Essentials Trading "
                  "in Bangladesh”** is our own work. The ideas, implementation, diagrams, test evidence, "
                  "and written discussion presented in this report were produced by us unless a source is "
                  "explicitly acknowledged.")
    add_body(doc, "We have not copied any part of this report from another student, a previous batch, a "
                  "commercial report, or an online article. Where the work of others informed our design "
                  "decisions, the source is cited in the text and listed in the references. The code in the "
                  "project repository was written for this project; open-source libraries are used under "
                  "their respective licences and are identified in the technology-stack chapter.")
    add_body(doc, "We understand that plagiarism is a serious academic offence and that the university may "
                  "take disciplinary action if this declaration is found to be false.")

    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(60)

    table = doc.add_table(rows=4, cols=3)
    table.autofit = False
    for cidx, (name, sid) in enumerate(TEAM):
        cell = table.rows[0].cells[cidx]
        cell.width = Inches(2.0)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(1)
        r = p.add_run("________________")
        set_run_font(r, size=10)
        cell = table.rows[1].cells[cidx]
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(1)
        r = p.add_run(name)
        set_run_font(r, size=10, bold=True)
        cell = table.rows[2].cells[cidx]
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(1)
        r = p.add_run(sid)
        set_run_font(r, size=9.5, color=GRAY)
        cell = table.rows[3].cells[cidx]
        p = cell.paragraphs[0]
        r = p.add_run("Date: ____________")
        set_run_font(r, size=9.5, color=GRAY)


# --------------------------------------------------------------------------- abstract
def abstract(doc):
    page_break(doc)
    front_heading(doc, "Abstract", size=17, space_after=14)

    add_body(doc, "Searching for a rental home in urban Bangladesh is still a largely informal process. "
                  "Students and young professionals scroll through Facebook groups, call numbers written "
                  "on wall posters, and visit properties that may already be rented. Owners face the "
                  "opposite problem: their listings disappear quickly in crowded feeds, they receive "
                  "repeated questions about availability, and they have no reliable way to schedule "
                  "visits. The information is abundant but poorly structured, and trust between the two "
                  "sides is difficult to establish.")
    add_body(doc, "BashaBondhu is a web platform that brings rental listings, owner communication, visit "
                  "scheduling, and a small marketplace for room essentials into one organised system. "
                  "Tenants can search and filter homes, open a detailed listing, save properties to a "
                  "watchlist, comment on listings, request contact details, propose a dated visit, and "
                  "chat with the owner in real time. Owners can publish and manage listings with multiple "
                  "images, respond to contact and visit requests, submit national identity documents for "
                  "verification, and trade room-related items. Administrators moderate reported content, "
                  "review verification documents, issue warnings, and suspend accounts when necessary.")
    add_body(doc, "The delivered system is a React 19 single-page application served from Netlify, an "
                  "Express 4 REST API with Socket.IO hosted on Render, and MongoDB Atlas for persistence. "
                  "Identity is handled by Firebase Authentication for email/password accounts and Google "
                  "OAuth for federated sign-in, while the API issues its own short-lived JSON Web Token "
                  "for authorisation. The repository contains 66 HTTP endpoints, seven Mongoose models, "
                  "and a test suite of 257 automated tests: 203 frontend tests and 54 backend tests. "
                  "Measured coverage is 91.5% of frontend statements and 79.1% of backend lines. The "
                  "project was planned and delivered in seven sprints between 8 October and 4 December "
                  "2026, with 91.6 planned task hours and 65 recorded hours across the five sprints that "
                  "have complete time entries.")
    add_body(doc, "The report documents the requirements, architecture, implementation, scheduling, "
                  "estimation, testing, and deployment of the platform. It also records the features that "
                  "were deliberately left out of the final release, including verified-renter reviews, "
                  "premium plans, administrator pre-approval of every listing, and an online payment "
                  "gateway, and explains why those features remain future work.")

    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(12)
    r = p.add_run("Keywords: ")
    set_run_font(r, size=11.5, bold=True)
    r = p.add_run("rental accommodation, online marketplace, React, Express, MongoDB, Firebase "
                  "Authentication, Socket.IO, sprint planning, function points, software testing.")
    set_run_font(r, size=11.5, italic=True)


# --------------------------------------------------------------------------- acknowledgement
def acknowledgement(doc):
    page_break(doc)
    front_heading(doc, "Acknowledgement", size=17, space_after=14)

    add_body(doc, "We are grateful to our supervisor, Dr Mohammad Mahdi Hassan, for his guidance throughout "
                  "the project. His comments on scope, architecture, and the quality of the written report "
                  "helped us turn a broad idea into a deliverable product. We also thank the faculty and "
                  "staff of the Department of Computer Science and Engineering at East West University for "
                  "creating an environment in which we could learn, experiment, and ask questions.")
    add_body(doc, "Our client, Sayonto Bashak, patiently explained the problems he has seen in the rental "
                  "market and reviewed early versions of the interface. Several requirements, including "
                  "dated visit requests and owner identity verification, came directly from those "
                  "conversations. We appreciate his trust and his willingness to test the platform while it "
                  "was still changing.")
    add_body(doc, "We thank our classmates and friends who created test accounts, reported broken flows, and "
                  "gave honest feedback on the interface. Their comments shaped the final navigation, the "
                  "wording of the forms, and the empty states that users see when a list has no content.")
    add_body(doc, "Finally, we thank our families for their support during the long weeks of development, "
                  "testing, and report writing. This project would not have been completed without their "
                  "patience.")


# --------------------------------------------------------------------------- toc pages
def toc_pages(doc):
    page_break(doc)
    front_heading(doc, "Table of Contents", size=17, space_after=10)
    add_toc(doc)

    page_break(doc)
    front_heading(doc, "List of Figures", size=17, space_after=10)
    add_list_of(doc, "Figure")

    page_break(doc)
    front_heading(doc, "List of Tables", size=17, space_after=10)
    add_list_of(doc, "Table")

    page_break(doc)
    front_heading(doc, "List of Abbreviations", size=17, space_after=10)
    rows = [
        ("API", "Application Programming Interface"),
        ("CORS", "Cross-Origin Resource Sharing"),
        ("CRUD", "Create, Read, Update, Delete"),
        ("CSS", "Cascading Style Sheets"),
        ("ER", "Entity-Relationship"),
        ("FP", "Function Point"),
        ("HTTP", "Hypertext Transfer Protocol"),
        ("JWT", "JSON Web Token"),
        ("KLOC", "Thousand Lines of Code"),
        ("LOC", "Lines of Code"),
        ("NID", "National Identity Document"),
        ("REST", "Representational State Transfer"),
        ("SPA", "Single-Page Application"),
        ("UI / UX", "User Interface / User Experience"),
        ("UML", "Unified Modeling Language"),
        ("UFP", "Unadjusted Function Points"),
        ("WSS", "WebSocket Secure"),
        ("XSS", "Cross-Site Scripting"),
    ]
    add_table(doc, ["Abbreviation", "Meaning"], rows, widths=[1.4, 4.6],
              font_size=9.5, first_col_bold=True)


# --------------------------------------------------------------------------- chapter 1
def chapter1(doc):
    doc.add_heading("1. Introduction", level=1)

    doc.add_heading("1.1 Background", level=2)
    add_body(doc, "Bangladesh is an increasingly urban country. Every year, large numbers of students move "
                  "to university towns and young professionals move to Dhaka, Chattogram, and other cities "
                  "for work. Most of them need a room, a sublet, a mess seat, or a small family flat within "
                  "a limited budget and within a short window of time. The supply exists, but it is "
                  "scattered across informal channels. A typical search begins in a Facebook group, "
                  "continues through phone calls to people who may or may not be the owner, and ends with "
                  "several physical visits, some of which reveal that the room was rented days earlier.")
    add_body(doc, "The same informality hurts owners. A listing posted in a busy group is pushed down within "
                  "hours. The owner then answers the same questions repeatedly, shares the same photographs "
                  "on WhatsApp, and coordinates visits by phone. There is no shared record of who asked for "
                  "what, no way to mark a room as booked, and no easy way to show that the person listing "
                  "the property is who they claim to be. The result is wasted time on both sides and a "
                  "market that runs on personal networks rather than verifiable information.")
    add_body(doc, "BashaBondhu was conceived as a small, focused response to this problem. Instead of trying "
                  "to replace the social habits that people already rely on, it gives those habits a "
                  "structured home: a searchable listing catalogue, a direct communication channel, a "
                  "recorded visit request, and a light-weight marketplace for the furniture and appliances "
                  "that tenants buy and sell when they move.")

    doc.add_heading("1.2 Problem Statement", level=2)
    add_body(doc, "The project addresses five related problems observed during requirement elicitation:")
    add_bullets(doc, [
        "**Fragmented discovery.** Rental information is spread across social-media posts, notice "
        "boards, brokers, and word of mouth, with no common structure for location, rent, room count, or "
        "availability.",
        "**Stale availability.** Listings are rarely updated after a room is rented, so tenants spend time "
        "on properties that are no longer available.",
        "**Weak trust signals.** A tenant cannot easily tell whether the person behind a listing is the "
        "owner, an agent, or an unrelated third party, and there is no consistent record of reports or "
        "moderation decisions.",
        "**Unstructured scheduling.** Contact and visit requests happen through phone calls and chat "
        "messages, without a shared record of the proposed date, the owner's response, or the outcome.",
        "**No lifecycle support.** When a tenant moves in or out, the small items that make a room usable "
        "are bought and sold in separate groups, disconnected from the accommodation listing.",
    ])

    doc.add_heading("1.3 Motivation", level=2)
    add_body(doc, "The motivation for the project came from the team's own experience and from the client's "
                  "description of the market. A platform that merely lists rooms would repeat the weaknesses "
                  "of existing classified sites. The team therefore focused on the parts of the journey that "
                  "are usually missing: a clear property page, a way to save and compare homes, a recorded "
                  "request for a visit, a real-time conversation with the owner, and an administrative "
                  "layer that can act on reports and verify identity documents.")
    add_body(doc, "The project also had an educational motivation. It offered an opportunity to apply "
                  "requirements engineering, architectural design, sprint planning, function-point "
                  "estimation, automated testing, and deployment in a single product rather than in "
                  "isolated exercises. Every chapter of this report therefore connects a software-engineering "
                  "technique to a concrete decision in the delivered system.")

    doc.add_heading("1.4 Objectives", level=2)
    add_body(doc, "The project pursued the following objectives:")
    add_bullets(doc, [
        "Build a responsive web platform on which tenants can discover, filter, inspect, save, and discuss "
        "rental accommodation without leaving the application.",
        "Give owners a reliable way to publish listings with multiple images, manage availability, and "
        "respond to contact and visit requests from a single dashboard.",
        "Provide authenticated, real-time communication between tenants and owners, with persisted "
        "messages and unread counts.",
        "Add a marketplace for room essentials in which sellers can publish items and buyers can make "
        "offers and place orders that are completed offline.",
        "Provide administrators with moderation tools for reports, listings, users, warnings, suspensions, "
        "and owner identity verification.",
        "Deliver the product through a reproducible deployment pipeline and verify it with automated tests, "
        "measured coverage, and manual system, security, and usability checks.",
        "Plan and document the work using sprint planning, effort tracking, function-point estimation, and "
        "a written test strategy.",
    ])

    doc.add_heading("1.5 Scope and Delimitations", level=2)
    add_body(doc, "The final release covers the tenant, owner, and administrator journeys listed above. It "
                  "supports Google sign-in and Firebase email/password accounts, role-based access, property "
                  "creation and editing, multi-image upload, search and filtering, watchlists, comments and "
                  "replies, contact requests, dated visit requests, notifications, real-time chat, "
                  "marketplace offers and orders, reporting, owner verification, and account moderation.")
    add_body(doc, "Several items from the original project potential were deliberately excluded from the "
                  "final release. Verified-renter ratings and reviews were not implemented because they "
                  "require a reliable proof of tenancy that the platform does not yet collect. Premium plans "
                  "and an online payment gateway were excluded because they introduce financial and legal "
                  "obligations that are outside the scope of a course project. Administrator pre-approval of "
                  "every listing was replaced by post-publication reporting and moderation, which keeps the "
                  "publishing flow fast while still allowing corrective action. These exclusions are treated "
                  "as future work in Chapter 10 rather than as hidden gaps.")

    doc.add_heading("1.6 Stakeholders", level=2)
    add_table(doc, ["Stakeholder", "Interest in the system", "Interaction with the product"], [
        ("Tenant", "Find an affordable, available home and communicate with the owner.",
         "Searches, filters, saves, comments, requests contact, requests visits, chats."),
        ("Owner", "Reach genuine tenants and manage listings and visits.",
         "Publishes and edits listings, answers requests, chats, submits verification, sells items."),
        ("Administrator", "Keep the platform reliable and safe.",
         "Reviews reports, moderates posts, verifies owners, warns or suspends users."),
        ("Client", "See a usable product that reflects the rental market he described.",
         "Reviews requirements, tests flows, gives feedback on the interface."),
        ("Supervisor", "Ensure academic quality and original work.",
         "Reviews scope, architecture, report, and test evidence."),
        ("Developer team", "Deliver a maintainable product within the course timeline.",
         "Plans sprints, implements, tests, deploys, and documents."),
    ], widths=[1.3, 2.4, 2.6], caption="Stakeholders and their interests", font_size=8.8)

    doc.add_heading("1.7 Report Organisation", level=2)
    add_body(doc, "Chapter 2 reviews the rental-search context and the platforms that currently serve it. "
                  "Chapter 3 presents the requirements, actors, use cases, and feasibility analysis. Chapter "
                  "4 explains the architecture, data model, and interaction design. Chapter 5 describes the "
                  "implementation of each module and the deployment pipeline. Chapter 6 documents sprint "
                  "planning and schedule control, and Chapter 7 presents the function-point, KLOC, effort, "
                  "duration, staffing, and cost estimates. Chapter 8 reports the testing strategy and "
                  "results. Chapter 9 discusses the delivered result, the challenges faced, and the lessons "
                  "learned. Chapter 10 concludes the report and sets out future work. The appendices contain "
                  "the API catalogue, the sprint task log, and the final project links.")


    doc.add_heading("1.8 Summary", level=2)
    add_body(doc, "This chapter has set out the context, the problem, the objectives, and the boundary of "
                  "the project. The central claim is that the rental market does not suffer from a lack of "
                  "listings; it suffers from a lack of coordination between discovery, trust, communication, "
                  "and scheduling. BashaBondhu addresses that gap with a role-aware web application that "
                  "combines a structured catalogue, a saved shortlist, a recorded visit request, real-time "
                  "chat, owner verification, and a small marketplace for room essentials.")
    add_body(doc, "The remaining chapters turn this claim into evidence. Chapter 2 positions the product "
                  "against existing channels, Chapter 3 defines the requirements, and Chapters 4 and 5 "
                  "explain how the design and implementation satisfy them. Chapters 6 to 8 then examine how "
                  "the work was planned, estimated, and tested, and Chapters 9 and 10 assess the result and "
                  "define the next steps.")


# --------------------------------------------------------------------------- chapter 2
def chapter2(doc):
    doc.add_heading("2. Literature Review and Related Platforms", level=1)

    doc.add_heading("2.1 The Rental Search Problem in Bangladesh", level=2)
    add_body(doc, "Research on urban housing in Bangladesh consistently notes that the rental market is "
                  "large, fast-moving, and only partially formalised. A significant share of transactions "
                  "takes place through personal networks, brokers, and social-media groups rather than "
                  "through registered agencies. This is not simply a technology gap. It reflects the way "
                  "trust works in the market: a landlord may prefer a tenant introduced by a known person, "
                  "and a tenant may prefer a room that a friend has already seen. A digital platform "
                  "therefore has to support, rather than erase, the social signals that people use.")
    add_body(doc, "The information problems are familiar from the electronic-marketplace literature. "
                  "Buyers and sellers in a two-sided market have different information about the quality of "
                  "a listing. Without credible signals, the market can suffer from adverse selection: good "
                  "owners and good tenants are harder to distinguish from bad ones, and users become "
                  "cautious or leave. Reputation systems, identity verification, and moderation are the "
                  "standard responses. BashaBondhu implements the last two directly and leaves verified-renter "
                  "reviews as a planned extension.")

    doc.add_heading("2.2 Existing Platforms and Practices", level=2)
    add_body(doc, "Five channels dominate the current experience. Each has strengths that the design of "
                  "BashaBondhu tries to preserve, and each has limitations that the project tries to address.")

    add_table(doc, ["Channel", "What it does well", "Where it falls short"], [
        ("Facebook groups", "Very large reach, fast posting, familiar to users, comments and Messenger "
         "provide immediate contact.", "Posts disappear quickly, search is weak, availability is rarely "
         "updated, and there is no structured visit record or role model."),
        ("General classified sites", "Broad audience and a familiar listing format with categories and "
         "images.", "Rental is one category among many; listings are often stale, and there is little "
         "support for visit scheduling or owner verification."),
        ("Property portals", "Professional presentation, map-oriented search, and broker networks.",
         "Often focused on sale or higher-value rent, less useful for low-budget rooms, sublets, and mess "
         "seats; broker involvement can add cost."),
        ("University notice boards", "Trusted within a campus and useful for students.",
         "Local, short-lived, and inaccessible outside the campus; no search, messaging, or moderation."),
        ("Word of mouth", "Strong trust and fast for the people involved.",
         "Does not scale, excludes newcomers, and leaves no record for either side."),
    ], widths=[1.55, 2.3, 2.5], caption="Comparison of existing rental-search channels", font_size=8.8)

    add_body(doc, "The comparison suggests that the missing element is not another place to post an "
                  "advertisement. It is a workflow that connects discovery to a conversation and a visit, "
                  "and that gives the platform a way to act when something goes wrong. BashaBondhu is "
                  "therefore designed around three linked objects: the listing, the request, and the "
                  "conversation.")

    doc.add_heading("2.3 Trust, Verification, and Moderation", level=2)
    add_body(doc, "The trust literature distinguishes between identity-based trust, which comes from "
                  "knowing who the other party is, and experience-based trust, which comes from a history of "
                  "reliable behaviour. BashaBondhu supports identity-based trust through Firebase-verified "
                  "email accounts, Google sign-in, and an owner verification workflow in which the owner "
                  "submits a national identity document and an administrator reviews it. It supports "
                  "experience-based trust through listing reports, administrator warnings, and account "
                  "suspension.")
    add_body(doc, "The design deliberately separates verification from publication. An owner can publish a "
                  "listing before verification, but the public listing carries a verified badge only after "
                  "an administrator has approved the submitted document. This avoids blocking new owners "
                  "while still giving tenants a visible signal. The same principle appears in the report "
                  "flow: any signed-in user can report a listing, but only an administrator can review the "
                  "report and change its status.")

    doc.add_heading("2.4 Real-Time Communication and Scheduling", level=2)
    add_body(doc, "Studies of online marketplaces repeatedly find that response time is a major determinant "
                  "of conversion. A tenant who has to wait a day for an answer may already have visited "
                  "another property. Socket.IO is a practical choice for a small team because it provides "
                  "WebSocket transport with an HTTP long-polling fallback, rooms, and reconnection handling "
                  "without requiring a separate message broker. BashaBondhu uses it for chat messages and "
                  "for visit-request notifications, while persisting every message in MongoDB so that a "
                  "conversation can be reconstructed after a reload.")
    add_body(doc, "Scheduling is similarly simple by design. Rather than integrating a calendar provider, "
                  "the tenant proposes a date and time, the request is stored as an embedded document on the "
                  "listing, and the owner approves or rejects it. The constraint is validated on the server: "
                  "the date must be in the future, the requester must be a tenant, and the owner must be the "
                  "owner of that listing. This is enough to create a shared record without the complexity of "
                  "external calendars.")

    doc.add_heading("2.5 Gap Analysis and Positioning", level=2)
    add_body(doc, "The review leads to a clear positioning statement. BashaBondhu is not a broker and does "
                  "not handle payments. It is a lightweight coordination layer for a market that already "
                  "exists. Its differentiators are the combination of structured listings, a recorded visit "
                  "workflow, real-time chat, owner verification, and an integrated marketplace for room "
                  "essentials. Each of these features exists somewhere in isolation; the contribution of the "
                  "project is to connect them in one role-aware application that a small team can build, "
                  "deploy, and maintain.")
    add_body(doc, "The gap analysis also shaped the exclusions. A ratings-and-reviews module without a "
                  "verified tenancy record would be easy to game and could damage trust rather than build "
                  "it. A payment gateway would require a merchant account, reconciliation, refunds, and "
                  "regulatory compliance. Both are valuable, but neither is necessary to demonstrate the "
                  "core workflow, and both would have consumed sprint capacity that was better spent on "
                  "security, testing, and the owner and administrator journeys.")

    doc.add_heading("2.6 Design Implications", level=2)
    add_body(doc, "Three design implications follow from the review. First, the listing must be structured "
                  "enough to support filtering and comparison, but flexible enough to describe the rooms, "
                  "sublets, and shared flats that dominate the low-budget segment. Second, trust must be "
                  "visible without slowing publication; a verified badge, a report action, and a moderation "
                  "queue are more practical than a gate that blocks every new owner. Third, communication "
                  "and scheduling must be part of the listing rather than a separate channel, because the "
                  "decision to visit is made while the tenant is looking at the property.")
    add_body(doc, "These implications shaped the module boundaries in Chapter 4. Accommodation, requests, "
                  "chat, and moderation are separate modules, but they share the same listing identifier and "
                  "the same role model. That shared identity is what allows a tenant to move from search to "
                  "watchlist to visit request to chat without re-entering information or losing the context "
                  "of the property.")

    doc.add_heading("2.7 Summary", level=2)
    add_body(doc, "Existing channels solve reach but not coordination. The literature explains why trust "
                  "and response time matter, and the comparison shows where a focused platform can add "
                  "value. Chapter 3 turns these observations into concrete functional and non-functional "
                  "requirements.")


# --------------------------------------------------------------------------- chapter 3
def chapter3(doc):
    doc.add_heading("3. Requirement Analysis", level=1)

    doc.add_heading("3.1 Requirement Elicitation", level=2)
    add_body(doc, "Requirements were elicited in four ways. First, the team held discussions with the client, "
                  "who described the difficulties he had observed as a tenant and as someone close to "
                  "property owners. Second, the team reviewed the project-potential document and the earlier "
                  "report to recover the original scope and the feedback that had already been collected. "
                  "Third, the team examined existing channels, as summarised in Chapter 2, and recorded the "
                  "tasks that users perform in each. Fourth, the team built low-fidelity screens and walked "
                  "the client through the tenant, owner, and administrator journeys, asking where the flow "
                  "felt unnatural.")
    add_body(doc, "The elicitation produced three insights that changed the design. Users wanted to see "
                  "availability and rent before opening a listing, so those fields became part of the "
                  "summary card. Owners wanted a single place to answer visit requests, which led to the "
                  "owner dashboard and the dated visit request. Tenants wanted to keep a shortlist while "
                  "they compared options, which led to the watchlist. Each insight was converted into a "
                  "requirement and traced to a screen and a test.")

    doc.add_heading("3.2 Functional Requirements", level=2)
    add_body(doc, "The functional requirements are grouped by actor. Priority uses the MoSCoW scale: M "
                  "means must have for the final release, S means should have, and C means could have if "
                  "time allowed. Every must-have requirement is implemented in the delivered system.")
    frs = [
        ("FR-01", "A visitor can register with an email and password or with a Google account.", "Tenant, owner", "M"),
        ("FR-02", "A registered user must verify the email before signing in with Firebase credentials.", "All", "M"),
        ("FR-03", "A user can reset a forgotten password through an emailed link.", "All", "M"),
        ("FR-04", "A user can sign in and receive an application token that identifies the account and role.", "All", "M"),
        ("FR-05", "A tenant can browse and search public listings by city, rent, type, bedrooms, and gender.", "Tenant", "M"),
        ("FR-06", "A tenant can open a listing and see images, rent, facilities, status, comments, and owner summary.", "Tenant", "M"),
        ("FR-07", "A tenant can add or remove a listing from a personal watchlist.", "Tenant", "M"),
        ("FR-08", "A signed-in user can comment on a listing and reply to an existing comment.", "All", "M"),
        ("FR-09", "A tenant can request the owner's contact details for a listing.", "Tenant", "M"),
        ("FR-10", "A tenant can propose a dated visit; the server rejects past dates and invalid roles.", "Tenant", "M"),
        ("FR-11", "An owner can approve or reject a contact or visit request.", "Owner", "M"),
        ("FR-12", "A tenant and an owner can exchange persisted real-time chat messages about a listing.", "Tenant, owner", "M"),
        ("FR-13", "A user receives in-app notifications for requests, decisions, and moderation actions.", "All", "M"),
        ("FR-14", "An owner can create and edit a listing with multiple images and a status.", "Owner", "M"),
        ("FR-15", "An owner can view and remove their own listings and see their availability state.", "Owner", "M"),
        ("FR-16", "An owner can submit a national identity document for verification.", "Owner", "S"),
        ("FR-17", "An owner can publish a room-essential item for sale with images and a price.", "Owner", "M"),
        ("FR-18", "A buyer can make an offer on an item and place an order; payment is completed offline.", "Tenant, owner", "M"),
        ("FR-19", "A seller can accept, reject, or complete an offer or order.", "Owner", "M"),
        ("FR-20", "A signed-in user can report a listing with a category and a written reason.", "All", "M"),
        ("FR-21", "An administrator can review reports and mark them reviewed or dismissed.", "Admin", "M"),
        ("FR-22", "An administrator can review owner verification documents and approve or reject them.", "Admin", "M"),
        ("FR-23", "An administrator can view users, issue warnings, and suspend or reactivate accounts.", "Admin", "S"),
        ("FR-24", "An administrator can remove a listing or marketplace post that violates the rules.", "Admin", "S"),
        ("FR-25", "An administrator can see a summary of users, listings, reports, and pending verifications.", "Admin", "S"),
    ]
    add_table(doc, ["ID", "Requirement", "Actor", "Priority"], frs,
              widths=[0.6, 4.2, 1.0, 0.6], caption="Functional requirements",
              font_size=8.4, center_cols=[0, 3])

    doc.add_heading("3.3 Non-Functional Requirements", level=2)
    add_body(doc, "The non-functional requirements define the quality attributes that the implementation had "
                  "to satisfy. Each is stated so that it can be checked, either by a test, a measurement, or "
                  "a manual review.")
    nfrs = [
        ("NFR-01", "Security", "Every protected endpoint must reject requests without a valid bearer token.", "Automated API tests"),
        ("NFR-02", "Security", "Passwords and identity documents must never be exposed in public API responses.", "Code review and tests"),
        ("NFR-03", "Security", "Uploaded images must be validated by file signature, not only by MIME type.", "Unit tests"),
        ("NFR-04", "Security", "The API must apply Helmet headers, CORS restrictions, and rate limits on auth routes.", "Configuration review"),
        ("NFR-05", "Usability", "A new tenant must be able to reach a listing and a visit request in no more than five interactions from the home page.", "Usability walkthrough"),
        ("NFR-06", "Usability", "Every form must show inline validation and a readable error message.", "Manual review"),
        ("NFR-07", "Performance", "A public listing request should return within two seconds on a normal broadband connection.", "Manual timing"),
        ("NFR-08", "Reliability", "Chat messages must survive a page reload and be retrievable in chronological order.", "Integration test"),
        ("NFR-09", "Compatibility", "The interface must remain usable at 360 px, 768 px, and 1440 px widths.", "Responsive review"),
        ("NFR-10", "Maintainability", "Frontend coverage must stay at or above 80% of branches and lines; backend lines at or above 70%.", "Coverage command"),
        ("NFR-11", "Deployability", "The production build must deploy from the repository without manual file changes.", "Netlify and Render deployment"),
        ("NFR-12", "Accessibility", "Forms must have labels, images must have alternative text, and interactive controls must be keyboard reachable.", "Manual review"),
    ]
    add_table(doc, ["ID", "Attribute", "Requirement", "Verification"], nfrs,
              widths=[0.6, 1.0, 3.5, 1.3], caption="Non-functional requirements",
              font_size=8.4, center_cols=[0])

    doc.add_heading("3.4 Actors and Use Cases", level=2)
    add_body(doc, "The system has three human actors and two external identity providers. A visitor can "
                  "browse public pages but must register before saving, commenting, requesting contact, or "
                  "chatting. A tenant is the default role for a new account that wants to rent. An owner is "
                  "a user who publishes accommodation or marketplace items. An administrator is a privileged "
                  "account created through the controlled registration path and identified by the role "
                  "stored in the database. Google and Firebase are supporting actors: they prove identity, "
                  "but they do not decide what the user may do inside BashaBondhu.")
    add_figure(doc, os.path.join(FIG, "fig_usecase.png"),
               "Use-case model showing the primary use cases of the tenant, owner, and administrator.", width=6.2)
    add_body(doc, "The use-case model groups the use cases by the actor who initiates them. The shared "
                  "sign-in and comment/report use cases appear in the bottom row because they are available "
                  "to every signed-in actor, not only to the identity providers. The diagram also shows the "
                  "boundary of the platform: authentication happens outside the boundary, while role and "
                  "ownership checks happen inside it.")

    doc.add_heading("3.5 User Stories and Acceptance Criteria", level=2)
    add_body(doc, "User stories were used to keep the requirements close to the language of the users. The "
                  "following stories were the basis of sprint planning; each has acceptance criteria that "
                  "were turned into automated or manual tests.")
    stories = [
        ("US-01", "As a tenant, I want to filter homes by city and rent so that I only see options I can afford.",
         "Given a list of homes, when I choose a city and a maximum rent, then only matching homes remain and the count updates."),
        ("US-02", "As a tenant, I want to save a home so that I can compare it later.",
         "Given a signed-in tenant, when I press the watchlist button, then the listing appears in my watchlist after a reload."),
        ("US-03", "As a tenant, I want to request a visit on a specific date so that the owner knows when I am coming.",
         "Given a future date, when I submit the request, then it is stored as pending and the owner sees it in the dashboard."),
        ("US-04", "As a tenant, I want to chat with the owner so that I can ask questions without sharing my phone number.",
         "Given a conversation, when either side sends a message, then it appears for both sides and is stored in MongoDB."),
        ("US-05", "As an owner, I want to publish a home with several pictures so that tenants can judge it.",
         "Given valid fields and images, when I submit, then the listing is public and the images are served from the API."),
        ("US-06", "As an owner, I want to approve or reject a visit so that I control my schedule.",
         "Given a pending request, when I approve it, then the tenant sees the new status and a notification."),
        ("US-07", "As an owner, I want to verify my identity so that tenants trust my listings.",
         "Given a submitted NID, when an admin approves it, then my public listings show the verified badge."),
        ("US-08", "As a buyer, I want to make an offer on an item so that I can negotiate without leaving the site.",
         "Given an available item, when I submit an offer, then the seller sees it and can accept or reject it."),
        ("US-09", "As a user, I want to report a suspicious listing so that the platform can act.",
         "Given a listing, when I submit a report with a category, then it appears in the admin report queue."),
        ("US-10", "As an admin, I want to suspend a user so that repeat offenders cannot continue.",
         "Given an active user, when I suspend the account, then the user cannot sign in and the change is recorded."),
    ]
    add_table(doc, ["ID", "Story", "Acceptance criteria"], stories,
              widths=[0.6, 2.7, 3.0], caption="User stories and acceptance criteria",
              font_size=8.3, center_cols=[0])

    doc.add_heading("3.6 Feasibility Analysis", level=2)
    add_body(doc, "**Technical feasibility.** The team was already familiar with JavaScript, React, and "
                  "Node.js. The remaining technologies, Firebase Authentication and Socket.IO, have mature "
                  "documentation and generous free tiers. The architecture uses managed services for "
                  "hosting and identity, which removed the need to operate servers, mail infrastructure, or "
                  "a database cluster.")
    add_body(doc, "**Economic feasibility.** The direct cost of the project is low. Netlify, Render, MongoDB "
                  "Atlas, Firebase Authentication, and Google Identity all offer free tiers that are "
                  "sufficient for a course project. The main cost is developer time. Chapter 7 estimates the "
                  "labour cost using a junior-developer rate and shows that the project remains inexpensive "
                  "relative to a commercial build.")
    add_body(doc, "**Operational feasibility.** The product is a browser application, so users do not install "
                  "anything. Owners and tenants already use smartphones and social media; the interface "
                  "follows familiar patterns such as cards, filters, and a message inbox. Administrators use "
                  "a separate dashboard with a small number of high-value actions.")
    add_body(doc, "**Schedule feasibility.** The work was divided into seven one-week sprints, with the last "
                  "sprint reserved for hardening and delivery. The sprint plan in Chapter 6 shows that the "
                  "team completed the planned scope with time remaining in every sprint that recorded "
                  "actuals. The schedule was tight but feasible because the scope was prioritised and "
                  "because the team reused managed services instead of building infrastructure.")
    add_body(doc, "**Legal and ethical feasibility.** The platform stores personal data, including names, "
                  "email addresses, and national identity images. Access is restricted by role, document "
                  "images are served only to the owner and to administrators, and the public API never "
                  "returns identity numbers. The project does not process payments, so it does not need a "
                  "payment licence. Users are asked to report content rather than to confront each other, "
                  "and administrators can remove content and suspend accounts.")

    doc.add_heading("3.7 Requirement Traceability", level=2)
    add_body(doc, "Traceability links each major requirement to the design element that satisfies it and to "
                  "the test that verifies it. The table below shows a representative subset; the complete "
                  "mapping is maintained in the test files and the sprint sheet.")
    trace = [
        ("Authentication and roles", "FR-01 to FR-05", "Authentication module, JWT middleware", "googleAuth, firebaseAuth, App tests"),
        ("Listing discovery", "FR-05 to FR-08", "Home, property list, property details", "Home, PropertyDetails"),
        ("Watchlist", "FR-07", "Watchlist model field and API", "App, WatchlistButton"),
        ("Contact and visit", "FR-09 to FR-11", "Embedded request arrays and owner dashboard", "api.test, ContactRequests, VisitRequests"),
        ("Chat", "FR-12", "Conversation and ChatMessage models, Socket.IO", "chat.test, chatSocket.test, ChatInbox"),
        ("Owner listings", "FR-14, FR-15", "AddProperty, MyProperties, image pipeline", "api.test, imageValidation"),
        ("Verification", "FR-16, FR-22", "OwnerVerification model and admin screen", "api.test, OwnerVerifications"),
        ("Marketplace", "FR-17 to FR-19", "Marketplace models and pages", "marketplace.test, Marketplace tests"),
        ("Reporting and moderation", "FR-20 to FR-24", "PropertyReport model and admin screens", "api.test, AdminModeration"),
        ("Notifications", "FR-13", "Notification array and menu", "NotificationMenu, api.test"),
    ]
    add_table(doc, ["Feature", "Requirements", "Design element", "Verification"], trace,
              widths=[1.3, 1.1, 2.1, 1.8], caption="Requirement traceability matrix",
              font_size=8.2)
