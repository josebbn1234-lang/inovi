'use strict';

let todosContratos = [];
const $ = id => document.getElementById(id);

/* Os dados são inseridos como texto (textContent), nunca como HTML. */
function criar(classe, texto) {
  const el = document.createElement('div');
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function cartao(c) {
  const card = criar('contrato-card');
  const formas = criar('pagamentos');
  if (c.formasPagamento && c.formasPagamento.length) {
    c.formasPagamento.forEach(f => formas.appendChild(criar('', '• ' + f)));
  } else {
    formas.classList.add('sem-registro');
    formas.textContent = 'Formas de pagamento não registradas (contrato emitido antes dessa função)';
  }
  card.append(
    criar('nome', c.nome || '-'),
    criar('info', 'CPF: ' + (c.cpf || '-')),
    criar('info', c.veiculo || '-'),
    formas,
    criar('total', 'TOTAL: R$ ' + (c.total || '0,00')),
    criar('data', 'Emitido em ' + (c.dataEmissao || '-'))
  );
  return card;
}

function avisar(texto) {
  $('listaHistorico').replaceChildren(criar('vazio', texto));
}

async function carregarHistorico() {
  avisar('Carregando...');
  try {
    todosContratos = await INOVI.listarContratos();
    renderizarLista();
  } catch (e) {
    avisar('Erro ao carregar o histórico: ' + e.message);
  }
}

function renderizarLista() {
  const termo = $('busca').value.toLowerCase().trim();
  const filtrados = todosContratos.filter(c =>
    !termo || [c.nome, c.cpf, c.veiculo].some(v => String(v || '').toLowerCase().includes(termo))
  );
  $('contador').textContent = `${filtrados.length} contrato(s)`;
  if (!filtrados.length) return avisar('Nenhum contrato encontrado.');
  $('listaHistorico').replaceChildren(...filtrados.map(cartao));
}

async function limparHistorico() {
  if (!confirm('Isso vai apagar TODOS os contratos do histórico, de TODOS os celulares. Essa ação não pode ser desfeita. Tem certeza?')) return;
  if (!confirm('Confirmação final: apagar TODO o histórico compartilhado agora?')) return;
  try {
    await INOVI.apagarContratos();
    alert('Histórico apagado com sucesso.');
    carregarHistorico();
  } catch (e) {
    alert('Erro ao apagar o histórico: ' + e.message);
  }
}

$('logoHeader').src = LOGO_BASE64;
$('btnAtualizar').addEventListener('click', carregarHistorico);
$('btnLimpar').addEventListener('click', limparHistorico);
$('busca').addEventListener('input', renderizarLista);

INOVI.iniciar(carregarHistorico);
