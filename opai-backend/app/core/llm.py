"""Server-only Groq adapter. Never commit incomplete output."""
import httpx
import json
from .config import get_settings

class AIUnavailable(Exception):
    pass


class PromptTooLarge(AIUnavailable):
    pass


def stream(messages, *, json_mode=False, max_tokens=4096, model=None):
    s = get_settings()
    key = s.groq_api_key.strip()
    if not key:
        raise AIUnavailable('AI is not configured. Ask the administrator to set GROQ_API_KEY.')
    providers = [(key, model or s.groq_model, 'https://api.groq.com/openai/v1')]  # model=: e.g. the vision model for photos
    for key, model, base in providers:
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
        except httpx.HTTPStatusError as exc:
            status = exc.response.status_code
            if status == 413:
                raise PromptTooLarge('Request too large. Shorten the question or deselect sources.') from None
            if status in (401, 403):
                raise AIUnavailable('Groq rejected the server credentials or permissions. Contact the administrator.') from None
            if status == 404:
                raise AIUnavailable('Groq model unavailable. Ask the administrator to check the configured model.') from None
            if status == 429:
                raise AIUnavailable('Groq usage limit reached. Please try again later.') from None
            raise AIUnavailable(f'Groq request failed (HTTP {status}). Please try again later.') from None
        except httpx.TimeoutException:
            raise AIUnavailable('AI response timed out. Please retry.') from None
        except (httpx.HTTPError, ValueError, TypeError, AttributeError, AIUnavailable):
            if emitted:
                raise AIUnavailable('AI response interrupted. Please retry.') from None
        if emitted:
            raise AIUnavailable('AI response interrupted. Please retry.')
    raise AIUnavailable('AI is unavailable. Check provider configuration or try again later.')


def complete(messages, *, json_mode=False, max_tokens=4096, model=None):
    return ''.join(stream(messages, json_mode=json_mode, max_tokens=max_tokens, model=model))
