# Truffle Pigs (v2, wood/) as a static site: build with Vite, serve with nginx. Deployed on the NAS as truferos.fpardo.net (DESIGN §33).
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx vite build wood --base ./ --outDir /out --emptyOutDir

FROM nginx:1.27-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /out /usr/share/nginx/html
EXPOSE 80
