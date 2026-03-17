import pdfplumber
from docx import Document as DocxDocument
from pptx import Presentation
import os
import re
import logging
from typing import Dict, Any

logger = logging.getLogger(__name__)


def clean_text(text: str) -> str:
    """Clean and preprocess extracted text"""
    if not text:
        return ""
    # Remove excessive whitespace
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = re.sub(r' {2,}', ' ', text)
    # Remove non-printable characters
    text = re.sub(r'[^\x20-\x7E\n\t\u0080-\uFFFF]', '', text)
    return text.strip()


def extract_pdf_text(file_path: str) -> Dict[str, Any]:
    """Extract text from PDF using pdfplumber"""
    try:
        full_text = []
        pages_data = []

        with pdfplumber.open(file_path) as pdf:
            total_pages = len(pdf.pages)
            for i, page in enumerate(pdf.pages):
                page_text = page.extract_text() or ""
                # Also extract tables
                tables = page.extract_tables()
                table_text = ""
                for table in tables:
                    for row in table:
                        if row:
                            row_text = " | ".join([str(cell or "") for cell in row])
                            table_text += row_text + "\n"

                combined = (page_text + "\n" + table_text).strip()
                if combined:
                    full_text.append(combined)
                    pages_data.append({
                        "page": i + 1,
                        "text": clean_text(combined[:500])  # Preview
                    })

        text = clean_text("\n\n".join(full_text))
        logger.info(f"✅ PDF extracted: {total_pages} pages, {len(text)} chars")
        return {
            "text": text,
            "page_count": total_pages,
            "pages": pages_data,
            "word_count": len(text.split())
        }
    except Exception as e:
        logger.error(f"PDF extraction error: {e}")
        raise Exception(f"Failed to extract PDF: {e}")


def extract_docx_text(file_path: str) -> Dict[str, Any]:
    """Extract text from DOCX using python-docx"""
    try:
        doc = DocxDocument(file_path)
        paragraphs = []
        tables_text = []

        for para in doc.paragraphs:
            if para.text.strip():
                # Preserve heading structure
                if para.style.name.startswith('Heading'):
                    paragraphs.append(f"\n## {para.text.strip()}\n")
                else:
                    paragraphs.append(para.text.strip())

        # Extract tables
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join([cell.text.strip() for cell in row.cells])
                if row_text.strip():
                    tables_text.append(row_text)

        all_text = "\n".join(paragraphs)
        if tables_text:
            all_text += "\n\nTables:\n" + "\n".join(tables_text)

        text = clean_text(all_text)
        logger.info(f"✅ DOCX extracted: {len(doc.paragraphs)} paragraphs, {len(text)} chars")
        return {
            "text": text,
            "paragraph_count": len(doc.paragraphs),
            "word_count": len(text.split())
        }
    except Exception as e:
        logger.error(f"DOCX extraction error: {e}")
        raise Exception(f"Failed to extract DOCX: {e}")


def extract_pptx_text(file_path: str) -> Dict[str, Any]:
    """Extract text from PPTX using python-pptx"""
    try:
        prs = Presentation(file_path)
        slides_data = []
        full_text = []

        for i, slide in enumerate(prs.slides):
            slide_text = []
            slide_title = ""

            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text.strip():
                    if shape.shape_type == 13:  # Title
                        slide_title = shape.text.strip()
                    slide_text.append(shape.text.strip())

            if slide_text:
                slide_content = "\n".join(slide_text)
                full_text.append(f"Slide {i+1}: {slide_content}")
                slides_data.append({
                    "slide": i + 1,
                    "title": slide_title,
                    "text": clean_text(slide_content[:300])
                })

        text = clean_text("\n\n".join(full_text))
        logger.info(f"✅ PPTX extracted: {len(prs.slides)} slides, {len(text)} chars")
        return {
            "text": text,
            "slide_count": len(prs.slides),
            "slides": slides_data,
            "word_count": len(text.split())
        }
    except Exception as e:
        logger.error(f"PPTX extraction error: {e}")
        raise Exception(f"Failed to extract PPTX: {e}")


def parse_document(file_path: str, file_extension: str) -> Dict[str, Any]:
    """Route to correct parser based on file type"""
    ext = file_extension.lower().strip(".")
    if ext == "pdf":
        return extract_pdf_text(file_path)
    elif ext in ["docx", "doc"]:
        return extract_docx_text(file_path)
    elif ext in ["pptx", "ppt"]:
        return extract_pptx_text(file_path)
    else:
        raise ValueError(f"Unsupported document type: {ext}")
