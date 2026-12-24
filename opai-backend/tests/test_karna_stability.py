import asyncio
import json

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select

from app.core import llm, ratelimit
from app.core.config import get_settings
from app.db import SessionLocal
from app.models import Conversation
from app.modules.karna import router as chat
from .test_isolation import A, B, UA, c


def test_first_failure_leaves_no_chat_and_returns_quota(c, monkeypatch):
    monkeypatch.setattr(get_settings(), 'membership_enabled', True)
    monkeypatch.setattr(get_settings(), 'ai_per_minute', 1)

    def broken(prompt):
        yield 'partial'
        raise llm.AIUnavailable('offline')

    monkeypatch.setattr(llm, 'stream', broken)
    path = '/karna/conversations/stream'
    r = c.post(path, headers=A, json={'content': 'hello'})
    assert '"type": "error"' in r.text
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Conversation)) == 0
    assert c.get('/membership/usage', headers=A).json()['usage']['ai_day'] == 0

    monkeypatch.setattr(llm, 'stream', lambda prompt: iter(['hi']))
    r = c.post(path, headers=A, json={'content': 'hello'})
    done = json.loads(r.text.strip().splitlines()[-1][6:])
    assert done['type'] == 'done'
    assert c.get('/karna/conversations', headers=A).json() == [
        {'id': done['conversation_id'], 'title': 'hello'}]
    assert c.get('/karna/conversations', headers=B).json() == []
    assert c.get('/membership/usage', headers=A).json()['usage']['ai_day'] == 1


def test_uploads_and_rejected_turns_do_not_bill_chat(c, monkeypatch):
    monkeypatch.setattr(get_settings(), 'ai_per_minute', 1)
    monkeypatch.setattr(get_settings(), 'membership_enabled', True)
    assert c.post('/karna/knowledge', headers=A, json={'title': 'bad.exe', 'file_base64': 'YQ=='}).status_code == 422
    for _ in range(2):
        assert c.post('/karna/knowledge', headers=A, json={'title': 'notes', 'text': 'saved'}).status_code == 201
    cid = c.post('/karna/conversations', headers=A).json()['id']
    assert c.get('/karna/conversations', headers=A).json() == []
    path = f'/karna/conversations/{cid}/messages'
    assert c.post(path, headers=B, json={'content': 'hi'}).status_code == 404
    monkeypatch.setattr(llm, 'complete', lambda prompt: '')
    assert c.post(path, headers=A, json={'content': 'hi'}).status_code == 503
    assert c.get('/membership/usage', headers=A).json()['usage']['ai_day'] == 0
    monkeypatch.setattr(llm, 'complete', lambda prompt: 'ok')
    assert c.post(path, headers=A, json={'content': 'hi'}).status_code == 201
    assert c.post(path, headers=A, json={'content': 'hi'}).status_code == 429


def test_stale_and_simultaneous_turns(c, monkeypatch):
    cid = c.post('/karna/conversations', headers=A).json()['id']
    path = f'/karna/conversations/{cid}/messages'
    body = {'content': 'test', 'last_message_id': None}
    monkeypatch.setattr(llm, 'complete', lambda prompt: 'ok')
    with SessionLocal() as db:
        turn = chat.Turn(db, UA, cid, chat.MsgIn(**body))
    try:
        assert c.post(path, headers=A, json=body).status_code == 409
        # Another worker committed after we captured history.
        chat.save_pair(UA, cid, 'test', 'other worker', [], None, False)
        with pytest.raises(HTTPException) as err:
            turn.save('obsolete')
        assert err.value.status_code == 409
    finally:
        turn.close()
    assert c.post(path, headers=A, json=body).status_code == 409
    saved = c.get(path, headers=A).json()
    assert len(saved) == 2 and saved[-1]['content'] == 'other worker'
    body['last_message_id'] = saved[-1]['id']
    assert c.post(path, headers=A, json=body).status_code == 201


def test_disconnect_closes_generator_and_refunds(c, monkeypatch):
    closed = []

    def provider(prompt):
        try:
            yield 'partial'
            yield 'more'
        finally:
            closed.append(True)

    monkeypatch.setattr(llm, 'stream', provider)
    monkeypatch.setattr(get_settings(), 'membership_enabled', True)
    cid = c.post('/karna/conversations', headers=A).json()['id']
    with SessionLocal() as db:
        response = chat.send_stream(cid, chat.MsgIn(content='hello'), UA, db)

    async def run():
        disconnected = asyncio.Event()

        async def receive():
            await disconnected.wait()
            return {'type': 'http.disconnect'}

        async def send(event):
            if event['type'] == 'http.response.body':
                disconnected.set()
                await asyncio.sleep(0)

        await response({'type': 'http'}, receive, send)

    asyncio.run(run())
    assert closed and cid not in chat._active and not ratelimit._hits[UA]
    assert c.get(f'/karna/conversations/{cid}/messages', headers=A).json() == []
    assert c.get('/membership/usage', headers=A).json()['usage']['ai_day'] == 0


def test_context_reduction_preserves_latest_pair_and_current_evidence(monkeypatch):
    prompts = []

    def fake(messages):
        prompts.append(messages)
        if len(prompts) == 1:
            raise llm.PromptTooLarge()
        yield 'ok'

    monkeypatch.setattr(llm, 'stream', fake)
    prompt = ['system', 'old', 'first', 'recent', 'second', 'evidence and question']
    assert ''.join(chat.reply_chunks(prompt)).endswith('ok')
    assert prompts[-1] == ['system', 'recent', 'second', 'evidence and question']


def test_blank_input_rejected_and_failures_still_throttled(c, monkeypatch):
    monkeypatch.setattr(get_settings(), 'ai_per_minute', 1)
    monkeypatch.setattr(llm, 'stream', lambda prompt: iter([]))
    path = '/karna/conversations/stream'
    assert c.post(path, headers=A, json={'content': '  '}).status_code == 422
    for _ in range(12):
        r = c.post(path, headers=A, json={'content': 'hi'})
        if r.status_code == 429:
            break
        assert '"type": "error"' in r.text
    assert c.post(path, headers=A, json={'content': 'hi'}).status_code == 429
    assert not ratelimit._hits[UA]
    assert c.post(path, headers=B, json={'content': 'hi'}).status_code == 200
