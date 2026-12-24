"""Server-only Groq adapter. Never commit incomplete output."""
import httpx
import json
import logging
from .config import get_settings

class AIUnavailable(Exception):
    pass


# Used when the configured model is gone (Groq answers 404), e.g. an old GROQ_MODEL left in Render.
FALLBACK_MODEL = 'openai/gpt-oss-120b'
FALLBACK_VISION_MODEL = 'qwen/qwen3.8-27b'


def stream(messages, *, json_mode=False, max_tokens=4096, model=None):
    s = get_settings()
    wanted = model or s.groq_model
    backup = FALLBACK_VISION_MODEL if model else FALLBACK_MODEL  # model= is only passed for photos
    names = dict.fromkeys([wanted, backup])
    providers = [(s.groq_api_key, name, 'https://api.groq.com/openai/v1') for name in names]
    for key, model, base in providers:
        if not key:
            continue
        emitted = False
        try:
            payload = {'model': model, 'messages': messages, 'stream': True, 'temperature': 0.3, 'max_tokens': max_tokens}
            if json_mode:
                payload['response_format'] = {'type': 'json_object'}
            with httpx.Client(timeout=s.llm_timeout_s) as client:
                with client.stream('POST', base + '/chat/completions', json=payload, headers={'Authorization': f'Bearer {key}'}) as response:
                    response.raise_for_status()
                    finished = False
                    for line in response.iter_lines():
                        if not line.startswith('data:'):
                            continue
                        raw = line[5:].strip()
                        if raw == '[DONE]':
                            finished = True
                            break
                        obj = json.loads(raw)
                        if obj.get('error'):
                            raise AIUnavailable()
                        for choice in obj.get('choices', []):
                            delta = choice.get('delta', {}).get('content')
                            if isinstance(delta, str) and delta:
                                emitted = True
                                yield delta
                            if choice.get('finish_reason') == 'stop':
                                finished = True
                            elif choice.get('finish_reason') not in (None, 'stop'):
                                raise AIUnavailable()
                    if emitted and finished:
                        return
        except (httpx.HTTPError, ValueError, TypeError, AttributeError, AIUnavailable) as error:
            logging.getLogger('opai').warning('AI request failed for model %s: %s', model, type(error).__name__)
            if emitted:
                raise AIUnavailable('AI response interrupted. Please retry.') from None
            if not (isinstance(error, httpx.HTTPStatusError) and error.response.status_code == 404):
                break
        if emitted:
            raise AIUnavailable('AI response interrupted. Please retry.')
    raise AIUnavailable('AI is unavailable. Check provider configuration or try again later.')


def complete(messages, *, json_mode=False, max_tokens=4096, model=None):
    return ''.join(stream(messages, json_mode=json_mode, max_tokens=max_tokens, model=model))
