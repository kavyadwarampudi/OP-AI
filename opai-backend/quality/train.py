"""Offline SmolLM2 LoRA pilot. Run in a separate environment from the API."""
import argparse
import json
from pathlib import Path

import torch
from peft import LoraConfig, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer

from evaluate import rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('model', type=Path, help='Local SmolLM2-135M-Instruct folder')
    parser.add_argument('output', type=Path, help='New directory for pilot adapter')
    args = parser.parse_args()
    if args.output.exists():
        parser.error('Choose a new output directory.')
    torch.manual_seed(42)
    torch.set_num_threads(4)
    tokenizer = AutoTokenizer.from_pretrained(args.model, local_files_only=True)
    base = AutoModelForCausalLM.from_pretrained(args.model, local_files_only=True, use_safetensors=True)
    model = get_peft_model(base, LoraConfig(task_type='CAUSAL_LM', r=8, lora_alpha=16,
                                            target_modules=['q_proj', 'v_proj']))
    model.train()
    optimizer = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=0.0002)
    data = rows('train-draft.jsonl')
    for step, record in enumerate(data, 1):
        messages = record['messages']
        prefix = tokenizer.apply_chat_template(messages[:-1], add_generation_prompt=True)
        ids = tokenizer.apply_chat_template(messages)
        if ids[:len(prefix)] != prefix or len(ids) <= len(prefix):
            raise ValueError('Chat template mismatch')
        inputs = torch.tensor([ids])
        labels = inputs.clone()
        labels[:, :len(prefix)] = -100
        optimizer.zero_grad()
        loss = model(input_ids=inputs, labels=labels, use_cache=False).loss
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1, error_if_nonfinite=True)
        optimizer.step()
        print(step, loss.item(), flush=True)
    model.peft_config['default'].base_model_name_or_path = 'HuggingFaceTB/SmolLM2-135M-Instruct'
    model.save_pretrained(args.output, safe_serialization=True)
    model.eval()
    with torch.no_grad(), (args.output / 'comparison.jsonl').open('x', encoding='utf8') as out:
        for case in rows('holdout.jsonl'):
            if case['sources'] or case['history']:
                continue
            x = tokenizer.apply_chat_template([{'role':'user','content':case['question']}],
                                              add_generation_prompt=True, return_tensors='pt')
            def reply():
                output = model.generate(x, attention_mask=torch.ones_like(x), max_new_tokens=48, do_sample=False)
                return tokenizer.decode(output[0, x.shape[1]:], skip_special_tokens=True)
            with model.disable_adapter():
                baseline = reply()
            print(json.dumps(dict(case, baseline=baseline, candidate=reply()), ensure_ascii=False), file=out, flush=True)


if __name__ == '__main__':
    main()
