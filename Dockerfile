FROM node:20-bookworm

# Instala o Chromium e as dependências visuais (X11/Xvfb) necessárias 
# para rodar o Puppeteer com headless: false em um servidor sem monitor
RUN apt-get update && apt-get install -y \
    wget \
    gnupg \
    xvfb \
    libnss3 \
    libxss1 \
    libasound2 \
    libatk-bridge2.0-0 \
    libgtk-3-0 \
    chromium \
    && rm -rf /var/lib/apt/lists/*

# Cria o diretório do app e de perfil do chrome
WORKDIR /app
RUN mkdir -p /home/chrome/profile && chmod -R 777 /home/chrome

# Copia os arquivos de configuração do NPM
COPY package*.json ./

# Instala as dependências
RUN npm install

# Copia o resto do código
COPY . .

# O xvfb-run simula um display virtual para que o "headless: false" funcione no Linux
CMD ["xvfb-run", "--auto-servernum", "node", "pgmei.js"]
