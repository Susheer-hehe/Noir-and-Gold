FROM node:22-bookworm AS build
WORKDIR /app

COPY package.json ./
COPY noir-and-gold-backend/package*.json noir-and-gold-backend/prisma.config.ts ./noir-and-gold-backend/
COPY noir-and-gold-backend/prisma ./noir-and-gold-backend/prisma
COPY noir-and-gold-frontend/package*.json ./noir-and-gold-frontend/
RUN npm run setup

COPY noir-and-gold-backend ./noir-and-gold-backend
COPY noir-and-gold-frontend ./noir-and-gold-frontend
RUN npm run build && npm --prefix noir-and-gold-backend prune --omit=dev --ignore-scripts

FROM node:22-bookworm-slim
ENV NODE_ENV=production API_HOST=0.0.0.0 PORT=3000
WORKDIR /app/noir-and-gold-backend
COPY --from=build /app/noir-and-gold-backend/dist ./dist
COPY --from=build /app/noir-and-gold-backend/database/migrations ./database/migrations
COPY --from=build /app/noir-and-gold-backend/node_modules ./node_modules
COPY --from=build /app/noir-and-gold-frontend/dist /app/noir-and-gold-frontend/dist
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
