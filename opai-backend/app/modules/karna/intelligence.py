"""Account-owned preferences, bounded same-thread recall and optional public search."""
import re
from typing import Literal

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, Field, HttpUrl, ValidationError

from ...core.config import get_settings
from ...models import UserData

PROFILE = 'karna:profile'
LANGUAGE = {
    'auto': 'Match the language and script of the latest question, including Hindi and Telugu.',
    'en': 'Use English.', 'hi': 'Use Hindi.', 'te': 'Use Telugu.',
    'tenglish': 'Mix Telugu and English in Latin letters only. Never use Telugu script.',
}


class Profile(BaseModel):
    language: Literal['auto', 'en', 'hi', 'te', 'tenglish'] = 'auto'
    style: Literal['adaptive', 'brief', 'step-by-step'] = 'adaptive'
    course: str = Field(default='', max_length=100)
    goal: str = Field(default='', max_length=240)


class Feedback(BaseModel):
    rating: Literal['up', 'down'] | None


def profile(db, uid):
    row = db.get(UserData, (uid, PROFILE))
    return Profile.model_validate(row.value) if row else Profile()


def recall(rows, question):
    # Newest first. Keep ten recent turns and at most two older matching pairs.
    terms = set(re.findall(r'\w{3,}', question.casefold()))
    matches = []
    for i in range(20, len(rows) - 1, 2):
        answer, request = rows[i:i+2]
        if request.role != 'user' or answer.role != 'assistant':
            continue
        words = set(re.findall(r'\w{3,}', request.content.casefold()))
        score = len(terms & words)
        if score:
            matches.append((score, i))
    selected = sorted(i for _, i in sorted(matches, key=lambda x: -x[0])[:2])
    return rows[:20] + [r for i in selected for r in rows[i:i+2]]


def search(query, offset):
    key = get_settings().brave_search_api_key.strip()
    if not key:
        raise HTTPException(503, 'Web search is disabled. Clear the search field to continue.')
    try:
        response = httpx.get('https://api.search.brave.com/res/v1/web/search',
                             params={'q': query, 'count': 5, 'text_decorations': 'false'},
                             headers={'X-Subscription-Token': key}, timeout=6)
        response.raise_for_status()
        results = response.json().get('web', {}).get('results', [])
        if not isinstance(results, list):
            raise ValueError()
    except (httpx.HTTPError, ValueError, AttributeError):
        raise HTTPException(503, 'Search failed. Retry or clear the search field.') from None
    sources = []
    for item in results[:5]:
        if not isinstance(item, dict) or not isinstance(item.get('description'), str):
            continue
        try:
            url = HttpUrl(item.get('url'))
        except ValidationError:
            continue
        if url.scheme != 'https' or url.username or url.password or not item['description'].strip():
            continue
        sources.append(dict(kind='web', label=f'S{offset+len(sources)+1}', url=str(url),
                            title=str(item.get('title') or url.host)[:160], excerpt=item['description'][:600]))
    if not sources:
        raise HTTPException(422, 'No usable web results. Change or clear the search query.')
    return sources
