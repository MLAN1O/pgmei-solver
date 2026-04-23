// =====================================================
// DEPENDÊNCIAS
// =====================================================
try { require('dotenv').config(); } catch (e) { } // Configure o .env com seu CNPJ antes de executar

const fs = require('fs');
const { connect } = require("puppeteer-real-browser");

// =====================================================
// URL SIMPLES NACIONAL + CNPJ
// =====================================================
const PGMEI_URL = "https://www8.receita.fazenda.gov.br/SimplesNacional/Aplicacoes/ATSPO/pgmei.app/Identificacao";
const CNPJ = process.env.CNPJ || "12345678901234"; // Se o .env não existir, usa este como fallback

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getMesAnterior() {
  const hoje = new Date();
  hoje.setMonth(hoje.getMonth() - 1);
  const ano = hoje.getFullYear();
  const mes = String(hoje.getMonth() + 1).padStart(2, '0');
  return `${ano}${mes}`;
}

async function run() {
  const { browser, page } = await connect({
    headless: false,
    turnstile: true,
    userDataDir: "/home/chrome/profile",
    connectOption: { defaultViewport: null },
    args: [
      "--no-sandbox",
      "--disable-ipv6",
      "--disable-dev-shm-usage",
    ],
  });

  const mesAnterior = getMesAnterior();
  const ANO_CALENDARIO = mesAnterior.substring(0, 4);
  let client = null;

  // Cria a pasta de resultados se não existir
  if (!fs.existsSync('/app/resultados')) {
    fs.mkdirSync('/app/resultados', { recursive: true });
  }

  try {
    console.log("🧠 Iniciando sessão estável e realista...");
    page.setDefaultNavigationTimeout(120000);

    // =====================================================
    // WARM-UP UOL PARA CAPTURAR COOKIES (AQUECIMENTO DO BOT)
    // =====================================================
    console.log("🌐 Warm-up no UOL...");
    try {
      await page.goto("https://www.uol.com.br", {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      await sleep(5000);
    } catch (e) {
      console.log("⚠️ UOL demorou ou falhou, seguindo o fluxo...");
    }

    // =====================================================
    // 2️⃣ ACESSO AO PGMEI
    // =====================================================
    console.log("🚀 Indo para o PGMEI...");
    let carregou = false;
    try {
      await page.goto(PGMEI_URL, {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      carregou = true;
    } catch (e) {
      console.log("❌ Falha ao carregar PGMEI:", e.message);
    }

    if (!carregou) {
      console.log("❌ PGMEI não carregou. Abortando.");
      await salvarErro("ERRO_CARREGAMENTO", "PGMEI não carregou", page);
      return;
    }

    // =====================================================
    // 3️⃣ PAUSA DE LEITURA + SCROLL
    // =====================================================
    console.log("👀 Lendo a página...");
    await sleep(7000);

    await page.evaluate(() => window.scrollBy(0, 250));
    await sleep(1500);
    await page.evaluate(() => window.scrollBy(0, -120));
    await sleep(1500);

    // =====================================================
    // 4️⃣ PREENCHER CNPJ
    // =====================================================
    console.log(`✍️ Preenchendo CNPJ: ${CNPJ}...`);
    await page.waitForSelector("#cnpj", { timeout: 30000 });

    const cnpjInput = await page.$("#cnpj");
    const box = await cnpjInput.boundingBox();

    // Movimento humano até o campo
    await page.mouse.move(
      box.x + 10 + Math.random() * 20,
      box.y + 5 + Math.random() * 10,
      { steps: 18 }
    );

    await page.mouse.down();
    await sleep(120 + Math.random() * 100);
    await page.mouse.up();

    // Formata CNPJ
    const cnpjFormatado = CNPJ.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');

    for (const char of cnpjFormatado) {
      await page.keyboard.type(char);
      await sleep(80 + Math.random() * 120);
    }

    await sleep(3000);

    // =====================================================
    // 5️⃣ CLICAR EM CONTINUAR
    // =====================================================
    console.log("🖱️ Clicando em Continuar...");
    const btn = await page.$("#continuar");
    const btnBox = await btn.boundingBox();

    // Aproximação
    await page.mouse.move(
      btnBox.x - 40,
      btnBox.y + 30,
      { steps: 20 }
    );
    await sleep(600);

    // Ajuste fino
    await page.mouse.move(
      btnBox.x + btnBox.width / 2 + (Math.random() * 6 - 3),
      btnBox.y + btnBox.height / 2 + (Math.random() * 6 - 3),
      { steps: 25 }
    );

    await sleep(300 + Math.random() * 400);
    await page.mouse.down();
    await sleep(140 + Math.random() * 80);
    await page.mouse.up();

    // =====================================================
    // 6️⃣ AGUARDAR E VERIFICAR NAVEGAÇÃO
    // =====================================================
    console.log("⏳ Aguardando resposta do servidor...");
    await sleep(5000);

    const urlAtual = page.url();
    console.log(`📍 URL atual: ${urlAtual}`);

    if (urlAtual.includes('/Identificacao')) {
      console.log("❌ Ainda na página de identificação - hCaptcha pode ter bloqueado");
      await salvarErro("CAPTCHA_BLOQUEADO", "Não passou da identificação", page);
      return;
    }

    console.log("✅ Passou do hCaptcha!");

    // =====================================================
    // 7️⃣ NAVEGAÇÃO NO MENU
    // =====================================================
    console.log("🧭 Navegando para emissão...");
    await sleep(2000);

    // Verifica menu mobile
    const menuToggle = await page.$('button.navbar-toggle');
    if (menuToggle) {
      const isVisible = await page.evaluate(el => {
        return window.getComputedStyle(el).display !== 'none';
      }, menuToggle);

      if (isVisible) {
        console.log("📱 Abrindo menu mobile...");
        await menuToggle.click();
        await sleep(1000);
      }
    }

    // Clica em emissão
    console.log("🎯 Clicando em 'Emitir guia de pagamento'...");
    const linkEmissao = await page.waitForSelector('a[href*="emissao"]', { timeout: 10000 });
    await linkEmissao.click();
    await sleep(3000);

    // =====================================================
    // 8️⃣ SELEÇÃO DE ANO
    // =====================================================
    console.log(`📅 Selecionando ano ${ANO_CALENDARIO}...`);
    await page.waitForSelector('button[data-id="anoCalendarioSelect"]', { timeout: 10000 });
    await page.click('button[data-id="anoCalendarioSelect"]');
    await sleep(1000);

    const anoSelecionado = await page.evaluate((ano) => {
      const opcoes = document.querySelectorAll('.dropdown-menu li a');
      for (const opcao of opcoes) {
        if (opcao.textContent.trim().includes(ano)) {
          opcao.click();
          return true;
        }
      }
      return false;
    }, ANO_CALENDARIO);

    if (!anoSelecionado) {
      await salvarErro("ANO_NAO_ENCONTRADO", `Ano ${ANO_CALENDARIO} não disponível`, page);
      return;
    }

    await sleep(1000);

    // Confirma ano
    console.log("✅ Confirmando ano...");
    await page.click('button[type="submit"].btn-success');
    await sleep(3000);

    // =====================================================
    // 9️⃣ SELEÇÃO DO MÊS
    // =====================================================
    console.log(`📆 Selecionando mês ${mesAnterior}...`);

    await page.waitForSelector('input.paSelecionado', { timeout: 10000 });

    const checkboxMarcado = await page.evaluate((mes) => {
      const checkbox = document.querySelector(`input.paSelecionado[value="${mes}"]`);
      if (checkbox) {
        checkbox.click();
        return true;
      }
      return false;
    }, mesAnterior);

    if (!checkboxMarcado) {
      const mesesDisponiveis = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('input.paSelecionado')).map(cb => cb.value);
      });
      console.log(`❌ Mês ${mesAnterior} não disponível. Disponíveis: ${mesesDisponiveis.join(', ')}`);
      await salvarErro("MES_NAO_DISPONIVEL", `Mês ${mesAnterior} indisponível`, page);
      return;
    }

    await sleep(1500);

    // =====================================================
    // 🔟 GERAR DAS
    // =====================================================
    console.log("⚙️ Clicando em Apurar/Gerar DAS...");
    const botaoClicado = await page.evaluate(() => {
      const botoes = Array.from(document.querySelectorAll('button'));
      const botaoGerar = botoes.find(btn =>
        btn.textContent.includes('Apurar') || btn.textContent.includes('Gerar')
      );
      if (botaoGerar) {
        botaoGerar.click();
        return true;
      }
      return false;
    });

    if (!botaoClicado) {
      await salvarErro("BOTAO_GERAR_NAO_ENCONTRADO", "Botão Gerar DAS não encontrado", page);
      return;
    }

    await sleep(5000);

    // =====================================================
    // 1️⃣1️⃣ VERIFICAR SE JÁ FOI PAGA
    // =====================================================
    console.log("🔍 Verificando se DAS já foi paga...");

    const mensagemPagamento = await page.evaluate(() => {
      // Procura notificações
      const notificacoes = document.querySelectorAll('.alert, .notification, [class*="toast"], [class*="modal"], .swal-text');

      for (const notif of notificacoes) {
        const texto = notif.textContent || '';
        if (texto.includes('Já existe pagamento') ||
          texto.includes('já foi pago') ||
          texto.includes('Não será gerado DAS')) {
          return texto.trim();
        }
      }

      // Procura em modals
      const modals = document.querySelectorAll('.modal-body, .popup-content');
      for (const modal of modals) {
        const texto = modal.textContent || '';
        if (texto.includes('Já existe pagamento')) {
          return texto.trim();
        }
      }

      return null;
    });

    if (mensagemPagamento) {
      console.log("💰 DAS já foi paga!");
      console.log(`📋 Mensagem: ${mensagemPagamento}`);

      // Extrai PA
      const matchPA = mensagemPagamento.match(/PA:\s*(\d{2}\/\d{4})/);
      const periodoApuracao = matchPA ? matchPA[1] : 'N/A';

      // Screenshot
      const screenshotPath = `/app/resultados/DAS_ja_paga_${mesAnterior}.png`;
      await page.screenshot({
        path: screenshotPath,
        fullPage: true
      });

      // Resultado
      const resultado = {
        sucesso: false,
        motivo: 'DAS_JA_PAGA',
        cnpj: CNPJ,
        mes_referencia: mesAnterior,
        periodo_apuracao: periodoApuracao,
        mensagem: mensagemPagamento,
        screenshot: screenshotPath,
        data_consulta: new Date().toISOString()
      };

      console.log("📊 Resultado:", JSON.stringify(resultado, null, 2));

      fs.writeFileSync('/app/resultados/resultado.json', JSON.stringify(resultado, null, 2));

      console.log("✅ Processo concluído - DAS já quitada");
      return;
    }

    console.log("✅ DAS não paga - prosseguindo para download...");

    // =====================================================
    // 1️⃣2️⃣ BAIXAR PDF
    // =====================================================
    console.log("📄 Aguardando botão de impressão...");

    let btnPDF = null;
    try {
      btnPDF = await page.waitForSelector('a[href*="imprimir"], a.btn-success[role="button"]', {
        timeout: 15000
      });
    } catch (err) {
      console.log("❌ Botão de impressão não encontrado!");
      await page.screenshot({ path: '/app/resultados/sem_botao_imprimir.png', fullPage: true });

      const htmlDebug = await page.evaluate(() => document.body.innerText);
      console.log("📝 Conteúdo da página:");
      console.log(htmlDebug.substring(0, 500));

      await salvarErro("BOTAO_IMPRIMIR_NAO_ENCONTRADO", "Botão de impressão ausente", page);
      return;
    }

    console.log("✅ Botão de impressão encontrado!");

    // Interceptação CDP
    client = await page.target().createCDPSession();
    await client.send('Fetch.enable', {
      patterns: [{ requestStage: 'Response' }]
    });

    const pdfPromise = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('PDF timeout')), 45000);

      client.on('Fetch.requestPaused', async (event) => {
        const { requestId, responseHeaders, responseStatusCode } = event;

        try {
          const headers = responseHeaders || [];
          const contentType = headers.find(h =>
            h.name.toLowerCase() === 'content-type'
          )?.value || '';

          if (contentType.includes('pdf') && responseStatusCode === 200) {
            console.log("📥 PDF detectado! Baixando...");
            const body = await client.send('Fetch.getResponseBody', { requestId });
            await client.send('Fetch.failRequest', {
              requestId,
              errorReason: 'Aborted'
            }).catch(() => { });

            clearTimeout(timeout);
            resolve(body.body);
          } else {
            await client.send('Fetch.continueRequest', { requestId });
          }
        } catch (err) {
          await client.send('Fetch.continueRequest', { requestId }).catch(() => { });
        }
      });
    });

    // Clica no PDF
    console.log("🖨️ Clicando em Imprimir/Visualizar PDF...");
    await btnPDF.click();

    // Aguarda PDF
    const pdfBase64 = await pdfPromise;
    await client.detach();

    // Salva PDF
    const nomeArquivo = `/app/resultados/DAS_${CNPJ}_${mesAnterior}.pdf`;
    fs.writeFileSync(nomeArquivo, Buffer.from(pdfBase64, 'base64'));

    console.log("🎉 PDF BAIXADO COM SUCESSO!");
    console.log(`📁 Arquivo salvo em: ${nomeArquivo}`);

    // Resultado
    const resultado = {
      sucesso: true,
      cnpj: CNPJ,
      mes_referencia: mesAnterior,
      arquivo_pdf: nomeArquivo,
      tamanho_bytes: Buffer.from(pdfBase64, 'base64').length,
      data_geracao: new Date().toISOString()
    };

    fs.writeFileSync('/app/resultados/resultado.json', JSON.stringify(resultado, null, 2));
    console.log("📊 Resultado salvo em: /app/resultados/resultado.json");

    // Screenshot final
    await page.screenshot({
      path: "/app/resultados/sucesso_final.png",
      fullPage: true
    });

    console.log("✅ Fluxo concluído com sucesso total!");

  } catch (error) {
    console.error("❌ Erro fatal:", error.message);
    console.error(error.stack);

    await salvarErro("ERRO_FATAL", error.message, page);

  } finally {
    if (client) {
      try {
        await client.detach();
      } catch (e) { }
    }

    console.log("👋 Encerrando browser...");
    await browser.close();
  }
}

// =====================================================
// FUNÇÃO AUXILIAR: SALVAR ERRO
// =====================================================
async function salvarErro(codigo, mensagem, page) {
  console.log(`❌ ERRO [${codigo}]: ${mensagem}`);

  const erro = {
    sucesso: false,
    codigo_erro: codigo,
    mensagem: mensagem,
    data_erro: new Date().toISOString()
  };

  try {
    if (page && !page.isClosed()) {
      const screenshotPath = `/app/resultados/erro_${codigo}.png`;
      await page.screenshot({ path: screenshotPath, fullPage: true });
      erro.screenshot = screenshotPath;
      console.log(`📸 Screenshot salvo: ${screenshotPath}`);
    }
  } catch (e) {
    console.log("⚠️ Não foi possível capturar screenshot");
  }

  fs.writeFileSync('/app/resultados/resultado.json', JSON.stringify(erro, null, 2));
  console.log("📊 Erro salvo em: /app/resultados/resultado.json");
}

// =====================================================
// EXECUTAR
// =====================================================
run();
