"""Generate planning, estimation, testing and behaviour figures for the report."""
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Circle, Polygon, Rectangle, Ellipse
import numpy as np

OUT = os.path.join(os.path.dirname(__file__), "figures")
os.makedirs(OUT, exist_ok=True)

DARK = "#14532d"
GREEN = "#2f7d5c"
MID = "#5b9d7d"
LIGHT = "#e8f3ec"
PALE = "#f4f8f5"
GOLD = "#b8912f"
GRAY = "#4b5563"
LGRAY = "#c9d4cd"
RED = "#a33a3a"
BLUE = "#2f5d7d"
WHITE = "#ffffff"

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 9.5,
    "axes.edgecolor": LGRAY,
    "axes.labelcolor": GRAY,
    "text.color": "#1f2937",
    "savefig.facecolor": WHITE,
    "axes.grid": True,
    "grid.color": "#e5ebe7",
    "grid.linewidth": 0.8,
})


def canvas(w, h):
    fig, ax = plt.subplots(figsize=(w, h))
    ax.set_xlim(0, w)
    ax.set_ylim(0, h)
    ax.axis("off")
    return fig, ax


def box(ax, x, y, w, h, text, fc=LIGHT, ec=GREEN, fs=9.2, weight="normal",
        color="#1f2937", rounding=0.08, lw=1.2):
    ax.add_patch(FancyBboxPatch((x, y), w, h,
                                boxstyle=f"round,pad=0.02,rounding_size={rounding}",
                                linewidth=lw, facecolor=fc, edgecolor=ec, zorder=2))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=fs,
            fontweight=weight, color=color, zorder=3, linespacing=1.4)


def arrow(ax, p1, p2, color=GREEN, lw=1.4, style="-|>", ls="-", rad=0.0):
    ax.add_patch(FancyArrowPatch(p1, p2, arrowstyle=style, mutation_scale=12,
                                 linewidth=lw, color=color, linestyle=ls,
                                 connectionstyle=f"arc3,rad={rad}", zorder=1))


def save(fig, name):
    path = os.path.join(OUT, name)
    fig.savefig(path, dpi=220, bbox_inches="tight", pad_inches=0.12)
    plt.close(fig)
    print("wrote", path)


# ------------------------------------------------------------------ 5. Gantt
def fig_gantt():
    fig, ax = plt.subplots(figsize=(8.8, 5.6))
    labels = [
        "S1  Setup, auth, database",
        "S2  Listings, comments, search",
        "S3  Email login, reports, watchlist",
        "S4  Admin, verification, patterns",
        "S5  Marketplace, profiles, tests",
        "S6  Chat, visits, test fixes",
        "S7  Hardening and delivery",
    ]
    starts = np.array([0, 1, 2, 3, 4, 5, 6])
    widths = np.array([1.3, 1.0, 1.0, 1.0, 1.0, 1.0, 1.9])
    colors = [GREEN] * 6 + [GOLD]
    for i, (s, w, c) in enumerate(zip(starts, widths, colors)):
        ax.barh(i, w, left=s, height=0.55, color=c, alpha=0.92, edgecolor="white")
    ax.set_yticks(range(len(labels)))
    ax.set_yticklabels(labels, fontsize=9.0, color="#1f2937")
    ax.invert_yaxis()
    ax.set_xlim(0, 8)
    ax.set_xticks([0, 1, 2, 3, 4, 5, 6, 7, 8])
    ax.set_xticklabels(["8 Oct", "15 Oct", "22 Oct", "29 Oct", "5 Nov",
                        "12 Nov", "19 Nov", "26 Nov", "4 Dec"], fontsize=8.6)
    ax.set_xlabel("2026 release timeline (week beginning)", fontsize=9.4)
    ax.grid(axis="x", color="#e5ebe7")
    ax.set_axisbelow(True)
    ax.set_title("Seven-Sprint Delivery Schedule", fontsize=13.5,
                 fontweight="bold", color=DARK, pad=14)
    ax.text(1.0, -0.24,
            "The final sprint is longer because it includes the delivery meeting and deployment checks.",
            transform=ax.transAxes, ha="right", fontsize=8.2, color=GRAY, style="italic")
    save(fig, "fig_gantt.png")


# ------------------------------------------------------------------ 6. planned vs actual
def fig_plan_actual():
    sprints = ["S1", "S2", "S3", "S4", "S5", "S6", "S7"]
    planned = [16.0, 13.3, 9.3, 17.4, 18.6, 17.0, 0.0]
    actual = [None, 11.4, 7.0, 15.3, 17.0, 14.3, None]
    x = np.arange(len(sprints))
    w = 0.36
    fig, ax = plt.subplots(figsize=(8.2, 4.8))
    ax.bar(x - w / 2, planned, w, label="Planned hours", color=MID, edgecolor=WHITE)
    act = [a if a is not None else 0 for a in actual]
    ax.bar(x + w / 2, act, w, label="Recorded hours", color=GOLD, edgecolor=WHITE)
    for i, a in enumerate(actual):
        if a is None:
            ax.text(x[i] + w / 2, 0.45, "n/r", ha="center", fontsize=8.4,
                    color=GRAY, style="italic")
    for xi, p in zip(x - w / 2, planned):
        if p:
            ax.text(xi, p + 0.4, f"{p:g}", ha="center", fontsize=8.4, color=GRAY)
    for xi, a in zip(x + w / 2, act):
        if a:
            ax.text(xi, a + 0.4, f"{a:g}", ha="center", fontsize=8.4, color="#7a5d12")
    ax.set_xticks(x)
    ax.set_xticklabels(sprints, fontsize=9.2)
    ax.set_ylabel("Hours", fontsize=9.4)
    ax.set_ylim(0, 22)
    ax.legend(frameon=False, loc="upper right", fontsize=9)
    ax.set_title("Planned and Recorded Effort by Sprint", fontsize=13.5,
                 fontweight="bold", color=DARK, pad=12)
    ax.text(0.01, -0.17,
            "n/r = not recorded. Sprint 1 and Sprint 7 carry no time-spent entries in the planning sheet.",
            transform=ax.transAxes, fontsize=8.2, color=GRAY, style="italic")
    ax.grid(axis="y")
    ax.set_axisbelow(True)
    save(fig, "fig_plan_actual.png")


# ------------------------------------------------------------------ 7. burndown
def fig_burndown():
    total = 13.3 + 9.3 + 17.4 + 18.6 + 17.0
    actual = [11.4, 7.0, 15.3, 17.0, 14.3]
    n = len(actual)
    ideal = [total * (n - i) / n for i in range(n + 1)]
    actual_rem = [total]
    run = total
    for a in actual:
        run -= a
        actual_rem.append(run)
    x = np.arange(n + 1)
    fig, ax = plt.subplots(figsize=(8.2, 4.8))
    ax.plot(x, ideal, color=GRAY, lw=2, ls="--", marker="o", ms=5, label="Ideal burn")
    ax.plot(x, actual_rem, color=GREEN, lw=2.4, marker="s", ms=6, label="Actual remaining")
    ax.fill_between(x, ideal, actual_rem, color=LIGHT, alpha=0.8)
    ax.set_xticks(x)
    ax.set_xticklabels(["Start S2", "End S2", "End S3", "End S4", "End S5", "End S6"],
                       fontsize=8.8)
    ax.set_ylabel("Planned hours remaining", fontsize=9.4)
    ax.set_ylim(0, 84)
    ax.legend(frameon=False, loc="upper right", fontsize=9)
    ax.set_title("Burndown for Sprints 2–6 (Recorded Effort)", fontsize=13.5,
                 fontweight="bold", color=DARK, pad=12)
    ax.text(0.01, -0.18,
            "Actual effort stayed below plan, so the team finished each sprint ahead of the ideal line.",
            transform=ax.transAxes, fontsize=8.2, color=GRAY, style="italic")
    ax.grid(axis="y")
    ax.set_axisbelow(True)
    save(fig, "fig_burndown.png")


# ------------------------------------------------------------------ 8. member workload
def fig_members():
    members = ["Saifur Rahman\n(Lead)", "Sujon Mollic", "Shawal Ahmed"]
    planned = [46.3, 18.7, 26.6]
    actual = [33.5, 12.7, 18.8]
    x = np.arange(len(members))
    w = 0.34
    fig, ax = plt.subplots(figsize=(7.8, 4.6))
    ax.bar(x - w / 2, planned, w, label="Planned (S1–S6)", color=MID, edgecolor=WHITE)
    ax.bar(x + w / 2, actual, w, label="Recorded (S2–S6)", color=GOLD, edgecolor=WHITE)
    for xi, v in zip(x - w / 2, planned):
        ax.text(xi, v + 0.6, f"{v:g} h", ha="center", fontsize=8.8, color=GRAY)
    for xi, v in zip(x + w / 2, actual):
        ax.text(xi, v + 0.6, f"{v:g} h", ha="center", fontsize=8.8, color="#7a5d12")
    ax.set_xticks(x)
    ax.set_xticklabels(members, fontsize=9.2)
    ax.set_ylabel("Hours", fontsize=9.4)
    ax.set_ylim(0, 55)
    ax.legend(frameon=False, loc="upper right", fontsize=9)
    ax.set_title("Workload Distribution Across the Team", fontsize=13.5,
                 fontweight="bold", color=DARK, pad=12)
    ax.grid(axis="y")
    ax.set_axisbelow(True)
    save(fig, "fig_members.png")


# ------------------------------------------------------------------ 9. coverage
def fig_coverage():
    labels = ["Statements", "Branches", "Functions", "Lines"]
    front = [91.50, 80.26, 89.55, 92.24]
    back = [None, 50.25, 89.20, 79.13]
    x = np.arange(len(labels))
    w = 0.34
    fig, ax = plt.subplots(figsize=(8.2, 4.9))
    ax.bar(x - w / 2, front, w, label="Frontend (203 tests)", color=MID, edgecolor=WHITE)
    ax.bar(x + w / 2, [b if b is not None else 0 for b in back], w,
           label="Backend (54 tests)", color=GOLD, edgecolor=WHITE)
    for xi, v in zip(x - w / 2, front):
        ax.text(xi, v + 1.6, f"{v:.1f}%", ha="center", fontsize=8.6, color=GRAY)
    for xi, v in zip(x + w / 2, back):
        if v is None:
            ax.text(xi, 1.8, "not\nreported", ha="center", fontsize=8.0,
                    color=GRAY, style="italic")
        else:
            ax.text(xi, v + 2.2, f"{v:.1f}%", ha="center", fontsize=8.6, color="#7a5d12")
    ax.axhline(80, color=RED, lw=1.2, ls="--")
    ax.text(4.02, 81.5, "80%\ntarget", fontsize=8.0, color=RED, ha="left", va="bottom")
    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=9.2)
    ax.set_ylim(0, 104)
    ax.set_xlim(-0.6, 4.55)
    ax.set_ylabel("Coverage (%)", fontsize=9.4)
    ax.legend(frameon=False, loc="upper center", bbox_to_anchor=(0.5, -0.15),
              ncol=2, fontsize=8.8)
    ax.set_title("Measured Test Coverage", fontsize=13.5,
                 fontweight="bold", color=DARK, pad=12)
    ax.grid(axis="y")
    ax.set_axisbelow(True)
    save(fig, "fig_coverage.png")


# ------------------------------------------------------------------ 10. sequence
def fig_sequence():
    fig, ax = canvas(8.6, 10.2)

    ax.text(4.3, 10.02, "Sequence for a Dated Property-Visit Request",
            ha="center", va="center", fontsize=13.5, fontweight="bold", color=DARK)
    ax.text(4.3, 9.76,
            "Authenticated tenant action, database write, real-time owner notification, and owner decision",
            ha="center", va="center", fontsize=8.2, color=GRAY)

    actors = [("Tenant", 0.85), ("React SPA", 2.55), ("Express API", 4.35),
              ("MongoDB", 6.15), ("Owner", 7.75)]
    top = 8.95
    for name, x in actors:
        box(ax, x - 0.72, top, 1.44, 0.5, name, fc=DARK, ec=DARK, color=WHITE,
            fs=9.2, weight="bold")
        ax.plot([x, x], [0.85, top], color=LGRAY, lw=1.2, ls=(0, (3, 3)), zorder=1)

    def msg(y, x1, x2, text, color=GREEN, dashed=False, fs=8.6):
        arrow(ax, (x1, y), (x2, y), color=color, lw=1.3,
              ls=(0, (4, 3)) if dashed else "-")
        ax.text((x1 + x2) / 2, y + 0.16, text, ha="center", va="center",
                fontsize=fs, color="#1f2937", zorder=5,
                bbox=dict(boxstyle="round,pad=0.14", fc=WHITE, ec="none", alpha=0.92))

    y = 8.2
    step = 0.58
    msg(y, 0.85, 2.55, "pick a date and submit")
    msg(y - step, 2.55, 4.35, "POST visit-request")
    ax.text(4.48, y - step - 0.30, "validate", ha="left", va="center",
            fontsize=7.6, color="#7a5d12", zorder=5,
            bbox=dict(boxstyle="round,pad=0.12", fc="#fbf6e8", ec=GOLD, lw=0.8))
    msg(y - 2 * step - 0.22, 4.35, 6.15, "load listing + owner")
    msg(y - 3 * step - 0.22, 6.15, 4.35, "documents", color=BLUE, dashed=True)
    msg(y - 4 * step - 0.22, 4.35, 6.15, "append request")
    msg(y - 5 * step - 0.22, 6.15, 4.35, "updated document", color=BLUE, dashed=True)
    msg(y - 6 * step - 0.22, 4.35, 7.75, "socket visit:new", color=GOLD)
    msg(y - 7 * step - 0.22, 4.35, 2.55, "201 Created")
    msg(y - 8 * step - 0.22, 2.55, 0.85, "pending shown")
    msg(y - 9 * step - 0.22, 7.75, 4.35, "PATCH  approve", color=GOLD)
    msg(y - 10 * step - 0.22, 4.35, 6.15, "update status")
    msg(y - 11 * step - 0.22, 4.35, 7.75, "socket update", color=GOLD)

    for x, y0, y1 in [(2.55, y - 8 * step - 0.55, y + 0.22),
                      (4.35, y - 11 * step - 0.55, y + 0.22),
                      (6.15, y - 5 * step - 0.55, y - 2 * step + 0.05)]:
        ax.add_patch(Rectangle((x - 0.05, y0), 0.10, y1 - y0,
                               facecolor=MID, alpha=0.55, zorder=0))

    ax.text(4.3, 0.35,
            "The API never trusts the client for role, ownership or date validity; every step is re-checked.",
            ha="center", va="center", fontsize=8.2, color=GRAY, style="italic")
    save(fig, "fig_sequence.png")


# ------------------------------------------------------------------ 11. activity
def fig_activity():
    fig, ax = canvas(7.8, 10.2)
    ax.set_ylim(-0.15, 10.2)

    ax.text(3.9, 10.02, "Activity Flow for Listing and Visiting a Property",
            ha="center", va="center", fontsize=13.0, fontweight="bold", color=DARK)
    ax.text(3.9, 9.76, "Owner publication path on the left; tenant discovery path on the right",
            ha="center", va="center", fontsize=8.2, color=GRAY)

    def step(x, y, w, text, fc=LIGHT, ec=GREEN, fs=8.8, h=0.64):
        box(ax, x - w / 2, y - h / 2, w, h, text, fc=fc, ec=ec, fs=fs)

    def diamond(x, y, w, h, text, fs=8.4):
        ax.add_patch(Polygon([[x, y + h / 2], [x + w / 2, y], [x, y - h / 2],
                              [x - w / 2, y]], closed=True,
                             facecolor="#fbf6e8", edgecolor=GOLD, lw=1.2, zorder=2))
        ax.text(x, y, text, ha="center", va="center", fontsize=fs,
                color="#5b4510", zorder=3)

    def flow(p1, p2, color=GREEN, label=None, lx=0, ly=0):
        arrow(ax, p1, p2, color=color)
        if label:
            ax.text((p1[0] + p2[0]) / 2 + lx, (p1[1] + p2[1]) / 2 + ly, label,
                    fontsize=8.0, color=color, ha="center", va="center",
                    bbox=dict(boxstyle="round,pad=0.12", fc=WHITE, ec="none", alpha=0.9))

    # start
    ax.add_patch(Circle((3.9, 9.35), 0.16, facecolor=DARK, edgecolor=DARK, zorder=3))
    arrow(ax, (3.9, 9.19), (3.9, 9.0), color=DARK)
    ax.plot([1.7, 6.1], [9.0, 9.0], color=DARK, lw=1.4)
    arrow(ax, (1.7, 9.0), (1.7, 8.85), color=DARK)
    arrow(ax, (6.1, 9.0), (6.1, 8.85), color=DARK)

    # owner lane
    step(1.7, 8.45, 3.0, "Owner opens 'Add property'")
    step(1.7, 7.55, 3.0, "Enter rent, location,\nrooms and images")
    diamond(1.7, 6.45, 2.7, 0.95, "Validation\npasses?")
    step(1.7, 5.35, 3.0, "POST /api/properties\n(signature check)")
    step(1.7, 4.35, 3.0, "Listing saved and\nshown publicly")
    diamond(1.7, 3.25, 2.7, 0.95, "Reported or\nsuspended?")
    step(1.7, 2.15, 3.0, "Admin reviews; owner\nwarned or post removed", fc=PALE)
    step(1.7, 1.05, 3.0, "Owner edits or marks\nbooked / rented", fc=PALE)

    flow((1.7, 8.13), (1.7, 7.87))
    flow((1.7, 7.23), (1.7, 6.92))
    flow((1.7, 5.97), (1.7, 5.67), label="yes", lx=0.22)
    flow((1.7, 5.03), (1.7, 4.67))
    flow((1.7, 4.03), (1.7, 3.72))
    flow((1.7, 2.77), (1.7, 2.47), label="no", lx=0.22)
    flow((1.7, 1.83), (1.7, 1.37))
    ax.plot([0.32, 0.18], [3.25, 3.25], color=RED, lw=1.2)
    arrow(ax, (0.18, 3.25), (0.18, 2.15), color=RED)
    arrow(ax, (0.18, 2.15), (0.18, 2.15), color=RED)
    ax.text(0.62, 3.40, "yes", fontsize=8.0, color=RED,
            bbox=dict(boxstyle="round,pad=0.10", fc=WHITE, ec="none", alpha=0.9))

    # tenant lane
    step(6.1, 8.45, 3.0, "Tenant searches and\nfilters city and rent")
    step(6.1, 7.55, 3.0, "Opens details, comments\nand owner card")
    diamond(6.1, 6.45, 2.7, 0.95, "Signed in and\ninterested?")
    step(6.1, 5.35, 3.0, "Request contact or pick\na visit date")
    step(6.1, 4.35, 3.0, "Request stored; owner\nnotified in real time")
    diamond(6.1, 3.25, 2.7, 0.95, "Owner approves\nthe visit?")
    step(6.1, 2.15, 3.0, "Chat opens; both sides\nconfirm the visit")
    step(6.1, 1.05, 3.0, "Tenant saves the home\nor keeps searching", fc=PALE)

    flow((6.1, 8.13), (6.1, 7.87))
    flow((6.1, 7.23), (6.1, 6.92))
    flow((6.1, 5.97), (6.1, 5.67), label="yes", lx=0.22)
    flow((6.1, 5.03), (6.1, 4.67))
    flow((6.1, 4.03), (6.1, 3.72))
    flow((6.1, 2.77), (6.1, 2.47), label="yes", lx=0.22)
    flow((6.1, 1.83), (6.1, 1.37))
    ax.plot([7.55, 7.72], [6.45, 6.45], color=RED, lw=1.2)
    arrow(ax, (7.72, 6.45), (7.72, 8.45), color=RED)
    arrow(ax, (7.72, 8.45), (7.55, 8.45), color=RED)

    flow((3.9, 1.05), (3.9, 0.78), color=DARK)
    ax.add_patch(Circle((3.9, 0.62), 0.15, facecolor=WHITE, edgecolor=DARK, lw=1.5, zorder=3))
    ax.add_patch(Circle((3.9, 0.62), 0.08, facecolor=DARK, edgecolor=DARK, zorder=4))

    ax.text(3.9, 0.15,
            "Both lanes share the same listing record, so an owner's status change is visible to tenants immediately.",
            ha="center", va="center", fontsize=8.0, color=GRAY, style="italic")
    save(fig, "fig_activity.png")


# ------------------------------------------------------------------ 12. effort estimation
def fig_estimation():
    fig, ax = plt.subplots(figsize=(6.4, 3.2))
    stages = ["Requirement\nanalysis", "Design", "Implementation", "Testing", "Deployment\n& docs"]
    hours = [9, 14, 38, 21, 9.6]
    colors = [MID, GREEN, DARK, GOLD, MID]
    bars = ax.barh(stages, hours, color=colors, edgecolor=WHITE, height=0.55)
    ax.invert_yaxis()
    for b, h in zip(bars, hours):
        ax.text(h + 0.7, b.get_y() + b.get_height() / 2, f"{h:g} h",
                va="center", fontsize=8.2, color=GRAY)
    ax.set_xlim(0, 44)
    ax.set_xlabel("Estimated effort (hours)", fontsize=8.6)
    ax.set_title("Effort Distribution from the 91.6-Hour Plan", fontsize=11.5,
                 fontweight="bold", color=DARK, pad=10)
    ax.text(0.01, -0.24,
            "Implementation dominates because seven sprints carried feature, integration and rework effort.",
            transform=ax.transAxes, fontsize=7.4, color=GRAY, style="italic")
    ax.tick_params(labelsize=8.2)
    ax.grid(axis="x")
    ax.set_axisbelow(True)
    save(fig, "fig_estimation.png")


if __name__ == "__main__":
    fig_gantt()
    fig_plan_actual()
    fig_burndown()
    fig_members()
    fig_coverage()
    fig_sequence()
    fig_activity()
    fig_estimation()
