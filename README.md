# PGMEI Solver (Automação DAS)

Este repositório contém um bot automatizado que verifica a situação e faz o download do DAS MEI (Simples Nacional) utilizando `puppeteer-real-browser` para contornar sistemas de segurança (anti-bot) da Receita Federal.

## Como funciona?
O script realiza um **warm-up** inicial acessando o UOL. Isso faz com que o navegador crie cookies e um histórico básico, fazendo com que ele pareça um usuário humano real. Em seguida, ele navega para o PGMEI, preenche o CNPJ e baixa o DAS ou avisa se ele já foi pago.

O código usa a propriedade `headless: false` (o navegador precisa renderizar a interface). Para rodar em servidores (homelabs) sem interface gráfica, a imagem Docker foi preparada com o pacote `Xvfb`, que simula um monitor virtual.

## Pré-requisitos
- [Docker](https://www.docker.com/) e [Docker Compose](https://docs.docker.com/compose/) instalados.
  ```text
  Se você for rodar este projeto no seu computador (Windows ou Mac) em vez de um servidor/homelab, lembre-se de abrir o aplicativo **Docker Desktop** antes de tentar subir os containers.
  ```

## Configuração

1. Clone o repositório.
2. Copie o arquivo de exemplo do ambiente:
   ```bash
   cp .env.example .env
   ```
3. Edite o `.env` e coloque o seu CNPJ:
   ```env
   CNPJ="SEU_CNPJ_AQUI_APENAS_NUMEROS"
   ```

## Como Rodar (Modo Containerizado)

Para subir o container no seu homelab em modo "adormecido" (background):
```bash
docker-compose up -d
```

Sempre que precisar consultar ou baixar o DAS do mês, execute o script lá dentro:
```bash
docker exec pgmei-solver npm start
```

O script salvará eventuais boletos, prints de tela e um arquivo `resultado.json` dentro da raiz do projeto.
