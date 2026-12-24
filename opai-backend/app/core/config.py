from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


DEFAULT_CHAT_MODEL = "openai/gpt-oss-120b"
DEFAULT_VISION_MODEL = "qwen/qwen3.8-27b"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    student_passport_enabled: bool = True
    daily_briefing_enabled: bool = True  # independent rollback switch; also respects Second Brain access
    second_brain_enabled: bool = True  # opt-in per message; Pro/Pro+ when membership enforcement is on
    manual_payments_enabled: bool = False
    manual_upi_id: str = ""
    manual_upi_payee: str = ""
    membership_enabled: bool = False  # opt in after migration and provider capacity checks
    admin_user_ids: str = ""  # comma-separated Supabase user UUIDs; empty disables admin
    app_env: str = "development"
    frontend_url: str = "http://localhost:5173"
    cors_origins: str = ""  # extra allowed sites, comma separated, e.g. https://opai.live,https://www.opai.live

    supabase_url: str = ""
    supabase_jwt_secret: str = ""
    supabase_service_role_key: str = ""
    database_url: str = ""

    # Google OAuth (Gmail sender). Create an OAuth client (type: Web) in Google Cloud Console.
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = ""  # default: <FRONTEND_URL>/gmail/callback
    token_encryption_key: str = ""  # Fernet key; encrypts Gmail refresh tokens at rest
    gmail_daily_cap: int = 30

    groq_api_key: str = ""
    brave_search_api_key: str = ""
    groq_model: str = DEFAULT_CHAT_MODEL
    # Reads photos (timetables). Groq changes its vision models often: set GROQ_VISION_MODEL if this one is retired.
    groq_vision_model: str = DEFAULT_VISION_MODEL
    github_token: str = ""  # optional, read-only public access; lifts GitHub's 60 requests/hour per-IP limit for repo import
    karna_semantic: bool = False
    llm_timeout_s: float = 60.0
    ai_per_minute: int = 12
    ai_per_day: int = 300

    r2_account_id: str = ""
    r2_access_key_id: str = ""
    r2_secret_access_key: str = ""
    r2_bucket: str = "opai-private-storage"
    storage_quota_mb: int = 100
    max_upload_mb: int = 25

    @property
    def db_url(self) -> str:
        url = self.database_url or "sqlite:///./opai_dev.db"
        if url.startswith("postgresql://"):  # Supabase gives postgresql://, SQLAlchemy needs the psycopg driver
            url = url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url

    @property
    def gmail_redirect(self) -> str:
        return self.google_redirect_uri or f"{self.frontend_url.rstrip('/')}/gmail/callback"

    @property
    def jwt_issuer(self) -> str:
        return f"{self.supabase_url.rstrip('/')}/auth/v1"


@lru_cache
def get_settings() -> Settings:
    return Settings()


def allowed_origins(s) -> list[str]:
    """FRONTEND_URL plus CORS_ORIGINS. For a real domain, the www and bare versions are both allowed, because users reach the site either way."""
    out: list[str] = []
    for o in [s.frontend_url, *s.cors_origins.split(",")]:
        o = o.strip().rstrip("/")
        if not o.startswith("http"):
            continue
        out.append(o)
        host = o.split("://", 1)[1]
        if "." in host and not host.endswith((".vercel.app", ".onrender.com")) and not host.startswith(("localhost", "127.")):
            scheme = o.split("://", 1)[0]
            out.append(f"{scheme}://{host[4:]}" if host.startswith("www.") else f"{scheme}://www.{host}")
    return list(dict.fromkeys(out))
