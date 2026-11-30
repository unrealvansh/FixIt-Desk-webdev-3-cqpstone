FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN mkdir -p logs && chown node:node logs
EXPOSE 5000
USER node
CMD ["node", "src/server.js"]
