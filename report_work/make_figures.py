"""Generate the architecture, layer, use-case and ER figures.

The figures are deliberately drawn on a portrait canvas so that, when they are
scaled to the report's 6.1-inch text width, the labels remain close to 7 pt.
"""
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Circle, Polygon, Rectangle, Ellipse
from matplotlib.lines import Line2D

OUT = os.path.join(os.path.dirname(__file__), "figures")
os.makedirs(OUT, exist_ok=True)

DARK = "#14532d"
GREEN = "#2f7d5c"
MID = "#5b9d7d"
LIGHT = "#e8f3ec"
PALE = "#f4f8f5"
GOLD = "#b8912f"
GRAY = "#4b5563"
LGRAY = "#d7ded9"
RED = "#a33a3a"
BLUE = "#2f5d7d"
WHITE = "#ffffff"

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 10,
    "text.color": "#1f2937",
    "savefig.facecolor": WHITE,
})


def canvas(w, h):
    fig, ax = plt.subplots(figsize=(w, h))
    ax.set_xlim(0, w)
    ax.set_ylim(0, h)
    ax.axis("off")
    return fig, ax


def box(ax, x, y, w, h, text, fc=LIGHT, ec=GREEN, fs=10, weight="normal",
        color="#1f2937", rounding=0.08, lw=1.2):
    ax.add_patch(FancyBboxPatch((x, y), w, h,
                                boxstyle=f"round,pad=0.02,rounding_size={rounding}",
                                linewidth=lw, facecolor=fc, edgecolor=ec, zorder=2))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=fs,
            fontweight=weight, color=color, zorder=3, linespacing=1.4)


def arrow(ax, p1, p2, color=GREEN, lw=1.5, style="-|>", ls="-", rad=0.0):
    ax.add_patch(FancyArrowPatch(p1, p2, arrowstyle=style, mutation_scale=14,
                                 linewidth=lw, color=color, linestyle=ls,
                                 connectionstyle=f"arc3,rad={rad}", zorder=1))


def save(fig, name):
    path = os.path.join(OUT, name)
    fig.savefig(path, dpi=220, bbox_inches="tight", pad_inches=0.12)
    plt.close(fig)
    print("wrote", path)


# ---------------------------------------------------------------- 1. architecture
def fig_architecture():
    fig, ax = canvas(8.8, 9.4)

    ax.text(4.4, 9.24, "Final Deployment Architecture of BashaBondhu",
            ha="center", va="center", fontsize=14.5, fontweight="bold", color=DARK)
    ax.text(4.4, 8.96,
            "React SPA on Netlify, Express + Socket.IO on Render, MongoDB Atlas, Firebase and Google identity",
            ha="center", va="center", fontsize=8.6, color=GRAY)

    # clients
    clients = [
        (0.25, "Tenant browser", "search · save · request · chat"),
        (3.05, "Owner browser", "listings · visits · offers"),
        (5.85, "Admin browser", "reports · users · verification"),
    ]
    for x, name, sub in clients:
        box(ax, x, 7.95, 2.6, 0.82, f"{name}\n{sub}", fc=WHITE, ec=MID, fs=9.2)

    # netlify
    box(ax, 0.25, 6.95, 8.2, 0.8,
        "Netlify CDN  —  React 19 single-page application\n"
        "static HTML/CSS/JS bundle · SPA redirect · security headers",
        fc=DARK, ec=DARK, fs=9.6, color=WHITE, weight="bold")
    for x in (1.55, 4.35, 7.15):
        arrow(ax, (x, 7.95), (x, 7.75), color=GREEN)
    ax.text(4.95, 7.86, "static assets", ha="left", va="center", fontsize=8.2,
            color=GRAY, bbox=dict(boxstyle="round,pad=0.15", fc=WHITE, ec="none"))

    # render
    ax.add_patch(FancyBboxPatch((0.25, 4.0), 8.2, 2.62,
                                boxstyle="round,pad=0.02,rounding_size=0.08",
                                linewidth=1.6, facecolor=PALE, edgecolor=GREEN, zorder=1))
    ax.text(4.35, 6.35, "Render web service  —  Express 4 REST API + Socket.IO",
            ha="center", va="center", fontsize=10.4, fontweight="bold", color=DARK)
    inner = [
        (0.48, 5.15, "Middleware\nCORS · Helmet · rate limit\nJWT authentication"),
        (4.18, 5.15, "Routes & controllers\n66 HTTP endpoints\nauth · listings · market · admin"),
        (0.48, 4.18, "Domain models\nseven Mongoose schemas\nvalidation and serializers"),
        (4.18, 4.18, "Realtime & utilities\nSocket.IO private rooms\nimage signature checks"),
    ]
    for x, y, text in inner:
        box(ax, x, y, 3.7, 0.82, text, fc=WHITE, ec=LGRAY, fs=8.4)
    arrow(ax, (4.35, 6.95), (4.35, 6.62), color=GREEN, lw=1.8)
    ax.text(5.25, 6.78, "HTTPS  /api  +  WSS  /socket.io", ha="left", va="center",
            fontsize=8.4, color=GRAY, bbox=dict(boxstyle="round,pad=0.16", fc=WHITE, ec="none"))

    # data and identity
    box(ax, 0.25, 2.0, 3.95, 1.35,
        "MongoDB Atlas\nusers · accopost · marketplaceitems\nconversations · messages · verifications",
        fc="#eef4f0", ec=MID, fs=8.4)
    box(ax, 4.5, 2.0, 1.85, 1.35,
        "Firebase Auth\nemail/password\nverification · reset",
        fc="#fbf6e8", ec=GOLD, fs=8.4)
    box(ax, 6.55, 2.0, 1.9, 1.35,
        "Google Identity\nOAuth 2.0\naccess token",
        fc="#f2f5f8", ec=BLUE, fs=8.4)
    arrow(ax, (2.2, 4.0), (2.2, 3.35), color=MID, lw=1.8)
    ax.text(2.32, 3.68, "Mongoose / TLS", ha="left", va="center", fontsize=8.2, color=GRAY)
    arrow(ax, (5.42, 4.0), (5.42, 3.35), color=GOLD, lw=1.6)
    ax.text(5.54, 3.68, "Admin SDK", ha="left", va="center", fontsize=8.2, color=GRAY)
    arrow(ax, (7.5, 4.0), (7.5, 3.35), color=BLUE, lw=1.5, ls=(0, (4, 3)))
    ax.text(7.62, 3.68, "token check", ha="left", va="center", fontsize=8.2, color=GRAY)

    ax.text(4.35, 1.35,
            "Secrets stay server-side: MongoDB URI, JWT secret, Firebase service account and Google client ID.\n"
            "Only public Firebase web keys are inlined into the browser bundle at build time.",
            ha="center", va="center", fontsize=8.2, color=GRAY, style="italic", linespacing=1.5)
    save(fig, "fig_architecture.png")


# ---------------------------------------------------------------- 2. layers
def fig_layers():
    fig, ax = canvas(8.4, 6.6)

    ax.text(4.2, 6.45, "Layered View of the Delivered System",
            ha="center", va="center", fontsize=14, fontweight="bold", color=DARK)
    ax.text(4.2, 6.18, "Presentation, application, and domain/data responsibilities",
            ha="center", va="center", fontsize=8.8, color=GRAY)

    bands = [
        (4.75, "Presentation\nReact 19", [
            ("Pages & routes", "public, tenant,\nowner, admin"),
            ("Reusable components", "navbar, cards,\nforms, chat"),
            ("API clients & state", "fetch wrappers,\nauth storage"),
        ], "#eef4f0", GREEN),
        (3.05, "Application\nExpress 4", [
            ("HTTP routes", "66 endpoint\nhandlers"),
            ("Middleware", "JWT, CORS, Helmet,\nrate limit, uploads"),
            ("Realtime gateway", "socket handshake,\nprivate rooms"),
        ], "#fbf6e8", GOLD),
        (1.35, "Domain & data\nMongoDB", [
            ("Mongoose models", "seven schemas\nand indexes"),
            ("Business rules", "roles, ownership,\ndate validity"),
            ("Persistence", "Atlas documents\nand image buffers"),
        ], "#f2f5f8", BLUE),
    ]
    for y, heading, items, fc, ec in bands:
        box(ax, 0.2, y, 1.55, 1.25, heading, fc=ec, ec=ec, color=WHITE,
            fs=9.8, weight="bold")
        for i, (name, sub) in enumerate(items):
            x = 1.95 + i * 2.12
            box(ax, x, y, 1.98, 1.25, f"{name}\n{sub}", fc=fc, ec=ec, fs=8.8)

    for y in (4.75, 3.05):
        for x in (2.94, 5.06, 7.18):
            arrow(ax, (x, y), (x, y - 0.32), color=GRAY)

    ax.text(4.2, 0.65,
            "Dependency direction: presentation → application → domain/data.\n"
            "The browser never talks to MongoDB directly; every read and write passes through the API.",
            ha="center", va="center", fontsize=8.4, color=GRAY, style="italic", linespacing=1.5)
    save(fig, "fig_layers.png")


# ---------------------------------------------------------------- 3. use case
def fig_usecase():
    fig, ax = canvas(8.8, 10.8)

    ax.text(4.4, 10.64, "Use-Case Model of BashaBondhu",
            ha="center", va="center", fontsize=14.5, fontweight="bold", color=DARK)
    ax.text(4.4, 10.38,
            "Primary use cases grouped by actor; identity providers support the shared sign-in path",
            ha="center", va="center", fontsize=8.6, color=GRAY)

    ax.add_patch(Rectangle((2.65, 0.75), 5.75, 9.35, fill=False, edgecolor=GREEN,
                           linewidth=1.8, linestyle=(0, (6, 3)), zorder=1))
    ax.text(5.52, 9.93, "BashaBondhu platform", ha="center", va="center",
            fontsize=10, color=DARK, fontweight="bold")

    def actor(x, y, name, sub, dashed=False):
        ax.add_patch(Circle((x, y + 0.42), 0.15, fill=False, edgecolor=DARK, lw=1.5, zorder=3))
        ax.plot([x, x], [y + 0.27, y - 0.08], color=DARK, lw=1.5, zorder=3)
        ax.plot([x - 0.24, x + 0.24], [y + 0.12, y + 0.12], color=DARK, lw=1.5, zorder=3)
        ax.plot([x, x - 0.19], [y - 0.08, y - 0.38], color=DARK, lw=1.5, zorder=3)
        ax.plot([x, x + 0.19], [y - 0.08, y - 0.38], color=DARK, lw=1.5, zorder=3)
        ax.text(x, y - 0.58, name, ha="center", va="center", fontsize=9.2,
                fontweight="bold", color=DARK)
        ax.text(x, y - 0.78, sub, ha="center", va="center", fontsize=7.6, color=GRAY)

    def usecase(cx, cy, text):
        ax.add_patch(Ellipse((cx, cy), 1.78, 0.54, facecolor=LIGHT, edgecolor=MID,
                             lw=1.1, zorder=2))
        ax.text(cx, cy, text, ha="center", va="center", fontsize=8.6,
                color="#1f2937", zorder=3)

    def lane(yc, name, sub, first, second, dashed=False, two=False):
        actor(1.15, yc + 0.08, name, sub, dashed)
        xs = (3.62, 5.52, 7.42)
        for i, txt in enumerate(first[:3]):
            usecase(xs[i], yc + 0.30, txt)
            ax.plot([1.4, xs[i] - 0.89], [yc + 0.12, yc + 0.12], color=MID,
                    lw=1.0, ls=(0, (4, 3)) if dashed else "-", zorder=1)
            ax.plot([xs[i], xs[i]], [yc + 0.12, yc + 0.03], color=MID, lw=1.0, zorder=1)
        if two:
            return
        for i, txt in enumerate(second[:3]):
            usecase(xs[i], yc - 0.42, txt)
            ax.plot([1.4, xs[i] - 0.89], [yc + 0.02, yc - 0.42], color=MID,
                    lw=1.0, ls=(0, (4, 3)) if dashed else "-", zorder=1)

    lane(8.75, "Tenant", "student / renter",
         ["Search & filter", "View details", "Watchlist"],
         ["Request contact", "Request visit", "Chat with owner"])
    lane(6.45, "Owner", "property owner",
         ["Add/edit listing", "Manage status", "Review visits"],
         ["Submit NID", "Sell essentials", "Manage offers"])
    lane(4.15, "Administrator", "platform staff",
         ["Moderate posts", "Review reports", "Approve NID"],
         ["Warn / suspend", "Platform summary", "User details"])
    lane(1.95, "Google / Firebase", "identity provider",
         ["Register / sign in", "Comment & report"], [], dashed=True, two=True)

    ax.text(4.4, 0.42,
            "The platform enforces role and ownership on every request; identity providers only prove who the actor is.",
            ha="center", va="center", fontsize=8.4, color=GRAY, style="italic")
    save(fig, "fig_usecase.png")


# ---------------------------------------------------------------- 4. ER
def fig_er():
    fig, ax = canvas(8.8, 11.0)

    ax.text(4.4, 10.86, "Entity-Relationship Model of the Final Database",
            ha="center", va="center", fontsize=14, fontweight="bold", color=DARK)
    ax.text(4.4, 10.60,
            "Seven principal collections; comments, offers, orders and visit requests are embedded arrays",
            ha="center", va="center", fontsize=8.4, color=GRAY)

    def entity(x, y, w, rows, name, color=DARK):
        h = 0.5 + len(rows) * 0.285 + 0.14
        ax.add_patch(FancyBboxPatch((x, y + h - 0.5), w, 0.5,
                                    boxstyle="round,pad=0.01,rounding_size=0.05",
                                    facecolor=color, edgecolor=color, zorder=2))
        ax.text(x + w / 2, y + h - 0.25, name, ha="center", va="center",
                fontsize=9.6, fontweight="bold", color=WHITE, zorder=3)
        ax.add_patch(Rectangle((x, y), w, h - 0.5, facecolor=WHITE, edgecolor=color,
                               lw=1.2, zorder=1))
        for i, row in enumerate(rows):
            yy = y + h - 0.76 - i * 0.285
            ax.text(x + 0.1, yy, row, ha="left", va="center", fontsize=8.2,
                    color="#1f2937", zorder=3)
        return h

    entity(0.25, 7.55, 3.85, [
        "PK  _id : ObjectId",
        "     fullName : string",
        "     email : string (unique)",
        "     role : tenant | owner | admin",
        "     accountStatus : active | suspended",
        "     watchlist[] : ObjectId",
    ], "USER")
    entity(0.25, 4.75, 3.85, [
        "PK  _id : ObjectId",
        "FK  ownerId -> User (unique)",
        "     nidNumber : string",
        "     frontImage, backImage : Buffer",
        "     status : pending | approved | rejected",
    ], "OWNER VERIFICATION")
    entity(0.25, 2.15, 3.85, [
        "PK  _id : ObjectId",
        "FK  propertyId -> Accommodation",
        "FK  reporterId -> User",
        "     status : pending | reviewed | dismissed",
    ], "PROPERTY REPORT")

    entity(4.55, 7.55, 3.95, [
        "PK  _id : ObjectId",
        "     title, description, type",
        "     city, location, monthly_rent",
        "     status : Available | Booked | Rented",
        "     gender : men | women | any",
        "FK  ownerId -> User",
    ], "ACCOMMODATION")
    entity(4.55, 4.75, 3.95, [
        "PK  _id : ObjectId",
        "     title, price, condition",
        "     status : available | sold",
        "FK  sellerId -> User",
        "     images[], offers[], orders[]",
    ], "MARKETPLACE ITEM")
    entity(4.55, 2.55, 3.95, [
        "PK  _id : ObjectId",
        "     conversationKey : string (unique)",
        "     participants[2] { userId, unread }",
        "     lastMessage : string",
    ], "CONVERSATION")
    entity(4.55, 0.30, 3.95, [
        "PK  _id : ObjectId",
        "FK  conversationId -> Conversation",
        "FK  senderId -> User",
        "     text : string, createdAt : Date",
    ], "CHAT MESSAGE")

    def rel(p1, p2, text, tx, ty, rotated=0, color=MID):
        arrow(ax, p1, p2, color=color, lw=1.2, style="-")
        ax.text(tx, ty, text, ha="center", va="center", fontsize=7.6, color=GREEN,
                rotation=rotated, zorder=4,
                bbox=dict(boxstyle="round,pad=0.14", fc=WHITE, ec="none", alpha=0.95))

    rel((4.10, 8.95), (4.55, 8.95), "1 : N owns", 4.33, 9.16)
    rel((2.18, 7.55), (2.18, 6.86), "1 : 1", 2.48, 7.20)
    rel((6.52, 7.55), (6.52, 6.86), "1 : N", 6.82, 7.20)
    rel((6.52, 2.55), (6.52, 1.86), "1 : N", 6.82, 2.20)

    # accommodation -> property report, routed through the centre gutter
    ax.plot([4.55, 4.34], [8.25, 8.25], color=MID, lw=1.2, zorder=1)
    ax.plot([4.34, 4.34], [8.25, 3.0], color=MID, lw=1.2, zorder=1)
    arrow(ax, (4.34, 3.0), (4.10, 3.0), color=MID, lw=1.2)
    ax.text(4.34, 5.45, "1 : N reports", ha="center", va="center", fontsize=7.6,
            color=GREEN, rotation=90, zorder=4,
            bbox=dict(boxstyle="round,pad=0.12", fc=WHITE, ec="none", alpha=0.95))

    ax.text(4.4, 0.05,
            "FK columns state every cross-collection link; embedded arrays keep comments, offers and requests with their parent.",
            ha="center", va="center", fontsize=8.0, color=GRAY, style="italic")
    save(fig, "fig_er.png")


if __name__ == "__main__":
    fig_architecture()
    fig_layers()
    fig_usecase()
    fig_er()
