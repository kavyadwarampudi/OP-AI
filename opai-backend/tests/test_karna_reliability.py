import base64
import io
import json
import zipfile

import httpx
import pytest

from app.core import llm, ratelimit
from app.core.config import get_settings
from .test_isolation import c, A


def test_knowledge_accepts_five_mib_docx(c):
    ratelimit._hits.clear()
    def document(media_bytes):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as doc:
            doc.writestr('word/document.xml', '<document xmlns="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><p><t>Lecture notes</t></p></document>')
            doc.writestr('word/media/image.jpg', bytes(media_bytes))
        return buf.getvalue()

    size = 5 * 1024 * 1024
    data = document(size - len(document(0)))
    assert len(data) == size
    body = {'title': 'lecture.docx', 'file_base64': base64.b64encode(data).decode()}
    r = c.post('/karna/knowledge', headers=A, json=body)
    assert r.status_code == 201, r.text[:150]
    body['file_base64'] = base64.b64encode(bytes(5 * 1024 * 1024 + 1)).decode()
    assert c.post('/karna/knowledge', headers=A, json=body).status_code == 422


def provider(monkeypatch, handler):
    monkeypatch.setattr(get_settings(), 'groq_api_key', 'fake-key')
    client = httpx.Client
    monkeypatch.setattr(llm.httpx, 'Client', lambda **kw: client(transport=httpx.MockTransport(handler), **kw))


@pytest.mark.parametrize('status, hint', [(401, 'credentials'), (404, 'model'), (429, 'limit')])
def test_provider_errors(monkeypatch, status, hint):
    provider(monkeypatch, lambda req: httpx.Response(status, text='private'))
    with pytest.raises(llm.AIUnavailable, match=hint) as err:
        llm.complete([{'role': 'user', 'content': 'test'}])
    assert 'private' not in str(err.value)


@pytest.mark.parametrize('endpoint', ['stream', 'messages'])
def test_large_chat_retries_without_old_turns(c, monkeypatch, endpoint):
    ratelimit._hits.clear()
    prompts = []

    def reply(req):
        prompts.append(json.loads(req.content)['messages'])
        if len(prompts) == 2:
            return httpx.Response(413)
        return httpx.Response(200, text='data: {"choices":[{"delta":{"content":"OK"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n')

    provider(monkeypatch, reply)
    cid = c.post('/karna/conversations', headers=A).json()['id']
    url = f'/karna/conversations/{cid}'
    for question in ('first', 'second'):
        result = c.post(url + '/' + endpoint, headers=A, json={'content': question})
        assert result.is_success and 'OK' in result.text
        if endpoint == 'stream':
            assert '"type": "done"' in result.text
    assert 'omitted' in result.text
    assert prompts[2] == [prompts[1][0], prompts[1][-1]]
    assert len(c.get(url + '/messages', headers=A).json()) == 4


@pytest.mark.parametrize('status,code', [(400, 'model_decommissioned'), (404, 'model_not_found'), (200, None)])
def test_legacy_chat_model(c, monkeypatch, status, code):
    ratelimit._hits.clear()
    legacy = 'llama-3.3-70b-versatile'
    monkeypatch.setattr(get_settings(), 'groq_model', legacy)
    requests = []

    def reply(req):
        requests.append(json.loads(req.content))
        if len(requests) == 1 and code:
            return httpx.Response(status, json={'error': {'code': code}})
        return httpx.Response(200, text='data: {"choices":[{"delta":{"content":"Hello!"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n')

    provider(monkeypatch, reply)
    cid = c.post('/karna/conversations', headers=A).json()['id']
    url = f'/karna/conversations/{cid}'
    result = c.post(url + '/stream', headers=A, json={'content': 'hlo'})
    assert '"type": "done"' in result.text
    assert [p['model'] for p in requests] == ([legacy, 'openai/gpt-oss-120b'] if code else [legacy])
    assert requests[0]['messages'] == requests[-1]['messages']
    assert [m['content'] for m in c.get(url + '/messages', headers=A).json()] == ['hlo', 'Hello!']


def test_invalid_request_does_not_change_models(monkeypatch):
    monkeypatch.setattr(get_settings(), 'groq_model', 'llama-3.3-70b-versatile')
    calls = []

    def reject(req):
        calls.append(req)
        return httpx.Response(400, json={'error': {'code': 'invalid_request'}})

    provider(monkeypatch, reject)
    with pytest.raises(llm.AIUnavailable, match='HTTP 400'):
        llm.complete([{'role': 'user', 'content': 'hlo'}])
    assert len(calls) == 1


@pytest.mark.parametrize('vision,backup', [(False, 'openai/gpt-oss-120b'), (True, 'qwen/qwen3.8-27b')])
def test_custom_model_uses_matching_fallback(monkeypatch, vision, backup):
    models = []

    def reply(req):
        models.append(json.loads(req.content)['model'])
        if len(models) == 1:
            return httpx.Response(404)
        return httpx.Response(200, text='data: {"choices":[{"delta":{"content":"OK"},"finish_reason":"stop"}]}\n\n')

    provider(monkeypatch, reply)
    monkeypatch.setattr(get_settings(), 'groq_model', 'old-chat')
    override = 'old-vision' if vision else None
    assert llm.complete([{'role': 'user', 'content': 'test'}], model=override) == 'OK'
    assert models == [override or 'old-chat', backup]
