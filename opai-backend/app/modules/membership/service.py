"""Server-only plan catalogue and atomic durable usage counters."""
from datetime import datetime, timezone
from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from ...core.config import get_settings
from ...db import SessionLocal
from .models import MembershipGrant, UsageCounter

MIB = 1024 * 1024
PLANS = {
    'free': dict(price_inr=0, storage_bytes=100*MIB, max_file_bytes=5*MIB, emails_month=10, emails_day=5, ai_day=10),
    'pro': dict(price_inr=29, storage_bytes=1024*MIB, max_file_bytes=25*MIB, emails_month=50, emails_day=10, ai_day=50),
    'pro_plus': dict(price_inr=99, storage_bytes=5120*MIB, max_file_bytes=50*MIB, emails_month=500, emails_day=30, ai_day=150),
}

def now():
    return datetime.now(timezone.utc)

def utc(dt):
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)

def periods(at):
    return at.date().isoformat(), at.strftime('%Y-%m')

def effective(db, uid, at):
    grant = db.get(MembershipGrant, uid)
    if grant and grant.plan in ('pro', 'pro_plus') and utc(grant.expires_at) > at:
        return grant.plan, utc(grant.expires_at)
    return 'free', None

def plan_for(uid):
    with SessionLocal() as db:
        return PLANS[effective(db, uid, now())[0]]

def insert_for(db):
    return pg_insert if db.bind.dialect.name == 'postgresql' else sqlite_insert

def charge(db, uid, metric, period, limit):
    if limit <= 0:
        raise HTTPException(429, 'Usage limit reached.')
    stmt = insert_for(db)(UsageCounter).values(user_id=uid, metric=metric, period=period, used=1)
    stmt = stmt.on_conflict_do_update(index_elements=['user_id','metric','period'],
           set_={'used':UsageCounter.used+1}, where=UsageCounter.used < limit).returning(UsageCounter.used)
    result = db.execute(stmt).scalar_one_or_none()
    if result is None:
        raise HTTPException(429, f'{metric.replace("_", " ").capitalize()} quota reached. Check your membership.')
    return result

def consume_ai(uid):
    if not get_settings().membership_enabled:
        return
    at = now(); day, _ = periods(at)
    with SessionLocal.begin() as db:
        plan = PLANS[effective(db, uid, at)[0]]
        charge(db, uid, 'ai_day', day, min(plan['ai_day'],get_settings().ai_per_day))
    return day

def reserve_email(uid):
    if not get_settings().membership_enabled:
        return None
    at = now(); day, month = periods(at)
    with SessionLocal.begin() as db:
        plan = PLANS[effective(db, uid, at)[0]]
        monthly = charge(db, uid, 'email_month', month, plan['emails_month'])
        daily_cap = min(plan['emails_day'], get_settings().gmail_daily_cap)
        daily = charge(db, uid, 'email_day', day, daily_cap)
        return min(plan['emails_month']-monthly, daily_cap-daily)

def count(db, uid, metric, period):
    row = db.get(UsageCounter, (uid,metric,period))
    return row.used if row else 0

def snapshot(db, uid):
    at = now(); day, month = periods(at)
    name, expiry = effective(db, uid, at)
    p = PLANS[name].copy(); p['emails_day'] = min(p['emails_day'],get_settings().gmail_daily_cap)
    p['ai_day'] = min(p['ai_day'],get_settings().ai_per_day)
    return {'plan':name, 'expires_at':expiry.isoformat() if expiry else None,
            'limits':p, 'usage':{'ai_day':count(db,uid,'ai_day',day), 'email_day':count(db,uid,'email_day',day), 'email_month':count(db,uid,'email_month',month)},
            'quotas_enforced':get_settings().membership_enabled, 'paid_upgrades_available':False,
            'period_timezone':'UTC', 'day':day, 'month':month}

def lock_storage(db, uid):
    if db.bind.dialect.name == 'postgresql':
        db.execute(text('select pg_advisory_xact_lock(hashtextextended(:key, 0))'), {'key':'opai-storage:'+uid})
    else:
        db.execute(text('BEGIN IMMEDIATE'))


def refund_ai(uid, day):
    """Return one failed reservation to its original UTC billing period."""
    if day is None:
        return
    from sqlalchemy import update
    with SessionLocal.begin() as db:
        db.execute(update(UsageCounter).where(
            UsageCounter.user_id == uid, UsageCounter.metric == 'ai_day',
            UsageCounter.period == day, UsageCounter.used > 0,
        ).values(used=UsageCounter.used - 1))
