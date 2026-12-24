"""Per-user storage for each page's saved state. The frontend mirrors its localStorage here, so data follows the
ACCOUNT (any device) instead of the browser. Keys look like `opai-academics-v1`."""
import json
import re
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ...core.auth import current_uid
from ...db import get_db
from ...models import UserData

router = APIRouter(prefix="/data", tags=["data"])

KEY_RE = re.compile(r"^opai-[a-z0-9-]{1,48}$")
MAX_VALUE = 2 * 1024 * 1024   # per document
MAX_TOTAL = 10 * 1024 * 1024  # per user


class DataIn(BaseModel):
    value: Any


def _check_key(key: str) -> None:
    if not KEY_RE.match(key):
        raise HTTPException(422, "Invalid key")


@router.get("")
def get_all(uid: str = Depends(current_uid), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(select(UserData).where(UserData.user_id == uid, ~UserData.key.startswith('karna:'))).all()
    return {r.key: r.value for r in rows}


@router.put("/{key}", status_code=204)
def put(key: str, body: DataIn, uid: str = Depends(current_uid), db: Session = Depends(get_db)):
    _check_key(key)
    return store_document(key, body, uid, db)


def store_document(key: str, body: DataIn, uid: str, db: Session):
    size = len(json.dumps(body.value, separators=(",", ":")).encode())
    if size > MAX_VALUE:
        raise HTTPException(413, "Too large")
    row = db.get(UserData, (uid, key))
    others = db.scalar(select(func.coalesce(func.sum(UserData.size_bytes), 0))
                       .where(UserData.user_id == uid, UserData.key != key)) or 0
    if others + size > MAX_TOTAL:
        raise HTTPException(413, "Storage limit reached")
    if row:
        row.value, row.size_bytes = body.value, size
    else:
        db.add(UserData(user_id=uid, key=key, value=body.value, size_bytes=size))
    db.commit()
    return Response(status_code=204)


@router.delete("/{key}", status_code=204)
def delete_one(key: str, uid: str = Depends(current_uid), db: Session = Depends(get_db)):
    _check_key(key)
    db.execute(delete(UserData).where(UserData.user_id == uid, UserData.key == key))
    db.commit()
    return Response(status_code=204)


@router.delete("", status_code=204)
def delete_all(uid: str = Depends(current_uid), db: Session = Depends(get_db)):
    db.execute(delete(UserData).where(UserData.user_id == uid))
    db.commit()
    return Response(status_code=204)
