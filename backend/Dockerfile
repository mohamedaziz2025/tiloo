# API Tiloo (Express + MongoDB). ffmpeg génère les vidéos et musiques de démonstration.
FROM node:22-alpine
RUN apk add --no-cache ffmpeg tzdata wget
WORKDIR /app
ENV NODE_ENV=production TZ=Europe/Paris PORT=4000 UPLOADS_DIR=/app/uploads
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY src ./src
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=8s --start-period=40s --retries=5 CMD wget -qO- http://127.0.0.1:4000/api/health >/dev/null || exit 1
CMD ["node", "src/index.js"]
