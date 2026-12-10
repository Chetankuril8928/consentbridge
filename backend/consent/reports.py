"""Server-side CSV and PDF compliance report generation."""
import csv
import io

from django.db.models import Count
from django.utils import timezone

from .models import Company, ConsentEvent, ConsentRecord


def generate_consent_csv(company: Company) -> bytes:
    """Generate a UTF-8 CSV export of consent records scoped strictly to one company."""
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        "Company",
        "Demo Data",
        "Principal Ref",
        "Principal Email",
        "Purpose Code",
        "Purpose Title",
        "Legal Basis",
        "Status",
        "Notice Version",
        "Source",
        "Updated At (UTC)",
    ])

    records = (
        ConsentRecord.objects.filter(company=company)
        .select_related("principal", "purpose", "notice_version")
        .order_by("-updated_at")
    )
    for rec in records:
        writer.writerow([
            company.name,
            "Yes" if company.is_demo else "No",
            rec.principal.external_ref,
            rec.principal.email,
            rec.purpose.code,
            rec.purpose.title,
            rec.legal_basis,
            rec.status,
            f"v{rec.notice_version.version_number}",
            rec.source,
            rec.updated_at.isoformat(),
        ])

    return buffer.getvalue().encode("utf-8")


def generate_consent_pdf(company: Company) -> bytes:
    """Generate a PDF summary report of tenant consent posture and recent events."""
    records = ConsentRecord.objects.filter(company=company)
    status_counts = dict(records.values("status").annotate(c=Count("id")).values_list("status", "c"))
    recent_events = (
        ConsentEvent.objects.filter(company=company)
        .select_related("principal", "purpose", "notice_version")
        .order_by("-occurred_at")[:25]
    )

    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import letter
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=letter, title=f"ConsentBridge Report - {company.name}")
        styles = getSampleStyleSheet()
        elements = []

        demo_tag = " [Demo data]" if company.is_demo else ""
        elements.append(Paragraph(f"ConsentBridge Compliance Report: {company.name}{demo_tag}", styles["Title"]))
        elements.append(
            Paragraph(
                f"Generated: {timezone.now().strftime('%Y-%m-%d %H:%M UTC')} | "
                f"Plan: {company.plan.title()} | DPO: {company.dpo_email or 'Not set'}",
                styles["Normal"],
            )
        )
        elements.append(Spacer(1, 14))

        summary_data = [
            ["Metric", "Count"],
            ["Granted", str(status_counts.get("granted", 0))],
            ["Refused", str(status_counts.get("refused", 0))],
            ["Withdrawn", str(status_counts.get("withdrawn", 0))],
            ["Total Active Records", str(records.count())],
        ]
        summary_table = Table(summary_data, colWidths=[260, 120])
        summary_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("PADDING", (0, 0), (-1, -1), 6),
            ])
        )
        elements.append(summary_table)
        elements.append(Spacer(1, 16))
        elements.append(Paragraph("Recent Consent Events (up to 25)", styles["Heading2"]))
        elements.append(Spacer(1, 6))

        event_rows = [["Timestamp (UTC)", "Principal", "Purpose", "Event", "Notice", "Source"]]
        for ev in recent_events:
            event_rows.append([
                ev.occurred_at.strftime("%Y-%m-%d %H:%M"),
                ev.principal.external_ref[:22],
                ev.purpose.code[:22],
                ev.event_type,
                f"v{ev.notice_version.version_number}",
                ev.source,
            ])

        event_table = Table(event_rows, colWidths=[95, 100, 105, 65, 50, 65])
        event_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A8A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("PADDING", (0, 0), (-1, -1), 5),
            ])
        )
        elements.append(event_table)
        doc.build(elements)
        return buf.getvalue()
    except ImportError:
        # Minimal valid PDF fallback when reportlab is not installed
        text = (
            f"ConsentBridge Report: {company.name} | "
            f"Granted={status_counts.get('granted', 0)} "
            f"Refused={status_counts.get('refused', 0)} "
            f"Withdrawn={status_counts.get('withdrawn', 0)}"
        )
        stream = f"BT /F1 12 Tf 50 750 Td ({text}) Tj ET"
        pdf = (
            "%PDF-1.4\n"
            "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
            "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
            "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
            "/Resources << /Font << /F1 5 0 R >> >> >> endobj\n"
            f"4 0 obj << /Length {len(stream)} >> stream\n{stream}\nendstream endobj\n"
            "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n"
            "xref\n0 6\n0000000000 65535 f \n"
            "trailer << /Size 6 /Root 1 0 R >>\nstartxref\n0\n%%EOF\n"
        )
        return pdf.encode("latin-1")
