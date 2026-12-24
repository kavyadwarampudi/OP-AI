"""Server-only Groq adapter. Never commit incomplete output."""
import json
import logging

import httpx

from .config import DEFAULT_CHAT_MODEL, DEFAULT_VISION_MODEL, get_settings

log = logging.getLogger(__name__)

class AIUnavailable(Exception):
    pass


class PromptTooLarge(AIUnavailable):
    pass


def stream(messages, *, json_mode=False, max_tokens=4096, model=None):
    s = get_settings()
    key = s.groq_api_key.strip()
    if not key:
        raise AIUnavailable('AI is not configured. Ask the administrator to set GROQ_API_KEY.')
    # Explicit model overrides are used for timetable photos. Never retry
    # a vision request with the text-only chat model.
    backup = DEFAULT_VISION_MODEL if model is not None else DEFAULT_CHAT_MODEL
    selected = (model if model is not None else s.groq_model).strip() or backup
    candidates = list(dict.fromkeys([selected, backup]))
    base = 'https://api.groq.com/openai/v1'
    for index, model in enumerate(candidates):
        unavailable_model = False
        emitted = False
        try:
            payload = {'model': model, 'messages': messages, 'stream': True, 'temperature': 0.3, 'max_tokens': max_tokens}
            if model == 'openai/gpt-oss-120b':
                payload['reasoning_effort'] = 'low'
            if json_mode:
                payload['response_format'] = {'type': 'json_object'}
            with httpx.Client(timeout=s.llm_timeout_s) as client:
                with client.stream('POST', base + '/chat/completions', json=payload, headers={'Authorization': f'Bearer {key}'}) as response:
                    if response.status_code in (400, 404):
                        response.read()
                        try:
                            code = response.json().get('error', {}).get('code')
                        except (ValueError, AttributeError):
                            code = None
                        unavailable_model = code in ('model_decommissioned', 'model_not_found') or response.status_code == 404
                        if unavailable_model and index + 1 < len(candidates):
                            log.warning('Groq model %s unavailable. Retrying with %s', model, backup)
                            continue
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
        except httpx.HTTPStatusError as exc:
            status = exc.response.status_code
            log.warning('Groq request for model %s failed with HTTP %s', model, status)
            if status == 413:
                raise PromptTooLarge('Request too large. Shorten the question or deselect sources.') from None
            if status in (401, 403):
                raise AIUnavailable('Groq rejected the server credentials or permissions. Contact the administrator.') from None
            if unavailable_model:
                raise AIUnavailable('Groq model unavailable. Ask the administrator to check the configured model.') from None
            if status == 429:
                raise AIUnavailable('Groq usage limit reached. Please try again later.') from None
            raise AIUnavailable(f'Groq request failed (HTTP {status}). Please try again later.') from None
        except httpx.TimeoutException:
            raise AIUnavailable('AI response timed out. Please retry.') from None
        except (httpx.HTTPError, ValueError, TypeError, AttributeError, AIUnavailable) as error:
            log.warning('AI request failed for model %s: %s', model, type(error).__name__)
            if emitted:
                raise AIUnavailable('AI response interrupted. Please retry.') from None
        if emitted:
            raise AIUnavailable('AI response interrupted. Please retry.')
    raise AIUnavailable('AI is unavailable. Check provider configuration or try again later.')


def complete(messages, *, json_mode=False, max_tokens=4096, model=None):
    return ''.join(stream(messages, json_mode=json_mode, max_tokens=max_tokens, model=model))
