# Build stage
FROM node:22-alpine AS build

WORKDIR /app

# Copiar manifests y lockfile
COPY package*.json ./

# Instalar dependencias reproducibles
RUN npm ci

# Declarar ARG y ENV antes de copiar el código y compilar
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

# Copiar el código fuente y compilar con la variable inyectada
COPY . .
RUN npm run build

# Production stage con Nginx
FROM nginx:alpine

# Copiar la build de Vite a la carpeta pública de Nginx
COPY --from=build /app/dist /usr/share/nginx/html

# Configuración para SPA (React Router) sin cachear index.html entre despliegues
RUN printf '%s\n' \
    'server {' \
    '    listen 80;' \
    '    root /usr/share/nginx/html;' \
    '    index index.html;' \
    '    location = /index.html {' \
    '        add_header Cache-Control "no-store, no-cache, must-revalidate";' \
    '    }' \
    '    location /assets/ {' \
    '        try_files $uri =404;' \
    '    }' \
    '    location / {' \
    '        try_files $uri $uri/ /index.html;' \
    '    }' \
    '}' > /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
