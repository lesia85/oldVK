FROM node:24-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
COPY prisma ./prisma
RUN npm install && npm run db:generate
COPY src ./src
ENV HOST=0.0.0.0
EXPOSE 3000
CMD ["sh", "-c", "npm run db:push && npm run db:seed && npm start"]
