import os

import pytest

# Must be set before `app` is imported (settings are cached).
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_isolation.db")  # export a Postgres URL to run against Postgres+RLS
os.environ.update({
    "SUPABASE_URL": "https://testproj.supabase.co",
    "SUPABASE_JWT_SECRET": "test-secret-test-secret-test-secret-1234",
    "R2_BUCKET": "test-bucket",
    "STORAGE_QUOTA_MB": "1",
    "MAX_UPLOAD_MB": "1",
})


@pytest.fixture(autouse=True)
def isolated_rate_limits(monkeypatch):
    from app.core import ratelimit
    monkeypatch.setattr(ratelimit, '_attempts', {})
    monkeypatch.setattr(ratelimit, '_hits', {})
