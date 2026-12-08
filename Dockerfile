FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM dependencies AS web-builder
ARG NEXT_PUBLIC_GAME_SERVER_URL
ENV NEXT_PUBLIC_GAME_SERVER_URL=${NEXT_PUBLIC_GAME_SERVER_URL}
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN npm run build && mkdir -p public

FROM node:22-alpine AS web
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
RUN mkdir -p .next && chown node:node .next
COPY --from=web-builder --chown=node:node /app/public ./public
COPY --from=web-builder --chown=node:node /app/.next/standalone ./
COPY --from=web-builder --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]

FROM node:22-alpine AS game-server
WORKDIR /app
ENV NODE_ENV=production
ENV GAME_SERVER_PORT=2567
COPY --from=dependencies --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node tsconfig.json ./
COPY --chown=node:node server ./server
COPY --chown=node:node shared ./shared
USER node
EXPOSE 2567
CMD ["npm", "run", "server"]
