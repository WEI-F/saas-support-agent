from functools import lru_cache

from langchain_openai import ChatOpenAI

from src.config.settings import settings

@lru_cache(maxsize=1)
def get_chat_model()->ChatOpenAI:
    return ChatOpenAI(
        model=settings.llm.model,
        base_url=settings.llm.base_url,
        api_key=settings.llm.api_key,
        temperature=settings.llm.temperature,
        max_tokens=settings.llm.max_tokens,
        streaming=settings.llm.streaming,
    )
