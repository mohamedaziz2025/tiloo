# Serveur Metro pour ouvrir l'app dans Expo Go depuis le serveur.
# Il est exposé par un domaine HTTPS fixe (EXPO_PACKAGER_PROXY_URL), sans tunnel tiers.
FROM node:22-alpine
WORKDIR /app
ENV CI=1 EXPO_NO_TELEMETRY=1 NODE_ENV=development
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG EXPO_PUBLIC_API_URL=https://tiloo.72-62-71-97.sslip.io/api
ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL
ARG METRO_PORT=8112
ENV METRO_PORT=$METRO_PORT
EXPOSE 8112
HEALTHCHECK --interval=30s --timeout=8s --start-period=180s --retries=5 CMD wget -qO- http://127.0.0.1:${METRO_PORT}/ >/dev/null || exit 1
CMD ["sh", "-c", "npx expo start --port ${METRO_PORT} --clear"]
