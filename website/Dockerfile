FROM oven/bun:1.4.5
WORKDIR /repo
COPY . .
RUN bun install --frozen-lockfile && bun pm cache rm
WORKDIR /repo/website
EXPOSE 3101
CMD ["bun", "run", "dev"]
