# One image for the whole app: the Go server serves the API and the built frontend.

# 1. Build the frontend.
FROM node:26-alpine AS frontend
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2. Build the backend as a static binary.
FROM golang:1.27-alpine AS backend
WORKDIR /src
# No module download step: the backend uses only the standard library.
COPY backend/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

# 3. Run both from a small image as a non-root user.
FROM alpine:3
WORKDIR /app
COPY --from=backend /out/server ./server
COPY --from=frontend /src/dist ./static
ENV PORT=8080 \
    STATIC_DIR=/app/static
EXPOSE 8080
USER nobody
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:8080/healthz || exit 1
ENTRYPOINT ["/app/server"]
