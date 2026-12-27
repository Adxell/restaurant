FROM docker.io/library/node:26-alpine AS dev
WORKDIR /app
RUN chown node:node /app
# Not root, so files generated in the mounted src folder stay editable (uid 1000).
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci
COPY --chown=node:node . .
EXPOSE 5173
CMD ["npm", "run", "dev"]
