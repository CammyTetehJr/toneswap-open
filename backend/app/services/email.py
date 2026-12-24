from __future__ import annotations
import hmac
import hashlib
import logging
import re
from functools import cache
import resend
from ..config import get_settings
from .plan import TRIAL_DAYS

settings = get_settings()
logger = logging.getLogger(__name__)

# Emails should read as typed, not designed: one column, left aligned, no card,
# a system sans (mail clients do not reliably load webfonts), numbers written
# into sentences, and one button. Light only: mail clients apply their own dark
# mode. The logo is a PNG because most mail clients do not render SVG.

INK = "#0B0C0D"
BODY = "#3A3C40"
MUTED = "#6B6F76"
RULE = "#E6E6E8"
PAPER = "#FFFFFF"

SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"


P = f"margin:0 0 20px;font-size:15px;color:{BODY};line-height:1.65;font-family:{SANS};"
SMALL = f"margin:0 0 20px;font-size:13px;color:{MUTED};line-height:1.6;font-family:{SANS};"


def _site() -> str:
    return settings.site_url


def _site_host() -> str:
    return re.sub(r"^https?://", "", _site())


def _tag_links(html_body: str, campaign: str) -> str:
    # Site links get UTM tags naming the email; API and token links are left alone.
    def tag(m: re.Match) -> str:
        url = m.group(1)
        if "/api/" in url or "token=" in url or "utm_" in url:
            return m.group(0)
        base, _, fragment = url.partition("#")
        sep = "&" if "?" in base else "?"
        tagged = f"{base}{sep}utm_source=email&amp;utm_medium=email&amp;utm_campaign={campaign}"
        return f'href="{tagged}{"#" + fragment if fragment else ""}"'
    return re.sub(r'href="(' + re.escape(_site()) + r'[^"]*)"', tag, html_body)


@cache
def _warn_not_configured() -> None:
    logger.warning("RESEND_API_KEY is not set: emails are not sent.")


def _send(to: str, subject: str, html: str, campaign: str | None = None) -> None:
    if campaign:
        html = _tag_links(html, campaign)
    if not settings.resend_api_key:
        _warn_not_configured()
        return
    resend.api_key = settings.resend_api_key
    params: resend.Emails.SendParams = {
        "from": settings.resend_from_email,
        "to": [to],
        "subject": subject,
        "html": html,
    }
    resend.Emails.send(params)


def _button(url: str, label: str) -> str:
    """The single call-to-action button."""
    return (
        f'<a href="{url}" style="display:inline-block;background:{INK};color:{PAPER};'
        f'font-size:15px;font-weight:600;text-decoration:none;padding:12px 20px;border-radius:6px;'
        f'font-family:{SANS};">{label}</a>'
    )


def _layout(heading: str, body: str, preheader: str = "", footer: str = "") -> str:
    """Shared shell.

    `preheader` is the preview line mail clients show next to the subject;
    unset, they show whatever text comes first.
    """
    footer_html = footer or (
        f'You received this because you have an account at '
        f'<a href="{_site()}" style="color:{MUTED};">{_site_host()}</a>.'
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#ffffff;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">{preheader}</div>
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;">
    <tr><td align="left" style="padding:40px 24px;">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:544px;">
        <tr><td>

          <table cellpadding="0" cellspacing="0" style="margin:0 0 36px;"><tr>
            <td style="padding-right:10px;vertical-align:middle;"><img src="{_site()}/apple-touch-icon.png" width="24" height="24" alt="" style="display:block;border:0;border-radius:6px;"></td>
            <td style="vertical-align:middle;font-size:17px;font-weight:600;color:{INK};font-family:{SANS};letter-spacing:-0.01em;">ToneSwap</td>
          </tr></table>

          <h1 style="margin:0 0 18px;font-size:24px;font-weight:600;color:{INK};line-height:1.3;font-family:{SANS};letter-spacing:-0.015em;">
            {heading}
          </h1>

          {body}

          <p style="margin:36px 0 0;padding-top:20px;border-top:1px solid {RULE};font-size:12px;color:{MUTED};line-height:1.6;font-family:{SANS};">
            {footer_html}
          </p>

        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


def send_welcome_email(to: str) -> None:
    # Every signup starts on the Pro trial (services/plan.py).
    body = f"""
          <p style="{P}">
            Your account is live, and it starts with {TRIAL_DAYS} days of Pro. No card, nothing to cancel.
          </p>
          <p style="{P}">
            Until then you get {settings.trial_daily_limit} rewrites a day instead of {settings.free_daily_limit},
            texts up to {settings.paid_word_limit:,} words, every style including the academic ones, and the
            stronger model on every rewrite. After that your account moves to the free plan on its own, with
            {settings.free_daily_limit} rewrites a day.
          </p>
          <p style="{P}">
            Paste something you have already written, pick Work Email, Quick Reply, or Plain English, and see
            what comes back. It takes about twenty seconds.
          </p>
          <p style="{P}">
            For the harder ones, pick a situation such as Follow up or Say no, and ToneSwap shapes the draft for
            that moment. The more of your own writing it sees, the more the rewrites sound like you.
          </p>
          <p style="margin:0 0 8px;">{_button(f'{_site()}', 'Write something')}</p>
    """
    _send(
        to,
        f"Your {TRIAL_DAYS} days of ToneSwap Pro start now",
        _layout(
            f"Your {TRIAL_DAYS} days of Pro start now",
            body,
            preheader=f"{settings.trial_daily_limit} rewrites a day and every style for {TRIAL_DAYS} days. No card. Here is where to start.",
            footer=(
                f'You received this because you created an account at '
                f'<a href="{_site()}" style="color:{MUTED};">{_site_host()}</a>.'
            ),
        ),
        campaign="welcome",
    )


def send_password_reset_email(to: str, token: str) -> None:
    reset_url = f"{_site()}/reset-password?token={token}"
    body = f"""
          <p style="{P}">
            Someone asked to reset the password on your ToneSwap account. If that was you, use the link below
            to choose a new one. It expires in an hour.
          </p>
          <p style="margin:0 0 24px;">{_button(reset_url, 'Choose a new password')}</p>
          <p style="{SMALL}">
            If you did not ask for this, you can ignore this email and nothing will change.
          </p>
          <p style="margin:0;font-size:12px;color:{MUTED};line-height:1.6;word-break:break-all;font-family:{SANS};">
            If the button does not work, paste this into your browser:<br>{reset_url}
          </p>
    """
    _send(
        to,
        "Reset your ToneSwap password",
        _layout(
            "Reset your password",
            body,
            preheader="The link is good for one hour.",
            footer="You received this because a password reset was requested for this address.",
        ),
        campaign="password_reset",
    )


def send_email_change_confirmation(to: str, token: str) -> None:
    """Send a confirmation link to the NEW email address. The email is NOT
    updated until the user clicks this link."""
    confirm_url = f"{_site()}/api/auth/confirm-email-change?token={token}"
    body = f"""
          <p style="{P}">
            Someone asked to move a ToneSwap account to this address. Confirming below completes the change.
            The link expires in an hour.
          </p>
          <p style="margin:0 0 24px;">{_button(confirm_url, 'Confirm this address')}</p>
          <p style="{SMALL}">
            If you did not ask for this, ignore this email. The account keeps its current address.
          </p>
          <p style="margin:0;font-size:12px;color:{MUTED};line-height:1.6;word-break:break-all;font-family:{SANS};">
            If the button does not work, paste this into your browser:<br>{confirm_url}
          </p>
    """
    _send(
        to,
        "Confirm your new ToneSwap email",
        _layout(
            "Confirm this address",
            body,
            preheader="The link is good for one hour.",
            footer="You received this because someone asked to move a ToneSwap account to this address.",
        ),
        campaign="email_change",
    )


def make_unsubscribe_token(user_id: int, email: str) -> str:
    """HMAC-SHA256 token for one-click digest unsubscribe links. Never expires."""
    payload = f"digest-unsub:{user_id}:{email}".encode()
    return hmac.new(settings.jwt_secret.encode(), payload, hashlib.sha256).hexdigest()[:32]


def _format_tone_name(tone: str) -> str:
    """Format tone names for display: 'prof_email' -> 'Prof Email'."""
    return " ".join(w.capitalize() for w in tone.split("_"))


def send_weekly_digest_email(to: str, user_id: int, stats: dict) -> None:
    """
    stats keys:
      rewrites (int), prev_rewrites (int), top_tone (str),
      active_days (int), sample_count (int), avg_voice_score (int|None)
    """
    rewrites      = stats.get("rewrites", 0)
    prev_rewrites = stats.get("prev_rewrites", 0)
    top_tone      = _format_tone_name(stats.get("top_tone", ""))
    active_days   = stats.get("active_days", 0)
    sample_count  = stats.get("sample_count", 0)
    avg_score     = stats.get("avg_voice_score")

    rewrite_word = "rewrite" if rewrites == 1 else "rewrites"
    day_word = "day" if active_days == 1 else "days"

    if prev_rewrites > 0:
        diff = rewrites - prev_rewrites
        if diff > 0:
            trend = f", up {diff} from the week before"
        elif diff < 0:
            trend = f", down {abs(diff)} from the week before"
        else:
            trend = ", the same as the week before"
    else:
        trend = ""

    summary = f"You did {rewrites} {rewrite_word} across {active_days} {day_word}{trend}."
    if avg_score is not None:
        summary += f" Your rewrites came back at {avg_score} percent voice match on average."

    tone_line = ""
    if top_tone:
        tone_line = f'<p style="{P}">Most of it went through {top_tone}.</p>'

    if sample_count == 0:
        voice_line = (
            f'<p style="{P}">You have not added any writing samples yet, so rewrites are still generic. '
            f'<a href="{_site()}/voice" style="color:{INK};">Adding two or three</a> is what makes '
            f'them start sounding like you.</p>'
        )
    elif avg_score is not None:
        if avg_score >= 85:
            quality = "That is a strong match."
        elif avg_score >= 70:
            quality = "That is a decent match."
        else:
            quality = "More samples would tighten that up."
        plural = "sample" if sample_count == 1 else "samples"
        voice_line = f'<p style="{P}">{quality} You have {sample_count} {plural} in your profile.</p>'
    elif sample_count <= 3:
        plural = "sample" if sample_count == 1 else "samples"
        voice_line = (
            f'<p style="{P}">You have {sample_count} {plural} in your voice profile. A few more and '
            f'ToneSwap starts scoring how closely each rewrite matches you.</p>'
        )
    else:
        voice_line = (
            f'<p style="{P}">You have {sample_count} samples in your voice profile, which is enough for '
            f'ToneSwap to have a firm read on how you write.</p>'
        )

    if avg_score is not None:
        subject = f"{rewrites} {rewrite_word} and {avg_score}% voice match this week"
    else:
        subject = f"{rewrites} {rewrite_word} across {active_days} {day_word} this week"

    unsub_token = make_unsubscribe_token(user_id, to)
    unsub_url = f"{_site()}/api/auth/unsubscribe-digest?uid={user_id}&token={unsub_token}"

    body = f"""
          <p style="{P}">{summary}</p>
          {tone_line}
          {voice_line}
          <p style="margin:0 0 8px;">{_button(f'{_site()}/dashboard', 'Open ToneSwap')}</p>
    """
    _send(
        to,
        subject,
        _layout(
            "Your week in writing",
            body,
            preheader=summary,
            footer=(
                f'You get this once a week because you have an account at '
                f'<a href="{_site()}" style="color:{MUTED};">{_site_host()}</a>. '
                f'<a href="{unsub_url}" style="color:{MUTED};">Stop sending these</a>.'
            ),
        ),
        campaign="weekly_digest",
    )


def _nurture_email(to: str, user_id: int, subject: str, heading: str, body_html: str, cta_text: str, cta_url: str, campaign: str) -> None:
    """Shared wrapper for all nurture emails."""
    unsub_token = make_unsubscribe_token(user_id, to)
    unsub_url = f"{_site()}/api/auth/unsubscribe-digest?uid={user_id}&token={unsub_token}"
    body = f"""
          {body_html}
          <p style="margin:0 0 8px;">{_button(cta_url, cta_text)}</p>
    """
    _send(
        to,
        subject,
        _layout(
            heading,
            body,
            preheader=subject,
            footer=(
                f'You received this because you have an account at '
                f'<a href="{_site()}" style="color:{MUTED};">{_site_host()}</a>. '
                f'<a href="{unsub_url}" style="color:{MUTED};">Stop sending these</a>.'
            ),
        ),
        campaign=campaign,
    )


def send_nurture_voice_nudge(to: str, user_id: int) -> None:
    body = f"""
          <p style="{P}">
            ToneSwap sounds more like you the more of your own writing it has to work from, and the quickest
            way to give it that is a few samples you choose yourself.
          </p>
          <p style="{P}">
            Open My Voice and paste two or three things you have already written. Old emails are ideal, and
            messages or posts work too. ToneSwap reads your sentence length, your vocabulary, and the way you
            open and close, then matches all of it on every rewrite after that.
          </p>
          <p style="{P}">
            One sample already helps. Three is where most people notice the difference.
          </p>
    """
    _nurture_email(
        to, user_id,
        "Make your rewrites sound more like you",
        "Make your rewrites sound more like you",
        body,
        "Add writing samples",
        f"{_site()}/voice",
        campaign="voice_nudge",
    )


def send_nurture_reengagement(to: str, user_id: int) -> None:
    body = f"""
          <p style="{P}">
            It has been a while. Your voice profile and history are exactly where you left them, and your
            {settings.free_daily_limit} free rewrites reset every day.
          </p>
          <p style="{P}">
            One thing is new since you last looked: for the emails that are hard to write, you can pick a
            situation such as Follow up, Say no, or Apologize, and ToneSwap shapes your draft for that moment.
          </p>
          <p style="{P}">
            If you want something concrete to try: take the email you have been putting off sending, choose
            Follow up or Say no, and see what comes back.
          </p>
    """
    _nurture_email(
        to, user_id,
        "Your ToneSwap account is still here",
        "Still here when you need it",
        body,
        "Open ToneSwap",
        _site(),
        campaign="reengagement",
    )


def send_nurture_pro_pitch(to: str, user_id: int, stats: dict) -> None:
    total_rewrites = stats.get("total_rewrites", 0)
    voice_samples = stats.get("voice_samples", 0)
    rewrite_word = "rewrite" if total_rewrites == 1 else "rewrites"
    sample_word = "sample" if voice_samples == 1 else "samples"

    body = f"""
          <p style="{P}">
            You are at {total_rewrites} {rewrite_word} with {voice_samples} {sample_word} in your voice
            profile, which puts you well past where most accounts stop.
          </p>
          <p style="{P}">
            Pro raises the daily cap from {settings.free_daily_limit} to {settings.pro_daily_limit} rewrites,
            lifts the length limit to {settings.paid_word_limit:,} words, and routes your rewrites through a
            stronger model. It opens the academic styles the free plan keeps locked, and lets you keep separate
            voice profiles so work and personal writing do not blur together.
          </p>
          <p style="{SMALL}">Cancel any time.</p>
    """
    _nurture_email(
        to, user_id,
        "What Pro adds to your rewrites",
        "You have gone past the free plan",
        body,
        "See what Pro costs",
        f"{_site()}/pricing",
        campaign="pro_pitch",
    )


# Trial emails, sent by scripts/send_nurture.py around the end of the trial.

def _trial_stats_line(stats: dict) -> str:
    total_rewrites = stats.get("total_rewrites", 0)
    voice_samples = stats.get("voice_samples", 0)
    if not total_rewrites and not voice_samples:
        return ""
    rewrite_word = "rewrite" if total_rewrites == 1 else "rewrites"
    sample_word = "sample" if voice_samples == 1 else "samples"
    return (
        f'<p style="{P}">So far you have {total_rewrites} {rewrite_word} and {voice_samples} '
        f'{sample_word} in your voice profile. All of that stays with your account either way.</p>'
    )


def send_trial_ending_email(to: str, user_id: int, stats: dict) -> None:
    body = f"""
          <p style="{P}">
            Your free Pro trial ends tomorrow. After that your account moves to the free plan:
            {settings.free_daily_limit} rewrites a day instead of {settings.trial_daily_limit}, and the Pro styles
            lock again. Subscribing gives you {settings.pro_daily_limit} a day.
          </p>
          {_trial_stats_line(stats)}
          <p style="{P}">To keep Pro, pick a plan before tomorrow.</p>
          <p style="{SMALL}">Cancel any time.</p>
    """
    _nurture_email(
        to, user_id,
        "Your Pro trial ends tomorrow",
        "Your Pro trial ends tomorrow",
        body,
        "Keep Pro",
        f"{_site()}/pricing",
        campaign="trial_ending",
    )


def send_trial_ended_email(to: str, user_id: int, stats: dict) -> None:
    body = f"""
          <p style="{P}">
            Your {TRIAL_DAYS} days of Pro are over, and your account is on the free plan now. You still get
            {settings.free_daily_limit} rewrites a day, your history, and your voice profile.
          </p>
          {_trial_stats_line(stats)}
          <p style="{P}">
            If you miss the extra rewrites or the Pro styles, you can switch back any time.
          </p>
    """
    _nurture_email(
        to, user_id,
        "Your Pro trial has ended",
        "Your Pro trial has ended",
        body,
        "Go Pro",
        f"{_site()}/pricing",
        campaign="trial_ended",
    )
