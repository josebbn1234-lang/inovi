'use strict';

/* ================= GERAÇÃO DO PDF ================= */
const MESES = ['JANEIRO','FEVEREIRO','MARÇO','ABRIL','MAIO','JUNHO','JULHO','AGOSTO','SETEMBRO','OUTUBRO','NOVEMBRO','DEZEMBRO'];

function formatarDataExtenso(dataStr) {
  const d = dataStr ? new Date(dataStr + 'T12:00:00') : new Date();
  return `${d.getDate()} DE ${MESES[d.getMonth()]} DE ${d.getFullYear()}`;
}

function val(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

function mostrarErro(msg) {
  const el = document.getElementById('msgErro');
  el.textContent = msg;
  el.style.display = 'block';
}

function validarCPF(cpf) {
  const digits = onlyDigits(cpf);
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) soma += parseInt(digits[i]) * (10 - i);
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(digits[9])) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) soma += parseInt(digits[i]) * (11 - i);
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(digits[10])) return false;

  return true;
}

function limparFormulario() {
  const confirmar = confirm('Tem certeza que quer limpar todos os campos preenchidos? Essa ação não pode ser desfeita.');
  if (!confirmar) return;

  document.querySelectorAll('input[type="text"], input[type="number"], textarea').forEach(el => el.value = '');
  document.getElementById('cidade').value = 'CABEDELO';
  document.getElementById('dataContrato').valueAsDate = new Date();
  document.getElementById('transferenciaEmplacamento').value = 'loja';

  document.getElementById('paymentRows').innerHTML = '';
  addPaymentRow();

  document.getElementById('msgErro').style.display = 'none';
}

async function gerarPDF() {
  try {
    await gerarPDFInterno();
  } catch (erro) {
    alert('Ocorreu um erro ao emitir o contrato:\n\n' + erro.message + '\n\nTire um print desta mensagem e me mande.');
  }
}

async function gerarPDFInterno() {
  const compradorNome = val('compradorNome');
  const compradorCpf = val('compradorCpf');
  const veiculoMarcaModelo = val('veiculoMarcaModelo');
  const paymentLines = getPaymentLines().filter(l => l.valor > 0 || l.label);

  if (!compradorNome || !compradorCpf || !veiculoMarcaModelo) {
    mostrarErro('Preencha pelo menos o nome do comprador, CPF e o veículo.');
    return;
  }
  if (!validarCPF(compradorCpf)) {
    mostrarErro('O CPF digitado é inválido. Confira os números.');
    return;
  }
  if (paymentLines.length === 0) {
    mostrarErro('Adicione ao menos uma forma de pagamento.');
    return;
  }

  const total = paymentLines.reduce((sum, l) => sum + l.valor, 0);
  const veiculoValor = parseMoneyBR(val('veiculoValor'));
  if (veiculoValor > 0 && Math.abs(veiculoValor - total) > 0.01) {
    mostrarErro(`O valor do veículo (R$ ${formatMoneyBR(veiculoValor)}) não bate com a soma das formas de pagamento (R$ ${formatMoneyBR(total)}). Confira os valores.`);
    return;
  }
  document.getElementById('msgErro').style.display = 'none';

  const compradorTelefone = val('compradorTelefone');
  const compradorEndereco = val('compradorEndereco');
  const veiculoAno = val('veiculoAno');
  const veiculoPlaca = val('veiculoPlaca');
  const veiculoKm = val('veiculoKm');
  const cidade = val('cidade') || 'CABEDELO';
  const dataExtenso = formatarDataExtenso(val('dataContrato'));
  const observacoes = val('observacoes');
  const transferenciaResponsavel = val('transferenciaEmplacamento') || 'loja';

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginLeft = 55;
  const marginRight = 55;
  const usableWidth = pageWidth - marginLeft - marginRight;
  let y = 50;

  function checkPageBreak(needed) {
    if (y + needed > 780) {
      doc.addPage();
      y = 50;
    }
  }

  function addParagraph(text, opts = {}) {
    doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    doc.setFontSize(opts.size || 10.5);
    const align = opts.align || 'left';
    const x = align === 'center' ? pageWidth / 2 : marginLeft;
    const lines = doc.splitTextToSize(text, opts.width || usableWidth);
    lines.forEach(line => {
      checkPageBreak(16);
      doc.text(line, x, y, { align });
      y += opts.lineHeight || 14;
    });
    y += opts.spacing !== undefined ? opts.spacing : 8;
  }

  function addRichParagraph(segments, opts = {}) {
    const fontSize = opts.size || 10.5;
    const lineHeight = opts.lineHeight || 14;
    doc.setFontSize(fontSize);
    const spaceWidth = (() => { doc.setFont('helvetica', 'normal'); return doc.getTextWidth(' '); })();

    let words = [];
    segments.forEach(seg => {
      seg.text.split(/\s+/).filter(w => w.length > 0).forEach(w => {
        words.push({ text: w, bold: !!seg.bold, underline: !!seg.underline });
      });
    });

    let line = [];
    let lineWidth = 0;

    function drawLine(lineWords) {
      checkPageBreak(lineHeight + 2);
      let x = marginLeft;
      lineWords.forEach(w => {
        doc.setFont('helvetica', w.bold ? 'bold' : 'normal');
        const wWidth = doc.getTextWidth(w.text);
        doc.text(w.text, x, y);
        if (w.underline) {
          doc.setLineWidth(0.6);
          doc.line(x, y + 2, x + wWidth, y + 2);
        }
        x += wWidth + spaceWidth;
      });
      y += lineHeight;
    }

    words.forEach(w => {
      doc.setFont('helvetica', w.bold ? 'bold' : 'normal');
      const wWidth = doc.getTextWidth(w.text);
      if (lineWidth + wWidth > usableWidth && line.length > 0) {
        drawLine(line);
        line = [];
        lineWidth = 0;
      }
      line.push(w);
      lineWidth += wWidth + spaceWidth;
    });
    if (line.length > 0) drawLine(line);
    y += opts.spacing !== undefined ? opts.spacing : 8;
  }

  function addDottedLine(label, valueStr, detalhe) {
    checkPageBreak(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    const valueDisplay = 'R$ ' + valueStr;
    const valueWidth = doc.getTextWidth(valueDisplay);
    const labelWidth = doc.getTextWidth(label + ' ');
    const dotWidth = doc.getTextWidth('.');
    const dotsSpace = usableWidth - labelWidth - valueWidth - 4;
    const numDots = Math.max(3, Math.floor(dotsSpace / dotWidth));
    const dots = '.'.repeat(numDots);
    doc.text(label + ' ' + dots, marginLeft, y);
    doc.text(valueDisplay, marginLeft + usableWidth, y, { align: 'right' });
    y += 15;
    if (detalhe) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const detalheLines = doc.splitTextToSize(detalhe, usableWidth);
      detalheLines.forEach(line => {
        checkPageBreak(14);
        doc.text(line, marginLeft, y);
        y += 12;
      });
    }
    y += 4;
  }

  // Logo
  try {
    const logoWidth = 170;
    const logoHeight = 74;
    doc.addImage(LOGO_BASE64, 'PNG', (pageWidth - logoWidth) / 2, y, logoWidth, logoHeight);
    y += logoHeight + 14;
  } catch (e) {
    y += 10;
  }

  // Cabeçalho empresa
  addParagraph(EMPRESA.endereco, { bold: true, align: 'center', size: 10, spacing: 2 });
  addParagraph(EMPRESA.telefone, { bold: true, align: 'center', size: 10, spacing: 18 });

  // Título
  addParagraph('DECLARAÇÃO DE VENDA', { bold: true, align: 'center', size: 13, spacing: 16 });

  // Texto declaração
  addParagraph('DECLARO PARA OS DEVIDOS FINS QUE VENDI AO(A) SR(A).:', { spacing: 4 });
  addParagraph(
    `${compradorNome}, CPF: ${compradorCpf}${compradorEndereco ? ', ' + compradorEndereco : ''}.`,
    { bold: true, spacing: 4 }
  );
  if (compradorTelefone) {
    addParagraph(`TELEFONE ${compradorTelefone}`, { spacing: 14 });
  } else {
    y += 10;
  }

  addParagraph('O VEÍCULO ABAIXO DESCRIMINADO', { bold: true, spacing: 4 });
  addParagraph(
    `${veiculoMarcaModelo}${veiculoAno ? ' ' + veiculoAno : ''}${veiculoPlaca ? ' PLACA ' + veiculoPlaca : ''}`,
    { bold: true, spacing: 2 }
  );
  if (veiculoKm) {
    addParagraph(`QUILOMETRAGEM KM ${veiculoKm}`, { bold: true, spacing: 16 });
  } else {
    y += 12;
  }

  addParagraph('COMPRA SÃO AS SEGUINTES:', { bold: true, spacing: 10 });

  paymentLines.forEach(line => {
    addDottedLine(line.label, formatMoneyBR(line.valor), line.detalhe);
  });

  y += 4;
  checkPageBreak(20);
  doc.setLineWidth(0.5);
  doc.line(marginLeft, y, pageWidth - marginRight, y);
  y += 14;
  addDottedLine('TOTAL', formatMoneyBR(total));

  y += 10;
  const textoTransferencia = transferenciaResponsavel === 'comprador'
    ? 'TRANSFERÊNCIA E EMPLACAMENTO POR CONTA DO COMPRADOR.'
    : 'TRANSFERÊNCIA E EMPLACAMENTO POR CONTA DA LOJA.';
  addParagraph(textoTransferencia, { bold: true, spacing: 16 });

  addRichParagraph([
    { text: 'OBS:', bold: true },
    { text: ` ${EMPRESA.nome}, CNPJ: ${EMPRESA.cnpj} ` },
    { text: 'ASSUME A RESPONSABILIDADE DE PROCEDÊNCIA E MULTAS DO VEÍCULO ORA VENDIDO', bold: true, underline: true },
    { text: ' ATÉ ESTA DATA. OUTROSSIM INFORMAMOS, QUE ESTE VEÍCULO TEM ' },
    { text: 'GARANTIA DE 90 (NOVENTA) DIAS OU 5 MIL KM DE MOTOR E CAIXA DE MARCHA,', bold: true },
    { text: ' O QUE OCORRER A PARTIR DESTA DATA/QUILOMETRAGEM, DESDE QUE NÃO HAJA ALTERAÇÕES NOS COMPONENTES ORIGINAIS DO VEÍCULO ORA VENDIDO.' }
  ], { spacing: 16 });

  if (observacoes) {
    addParagraph(observacoes, { spacing: 16 });
  }

  addParagraph(`${cidade} ${dataExtenso}`, { bold: true, align: 'center', spacing: 20 });

  // Assinaturas (bloco único, garante que as duas fiquem juntas na mesma página)
  checkPageBreak(90);
  y += 10;
  doc.setLineWidth(0.5);
  doc.line(marginLeft, y, pageWidth - marginRight, y);
  y += 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`${EMPRESA.nome} CNPJ ${EMPRESA.cnpj}`, pageWidth / 2, y, { align: 'center' });
  y += 40;

  doc.line(marginLeft, y, pageWidth - marginRight, y);
  y += 16;
  doc.text(`${compradorNome}  CPF: ${compradorCpf}`, pageWidth / 2, y, { align: 'center' });

  const nomeArquivo = `declaracao_venda_${compradorNome}`.replace(/\s+/g, '_').toLowerCase() + '.pdf';
  baixarPdf(doc, nomeArquivo);

  // Histórico compartilhado (Supabase): roda em segundo plano e nunca deve travar
  // nem impedir o download do contrato, mesmo se a internet estiver lenta/offline.
  const formasPagamentoResumo = paymentLines.map(l => {
    let linha = `${l.label}: R$ ${formatMoneyBR(l.valor)}`;
    if (l.detalhe) linha += ` (${l.detalhe})`;
    return linha;
  });

  INOVI.salvarContrato({
    nome: compradorNome,
    cpf: compradorCpf,
    veiculo: `${veiculoMarcaModelo}${veiculoAno ? ' ' + veiculoAno : ''}${veiculoPlaca ? ' - Placa ' + veiculoPlaca : ''}`,
    total: formatMoneyBR(total),
    formasPagamento: formasPagamentoResumo,
    dataEmissao: new Date().toLocaleString('pt-BR')
  }).catch(e => {
    // não bloqueia a emissão do contrato mesmo se o histórico falhar
    console.error('Não foi possível salvar no histórico compartilhado:', e);
    mostrarErro('O contrato foi gerado, mas não foi salvo no histórico. Verifique a internet.');
  });
}

/* ================= DOWNLOAD / COMPARTILHAMENTO ================= */
function baixarPdf(doc, nomeArquivo) {
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

  try {
    const pdfBlob = doc.output('blob');
    const blobUrl = URL.createObjectURL(pdfBlob);

    if (isIOS) {
      let enviado = false;

      // 1) Web Share API com arquivo — abre a folha de compartilhar nativa em um só toque
      //    (chamada de forma síncrona, sem "await" antes, pra não perder o gesto do usuário)
      if (navigator.share && navigator.canShare) {
        try {
          const arquivoPdf = new File([pdfBlob], nomeArquivo, { type: 'application/pdf' });
          if (navigator.canShare({ files: [arquivoPdf] })) {
            navigator.share({ files: [arquivoPdf], title: nomeArquivo }).catch(err => {
              if (err && err.name !== 'AbortError') {
                console.error('Não foi possível compartilhar o PDF:', err);
              }
            });
            enviado = true;
          }
        } catch (err) {
          console.error('Web Share indisponível para este arquivo:', err);
        }
      }

      // 2) Link de download comum — já funciona em várias versões recentes do Safari/iOS
      if (!enviado) {
        try {
          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = nomeArquivo;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          enviado = true;
        } catch (err) {
          console.error('Download direto falhou no iPhone:', err);
        }
      }

      // 3) Último recurso: abre em nova aba com instrução manual
      if (!enviado) {
        window.open(blobUrl, '_blank');
        setTimeout(() => {
          alert('O contrato abriu em uma nova aba.\n\nPra imprimir ou salvar: toque no ícone de compartilhar (o quadrado com a seta pra cima) e escolha "Imprimir" ou "Salvar em Arquivos".');
        }, 400);
      }
    } else {
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = nomeArquivo;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
  } catch (err) {
    alert('Não foi possível baixar o PDF automaticamente. Vou abrir em uma nova aba, use o menu do navegador para salvar.\n\nDetalhe do erro: ' + err.message);
    try {
      const pdfBlob = doc.output('blob');
      const blobUrl = URL.createObjectURL(pdfBlob);
      window.open(blobUrl, '_blank');
    } catch (err2) {
      alert('Erro ao gerar o PDF: ' + err2.message);
    }
  }
}
