FROM node:24-bookworm-slim
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
EXPOSE 3101
CMD ["pnpm", "--filter", "@allied-chatting/website", "dev"]
