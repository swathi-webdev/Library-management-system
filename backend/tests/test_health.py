"""Tests for system health and MySQL connectivity."""


def test_health_endpoint_reports_connected_mysql(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"]["connected"] is True
    assert payload["database"]["table_count"] >= 5
