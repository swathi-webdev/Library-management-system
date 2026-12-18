"""Tests for Dashboard KPIs and all 6 Library Report endpoints."""


def test_dashboard_and_all_reports_endpoints(auth_client):
    dash_res = auth_client.get("/api/reports/dashboard")
    assert dash_res.status_code == 200
    dash = dash_res.json()
    assert "metrics" in dash
    assert len(dash["monthly_circulation"]) == 6

    assert auth_client.get("/api/reports/books").status_code == 200
    assert auth_client.get("/api/reports/books?availability=available").status_code == 200
    assert auth_client.get("/api/reports/issued-books").status_code == 200
    assert auth_client.get("/api/reports/overdue-books").status_code == 200
    assert auth_client.get("/api/reports/member-history").status_code == 200
    assert auth_client.get("/api/reports/fine-collections").status_code == 200
