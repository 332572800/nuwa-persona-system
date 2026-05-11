import os

OPENAI_BASE_URL = os.getenv("LLM_BASE_URL", "http://220.250.27.13:54321/v1")
OPENAI_API_KEY = os.getenv("LLM_API_KEY", "EMPTY")
LLM_MODEL = os.getenv("LLM_MODEL", "Qwen3.5-35B-A3B")
