"""Business logic for Dashboard analytics and Library Reports."""

from datetime import date
from decimal import Decimal
from typing import Optional

from app.repositories import report_repository


def get_dashboard_data() -> dict:
    """Aggregate live metrics, monthly circulation, top books, and recent activity."""
    # Combine real-time MySQL aggregations into a single dashboard payload
    return {
        "metrics": report_repository.get_dashboard_metrics(),
        "monthly_circulation": report_repository.get_monthly_circulation(months_back=6),
        "most_borrowed_books": report_repository.get_most_borrowed_books(limit=5),
        "recent_issues": report_repository.get_recent_issues(limit=5),
        "recent_returns": report_repository.get_recent_returns(limit=5),
    }


def get_books_report(
    search: Optional[str] = None,
    availability: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> dict:
    """Build All Books or Available Books report with copy totals."""
    items = report_repository.get_books_report(
        search=search,
        availability=availability,
        start_date=start_date,
        end_date=end_date,
    )
    # Sum total and available physical copies across the filtered book list
    total_copies = sum(int(item["total_quantity"]) for item in items)
    available_copies = sum(int(item["available_quantity"]) for item in items)
    return {
        "items": items,
        "total": len(items),
        "total_copies": total_copies,
        "available_copies": available_copies,
    }


def get_issued_books_report(
    search: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> dict:
    """Build currently issued books report."""
    items = report_repository.get_issue_based_report(
        mode="issued",
        search=search,
        start_date=start_date,
        end_date=end_date,
    )
    total_fine = sum((item["fine_amount"] for item in items), Decimal("0.00"))
    return {
        "items": items,
        "total": len(items),
        "total_fine_amount": total_fine,
    }


def get_overdue_books_report(
    search: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> dict:
    """Build overdue books report with accrued ₹5/day fine totals."""
    items = report_repository.get_issue_based_report(
        mode="overdue",
        search=search,
        start_date=start_date,
        end_date=end_date,
    )
    total_fine = sum((item["fine_amount"] for item in items), Decimal("0.00"))
    return {
        "items": items,
        "total": len(items),
        "total_fine_amount": total_fine,
    }


def get_member_borrowing_history_report(
    search: Optional[str] = None,
    member_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> dict:
    """Build member borrowing history report across all loans and returns."""
    items = report_repository.get_issue_based_report(
        mode="history",
        search=search,
        member_id=member_id,
        start_date=start_date,
        end_date=end_date,
    )
    total_fine = sum((item["fine_amount"] for item in items), Decimal("0.00"))
    return {
        "items": items,
        "total": len(items),
        "total_fine_amount": total_fine,
    }


def get_fine_collections_report(
    search: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> dict:
    """Build fine collection report with total collected sum."""
    items = report_repository.get_fine_collections_report(
        search=search,
        start_date=start_date,
        end_date=end_date,
    )
    total_collected = sum((Decimal(item["amount_paid"]) for item in items), Decimal("0.00"))
    return {
        "items": items,
        "total": len(items),
        "total_collected": total_collected,
    }
