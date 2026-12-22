# Travel Itinerary Builder — app + accounts server in one image
FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /app

# no dependencies are required; nodemailer is optional and installed only if asked for
COPY server/package.json server/package.json
COPY server/server.js server/server.js
COPY server/config.example.json server/config.example.json
COPY VERSION VERSION
COPY app/ app/

RUN mkdir -p server/data && addgroup -S app && adduser -S app -G app && chown -R app:app /app
USER app

ENV PORT=8080
ENV DATA_DIR=/app/server/data
ENV APP_DIR=/app/app
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1

WORKDIR /app/server
CMD ["node", "server.js"]
