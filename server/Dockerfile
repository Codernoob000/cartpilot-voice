# Voice server: Node 20 + ffmpeg. No npm dependencies.
FROM node:20-alpine
RUN apk add --no-cache ffmpeg
WORKDIR /srv
COPY package.json voice.js handlers.js ./
EXPOSE 8787
CMD ["node", "voice.js"]
