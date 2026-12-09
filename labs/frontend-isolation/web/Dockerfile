FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY serve.mjs ./
ENV PORT=8080
EXPOSE 8080
USER node
CMD ["node", "serve.mjs"]
