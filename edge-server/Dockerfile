# Educational Platform Edge Server - Production Dockerfile
# This Dockerfile creates a production-ready container for deployment

FROM node:18-alpine AS builder

# Install build dependencies
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production && npm cache clean --force

# Production stage
FROM node:18-alpine

# Install runtime dependencies
RUN apk add --no-cache \
    sqlite \
    curl \
    bash \
    dumb-init \
    && rm -rf /var/cache/apk/*

# Create app directory
WORKDIR /app

# Create non-root user
RUN adduser -D -s /bin/bash -u 1001 eduplatform

# Copy node_modules from builder stage
COPY --from=builder /app/node_modules ./node_modules

# Copy application code
COPY --chown=eduplatform:eduplatform . .

# Create necessary directories with proper permissions
RUN mkdir -p \
    data \
    logs \
    public/uploads \
    public/materials \
    public/static \
    backups \
    && chown -R eduplatform:eduplatform /app

# Switch to non-root user
USER eduplatform

# Environment variables
ENV NODE_ENV=production
ENV PORT=3001
ENV DB_PATH=/app/data/edge.db
ENV LOG_LEVEL=info

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD curl -f http://localhost:3001/health || exit 1

# Expose port
EXPOSE 3001

# Volume for persistent data
VOLUME ["/app/data", "/app/logs", "/app/public"]

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start command
CMD ["node", "server.js"]