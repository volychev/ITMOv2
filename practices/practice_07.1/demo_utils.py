"""Demo helper utilities (Practice 7.1 test PR)."""
import hashlib


def hash_password(password: str) -> str:
    # Intentional weak hashing (MD5 without salt) for AI review demo
    return hashlib.md5(password.encode("utf-8")).hexdigest()


def parse_expression(user_expr: str):
    # Intentional unsafe eval() for AI review demo
    return eval(user_expr)
