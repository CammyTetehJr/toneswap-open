from __future__ import annotations
from datetime import date as Day
from datetime import datetime
from typing import Optional, List
from sqlalchemy import Integer, String, Boolean, DateTime, Date, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..db.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String, nullable=False)
    google_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    reset_token: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    reset_token_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    pending_email: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    email_change_token: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    email_change_token_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    voice_onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    subscription_status: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    subscription_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    stripe_customer_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    subscription_period_end: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    # Set once at signup (services/plan.py). NULL means no trial.
    trial_ends_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    # Trial emails sent: 1 = ending soon, 2 = ended.
    trial_emails_sent: Mapped[int] = mapped_column(Integer, default=0)
    digest_unsubscribed: Mapped[bool] = mapped_column(Boolean, default=False)
    # Whether rewrites may add the user's own text to their voice profile.
    voice_learning_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    nurture_stage: Mapped[int] = mapped_column(Integer, default=0)
    # Last re-engagement email; send_nurture.py refires it while the user is dormant.
    last_reengagement_sent_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    # Bumped on password reset, confirmed email change and "sign out everywhere".
    # Tokens carry it as "tv"; a token with an older value is rejected.
    token_version: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    daily_usages: Mapped[List[DailyUsage]] = relationship("DailyUsage", back_populates="user")
    rewrites: Mapped[List[Rewrite]] = relationship("Rewrite", back_populates="user", cascade="all, delete-orphan")
    voice_samples: Mapped[List["VoiceSample"]] = relationship("VoiceSample", back_populates="user", cascade="all, delete-orphan")
    voice_profiles: Mapped[List["VoiceProfile"]] = relationship("VoiceProfile", back_populates="user", cascade="all, delete-orphan")


class DailyUsage(Base):
    __tablename__ = "daily_usage"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    ip: Mapped[Optional[str]] = mapped_column(String, nullable=True, index=True)
    date: Mapped[Day] = mapped_column(Date, nullable=False, index=True)
    count: Mapped[int] = mapped_column(Integer, default=0)

    user: Mapped[Optional[User]] = relationship("User", back_populates="daily_usages")


class Rewrite(Base):
    __tablename__ = "rewrites"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    original_text: Mapped[str] = mapped_column(String, nullable=False)
    rewritten_text: Mapped[str] = mapped_column(String, nullable=False)
    tone: Mapped[str] = mapped_column(String(32), nullable=False)
    word_count: Mapped[int] = mapped_column(Integer, nullable=False)
    saved_as_style: Mapped[bool] = mapped_column(Boolean, default=False)
    voice_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    share_token: Mapped[Optional[str]] = mapped_column(String(32), nullable=True, unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)

    user: Mapped[User] = relationship("User", back_populates="rewrites")


class VoiceProfile(Base):
    """Named voice profile: up to 3 for Pro, 1 for Free."""
    __tablename__ = "voice_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(64), nullable=False, default="Default")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    formality: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    sentence_rhythm: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    vocabulary: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    structure: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    fingerprint: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    writing_rules: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    share_token: Mapped[Optional[str]] = mapped_column(String(32), nullable=True, unique=True, index=True)
    in_voice_paragraph: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user: Mapped[User] = relationship("User", back_populates="voice_profiles")
    samples: Mapped[List["VoiceSample"]] = relationship(
        "VoiceSample",
        back_populates="profile",
        foreign_keys="[VoiceSample.profile_id]",
    )


class VoiceSample(Base):
    __tablename__ = "voice_samples"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    profile_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("voice_profiles.id"), nullable=True, index=True)
    text: Mapped[str] = mapped_column(String, nullable=False)
    word_count: Mapped[int] = mapped_column(Integer, nullable=False)
    context: Mapped[str] = mapped_column(String(16), nullable=False, default="general", server_default="general")
    is_auto_collected: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0")
    # The rewrite an approved sample came from; NULL for the user's own writing.
    source_rewrite_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("rewrites.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped[User] = relationship("User", back_populates="voice_samples")
    profile: Mapped[Optional[VoiceProfile]] = relationship(
        "VoiceProfile",
        back_populates="samples",
        foreign_keys=[profile_id],
    )


class FailedLogin(Base):
    __tablename__ = "failed_logins"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ip: Mapped[str] = mapped_column(String, nullable=False, index=True)
    attempted_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
