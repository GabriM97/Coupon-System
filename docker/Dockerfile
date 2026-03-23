FROM node:24-alpine

WORKDIR /app

# copy and install dependencies
COPY package.json package-lock.json ./
RUN npm ci

# copy db schema, migrations and configuration
COPY db ./db/
COPY prisma.config.ts ./

# copy app files
COPY src ./src/

# generate db client
COPY .env ./
RUN npm run db:generate
RUN rm .env

# copy typescript config and build app
COPY tsconfig.json ./
RUN npm run build

# run db migrations and start the application
CMD ["sh", "-c", "npm run db:migrate:prod && npm start"]