# Stage 1: Build React + TypeScript SPA
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# Stage 2: Build Go REST API server
FROM golang:1.26-alpine AS backend-builder
WORKDIR /app/backend

COPY backend/go.mod ./
COPY backend/ ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/calculator ./cmd/server

# Stage 3: Minimal non-root runtime serving both SPA and API
FROM alpine:3.21
RUN adduser -D -H -s /sbin/nologin app

WORKDIR /app
COPY --from=backend-builder /out/calculator /app/calculator
COPY --from=frontend-builder /app/frontend/dist /app/static

ENV PORT=8080 \
    STATIC_DIR=/app/static

EXPOSE 8080
USER app

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1

ENTRYPOINT ["/app/calculator"]
