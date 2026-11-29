'use strict';

/* ================= FORMAS DE PAGAMENTO DINÂMICAS ================= */
let rowCounter = 0;

const TIPOS_CAMPOS = {
  pix: [
    { id: 'valor', label: 'Valor (R$)', placeholder: 'Ex: 30.000,00', type: 'text', mask: 'money' }
  ],
  dinheiro: [
    { id: 'valor', label: 'Valor (R$)', placeholder: 'Ex: 30.000,00', type: 'text', mask: 'money' }
  ],
  transferencia: [
    { id: 'valor', label: 'Valor (R$)', placeholder: 'Ex: 30.000,00', type: 'text', mask: 'money' }
  ],
  financiamento: [
    { id: 'banco', label: 'Banco/Financeira', placeholder: 'Ex: Banco BV', type: 'text' },
    { id: 'valor', label: 'Valor financiado (R$)', placeholder: 'Ex: 57.600,00', type: 'text', mask: 'money' },
    { id: 'obs', label: 'Obs (opcional)', placeholder: 'Ex: 48x sem juros, ou qualquer observação', type: 'text' },
    { id: 'parcelas', label: 'Quantidade de parcelas (opcional, só pra descrição)', placeholder: 'Ex: 48', type: 'number' },
    { id: 'valorParcela', label: 'Valor de cada parcela (opcional, só pra descrição)', placeholder: 'Ex: 1.450,00', type: 'text', mask: 'money' }
  ],
  entrada: [
    { id: 'valor', label: 'Valor do veículo (R$)', placeholder: 'Ex: 20.000,00', type: 'text', mask: 'money' },
    { id: 'marcaModelo', label: 'Marca/Modelo', placeholder: 'Ex: FIAT/UNO', type: 'text' },
    { id: 'ano', label: 'Ano Fab./Modelo', placeholder: 'Ex: 2015/2016', type: 'text' },
    { id: 'placa', label: 'Placa', placeholder: 'Ex: ABC1234', type: 'text', mask: 'placa' },
    { id: 'km', label: 'Quilometragem', placeholder: 'Ex: 80.000', type: 'text', mask: 'inteiro' }
  ],
  quitacao: [
    { id: 'valor', label: 'Valor da quitação (R$)', placeholder: 'Ex: 5.000,00', type: 'text', mask: 'money' },
    { id: 'banco', label: 'Banco/Financeira (opcional)', placeholder: 'Ex: Banco Bradesco', type: 'text' },
    { id: 'descricao', label: 'Veículo relacionado (opcional)', placeholder: 'Ex: veículo dado como entrada', type: 'text' }
  ],
  outro: [
    { id: 'descricao', label: 'Descrição', placeholder: 'Ex: Sinal em cheque', type: 'text' },
    { id: 'valor', label: 'Valor (R$)', placeholder: 'Ex: 2.000,00', type: 'text', mask: 'money' }
  ]
};

const TIPO_LABELS = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  transferencia: 'Transferência',
  financiamento: 'Financiamento',
  entrada: 'Veículo de entrada',
  quitacao: 'Quitação de veículo',
  outro: 'Outro'
};

function addPaymentRow() {
  rowCounter++;
  const rowId = 'row' + rowCounter;
  const div = document.createElement('div');
  div.className = 'payment-row';
  div.id = rowId;
  div.innerHTML = `
    <div class="row-top">
      <select class="tipo" onchange="renderPaymentFields('${rowId}')">
        <option value="pix">Pix</option>
        <option value="dinheiro">Dinheiro</option>
        <option value="transferencia">Transferência</option>
        <option value="financiamento">Financiamento</option>
        <option value="entrada">Veículo de entrada</option>
        <option value="quitacao">Quitação de veículo</option>
        <option value="outro">Outro</option>
      </select>
      <button type="button" class="btn-remove" onclick="removePaymentRow('${rowId}')">Remover</button>
    </div>
    <div class="payment-fields" id="${rowId}_fields"></div>
  `;
  document.getElementById('paymentRows').appendChild(div);
  renderPaymentFields(rowId);
}

function removePaymentRow(rowId) {
  const el = document.getElementById(rowId);
  if (el) el.remove();
  updateTotal();
}

function renderPaymentFields(rowId) {
  const row = document.getElementById(rowId);
  const tipo = row.querySelector('.tipo').value;
  const fieldsContainer = document.getElementById(rowId + '_fields');
  const campos = TIPOS_CAMPOS[tipo];
  fieldsContainer.className = 'payment-fields' + (campos.length <= 1 ? ' single' : '');
  fieldsContainer.innerHTML = campos.map(c => {
    let oninput = 'updateTotal()';
    if (c.mask === 'money') oninput = "aplicarMascara(this, maskMoney); updateTotal();";
    else if (c.mask === 'placa') oninput = "aplicarMascara(this, maskPlaca); updateTotal();";
    else if (c.mask === 'inteiro') oninput = "aplicarMascara(this, maskInteiro); updateTotal();";
    const maxlength = c.mask === 'placa' ? ' maxlength="7"' : '';
    return `
    <div>
      <label>${c.label}</label>
      <input type="${c.type}" id="${rowId}_${c.id}" placeholder="${c.placeholder}"${maxlength} oninput="${oninput}">
    </div>
  `;
  }).join('');
  updateTotal();
}

function parseMoneyBR(str) {
  if (!str) return 0;
  const cleaned = str.toString().replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

function formatMoneyBR(num) {
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ================= MÁSCARAS DE FORMATAÇÃO ================= */
function onlyDigits(str) { return (str || '').replace(/\D/g, ''); }

function maskCPF(value) {
  let v = onlyDigits(value).slice(0, 11);
  v = v.replace(/(\d{3})(\d)/, '$1.$2');
  v = v.replace(/(\d{3})(\d)/, '$1.$2');
  v = v.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  return v;
}

function maskPhone(value) {
  let v = onlyDigits(value).slice(0, 11);
  if (v.length > 10) {
    v = v.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
  } else if (v.length > 5) {
    v = v.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
  } else if (v.length > 2) {
    v = v.replace(/(\d{2})(\d{0,5})/, '($1) $2');
  } else if (v.length > 0) {
    v = v.replace(/(\d{0,2})/, '($1');
  }
  return v;
}

function maskMoney(value) {
  let v = onlyDigits(value);
  if (!v) return '';
  v = v.replace(/^0+(?=\d)/, '');
  v = v.padStart(3, '0');
  const cents = v.slice(-2);
  let intPart = v.slice(0, -2).replace(/^0+(?=\d)/, '');
  intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return intPart + ',' + cents;
}

function maskInteiro(value) {
  let v = onlyDigits(value);
  if (!v) return '';
  v = v.replace(/^0+(?=\d)/, '');
  v = v.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return v;
}

function maskPlaca(value) {
  return (value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
}

function aplicarMascara(el, fn) {
  const cursorFromEnd = el.value.length - el.selectionStart;
  el.value = fn(el.value);
  const pos = Math.max(0, el.value.length - cursorFromEnd);
  el.setSelectionRange(pos, pos);
}

function getPaymentLines() {
  const rows = document.querySelectorAll('.payment-row');
  const lines = [];
  rows.forEach(row => {
    const rowId = row.id;
    const tipo = row.querySelector('.tipo').value;
    const get = (campo) => {
      const el = document.getElementById(rowId + '_' + campo);
      return el ? el.value.trim() : '';
    };
    let valor = 0;
    let label = '';
    let detalhe = '';

    if (tipo === 'pix') {
      valor = parseMoneyBR(get('valor'));
      label = 'PIX';
    } else if (tipo === 'dinheiro') {
      valor = parseMoneyBR(get('valor'));
      label = 'DINHEIRO';
    } else if (tipo === 'transferencia') {
      valor = parseMoneyBR(get('valor'));
      label = 'TRANSFERÊNCIA';
    } else if (tipo === 'financiamento') {
      valor = parseMoneyBR(get('valor'));
      const banco = get('banco');
      const obs = get('obs');
      const parcelas = parseInt(get('parcelas')) || 0;
      const valorParcela = parseMoneyBR(get('valorParcela'));
      label = 'FINANCIAMENTO';
      if (banco || parcelas || obs) {
        detalhe = `Financiado junto ao ${banco || 'banco informado'}${parcelas ? ' em ' + parcelas + 'x de R$ ' + formatMoneyBR(valorParcela) : ''}${obs ? '. ' + obs : ''}.`;
      }
    } else if (tipo === 'entrada') {
      valor = parseMoneyBR(get('valor'));
      label = 'VEÍCULO DE ENTRADA';
      const marcaModelo = get('marcaModelo');
      const ano = get('ano');
      const placa = get('placa');
      const km = get('km');
      if (marcaModelo || placa) {
        detalhe = `Veículo recebido como entrada: ${marcaModelo}${ano ? ' ' + ano : ''}${placa ? ', Placa ' + placa : ''}${km ? ', KM ' + km : ''}.`;
      }
    } else if (tipo === 'quitacao') {
      valor = parseMoneyBR(get('valor'));
      label = 'QUITAÇÃO DE VEÍCULO';
      const banco = get('banco');
      const descricao = get('descricao');
      if (banco || descricao) {
        detalhe = `Quitação referente a ${descricao || 'veículo recebido'}${banco ? ' junto ao ' + banco : ''}.`;
      }
    } else if (tipo === 'outro') {
      valor = parseMoneyBR(get('valor'));
      const descricao = get('descricao');
      label = (descricao || 'OUTRO').toUpperCase();
    }

    lines.push({ label, valor, detalhe });
  });
  return lines;
}

function updateTotal() {
  const lines = getPaymentLines();
  const total = lines.reduce((sum, l) => sum + l.valor, 0);
  document.getElementById('totalDisplay').textContent = 'R$ ' + formatMoneyBR(total);
}

