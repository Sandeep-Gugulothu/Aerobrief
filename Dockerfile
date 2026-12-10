FROM node:22-bookworm-slim AS base

# Install CMake, g++, and pnpm for C++17 Context Engine + Next.js
RUN apt-get update && apt-get install -y --no-install-recommends \
    cmake \
    g++ \
    make \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable

WORKDIR /app

# Install dependencies
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Copy source
COPY . .

# Build & test C++17 engine
RUN cmake -B cpp/build -S cpp \
  && cmake --build cpp/build \
  && ctest --test-dir cpp/build --output-on-failure

# Build Next.js app
RUN pnpm build

EXPOSE 3000
ENV NODE_ENV=production
ENV RELATE_STORE_PATH=/app/relate-store/aerobrief-sandeep.rl

CMD ["pnpm", "start"]
