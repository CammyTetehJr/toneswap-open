import logging
import secrets
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_JWT_SECRET_LENGTH = 32


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")

    anthropic_api_key: str = ""
    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""
    stripe_price_pro_monthly: str = ""
    stripe_price_pro_annual: str = ""
    google_client_id: str = ""
    # Server-side PostHog for Stripe webhook events. Empty key disables it.
    posthog_api_key: str = ""
    posthog_host: str = "https://eu.i.posthog.com"
    resend_api_key: str = ""
    resend_from_email: str = "ToneSwap <noreply@example.com>"
    # Required in production. Empty in development: see ensure_jwt_secret.
    jwt_secret: str = ""
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7
    database_url: str = "sqlite:///./toneswap.db"
    frontend_url: str = "http://localhost:5173"
    # Comma-separated; signups from these domains and their subdomains are refused.
    blocked_email_domains: str = "test.com,resend.app"

    # Disables /docs and enables HSTS.
    production: bool = False

    guest_daily_limit: int = 3
    free_daily_limit: int = 5
    pro_daily_limit: int = 100
    # Lower than paid Pro so free trial accounts cannot run up a large API bill.
    trial_daily_limit: int = 30
    guest_word_limit: int = 300
    free_word_limit: int = 300
    paid_word_limit: int = 3000

    # Pro users get pro_model, everyone else default_model. Length-controlled
    # requests always use pro_model (see services/ai.py).
    default_model: str = "claude-haiku-4-5-20251001"
    pro_model: str     = "claude-sonnet-4-6"

    @property
    def site_url(self) -> str:
        """FRONTEND_URL without a trailing slash, for building links."""
        return self.frontend_url.rstrip("/")


@lru_cache()
def get_settings() -> Settings:
    return Settings()


def ensure_jwt_secret(settings: Settings) -> None:
    """Refuse a missing or short secret in production. In development an empty
    secret becomes a random one for this process."""
    if settings.production and len(settings.jwt_secret) < MIN_JWT_SECRET_LENGTH:
        raise RuntimeError(f"Set JWT_SECRET to a random string of at least {MIN_JWT_SECRET_LENGTH} characters.")
    if not settings.jwt_secret:
        settings.jwt_secret = secrets.token_hex(32)
        logging.getLogger(__name__).warning("JWT_SECRET is not set: using a random secret, so sessions reset on restart.")
