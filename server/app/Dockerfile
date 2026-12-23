# Собирается на сервере из /opt/crm/app: worker.js и папка functions (их кладёт выкладка deploy-ps.yml)
FROM node:22-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY functions/package*.json functions/
RUN cd functions && npm install --omit=dev --no-audit --no-fund
COPY functions functions
COPY worker.js .
ENV NODE_ENV=production FUNCTIONS_DIR=/app/functions
USER node
EXPOSE 3000
CMD ["node", "worker.js"]
