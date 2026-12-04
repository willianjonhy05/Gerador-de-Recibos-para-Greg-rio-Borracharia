/**
 * Emissor de Recibos Corporativos
 * Gregório Borracharia e Auto Serviço LTDA.
 * Lógica de Negócios, Máscaras, Validação, Fluxo em Etapas e Exportação A4
 */

// ==========================================================================
// 1. CONSTANTES & DADOS FIXOS DO PRESTADOR
// ==========================================================================
const PRESTADOR_FIXO = {
  razao_social: 'Gregório Borracharia e Auto Serviço LTDA.',
  cnpj: '22.338.423/0001-59',
  ie: '196.981.557',
  im: '644143-2',
  endereco: 'Avenida Poti Velho, 5380 - Santa Maria da Codipi - Teresina / PI',
  telefone: '(86) 98178-5439',
  email: 'borrachariagregorio@gmail.com',
  representante_nome: 'Franklin Pereira da Silva',
  representante_cpf: '553.714.003-97',
  representante_cargo: 'Representante Legal'
};

const STORAGE_SESSION_KEY = 'GREGORIO_RECEIPT_STATE_V3';

// ==========================================================================
// 2. ESTADO DA APLICAÇÃO (CONTROLADO EM SESSIONSTORAGE)
// ==========================================================================
function criarEstadoInicial() {
  return {
    tomador: {
      nome: '',
      documento: '',
      telefone: '',
      cidade: 'Teresina / PI'
    },
    itens: [
      {
        id: 'item-1',
        descricao: 'Serviço de vulcanização a quente de pneu agrícola/carga',
        quantidade: 1,
        valor_unitario: 140.00
      },
      {
        id: 'item-2',
        descricao: 'Alinhamento, balanceamento e rodízio completo de rodas',
        quantidade: 1,
        valor_unitario: 160.00
      }
    ],
    emissao: {
      numero: '001/' + new Date().getFullYear(),
      forma_pagamento: 'Pix',
      pix_chave: '22.338.423/0001-59',
      pix_titular: 'Gregório Borracharia e Auto Serviço',
      cidade: 'Teresina - PI',
      data: new Date().toISOString().split('T')[0],
      assinatura_base64: ''
    },
    ordenacao: {
      criterio: null, // 'descricao' | 'valor'
      direcao: 'asc'  // 'asc' | 'desc'
    }
  };
}

let appState = criarEstadoInicial();

// ==========================================================================
// 3. CONVERSOR DE MOEDA E VALOR POR EXTENSO EM PORTUGUÊS (PRESERVADO)
// ==========================================================================
function converterParaExtenso(valor) {
  if (valor === 0 || isNaN(valor)) return 'zero real';

  const unidades = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
  const especiais = ['dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const dezenas = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const centenas = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

  function processarCentena(n) {
    if (n === 0) return '';
    if (n === 100) return 'cem';
    const c = Math.floor(n / 100);
    const d = Math.floor((n % 100) / 10);
    const u = n % 10;
    const pedacos = [];

    if (c > 0) pedacos.push(centenas[c]);
    if (d === 1) {
      pedacos.push(especiais[u]);
    } else {
      if (d > 1) pedacos.push(dezenas[d]);
      if (u > 0) pedacos.push(unidades[u]);
    }
    return pedacos.join(' e ');
  }

  const [inteiroStr, centavosStr] = valor.toFixed(2).split('.');
  const inteiros = parseInt(inteiroStr, 10);
  const centavos = parseInt(centavosStr, 10);

  const milhoes = Math.floor(inteiros / 1000000);
  const milhares = Math.floor((inteiros % 1000000) / 1000);
  const resto = inteiros % 1000;

  let grupos = [];

  if (milhoes > 0) {
    grupos.push(processarCentena(milhoes) + (milhoes === 1 ? ' milhão' : ' milhões'));
  }

  if (milhares > 0) {
    if (milhares === 1 && milhoes === 0) {
      grupos.push('mil');
    } else {
      grupos.push(processarCentena(milhares) + ' mil');
    }
  }

  if (resto > 0) {
    grupos.push(processarCentena(resto));
  }

  let textoReais = '';
  if (inteiros > 0) {
    textoReais = grupos.join(' e ') + (inteiros === 1 ? ' real' : ' reais');
  }

  let textoCentavos = '';
  if (centavos > 0) {
    textoCentavos = processarCentena(centavos) + (centavos === 1 ? ' centavo' : ' centavos');
  }

  if (textoReais && textoCentavos) return `${textoReais} e ${textoCentavos}`;
  if (textoReais) return textoReais;
  if (textoCentavos) return textoCentavos;
  return 'zero real';
}

const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2
});

function formatarDataPorExtenso(dataIso) {
  if (!dataIso) return '';
  const partes = dataIso.split('-');
  if (partes.length !== 3) return dataIso;
  const [ano, mes, dia] = partes;
  const meses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const nomeMes = meses[parseInt(mes, 10) - 1] || '';
  return `${dia} de ${nomeMes} de ${ano}`;
}

function formatarNumeroMoedaInput(valor) {
  const num = Number(valor) || 0;
  return num.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// ==========================================================================
// 4. MÁSCARAS DE ENTRADA E VALIDADORES (CPF/CNPJ, TELEFONE, MOEDA)
// ==========================================================================
function aplicarMascaraCpfCnpj(valor) {
  const digitos = valor.replace(/\D/g, '').slice(0, 14);

  if (digitos.length <= 11) {
    // Padrão CPF: 000.000.000-00
    return digitos
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  } else {
    // Padrão CNPJ: 00.000.000/0000-00
    return digitos
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
  }
}

function aplicarMascaraTelefone(valor) {
  const digitos = valor.replace(/\D/g, '').slice(0, 11);
  if (digitos.length === 0) return '';
  if (digitos.length <= 2) return `(${digitos}`;
  if (digitos.length <= 6) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  if (digitos.length <= 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

function aplicarMascaraMoeda(valorBruto) {
  const digitos = String(valorBruto).replace(/\D/g, '').slice(0, 11);
  const numero = digitos ? parseInt(digitos, 10) / 100 : 0;
  return {
    numero,
    formatado: formatarNumeroMoedaInput(numero)
  };
}

function validarCpf(digitos) {
  if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(digitos.charAt(i), 10) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== parseInt(digitos.charAt(9), 10)) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(digitos.charAt(i), 10) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  return resto === parseInt(digitos.charAt(10), 10);
}

function validarCnpj(digitos) {
  if (digitos.length !== 14 || /^(\d)\1{13}$/.test(digitos)) return false;

  const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  let soma = 0;
  for (let i = 0; i < 12; i++) {
    soma += parseInt(digitos.charAt(i), 10) * pesos1[i];
  }
  let resto = soma % 11;
  const dig1 = resto < 2 ? 0 : 11 - resto;
  if (dig1 !== parseInt(digitos.charAt(12), 10)) return false;

  soma = 0;
  for (let i = 0; i < 13; i++) {
    soma += parseInt(digitos.charAt(i), 10) * pesos2[i];
  }
  resto = soma % 11;
  const dig2 = resto < 2 ? 0 : 11 - resto;
  return dig2 === parseInt(digitos.charAt(13), 10);
}

function atualizarBadgeDocumento(valorMascarado) {
  const badge = document.getElementById('doc-type-badge');
  if (!badge) return;

  const digitos = (valorMascarado || '').replace(/\D/g, '');
  badge.classList.remove('neutral', 'valid', 'invalid');

  if (digitos.length === 0) {
    badge.textContent = 'Auto CPF/CNPJ';
    badge.classList.add('neutral');
  } else if (digitos.length === 11) {
    if (validarCpf(digitos)) {
      badge.textContent = 'CPF válido';
      badge.classList.add('valid');
    } else {
      badge.textContent = 'CPF inválido';
      badge.classList.add('invalid');
    }
  } else if (digitos.length === 14) {
    if (validarCnpj(digitos)) {
      badge.textContent = 'CNPJ válido';
      badge.classList.add('valid');
    } else {
      badge.textContent = 'CNPJ inválido';
      badge.classList.add('invalid');
    }
  } else if (digitos.length < 11) {
    badge.textContent = `CPF (${digitos.length}/11)`;
    badge.classList.add('neutral');
  } else {
    badge.textContent = `CNPJ (${digitos.length}/14)`;
    badge.classList.add('neutral');
  }
}

function definirErroCampo(inputEl, errorEl, mensagem) {
  if (inputEl) {
    inputEl.classList.add('is-invalid');
    inputEl.setAttribute('aria-invalid', 'true');
  }
  if (errorEl) {
    errorEl.textContent = mensagem;
    errorEl.classList.add('visible');
  }
}

function limparErroCampo(inputEl, errorEl) {
  if (inputEl) {
    inputEl.classList.remove('is-invalid');
    inputEl.removeAttribute('aria-invalid');
  }
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.classList.remove('visible');
  }
}

function limparTodosErros() {
  document.querySelectorAll('.is-invalid').forEach((el) => {
    el.classList.remove('is-invalid');
    el.removeAttribute('aria-invalid');
  });
  document.querySelectorAll('.field-error.visible').forEach((el) => {
    el.textContent = '';
    el.classList.remove('visible');
  });
  const banner = document.getElementById('form-validation-banner');
  if (banner) banner.classList.add('hidden');
}

function validarFormularioCompleto() {
  limparTodosErros();

  let primeiroInvalido = null;
  let totalErros = 0;

  function registrarInvalido(inputEl, errorEl, mensagem) {
    definirErroCampo(inputEl, errorEl, mensagem);
    totalErros += 1;
    if (!primeiroInvalido && inputEl) {
      primeiroInvalido = inputEl;
    }
  }

  // 1. Nome / Razão Social
  const inputNome = document.getElementById('tomador-nome');
  const errNome = document.getElementById('error-tomador-nome');
  if (appState.tomador.nome.trim().length < 2) {
    registrarInvalido(inputNome, errNome, 'Informe o nome completo ou razão social do cliente.');
  }

  // 2. CPF ou CNPJ
  const inputDoc = document.getElementById('tomador-documento');
  const errDoc = document.getElementById('error-tomador-documento');
  const docDigitos = appState.tomador.documento.replace(/\D/g, '');
  if (!docDigitos) {
    registrarInvalido(inputDoc, errDoc, 'Informe o CPF ou CNPJ do cliente.');
  } else if (docDigitos.length !== 11 && docDigitos.length !== 14) {
    registrarInvalido(inputDoc, errDoc, 'Documento incompleto. Digite 11 dígitos para CPF ou 14 para CNPJ.');
  } else if (docDigitos.length === 11 && !validarCpf(docDigitos)) {
    registrarInvalido(inputDoc, errDoc, 'CPF inválido. Confira os dígitos informados.');
  } else if (docDigitos.length === 14 && !validarCnpj(docDigitos)) {
    registrarInvalido(inputDoc, errDoc, 'CNPJ inválido. Confira os dígitos informados.');
  }

  // 3. Telefone (opcional, mas se preenchido deve ter 10 ou 11 dígitos)
  const inputTel = document.getElementById('tomador-telefone');
  const errTel = document.getElementById('error-tomador-telefone');
  const telDigitos = (appState.tomador.telefone || '').replace(/\D/g, '');
  if (telDigitos.length > 0 && telDigitos.length < 10) {
    registrarInvalido(inputTel, errTel, 'Telefone incompleto. Informe DDD + número (10 ou 11 dígitos).');
  }

  // 4. Itens de Serviço
  const errItensGeral = document.getElementById('error-itens-geral');
  const rows = document.querySelectorAll('#items-wrapper .item-row');
  if (appState.itens.length === 0) {
    totalErros += 1;
    if (errItensGeral) {
      errItensGeral.textContent = 'Adicione pelo menos 1 serviço ou produto ao recibo.';
      errItensGeral.classList.add('visible');
    }
  } else {
    appState.itens.forEach((item, idx) => {
      const row = rows[idx];
      if (!row) return;
      const inpDesc = row.querySelector('input[name="item_descricao"]');
      const inpQtd = row.querySelector('input[name="item_qtd"]');
      const inpUnit = row.querySelector('input[name="item_unitario"]');

      if (!item.descricao || !item.descricao.trim()) {
        registrarInvalido(inpDesc, null, 'Descrição obrigatória.');
      }
      if (!item.quantidade || parseFloat(item.quantidade) <= 0) {
        registrarInvalido(inpQtd, null, 'Quantidade inválida.');
      }
      if (isNaN(item.valor_unitario) || parseFloat(item.valor_unitario) <= 0) {
        registrarInvalido(inpUnit, null, 'Valor unitário deve ser maior que zero.');
      }
    });

    if (rows.length > 0 && Array.from(rows).some((r) => r.querySelector('.is-invalid'))) {
      if (errItensGeral) {
        errItensGeral.textContent = 'Preencha a descrição, quantidade (> 0) e valor unitário (> R$ 0,00) de todos os itens.';
        errItensGeral.classList.add('visible');
      }
    }
  }

  // 5. Dados de Emissão
  const inputNum = document.getElementById('emissao-numero');
  const errNum = document.getElementById('error-emissao-numero');
  if (!appState.emissao.numero.trim()) {
    registrarInvalido(inputNum, errNum, 'Informe o número do recibo.');
  }

  const inputData = document.getElementById('emissao-data');
  const errData = document.getElementById('error-emissao-data');
  if (!appState.emissao.data) {
    registrarInvalido(inputData, errData, 'Selecione a data de emissão.');
  }

  const inputCidade = document.getElementById('emissao-cidade');
  const errCidade = document.getElementById('error-emissao-cidade');
  if (!appState.emissao.cidade.trim()) {
    registrarInvalido(inputCidade, errCidade, 'Informe a cidade de emissão.');
  }

  if (appState.emissao.forma_pagamento === 'Pix') {
    const inputPixChave = document.getElementById('emissao-pix-chave');
    const errPixChave = document.getElementById('error-emissao-pix-chave');
    if (!appState.emissao.pix_chave.trim()) {
      registrarInvalido(inputPixChave, errPixChave, 'Informe a chave Pix para pagamento.');
    }

    const inputPixTitular = document.getElementById('emissao-pix-titular');
    const errPixTitular = document.getElementById('error-emissao-pix-titular');
    if (!appState.emissao.pix_titular.trim()) {
      registrarInvalido(inputPixTitular, errPixTitular, 'Informe o titular/favorecido do Pix.');
    }
  }

  if (totalErros > 0) {
    const banner = document.getElementById('form-validation-banner');
    const summary = document.getElementById('form-validation-summary');
    if (banner && summary) {
      summary.textContent = totalErros === 1
        ? 'Há 1 campo que precisa ser corrigido para avançar para a conferência.'
        : `Há ${totalErros} campos que precisam ser corrigidos para avançar para a conferência.`;
      banner.classList.remove('hidden');
    }

    if (primeiroInvalido) {
      primeiroInvalido.scrollIntoView({ behavior: 'smooth', block: 'center' });
      primeiroInvalido.focus({ preventScroll: true });
    }
    return false;
  }

  return true;
}

// ==========================================================================
// 5. PERSISTÊNCIA EM SESSIONSTORAGE
// ==========================================================================
function salvarEstadoSessao() {
  try {
    sessionStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(appState));
  } catch (err) {
    console.warn('Erro ao salvar no sessionStorage:', err);
  }
}

function carregarEstadoSessao() {
  try {
    const salvo = sessionStorage.getItem(STORAGE_SESSION_KEY);
    if (salvo) {
      const parsed = JSON.parse(salvo);
      appState.tomador = {
        nome: '',
        documento: '',
        telefone: '',
        cidade: 'Teresina / PI',
        ...(parsed.tomador || {})
      };
      appState.itens = Array.isArray(parsed.itens) && parsed.itens.length > 0 ? parsed.itens : appState.itens;
      appState.emissao = { ...appState.emissao, ...(parsed.emissao || {}) };
      appState.ordenacao = { ...appState.ordenacao, ...(parsed.ordenacao || {}) };
    }
  } catch (err) {
    console.warn('Erro ao carregar do sessionStorage:', err);
  }
}

// ==========================================================================
// 6. CÁLCULOS E RESUMO FINANCEIRO DO FORMULÁRIO
// ==========================================================================
function calcularTotalGeral() {
  return appState.itens.reduce((acumulado, item) => {
    const qtd = parseFloat(item.quantidade) || 0;
    const vlr = parseFloat(item.valor_unitario) || 0;
    return acumulado + (qtd * vlr);
  }, 0);
}

function atualizarResumoFinanceiroFormulario() {
  const totalAcumulado = calcularTotalGeral();
  const totalBRL = formatadorMoeda.format(totalAcumulado);
  const qtdItens = appState.itens.length;

  const elTotal = document.getElementById('form-total-val');
  const elExtenso = document.getElementById('form-total-extenso');
  const elCount = document.getElementById('form-items-count');
  const elPgto = document.getElementById('form-pgto-resumo');

  if (elTotal) elTotal.textContent = totalBRL;
  if (elExtenso) elExtenso.textContent = converterParaExtenso(totalAcumulado);
  if (elCount) elCount.textContent = qtdItens === 1 ? '1 serviço' : `${qtdItens} serviços`;
  if (elPgto) elPgto.textContent = appState.emissao.forma_pagamento;

  salvarEstadoSessao();
}

function alternarCamposPix() {
  const isPix = appState.emissao.forma_pagamento === 'Pix';
  document.getElementById('group-pix-key').style.display = isPix ? 'flex' : 'none';
  document.getElementById('group-pix-holder').style.display = isPix ? 'flex' : 'none';
}

function atualizarPreviaAssinaturaFormulario() {
  const thumbWrap = document.getElementById('form-signature-thumb-wrap');
  const thumbImg = document.getElementById('form-signature-thumb');
  const btnRemoverAss = document.getElementById('btn-limpar-assinatura');

  if (appState.emissao.assinatura_base64) {
    if (thumbImg) thumbImg.src = appState.emissao.assinatura_base64;
    if (thumbWrap) thumbWrap.classList.remove('hidden');
    if (btnRemoverAss) btnRemoverAss.classList.remove('hidden');
  } else {
    if (thumbImg) thumbImg.src = '';
    if (thumbWrap) thumbWrap.classList.add('hidden');
    if (btnRemoverAss) btnRemoverAss.classList.add('hidden');
  }
}

// ==========================================================================
// 7. MONTAGEM DA FOLHA A4 PARA PDF (FUNÇÃO PRESERVADA)
// ==========================================================================
function renderizarVisualizacaoA4() {
  // 1. Dados do Tomador integrados diretamente no parágrafo declaratório
  const tomadorNome = appState.tomador.nome.trim().toUpperCase();
  const tomadorDoc = appState.tomador.documento.trim();
  const tomadorCid = appState.tomador.cidade.trim();

  document.getElementById('view-tomador-nome').textContent = tomadorNome || '[NOME DO TOMADOR / CLIENTE]';
  document.getElementById('view-tomador-doc').textContent = tomadorDoc || '[000.000.000-00]';
  document.getElementById('view-tomador-cidade').textContent = tomadorCid || 'Teresina / PI';

  // 2. Tabela de Serviços e Cálculos
  const tbody = document.getElementById('view-table-body');
  tbody.innerHTML = '';

  let totalAcumulado = 0;

  appState.itens.forEach((item, index) => {
    const qtd = parseFloat(item.quantidade) || 0;
    const vlr = parseFloat(item.valor_unitario) || 0;
    const subtotal = qtd * vlr;
    totalAcumulado += subtotal;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="text-align: center; color: #64748b; font-size: 0.75rem;">${index + 1}</td>
      <td><strong>${escapeHtml(item.descricao.trim() || 'Serviço prestado')}</strong></td>
      <td style="text-align: center;">${qtd}</td>
      <td style="text-align: right; font-family: var(--font-mono);">${formatadorMoeda.format(vlr)}</td>
      <td style="text-align: right; font-family: var(--font-mono); font-weight: 700;">${formatadorMoeda.format(subtotal)}</td>
    `;
    tbody.appendChild(tr);
  });

  // Atualização dos totais e por extenso
  const totalBRL = formatadorMoeda.format(totalAcumulado);
  document.getElementById('view-total-numerico').textContent = totalBRL;
  document.getElementById('view-table-total-val').textContent = totalBRL;
  document.getElementById('form-total-val').textContent = totalBRL;
  document.getElementById('view-total-extenso').textContent = converterParaExtenso(totalAcumulado);

  // 3. Emissão e Pagamento
  document.getElementById('view-doc-numero').textContent = `Nº: ${appState.emissao.numero || 'S/N'}`;
  document.getElementById('view-pgto-metodo').textContent = appState.emissao.forma_pagamento;

  const boxPixKey = document.getElementById('view-box-pix-chave');
  const boxPixHolder = document.getElementById('view-box-pix-titular');

  if (appState.emissao.forma_pagamento === 'Pix') {
    boxPixKey.style.display = 'block';
    boxPixHolder.style.display = 'block';
    document.getElementById('view-pgto-chave').textContent = appState.emissao.pix_chave || PRESTADOR_FIXO.cnpj;
    document.getElementById('view-pgto-titular').textContent = appState.emissao.pix_titular || PRESTADOR_FIXO.razao_social;
  } else {
    boxPixKey.style.display = 'none';
    boxPixHolder.style.display = 'none';
  }

  // 4. Datação
  const localidade = appState.emissao.cidade || 'Teresina - PI';
  const dataExtenso = formatarDataPorExtenso(appState.emissao.data);
  document.getElementById('view-data-localidade').textContent = `${localidade}, ${dataExtenso}.`;

  // 5. Assinatura Digital / Imagem
  const imgElement = document.getElementById('view-signature-img');
  const btnRemoverAss = document.getElementById('btn-limpar-assinatura');

  if (appState.emissao.assinatura_base64) {
    imgElement.src = appState.emissao.assinatura_base64;
    imgElement.classList.remove('hidden');
    if (btnRemoverAss) btnRemoverAss.classList.remove('hidden');
  } else {
    imgElement.src = '';
    imgElement.classList.add('hidden');
    if (btnRemoverAss) btnRemoverAss.classList.add('hidden');
  }

  salvarEstadoSessao();
}

// ==========================================================================
// 8. FLUXO EM ETAPAS: TELA DE CONFERÊNCIA DE DADOS (HTML LIMPO)
// ==========================================================================
function renderizarTelaConferencia() {
  document.getElementById('review-numero').textContent = appState.emissao.numero.trim() || 'S/N';

  // Cliente
  document.getElementById('review-tomador-nome').textContent = appState.tomador.nome.trim();
  document.getElementById('review-tomador-documento').textContent = appState.tomador.documento.trim();
  document.getElementById('review-tomador-telefone').textContent =
    (appState.tomador.telefone && appState.tomador.telefone.trim()) ? appState.tomador.telefone.trim() : 'Não informado';
  document.getElementById('review-tomador-cidade').textContent =
    (appState.tomador.cidade && appState.tomador.cidade.trim()) ? appState.tomador.cidade.trim() : 'Não informada';

  // Emissão e pagamento
  const dataExtenso = formatarDataPorExtenso(appState.emissao.data);
  document.getElementById('review-emissao-local-data').textContent =
    `${appState.emissao.cidade.trim()}, ${dataExtenso}`;
  document.getElementById('review-forma-pagamento').textContent = appState.emissao.forma_pagamento;

  const isPix = appState.emissao.forma_pagamento === 'Pix';
  document.getElementById('review-pix-chave-row').style.display = isPix ? 'flex' : 'none';
  document.getElementById('review-pix-titular-row').style.display = isPix ? 'flex' : 'none';
  if (isPix) {
    document.getElementById('review-pix-chave').textContent = appState.emissao.pix_chave.trim();
    document.getElementById('review-pix-titular').textContent = appState.emissao.pix_titular.trim();
  }

  document.getElementById('review-assinatura-status').textContent = appState.emissao.assinatura_base64
    ? 'Imagem digital anexada'
    : 'Espaço em branco para assinatura manual';

  // Tabela limpa de serviços
  const tbody = document.getElementById('review-items-body');
  tbody.innerHTML = '';

  let total = 0;
  appState.itens.forEach((item, index) => {
    const qtd = parseFloat(item.quantidade) || 0;
    const vlr = parseFloat(item.valor_unitario) || 0;
    const subtotal = qtd * vlr;
    total += subtotal;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="col-center mono-val">${index + 1}</td>
      <td><strong>${escapeHtml(item.descricao.trim())}</strong></td>
      <td class="col-center mono-val">${qtd}</td>
      <td class="col-right mono-val">${formatadorMoeda.format(vlr)}</td>
      <td class="col-right mono-val"><strong>${formatadorMoeda.format(subtotal)}</strong></td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById('review-total-valor').textContent = formatadorMoeda.format(total);
  document.getElementById('review-total-extenso').textContent = converterParaExtenso(total);
}

function navegarParaEtapa(etapa) {
  const formView = document.getElementById('step-form-view');
  const reviewView = document.getElementById('step-review-view');
  const successBanner = document.getElementById('pdf-success-banner');

  const step1 = document.getElementById('step-indicator-1');
  const step2 = document.getElementById('step-indicator-2');
  const step3 = document.getElementById('step-indicator-3');
  const conn12 = document.getElementById('step-connector-1-2');
  const conn23 = document.getElementById('step-connector-2-3');

  [step1, step2, step3].forEach((s) => s.classList.remove('is-active', 'is-completed'));
  [conn12, conn23].forEach((c) => c.classList.remove('is-completed'));

  if (etapa === 'form') {
    formView.classList.remove('hidden');
    reviewView.classList.add('hidden');
    successBanner.classList.add('hidden');
    step1.classList.add('is-active');
  } else if (etapa === 'review') {
    formView.classList.add('hidden');
    reviewView.classList.remove('hidden');
    successBanner.classList.add('hidden');
    step1.classList.add('is-completed');
    conn12.classList.add('is-completed');
    step2.classList.add('is-active');
  } else if (etapa === 'done') {
    formView.classList.add('hidden');
    reviewView.classList.remove('hidden');
    successBanner.classList.remove('hidden');
    step1.classList.add('is-completed');
    conn12.classList.add('is-completed');
    step2.classList.add('is-completed');
    conn23.classList.add('is-completed');
    step3.classList.add('is-completed');
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================================================
// 9. RENDERIZAÇÃO E MANIPULAÇÃO DA LISTA DE SERVIÇOS NO FORMULÁRIO
// ==========================================================================
function renderizarLinhasDeServicos() {
  const container = document.getElementById('items-wrapper');
  container.innerHTML = '';

  appState.itens.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'item-row';
    row.dataset.id = item.id;

    const subtotal = (parseFloat(item.quantidade) || 0) * (parseFloat(item.valor_unitario) || 0);
    const valorFormatado = formatarNumeroMoedaInput(item.valor_unitario);

    row.innerHTML = `
      <div class="item-cell item-cell-desc">
        <label class="mobile-field-label">Descrição do Serviço *</label>
        <input type="text" name="item_descricao" class="field-desc"
          placeholder="Ex: Balanceamento de rodas e troca de bico"
          value="${escapeHtml(item.descricao)}">
      </div>
      <div class="item-cell item-cell-qtd">
        <label class="mobile-field-label">Quant. *</label>
        <input type="number" name="item_qtd" class="field-qtd" min="1" step="1" value="${item.quantidade}">
      </div>
      <div class="item-cell item-cell-unit">
        <label class="mobile-field-label">Valor Unitário *</label>
        <div class="currency-input-wrapper">
          <span class="currency-prefix" aria-hidden="true">R$</span>
          <input type="text" name="item_unitario" class="field-unit" inputmode="numeric" value="${valorFormatado}">
        </div>
      </div>
      <div class="item-cell item-cell-sub">
        <span class="mobile-field-label">Subtotal</span>
        <span class="col-subtotal">${formatadorMoeda.format(subtotal)}</span>
      </div>
      <div class="item-cell item-cell-del">
        <button type="button" class="btn-remove-line" title="Remover este serviço" aria-label="Remover serviço ${index + 1}">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
    `;

    const inputDesc = row.querySelector('input[name="item_descricao"]');
    const inputQtd = row.querySelector('input[name="item_qtd"]');
    const inputUnit = row.querySelector('input[name="item_unitario"]');
    const spanSubtotal = row.querySelector('.col-subtotal');
    const btnRemove = row.querySelector('.btn-remove-line');
    const errItensGeral = document.getElementById('error-itens-geral');

    inputDesc.addEventListener('input', (e) => {
      item.descricao = e.target.value;
      limparErroCampo(inputDesc, errItensGeral);
      atualizarResumoFinanceiroFormulario();
    });

    inputQtd.addEventListener('input', (e) => {
      item.quantidade = parseFloat(e.target.value) || 0;
      spanSubtotal.textContent = formatadorMoeda.format(item.quantidade * item.valor_unitario);
      limparErroCampo(inputQtd, errItensGeral);
      atualizarResumoFinanceiroFormulario();
    });

    inputUnit.addEventListener('input', (e) => {
      const { numero, formatado } = aplicarMascaraMoeda(e.target.value);
      e.target.value = formatado;
      item.valor_unitario = numero;
      spanSubtotal.textContent = formatadorMoeda.format(item.quantidade * item.valor_unitario);
      limparErroCampo(inputUnit, errItensGeral);
      atualizarResumoFinanceiroFormulario();
    });

    btnRemove.addEventListener('click', () => {
      if (appState.itens.length <= 1) {
        alert('O recibo deve conter no mínimo 1 serviço discriminado.');
        return;
      }
      appState.itens.splice(index, 1);
      renderizarLinhasDeServicos();
      atualizarResumoFinanceiroFormulario();
    });

    container.appendChild(row);
  });
}

function adicionarNovoServico() {
  appState.itens.push({
    id: 'item-' + Date.now(),
    descricao: '',
    quantidade: 1,
    valor_unitario: 0.00
  });
  renderizarLinhasDeServicos();
  atualizarResumoFinanceiroFormulario();

  const inputs = document.querySelectorAll('input[name="item_descricao"]');
  if (inputs.length > 0) {
    inputs[inputs.length - 1].focus();
  }
}

function ordenarServicosPorNome() {
  const direcao = (appState.ordenacao.criterio === 'descricao' && appState.ordenacao.direcao === 'asc') ? 'desc' : 'asc';
  appState.ordenacao = { criterio: 'descricao', direcao };

  appState.itens.sort((a, b) => {
    const strA = (a.descricao || '').trim().toLowerCase();
    const strB = (b.descricao || '').trim().toLowerCase();
    return direcao === 'asc'
      ? strA.localeCompare(strB, 'pt-BR')
      : strB.localeCompare(strA, 'pt-BR');
  });

  atualizarBotoesOrdenacao('btn-sort-az', direcao);
  renderizarLinhasDeServicos();
  atualizarResumoFinanceiroFormulario();
}

function ordenarServicosPorValor() {
  const direcao = (appState.ordenacao.criterio === 'valor' && appState.ordenacao.direcao === 'desc') ? 'asc' : 'desc';
  appState.ordenacao = { criterio: 'valor', direcao };

  appState.itens.sort((a, b) => {
    const valA = parseFloat(a.valor_unitario) || 0;
    const valB = parseFloat(b.valor_unitario) || 0;
    return direcao === 'desc' ? valB - valA : valA - valB;
  });

  atualizarBotoesOrdenacao('btn-sort-valor', direcao);
  renderizarLinhasDeServicos();
  atualizarResumoFinanceiroFormulario();
}

function atualizarBotoesOrdenacao(idAtivo, direcao) {
  const btnAz = document.getElementById('btn-sort-az');
  const btnVal = document.getElementById('btn-sort-valor');

  btnAz.classList.remove('active');
  btnVal.classList.remove('active');

  const btnAtual = document.getElementById(idAtivo);
  btnAtual.classList.add('active');

  if (idAtivo === 'btn-sort-az') {
    btnAtual.innerHTML = direcao === 'asc'
      ? '<i class="fa-solid fa-arrow-down-a-z"></i> De A-Z'
      : '<i class="fa-solid fa-arrow-up-z-a"></i> De Z-A';
  } else {
    btnAtual.innerHTML = direcao === 'desc'
      ? '<i class="fa-solid fa-arrow-down-wide-short"></i> Maior Valor'
      : '<i class="fa-solid fa-arrow-up-wide-short"></i> Menor Valor';
  }
}

// ==========================================================================
// 10. SINCRONIZAÇÃO E EVENTOS DO FORMULÁRIO
// ==========================================================================
function sincronizarInputsComEstado() {
  document.getElementById('tomador-nome').value = appState.tomador.nome;
  document.getElementById('tomador-documento').value = appState.tomador.documento;
  document.getElementById('tomador-telefone').value = appState.tomador.telefone || '';
  document.getElementById('tomador-cidade').value = appState.tomador.cidade;

  document.getElementById('emissao-numero').value = appState.emissao.numero;
  document.getElementById('emissao-forma').value = appState.emissao.forma_pagamento;
  document.getElementById('emissao-pix-chave').value = appState.emissao.pix_chave;
  document.getElementById('emissao-pix-titular').value = appState.emissao.pix_titular;
  document.getElementById('emissao-cidade').value = appState.emissao.cidade;
  document.getElementById('emissao-data').value = appState.emissao.data;

  atualizarBadgeDocumento(appState.tomador.documento);
  alternarCamposPix();
  atualizarPreviaAssinaturaFormulario();
  renderizarLinhasDeServicos();
  atualizarResumoFinanceiroFormulario();
}

function registrarEventos() {
  // Expandir/recolher detalhes do emissor
  const btnToggleEmitter = document.getElementById('btn-toggle-emitter');
  const emitterDetails = document.getElementById('emitter-extra-details');
  btnToggleEmitter.addEventListener('click', () => {
    const aberto = !emitterDetails.classList.contains('hidden');
    emitterDetails.classList.toggle('hidden', aberto);
    btnToggleEmitter.setAttribute('aria-expanded', String(!aberto));
  });

  // Tomador
  const inputNome = document.getElementById('tomador-nome');
  inputNome.addEventListener('input', (e) => {
    appState.tomador.nome = e.target.value;
    limparErroCampo(inputNome, document.getElementById('error-tomador-nome'));
    salvarEstadoSessao();
  });

  const inputDoc = document.getElementById('tomador-documento');
  inputDoc.addEventListener('input', (e) => {
    const mascarado = aplicarMascaraCpfCnpj(e.target.value);
    e.target.value = mascarado;
    appState.tomador.documento = mascarado;
    atualizarBadgeDocumento(mascarado);
    limparErroCampo(inputDoc, document.getElementById('error-tomador-documento'));
    salvarEstadoSessao();
  });

  const inputTel = document.getElementById('tomador-telefone');
  inputTel.addEventListener('input', (e) => {
    const mascarado = aplicarMascaraTelefone(e.target.value);
    e.target.value = mascarado;
    appState.tomador.telefone = mascarado;
    limparErroCampo(inputTel, document.getElementById('error-tomador-telefone'));
    salvarEstadoSessao();
  });

  document.getElementById('tomador-cidade').addEventListener('input', (e) => {
    appState.tomador.cidade = e.target.value;
    salvarEstadoSessao();
  });

  // Emissão & Pagamento
  const inputNum = document.getElementById('emissao-numero');
  inputNum.addEventListener('input', (e) => {
    appState.emissao.numero = e.target.value;
    limparErroCampo(inputNum, document.getElementById('error-emissao-numero'));
    salvarEstadoSessao();
  });

  const selectForma = document.getElementById('emissao-forma');
  selectForma.addEventListener('change', (e) => {
    appState.emissao.forma_pagamento = e.target.value;
    alternarCamposPix();
    atualizarResumoFinanceiroFormulario();
  });

  const inputPixChave = document.getElementById('emissao-pix-chave');
  inputPixChave.addEventListener('input', (e) => {
    appState.emissao.pix_chave = e.target.value;
    limparErroCampo(inputPixChave, document.getElementById('error-emissao-pix-chave'));
    salvarEstadoSessao();
  });

  const inputPixTitular = document.getElementById('emissao-pix-titular');
  inputPixTitular.addEventListener('input', (e) => {
    appState.emissao.pix_titular = e.target.value;
    limparErroCampo(inputPixTitular, document.getElementById('error-emissao-pix-titular'));
    salvarEstadoSessao();
  });

  const inputCidadeEmissao = document.getElementById('emissao-cidade');
  inputCidadeEmissao.addEventListener('input', (e) => {
    appState.emissao.cidade = e.target.value;
    limparErroCampo(inputCidadeEmissao, document.getElementById('error-emissao-cidade'));
    salvarEstadoSessao();
  });

  const inputData = document.getElementById('emissao-data');
  inputData.addEventListener('change', (e) => {
    appState.emissao.data = e.target.value;
    limparErroCampo(inputData, document.getElementById('error-emissao-data'));
    salvarEstadoSessao();
  });

  // Ações de Itens
  document.getElementById('btn-novo-item').addEventListener('click', adicionarNovoServico);
  document.getElementById('btn-sort-az').addEventListener('click', ordenarServicosPorNome);
  document.getElementById('btn-sort-valor').addEventListener('click', ordenarServicosPorValor);

  // Upload e Remoção de Assinatura
  const inputFileAssinatura = document.getElementById('input-assinatura-img');
  inputFileAssinatura.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert('A imagem deve ter no máximo 2MB.');
        inputFileAssinatura.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        appState.emissao.assinatura_base64 = ev.target.result;
        atualizarPreviaAssinaturaFormulario();
        salvarEstadoSessao();
      };
      reader.readAsDataURL(file);
    }
  });

  document.getElementById('btn-limpar-assinatura').addEventListener('click', () => {
    appState.emissao.assinatura_base64 = '';
    inputFileAssinatura.value = '';
    atualizarPreviaAssinaturaFormulario();
    salvarEstadoSessao();
  });

  // Avançar para Conferência (Etapa 1 -> Etapa 2)
  document.getElementById('receipt-input-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (validarFormularioCompleto()) {
      renderizarTelaConferencia();
      navegarParaEtapa('review');
    }
  });

  // Voltar e Editar (Etapa 2 -> Etapa 1 mantendo todos os dados)
  document.getElementById('btn-voltar-editar').addEventListener('click', () => {
    navegarParaEtapa('form');
  });

  // Confirmar e Gerar Nota/PDF (Etapa 2 -> Etapa 3)
  document.getElementById('btn-confirmar-gerar-pdf').addEventListener('click', () => {
    renderizarVisualizacaoA4();
    exportarReciboPDF();
  });

  // Imprimir após gerar (caso deseje imprimir direto na folha A4)
  document.getElementById('btn-imprimir-apos-gerar').addEventListener('click', () => {
    renderizarVisualizacaoA4();
    window.print();
  });

  // Novo Recibo / Reiniciar
  document.getElementById('btn-novo').addEventListener('click', () => {
    if (confirm('Deseja iniciar um novo recibo? Os dados do cliente e dos serviços serão reiniciados.')) {
      sessionStorage.removeItem(STORAGE_SESSION_KEY);
      appState = criarEstadoInicial();
      appState.itens = [{ id: 'item-1', descricao: '', quantidade: 1, valor_unitario: 0.00 }];

      inputFileAssinatura.value = '';
      limparTodosErros();
      sincronizarInputsComEstado();
      navegarParaEtapa('form');
    }
  });
}

// ==========================================================================
// 11. EXPORTAÇÃO EXATA PARA PDF A4 (html2pdf.js) - SOMENTE NA CONFIRMAÇÃO
// ==========================================================================
function exportarReciboPDF() {
  const folhaA4 = document.getElementById('receipt-document');
  const btnPdf = document.getElementById('btn-confirmar-gerar-pdf');

  const htmlOriginal = btnPdf.innerHTML;
  btnPdf.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span class="btn-text">Gerando PDF...</span>';
  btnPdf.disabled = true;

  const numSanitizado = (appState.emissao.numero || 'recibo').replace(/[^a-zA-Z0-9]/g, '_');
  const nomeArquivo = `Recibo_${numSanitizado}_Gregorio_AutoServico.pdf`;

  const opt = {
    margin: 0,
    filename: nomeArquivo,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      letterRendering: true,
      scrollX: 0,
      scrollY: 0,
      logging: false
    },
    jsPDF: {
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait'
    }
  };

  html2pdf()
    .set(opt)
    .from(folhaA4)
    .save()
    .then(() => {
      btnPdf.innerHTML = htmlOriginal;
      btnPdf.disabled = false;
      navegarParaEtapa('done');
    })
    .catch((err) => {
      console.error('Falha ao exportar PDF:', err);
      alert('Houve um problema ao gerar o PDF diretamente. Você pode usar a opção "Imprimir" e salvar como PDF.');
      btnPdf.innerHTML = htmlOriginal;
      btnPdf.disabled = false;
    });
}

// ==========================================================================
// 12. INICIALIZAÇÃO DA APLICAÇÃO
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  carregarEstadoSessao();
  sincronizarInputsComEstado();
  registrarEventos();
  navegarParaEtapa('form');
});
