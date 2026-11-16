FROM node:24-bookworm-slim
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
WORKDIR /repo/backend
EXPOSE 3002
CMD ["sh", "-c", "pnpm db:init && exec pnpm dev"]
