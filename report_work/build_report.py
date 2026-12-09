"""Assemble the BashaBondhu final report DOCX."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from docx_helpers import setup_document
import content_a as A
import content_b as B
import content_c as C
import content_d as D


def main():
    doc = setup_document()

    # Front matter
    A.cover(doc)
    A.certificate(doc)
    A.declaration(doc)
    A.abstract(doc)
    A.acknowledgement(doc)
    A.toc_pages(doc)

    # Body
    A.chapter1(doc)
    A.chapter2(doc)
    A.chapter3(doc)
    B.chapter4(doc)
    B.chapter5(doc)
    C.chapter6(doc)
    C.chapter7(doc)
    D.chapter8(doc)
    D.chapter9(doc)
    D.chapter10(doc)
    D.references(doc)
    D.appendices(doc)

    out = os.path.join(HERE, "BashaBondhu_Final_Report.docx")
    doc.save(out)
    print("wrote", out)
    return out


if __name__ == "__main__":
    main()
