FROM mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199
WORKDIR /game
COPY package.json package-lock.json ./
COPY docker-test/package.json docker-test/package-lock.json docker-test/
RUN npm ci --ignore-scripts && npm ci --ignore-scripts --prefix docker-test
COPY server.js ./
COPY tools/site.js tools/
COPY fonts fonts
COPY public public
COPY src src
COPY docker-test/player.js docker-test/
ENTRYPOINT ["node", "docker-test/player.js"]
