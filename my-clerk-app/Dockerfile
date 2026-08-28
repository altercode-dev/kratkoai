# syntax=docker/dockerfile:1

# KratkoAI dashboard — static export served by nginx.
#
# NEXT_PUBLIC_* values are compiled into the bundle, so they are build
# arguments rather than runtime environment: a static export has no server to
# read them at request time.

FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm install

COPY . .

ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_KEYCLOAK_URL
ARG NEXT_PUBLIC_KEYCLOAK_REALM
ARG NEXT_PUBLIC_KEYCLOAK_CLIENT_ID

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_KEYCLOAK_URL=$NEXT_PUBLIC_KEYCLOAK_URL \
    NEXT_PUBLIC_KEYCLOAK_REALM=$NEXT_PUBLIC_KEYCLOAK_REALM \
    NEXT_PUBLIC_KEYCLOAK_CLIENT_ID=$NEXT_PUBLIC_KEYCLOAK_CLIENT_ID

# Deliberately NOT set: NEXT_PUBLIC_DEV_AUTH. Enabling it here would ship an
# authentication bypass. The dashboard shows a warning banner when it is on,
# which is the second line of defence.

RUN npx tsc --noEmit
RUN npm run build

FROM nginx:alpine AS runtime

COPY --from=build /app/out /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
