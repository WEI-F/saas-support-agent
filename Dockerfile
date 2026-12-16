FROM python:3.13-slim
WORKDIR /app

# 1. 从清华源装 uv（不再依赖 ghcr.io 的 uv 镜像）
RUN pip install --no-cache-dir -i https://pypi.tuna.tsinghua.edu.cn/simple uv

# 2. 用 uv.lock 精确装依赖（同样走清华源）
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project \
    --default-index https://pypi.tuna.tsinghua.edu.cn/simple

# 3. 复制代码
COPY src ./src

ENV PATH="/app/.venv/bin:$PATH"
EXPOSE 8000
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]