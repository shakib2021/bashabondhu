"""Shared helpers for building the BashaBondhu final report DOCX."""
import re
from docx import Document
from docx.shared import Pt, Inches, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

DARK = RGBColor(0x14, 0x53, 0x2D)
GREEN = RGBColor(0x2F, 0x7D, 0x5C)
GOLD = RGBColor(0x8A, 0x6A, 0x1F)
GRAY = RGBColor(0x4B, 0x55, 0x63)
BLACK = RGBColor(0x1F, 0x29, 0x37)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)

DARK_HEX = "14532D"
GREEN_HEX = "2F7D5C"
LIGHT_HEX = "EEF4F0"
PALE_HEX = "F7FAF8"
GOLD_HEX = "B8912F"
BORDER_HEX = "C9D4CD"


def set_run_font(run, name="Times New Roman", size=None, bold=None, italic=None,
                 color=None):
    run.font.name = name
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        rfonts.set(qn(attr), name)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    if color is not None:
        run.font.color.rgb = color


def set_style_font(style, name="Times New Roman", size=None, bold=None,
                   italic=None, color=None):
    style.font.name = name
    rpr = style.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        rfonts.set(qn(attr), name)
    if size is not None:
        style.font.size = Pt(size)
    if bold is not None:
        style.font.bold = bold
    if italic is not None:
        style.font.italic = italic
    if color is not None:
        style.font.color.rgb = color


def shade_cell(cell, hex_fill):
    tcpr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_fill)
    tcpr.append(shd)


def set_cell_margins(cell, top=60, bottom=60, left=90, right=90):
    tcpr = cell._tc.get_or_add_tcPr()
    mar = OxmlElement("w:tcMar")
    for tag, value in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        node = OxmlElement(f"w:{tag}")
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")
        mar.append(node)
    tcpr.append(mar)


def set_table_borders(table, color=BORDER_HEX, size=4):
    tbl = table._tbl
    tblpr = tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), str(size))
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), color)
        borders.append(el)
    tblpr.append(borders)


def repeat_header(row):
    trpr = row._tr.get_or_add_trPr()
    el = OxmlElement("w:tblHeader")
    el.set(qn("w:val"), "true")
    trpr.append(el)


def keep_row_together(row):
    trpr = row._tr.get_or_add_trPr()
    el = OxmlElement("w:cantSplit")
    el.set(qn("w:val"), "true")
    trpr.append(el)


def add_page_number_footer(section):
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("Page ")
    set_run_font(r, size=9, color=GRAY)
    _insert_field(p, " PAGE ", "1", size=9, color=GRAY)
    r2 = p.add_run(" of ")
    set_run_font(r2, size=9, color=GRAY)
    _insert_field(p, " NUMPAGES ", "1", size=9, color=GRAY)


def add_header_text(section, text):
    header = section.header
    p = header.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = p.add_run(text)
    set_run_font(r, size=8.5, color=GRAY, italic=True)
    ppr = p._p.get_or_add_pPr()
    pbdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "4")
    bottom.set(qn("w:space"), "1")
    bottom.set(qn("w:color"), BORDER_HEX)
    pbdr.append(bottom)
    ppr.append(pbdr)


def _insert_field(paragraph, instr, placeholder, size=None, bold=None,
                  italic=None, color=None):
    def make(el=None, text=None):
        run = paragraph.add_run()
        if el is not None:
            run._r.append(el)
        if text is not None:
            t = OxmlElement("w:t")
            t.set(qn("xml:space"), "preserve")
            t.text = text
            run._r.append(t)
        set_run_font(run, size=size, bold=bold, italic=italic, color=color)
        return run

    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    make(begin)
    instr_el = OxmlElement("w:instrText")
    instr_el.set(qn("xml:space"), "preserve")
    instr_el.text = instr
    make(instr_el)
    sep = OxmlElement("w:fldChar")
    sep.set(qn("w:fldCharType"), "separate")
    make(sep)
    make(text=placeholder)
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    make(end)


def setup_document():
    doc = Document()

    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.4)
    section.bottom_margin = Cm(2.3)
    section.left_margin = Cm(3.0)
    section.right_margin = Cm(2.4)
    section.header_distance = Cm(1.1)
    section.footer_distance = Cm(1.0)
    section.different_first_page_header_footer = True

    styles = doc.styles

    normal = styles["Normal"]
    set_style_font(normal, size=11.5, color=BLACK)
    normal.paragraph_format.line_spacing = 1.5
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

    for name, size, color, before, after in (
        ("Heading 1", 18, DARK, 0, 14),
        ("Heading 2", 13.5, DARK, 14, 6),
        ("Heading 3", 12, GREEN, 10, 4),
    ):
        style = styles[name]
        set_style_font(style, size=size, bold=True, color=color, italic=False)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True
        style.paragraph_format.line_spacing = 1.15

    h1 = styles["Heading 1"]
    h1.paragraph_format.page_break_before = True

    caption = styles["Caption"]
    set_style_font(caption, size=9.5, italic=True, color=GRAY)
    caption.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    caption.paragraph_format.space_before = Pt(2)
    caption.paragraph_format.space_after = Pt(10)
    caption.paragraph_format.line_spacing = 1.0

    for name in ("List Bullet", "List Number"):
        st = styles[name]
        set_style_font(st, size=11.5, color=BLACK)
        st.paragraph_format.line_spacing = 1.4
        st.paragraph_format.space_after = Pt(3)

    add_header_text(section, "BashaBondhu  |  Final Project Report")
    add_page_number_footer(section)
    return doc


def _add_formatted_runs(p, text, size=11.5, bold=False, italic=False,
                        color=None):
    """Add text to a paragraph, honouring **bold** and `code` spans."""
    parts = re.split(r"(\*\*.*?\*\*|`[^`]*`)", text)
    for part in parts:
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            r = p.add_run(part[2:-2])
            set_run_font(r, size=size, bold=True, italic=italic, color=color)
        elif part.startswith("`") and part.endswith("`") and len(part) > 2:
            r = p.add_run(part[1:-1])
            set_run_font(r, name="Consolas", size=max(size - 0.8, 7),
                         bold=bold, italic=italic,
                         color=RGBColor(0x1F, 0x3A, 0x5F))
        else:
            r = p.add_run(part)
            set_run_font(r, size=size, bold=bold, italic=italic, color=color)


def add_body(doc, text, space_after=6, align=WD_ALIGN_PARAGRAPH.JUSTIFY,
             size=11.5, italic=False):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    _add_formatted_runs(p, text, size=size, italic=italic)
    return p


def add_bullets(doc, items, style="List Bullet"):
    for item in items:
        p = doc.add_paragraph(style=style)
        p.paragraph_format.space_after = Pt(3)
        _add_formatted_runs(p, item, size=11.5)


def add_caption(doc, label, text, space_before=2, space_after=10):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.0
    p.paragraph_format.keep_with_next = (label == "Table")

    r = p.add_run(f"{label} ")
    set_run_font(r, size=9.5, italic=True, color=GRAY)
    _insert_field(p, f" SEQ {label} \\* ARABIC ", "1", size=9.5, italic=True, color=GRAY)
    r2 = p.add_run(": " + text)
    set_run_font(r2, size=9.5, italic=True, color=GRAY)
    return p


def add_figure(doc, path, caption, width=6.15):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(path, width=Inches(width))
    add_caption(doc, "Figure", caption)


def add_table(doc, headers, rows, widths=None, caption=None, font_size=9,
              header_size=9, first_col_bold=False, center_cols=None,
              caption_space=8):
    if caption:
        add_caption(doc, "Table", caption, space_before=caption_space, space_after=4)

    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    table.allow_autofit = False
    set_table_borders(table)

    total_width = 6.1
    if widths is None:
        widths = [total_width / len(headers)] * len(headers)
    else:
        scale = total_width / sum(widths)
        widths = [w * scale for w in widths]

    hdr = table.rows[0]
    repeat_header(hdr)
    for i, text in enumerate(headers):
        cell = hdr.cells[i]
        cell.width = Inches(widths[i])
        shade_cell(cell, DARK_HEX)
        set_cell_margins(cell)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.0
        r = p.add_run(str(text))
        set_run_font(r, size=header_size, bold=True, color=WHITE)
        p.paragraph_format.keep_with_next = True

    for ridx, row in enumerate(rows):
        tr = table.add_row()
        keep_row_together(tr)
        for i, value in enumerate(row):
            cell = tr.cells[i]
            cell.width = Inches(widths[i])
            set_cell_margins(cell)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            if ridx % 2 == 1:
                shade_cell(cell, PALE_HEX)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.0
            if center_cols and i in center_cols:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            bold = first_col_bold and i == 0
            _add_formatted_runs(p, str(value), size=font_size, bold=bold)
        # Short tables are kept together; long tables are allowed to break
        # after a couple of body rows so that a page is not left mostly blank.
        keep_limit = len(rows) - 1 if len(rows) <= 14 else 1
        if ridx < keep_limit:
            for c in tr.cells:
                c.paragraphs[0].paragraph_format.keep_with_next = True

    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return table


def add_toc(doc):
    p = doc.add_paragraph()
    p.paragraph_format.line_spacing = 1.3
    _insert_field(
        p,
        ' TOC \\o "1-3" \\h \\z \\u ',
        "The table of contents is generated automatically. Open the document in Word and choose Update Field.",
        size=10.5,
    )


def add_list_of(doc, kind):
    p = doc.add_paragraph()
    p.paragraph_format.line_spacing = 1.3
    _insert_field(
        p,
        f' TOC \\h \\z \\c "{kind}" ',
        f"The list of {kind.lower()}s is generated automatically. Choose Update Field in Word.",
        size=10.5,
    )


def page_break(doc):
    p = doc.add_paragraph()
    p.add_run().add_break(WD_BREAK.PAGE)
    p.paragraph_format.space_after = Pt(0)


def front_heading(doc, text, size=16, color=DARK, space_before=0, space_after=12):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    set_run_font(r, size=size, bold=True, color=color)
    return p


def horizontal_rule(doc, color=GOLD_HEX, size=12, space=6):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(space)
    p.paragraph_format.space_after = Pt(space)
    ppr = p._p.get_or_add_pPr()
    pbdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(size))
    bottom.set(qn("w:space"), "1")
    bottom.set(qn("w:color"), color)
    pbdr.append(bottom)
    ppr.append(pbdr)
