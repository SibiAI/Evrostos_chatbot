# Evrostos Health Chatbot

FastAPI and Groq-powered retrieval chatbot for Evrostos Health. The application
loads the local BGE embedding model and FAISS index, retrieves public website
knowledge, and generates concise answers through Groq.

## Local development

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set `GROQ_API_KEY` in `.env`. Never commit `.env`.

Start the app:

```powershell
python -m uvicorn src.api:app --host 127.0.0.1 --port 8000 --reload
```

Open `http://127.0.0.1:8000/`. Health check:
`http://127.0.0.1:8000/health`.

## Production configuration

Required:

- `GROQ_API_KEY`: Groq API credential.
- `GROQ_MODEL`: Groq model identifier.
- `ENVIRONMENT=production`
- `CORS_ORIGINS`: comma-separated exact HTTPS origins.
- `TRUSTED_HOSTS`: comma-separated application hosts.
- `ANALYTICS_TOKEN`: long random token for `/analytics` and session-message access.
- `SMTP_HOST`: SMTP server hostname.
- `SMTP_PORT`: SMTP port, usually `587` or `465`.
- `SMTP_USERNAME`: SMTP login username.
- `SMTP_PASSWORD`: SMTP login password or application password.
- `SMTP_FROM_EMAIL`: sender address shown on contact emails.
- `CONTACT_RECIPIENT_EMAIL`: destination address, default `info@evrostoshealth.com`.

Recommended:

- `REDIS_URL`: Redis connection URL for shared multi-instance rate limiting.
- `RATE_LIMIT_REQUESTS=30`
- `RATE_LIMIT_WINDOW_SECONDS=60`
- `RATE_LIMIT_STRICT=true` for fail-closed rate limiting when Redis is configured.
- `MAX_REQUEST_BODY_BYTES=65536`

The API hides Swagger/ReDoc/OpenAPI routes in production. Use `/health` only for
health checks.

## Docker

```powershell
docker build -t evrostos-chatbot .
docker run --rm -p 8000:8000 --env-file .env -e ENVIRONMENT=production evrostos-chatbot
```

## Azure deployment

Use Azure Container Apps or Azure App Service for Containers:

1. Create an Azure Container Registry.
2. Build and push the image:
   `az acr build --registry <registry-name> --image evrostos-chatbot:latest .`
3. Create the Container App or App Service and configure the image.
4. Store secrets in Azure Key Vault or App Service application settings:
   `GROQ_API_KEY`, `ANALYTICS_TOKEN`, and `REDIS_URL`.
5. Set `ENVIRONMENT=production`, `CORS_ORIGINS`, `TRUSTED_HOSTS`, and
   `PORT=8000`.
6. Configure HTTPS ingress and allow only the public origin and Azure health probe.
7. Set health probe path to `/health`.
8. Configure a managed Redis/Azure Cache if horizontal scaling is used.
9. Restrict `/analytics` and session-message routes with `ANALYTICS_TOKEN`.

## Verification

```powershell
python -m compileall -q src
python -m pytest -q
python -m pip check
```
