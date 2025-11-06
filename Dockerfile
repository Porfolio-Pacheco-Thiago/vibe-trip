FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    curl \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Install uv
RUN curl -LsSf https://astral.sh/uv/install.sh | sh
ENV PATH="/root/.local/bin:$PATH"

# Copy everything (simpler, but less caching)
COPY . .

# Install all dependencies and the package
RUN uv pip install --system --no-cache -r requirements.txt && \
    uv pip install --system --no-cache .

# Create non-root user for security
RUN useradd --create-home --shell /bin/bash app && chown -R app:app /app
USER app

# Expose port
EXPOSE 8000

# Set environment variables
ENV PYTHONPATH=/app/src
ENV PYTHONUNBUFFERED=1

# Health check
HEALTHCHECK --interval=10m --timeout=30m --start-period=5m --retries=3 \
    CMD curl -f http://localhost:8000/api/v1/health || exit 1

# Create data and uploads directories and make scripts executable
RUN mkdir -p /app/data /app/uploads/establishments /app/uploads/activities && \
    chmod +x /app/start.sh && \
    chmod +x /app/scripts/*.py && \
    chown -R app:app /app/data /app/uploads

# Start the application
CMD ["bash", "/app/start.sh"]

# Force Dokploy rebuild
ARG BUILD_VERSION=1
