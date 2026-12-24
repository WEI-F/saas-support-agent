from langchain.agents import create_agent

from src.agents.model.client import get_chat_model


async def init_my_agent(checkpointer):
    """初始化agent"""
    model = get_chat_model()

    agent = create_agent(
        model=model,
        tools=[],
        checkpointer=checkpointer,
    )
    return agent
