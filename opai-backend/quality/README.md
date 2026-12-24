# KARNA profile and search rollout

Deploy the API and React build together. Profile settings and votes use the existing user_data table. No schema change is needed. Saved course and goal go to Groq with each future question. Reset them in Personalize. Deleting a conversation removes its votes. Ratings are private feedback and never enter training automatically.

Recall uses ten recent turns and up to two older pairs with overlapping words from the last 100 messages in that chat. Cross-chat retrieval still requires enabling Past chats.

For optional public searches set BRAVE_SEARCH_API_KEY on the backend only and restart. Confirm your provider plan permits AI use and storage of snippets in history before enabling. Only keywords in the separate search field are sent to Brave on a manual send. Source excerpts and links are sent to Groq and saved with the answer. Test a normal question first, then a search, then reopen the conversation to verify links and ratings. With no key, searches return an error and ordinary chat stays available.

## Quality pilot

Run from opai-backend. Validate the synthetic examples offline with the API environment.

    python quality/evaluate.py

Optional Groq prompt comparison uses quota and sends synthetic test cases. Use a fresh output path. Omit --limit to run all 12 cases.

    python quality/evaluate.py --live --limit 2 --output pilot.jsonl

This compares the system prompt with and without candidate.txt, using simulated history and evidence. Grade each answer against its rubric. It does not evaluate the LoRA adapter or the deployed API.

## Separate CPU experiment

In a separate Python 3.12 environment install torch 2.6.0 (CPU), transformers 4.51.3 and peft 0.15.2. Use a local HuggingFaceTB/SmolLM2-135M-Instruct snapshot with safetensors weights and tokenizer. Keep model files and outputs outside the repository.

    python quality/train.py /path/to/snapshot /path/to/new-output

The script trains a rank-8 adapter on assistant tokens for one epoch with 16 synthetic examples. It compares greedy responses with and without the adapter on nine standalone held-out prompts. Three cases needing history or retrieval are reserved for the prompt evaluator.

Pilot result — unsuitable for deployment. The adapter repeated a Tenglish question and suggested subtracting four for 5x - 4 = 21. Expand and independently review training data before further experiments. No student records are included. This adapter is specific to SmolLM2 and cannot be applied to KARNA's hosted GPT-OSS model.
