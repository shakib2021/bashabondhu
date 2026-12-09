"""Chapters 6 and 7: scheduling and estimation."""
import os

from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH

from docx_helpers import add_body, add_bullets, add_figure, add_table

HERE = os.path.dirname(os.path.abspath(__file__))
FIG = os.path.join(HERE, "figures")


def chapter6(doc):
    doc.add_heading("6. Scheduling", level=1)

    doc.add_heading("6.1 Planning Approach", level=2)
    add_body(doc, "The project used a lightweight Scrum process. Work was divided into seven sprints, each "
                  "roughly one week long, with the final sprint extended to cover hardening, documentation, "
                  "and the delivery meeting. The team held a short planning conversation at the start of each "
                  "sprint, agreed on three tasks per member, recorded an estimate and a deliverable in the "
                  "shared sprint workbook, and reviewed the result at the end. The lead maintained the "
                  "backlog, reviewed pull requests, and kept the deployment working.")
    add_body(doc, "The sprint length was chosen to match the academic calendar. A one-week cadence gave the "
                  "team a visible checkpoint every week and kept the scope small enough that a missed task "
                  "could be recovered in the next sprint. The cost of this choice was that some tasks, "
                  "especially chat and admin work, had to be split across sprints. The benefit was that the "
                  "team always had a working build to demonstrate.")
    add_body(doc, "Planning used three artefacts. The **sprint workbook** recorded tasks, owners, "
                  "deliverables, estimates, time spent, and time remaining. The **Git history** recorded the "
                  "actual integration of work, with 38 commits between 8 October and 4 December 2026. The "
                  "**running application** was the final arbiter: a task was not considered complete until "
                  "the flow worked in the deployed build, not only in a local branch.")

    doc.add_heading("6.2 Sprint Plan", level=2)
    add_body(doc, "The table below summarises the seven sprints. The planned hours are the sum of the "
                  "per-task estimates in the workbook. The recorded hours are the sums of the `Time Spent` "
                  "column where it was filled in. Sprint 1 and Sprint 7 contain no time-spent entries, so "
                  "their actual effort is reported as not recorded rather than estimated.")
    add_table(doc, ["Sprint", "Dates (2026)", "Goal and main deliverables", "Planned", "Recorded"], [
        ("S1", "8-16 Oct", "Project setup, database and user table, Google authentication, base pages, "
         "navigation, footer, component reorganisation.", "16.0", "n/r"),
        ("S2", "17-23 Oct", "Backend foundation, posts, comments and replies, notifications, contact requests, "
         "search and filter, home slider.", "13.3", "11.4"),
        ("S3", "24-30 Oct", "Email/password authentication, report system, watchlist.", "9.3", "7.0"),
        ("S4", "31 Oct-6 Nov", "Admin dashboard, owner verification, suspend/reactivate users, admin search, "
         "factory and strategy patterns.", "17.4", "15.3"),
        ("S5", "7-13 Nov", "Marketplace buy/sell flow, filters, profile redesign, home integration, automated "
         "testing added.", "18.6", "17.0"),
        ("S6", "14-20 Nov", "Additional admin features, dated visit requests, chat system, fixes for failing "
         "tests found during the test run.", "17.0", "14.3"),
        ("S7", "21 Nov-4 Dec", "Hardening, deployment checks, report writing, delivery meeting.", "0.0", "n/r"),
        ("Total", "", "", "91.6", "65.0*"),
    ], widths=[0.65, 1.1, 3.3, 0.75, 0.75],
              caption="Sprint plan, deliverables, and recorded effort",
              font_size=8.1, center_cols=[0, 3, 4])

    doc.add_heading("6.3 Gantt Chart", level=2)
    add_body(doc, "The Gantt chart places the sprints on the release calendar. Each bar begins at the week in "
                  "which the sprint started; the final bar is longer because Sprint 7 includes the delivery "
                  "meeting and the final deployment checks. The chart makes two schedule decisions visible: "
                  "the authentication and listing foundations were completed early, and the marketplace, "
                  "chat, and visit features were concentrated in the second half, when the team had a stable "
                  "base to build on.")
    add_figure(doc, os.path.join(FIG, "fig_gantt.png"),
               "Seven-sprint delivery schedule from 8 October to 4 December 2026.", width=6.2)

    doc.add_heading("6.4 Planned and Recorded Effort", level=2)
    add_body(doc, "The workbook planned 91.6 hours across the first six sprints. The five sprints with "
                  "recorded time (S2-S6) planned 75.6 hours and recorded 65.0 hours, a difference of 10.6 "
                  "hours or 14.0%. Every recorded sprint came in below its estimate. The pattern suggests "
                  "that the team consistently over-estimated task effort, especially for tasks that reused "
                  "an existing component or a pattern established in an earlier sprint.")
    add_figure(doc, os.path.join(FIG, "fig_plan_actual.png"),
               "Planned and recorded effort by sprint. S1 and S7 have no recorded time entries.", width=6.2)
    add_body(doc, "The under-run should not be read as spare capacity. The workbook records feature-task "
                  "hours, not the full working time of the team. Design discussions, debugging, code review, "
                  "learning Firebase and Socket.IO, writing tests, and preparing the report are not captured "
                  "in the `Time Spent` column. The estimation chapter therefore treats the workbook as a "
                  "bottom-up task estimate and uses a separate function-point model for the full engineering "
                  "effort.")

    doc.add_heading("6.5 Burndown", level=2)
    add_body(doc, "The burndown chart uses the five sprints with recorded effort. The ideal line burns the "
                  "75.6 planned hours evenly across S2-S6. The actual line stays above the ideal line for the "
                  "whole period, which means the team had more planned budget remaining than the linear "
                  "schedule assumed, and it never crosses zero before the last recorded sprint. The gap at "
                  "the end is the 10.6 hours of planned work that was not logged as spent, not unfinished "
                  "scope: the sprint reviews show that the planned deliverables were completed.")
    add_figure(doc, os.path.join(FIG, "fig_burndown.png"),
               "Burndown for sprints 2-6, the sprints with recorded actual effort.", width=5.7)

    doc.add_heading("6.6 Velocity and Workload", level=2)
    add_body(doc, "Average recorded velocity across S2-S6 was 13.0 hours per sprint. Velocity was lowest in "
                  "S3 (7.0 hours), when the team implemented email/password authentication and the report "
                  "flow, and highest in S5 (17.0 hours), when the marketplace and profile work were completed. "
                  "The variation is explained by task mix rather than by a change in team capacity: S3 "
                  "contained three small tasks, while S5 contained three larger integration tasks.")
    add_figure(doc, os.path.join(FIG, "fig_members.png"),
               "Planned and recorded workload by team member.", width=5.6)
    add_body(doc, "The lead carried the largest share of the planned work (46.3 of 91.6 hours, 50.5%), "
                  "followed by Shawal Ahmed (26.6 hours, 29.0%) and Sujon Mollic (18.7 hours, 20.4%). The "
                  "recorded shares are similar: 33.5, 18.8, and 12.7 hours. The concentration is intentional "
                  "for a small team: the lead owned the architecture-critical work, while the other members "
                  "owned feature slices that could be developed and tested independently. The risk of this "
                  "arrangement, a single point of failure on the lead, was mitigated by code review and by "
                  "keeping the deployment configuration in the repository.")

    doc.add_heading("6.7 Schedule Variance and Corrective Actions", level=2)
    add_body(doc, "The project finished on the planned delivery date even though the scope grew during the "
                  "project. The original plan described accommodation listings and contact requests; the "
                  "final product also includes real-time chat, dated visit requests, owner verification, and "
                  "a marketplace for room essentials. The team absorbed this growth in three ways.")
    add_bullets(doc, [
        "**Scope prioritisation.** The MoSCoW list was revisited at each sprint review. Must-have items "
        "were protected, and could-have items such as premium plans and verified-renter reviews were "
        "deferred rather than half-built.",
        "**Reuse of patterns.** Once the property module established the pattern for a model, a route, an "
        "API client, and a page, the marketplace and admin modules reused it. This reduced the cost of each "
        "additional feature.",
        "**Continuous testing.** Automated tests were added from Sprint 5 onward. The failing "
        "contact-request assertion found in Sprint 6 was fixed by making the asynchronous check wait for "
        "the confirmation text instead of assuming an immediate render. This prevented a late regression "
        "from becoming a delivery risk.",
        "**Non-destructive moderation.** Administrative actions change status rather than deleting data, "
        "which reduced the need for recovery work and made it safe to demonstrate the admin flow on the "
        "live site.",
    ])

    doc.add_heading("6.8 Risk Management", level=2)
    add_table(doc, ["Risk", "Likelihood / impact", "Mitigation", "Outcome"], [
        ("Scope creep from new feature requests", "High / High",
         "MoSCoW priorities, sprint review, explicit deferral list", "New features absorbed; lower-priority "
         "items deferred to future work"),
        ("Identity configuration drift between local and production", "Medium / High",
         "Environment examples, health check, post-deploy smoke test", "Caught by smoke test; no production "
         "outage recorded"),
        ("Unsafe or oversized image uploads", "Medium / High",
         "MIME allow-list, signature validation, per-file and total size limits", "Rejected at the API; "
         "covered by unit tests"),
        ("Real-time message loss", "Medium / High",
         "Persist every message; fetch history on reload; REST fallback", "Messages survive reload; "
         "no loss observed in tests"),
        ("Team availability during examinations", "High / Medium",
         "Weekly cadence, small sprint scope, task rebalancing", "S3 and S6 recorded lower effort but still "
         "met their goals"),
        ("Test flakiness from asynchronous UI", "Medium / Medium",
         "Testing Library `findBy*` queries, explicit timeouts, deterministic mocks", "One stale assertion "
         "fixed; suite now passes consistently"),
        ("Data loss or accidental deletion", "Low / High",
         "Atlas backups, status changes instead of deletes, role checks", "No data-loss incident"),
    ], widths=[1.45, 1.0, 2.2, 1.55], caption="Schedule and delivery risks", font_size=8.0)

    doc.add_heading("6.9 Summary", level=2)
    add_body(doc, "The schedule was ambitious but controllable. Seven short sprints gave the team a weekly "
                  "checkpoint, and the sprint workbook made planned and recorded effort visible. The project "
                  "absorbed a significant scope increase without missing the delivery date, because "
                  "must-have items were protected, reusable patterns reduced the cost of new modules, and "
                  "automated tests caught regressions before they reached the deployed site.")
    add_body(doc, "The main weakness of the schedule record is that S1 and S7 have no time entries, and the "
                  "remaining entries cover feature tasks rather than the full working time of the team. "
                  "Chapter 7 therefore treats the workbook as a bottom-up task estimate and complements it "
                  "with a function-point model.")


def chapter7(doc):
    doc.add_heading("7. Estimation", level=1)

    doc.add_heading("7.1 Estimation Approach", level=2)
    add_body(doc, "Three techniques were used together. **Function-point analysis** estimates size from the "
                  "transactions and data files that the system exposes, independently of the language. **KLOC "
                  "measurement** describes the delivered code and provides a productivity cross-check. **The "
                  "sprint plan** provides a bottom-up task estimate from the people who did the work. The "
                  "three views are deliberately reported side by side, because each answers a different "
                  "question and each has a different source of error.")
    add_body(doc, "The function-point count was performed after delivery, using the final requirements and "
                  "the API catalogue. This is a post-hoc count, but it follows the same rules that would be "
                  "used at the start of a project: every external input, output, inquiry, internal logical "
                  "file, and external interface file is identified and weighted. The count is therefore "
                  "useful both as a size measure and as a check on whether the delivered scope matches the "
                  "planned scope.")

    doc.add_heading("7.2 Function Point Analysis", level=2)
    add_body(doc, "The system has twelve external inputs: registration, sign-in, profile update, listing "
                  "create, listing edit, marketplace item create, comment, reply, contact request, visit "
                  "request, report, and admin moderation actions. It has nine external outputs: listing "
                  "summary, listing detail, marketplace summary, marketplace detail, chat messages, "
                  "notification list, admin summary, report queue, and verification decision. It has eight "
                  "external inquiries: search, watchlist, my listings, my items, my offers, my orders, owner "
                  "requests, and profile. There are seven internal logical files (User, Accommodation, "
                  "MarketplaceItem, Conversation, ChatMessage, OwnerVerification, PropertyReport) and two "
                  "external interface files (Firebase Authentication and Google Identity).")
    add_table(doc, ["Component", "Count", "Average complexity", "Weight", "Function points"], [
        ("External inputs (EI)", "12", "Low", "3", "36"),
        ("External outputs (EO)", "9", "Low", "4", "36"),
        ("External inquiries (EQ)", "8", "Low", "3", "24"),
        ("Internal logical files (ILF)", "7", "Low", "7", "49"),
        ("External interface files (EIF)", "2", "Low", "5", "10"),
        ("Unadjusted function points (UFP)", "", "", "", "155"),
    ], widths=[2.2, 0.7, 1.3, 0.7, 1.2], caption="Function-point count",
              font_size=8.6, center_cols=[1, 2, 3, 4])

    add_body(doc, "The low weights are justified by the simplicity of the individual transactions and the "
                  "small number of fields in each record. A listing form has more fields than a login form, "
                  "but it does not have the complex validation, derived fields, or multiple-file updates that "
                  "would justify an average or high weight. Using low weights throughout is a conservative "
                  "choice that avoids inflating the estimate.")

    gsc = [
        ("Data communications", "3"), ("Distributed data processing", "2"),
        ("Performance", "3"), ("Heavily used configuration", "2"),
        ("Transaction rate", "3"), ("Online data entry", "3"),
        ("End-user efficiency", "3"), ("Online update", "3"),
        ("Complex processing", "1"), ("Reusability", "2"),
        ("Installation ease", "2"), ("Operational ease", "2"),
        ("Multiple sites", "0"), ("Facilitate change", "2"),
    ]
    add_table(doc, ["General system characteristic", "Degree of influence (0-5)"], gsc,
              widths=[4.4, 1.6], caption="General system characteristics for the value-adjustment factor",
              font_size=8.4, center_cols=[1])
    add_body(doc, "The degrees of influence sum to 31. The value-adjustment factor is therefore "
                  "VAF = 0.65 + 0.01 × 31 = 0.96, and the adjusted function-point count is "
                  "AFP = 155 × 0.96 = 148.8, rounded to 149 function points.")

    doc.add_heading("7.3 KLOC Measurement", level=2)
    add_body(doc, "Lines of code were counted from the delivered repository, excluding blank lines and "
                  "comments. The frontend count includes `.js` and `.jsx` files under `src/`, including the "
                  "CSS import statements but not the CSS itself. The backend count includes `.js` files under "
                  "`backend/src/`. Test files are reported separately so that the production size is not "
                  "confused with the test suite.")
    add_table(doc, ["Measure", "Lines", "KLOC"], [
        ("Frontend production code (JavaScript and JSX)", "7,758", "7.758"),
        ("Backend production code (JavaScript)", "3,633", "3.633"),
        ("Production code excluding CSS", "11,391", "11.391"),
        ("CSS", "7,832", "7.832"),
        ("Production code including CSS", "19,223", "19.223"),
        ("Automated tests", "7,957", "7.957"),
        ("Total repository code including tests", "27,180", "27.180"),
    ], widths=[4.2, 1.2, 1.2], caption="Lines-of-code measurement",
              font_size=8.8, center_cols=[1, 2])
    add_body(doc, "The estimation uses 11.391 KLOC, the production code excluding CSS. CSS is excluded "
                  "because it is largely declarative and its size is driven by visual detail rather than by "
                  "functional complexity. Test code is excluded because it is a quality cost, not a product "
                  "feature, and because including it would make the productivity comparison misleading.")

    doc.add_heading("7.4 Effort and Productivity", level=2)
    add_body(doc, "The effort estimate uses a productivity assumption of 40 function points per "
                  "person-month. This is at the high end of the range reported for business applications, "
                  "and it is appropriate here because the project is a small, framework-based web "
                  "application with substantial reuse of libraries, managed identity, and managed hosting. "
                  "The resulting effort is 148.8 / 40 = 3.72 person-months.")
    add_body(doc, "Expressed in hours, using 160 productive hours per person-month, the estimate is "
                  "3.72 × 160 = 595 hours. The KLOC cross-check gives 11.391 / 3.72 = 3.06 KLOC per "
                  "person-month, which is within the 2-4 KLOC per person-month range often observed for "
                  "web applications built with high-level frameworks. The two estimates are therefore "
                  "consistent with each other, even though they use different inputs.")
    add_body(doc, "Basic COCOMO was not used for the budget. Its calibration targets monolithic systems "
                  "developed with a full lifecycle, and applying it unchanged to a React/Express application "
                  "would produce an effort estimate several times larger than the observed calendar effort. "
                  "The comparison is still useful as a warning: a model is only as good as its calibration, "
                  "and a small team using managed services can be far more productive than a generic model "
                  "assumes.")

    doc.add_heading("7.5 Duration and Staffing", level=2)
    add_body(doc, "Duration depends on how much of each person's week is available. If the three developers "
                  "worked full-time, 595 hours would take 595 / (3 × 160) = 1.24 months, or about 5.4 "
                  "weeks. In practice the team was enrolled in other courses, so the available allocation was "
                  "closer to 60%. At 60% allocation, the duration is 595 / (3 × 0.6 × 160) = 2.07 months, or "
                  "about 9 weeks. The actual schedule was 8 weeks, which is consistent with a slightly higher "
                  "allocation in the final weeks.")
    add_table(doc, ["Role", "Main responsibilities", "Planned share", "Estimated effort"], [
        ("Lead / full-stack", "Architecture, authentication, admin, integration, deployment, review",
         "50.5%", "1.88 person-months"),
        ("Frontend developer", "Public pages, owner and tenant dashboards, chat UI, carousel, responsive styling",
         "29.0%", "1.08 person-months"),
        ("Backend / integration developer", "Search, marketplace, reports, profiles, API tests",
         "20.4%", "0.76 person-months"),
        ("Total", "", "100%", "3.72 person-months"),
    ], widths=[1.3, 3.1, 0.9, 1.2], caption="Staffing plan and effort allocation",
              font_size=8.4, center_cols=[2, 3])
    add_body(doc, "The staffing plan is intentionally small. A fourth developer would have reduced the "
                  "calendar duration but would also have increased coordination cost, and the module "
                  "boundaries were not clean enough to parallelise further without a shared interface "
                  "contract. Brooks's observation that adding people to a late project makes it later is "
                  "relevant here: the team chose to protect the existing communication pattern rather than "
                  "to add capacity in the final sprints.")

    doc.add_heading("7.6 Cost Estimation", level=2)
    add_body(doc, "The cost estimate uses a junior full-stack developer rate of BDT 300 per hour, which is "
                  "a reasonable planning rate for the Bangladeshi market in 2026. The rate is an economic "
                  "cost, not the amount actually paid to the students. Hosting, database, identity, and "
                  "domain costs are estimated separately; the free tiers kept the cash cost close to zero.")
    add_table(doc, ["Cost item", "Basis", "Amount (BDT)"], [
        ("Development labour", "595 hours × BDT 300", "178,500"),
        ("Hosting and database", "Netlify, Render, Atlas free tiers; contingency for paid tier", "12,000"),
        ("Domain and TLS", "Domain registration and renewal", "4,000"),
        ("Tools and connectivity", "Design tools, test devices, internet", "8,000"),
        ("Subtotal", "", "202,500"),
        ("Contingency", "10% of subtotal", "20,250"),
        ("Total estimated cost", "", "222,750"),
        ("Approximate USD equivalent", "BDT 120 = USD 1", "USD 1,856"),
    ], widths=[2.2, 3.0, 1.4], caption="Cost estimate",
              font_size=8.6, center_cols=[2])
    add_body(doc, "The actual cash outlay was much lower because the team used free tiers and existing "
                  "devices. The estimate is nevertheless useful: it shows what the project would cost if the "
                  "same work were commissioned, and it makes the trade-off between feature scope and budget "
                  "explicit.")

    doc.add_heading("7.7 Estimation Versus Actual", level=2)
    add_body(doc, "The function-point estimate of 595 hours is larger than the calendar effort of "
                  "approximately 480 hours (3 people × 8 weeks × 20 hours). The difference is about 19%, "
                  "which is a reasonable error for a first estimate. The recorded task effort of 91.6 hours "
                  "is much smaller because the workbook captures only the feature tasks that were discussed "
                  "in sprint planning; it is not a full timesheet and should not be compared directly with "
                  "the function-point total.")
    add_table(doc, ["View", "Estimate", "Actual or observed", "Difference"], [
        ("Function points", "149 AFP", "Delivered scope matches the counted transactions", "Scope stable"),
        ("Effort", "595 hours", "About 480 calendar hours", "Estimate 24% higher"),
        ("Duration", "9 weeks at 60% allocation", "8 calendar weeks", "1 week shorter"),
        ("Recorded task effort", "91.6 planned hours", "65.0 recorded hours (S2-S6)", "14% under plan"),
        ("Cost", "BDT 222,750", "Free tiers; cash cost below BDT 5,000", "Economic vs cash cost"),
    ], widths=[1.4, 1.6, 2.1, 1.4], caption="Estimation results compared with delivery",
              font_size=8.3)

    doc.add_heading("7.8 Sources of Error", level=2)
    add_body(doc, "The estimate has four known sources of error. The function-point weights are judgement "
                  "calls, and a different analyst could reasonably choose average weights for the listing "
                  "and marketplace transactions, which would raise the count. The productivity assumption of "
                  "40 FP per person-month is optimistic for a team that was learning two of the technologies. "
                  "The KLOC count includes generated and boilerplate code in the frontend, which inflates the "
                  "size relative to hand-written logic. And the recorded task hours are incomplete, which "
                  "makes the bottom-up view look cheaper than the work really was.")
    add_body(doc, "These errors do not invalidate the estimate, but they explain why the report presents a "
                  "range rather than a single number. A planning range of 3.0-4.5 person-months and 500-700 "
                  "hours would cover the plausible outcomes while still being useful for a go/no-go decision.")

    add_figure(doc, os.path.join(FIG, "fig_estimation.png"),
               "Effort distribution derived from the 91.6-hour sprint plan.", width=5.2)
    add_body(doc, "The distribution above is a bottom-up view of the 91.6 planned task hours. Implementation "
                  "dominates, as expected, followed by testing and design. The distribution is useful for "
                  "staffing: it shows that the team needed long blocks of implementation time and could not "
                  "have delivered the product with meetings and reviews alone.")
