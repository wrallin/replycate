FROM oven/bun:1.4.5
WORKDIR /repo
COPY . .
RUN bun install --frozen-lockfile && bun pm cache rm
WORKDIR /repo/backend
EXPOSE 3002
CMD ["sh", "-c", "bun run db:init && exec bun run dev"]
