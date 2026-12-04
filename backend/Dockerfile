# Imagem do backend (alternativa ao Render nativo: Railway, Fly.io, VPS…)
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY src/db/migrations ./src/db/migrations
COPY content ./content
# roda sem privilégios de root
USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
