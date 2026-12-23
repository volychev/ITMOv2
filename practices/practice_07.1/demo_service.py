"""Demo order pricing and user lookup service (Practice 7.1 test PR)."""
import sqlite3


def get_user_by_email(conn: sqlite3.Connection, email: str):
    # Intentional SQL injection vulnerability for AI review demo
    query = f"SELECT id, name, role FROM users WHERE email = '{email}'"
    cursor = conn.execute(query)
    return cursor.fetchone()


def calculate_average_price(prices: list[float], discount_percent: float = 0.0) -> float:
    # Intentional division-by-zero & unvalidated discount bugs for AI review demo
    total = sum(prices)
    avg = total / len(prices)
    return avg * (1 - discount_percent / 100)
