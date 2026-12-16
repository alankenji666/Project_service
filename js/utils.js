/**
 * utils.js
 * 
 * Funções utilitárias reutilizáveis para a aplicação.
 */

/**
 * Cria um "debouncer" para uma função, que atrasa sua execução até que um certo tempo tenha passado sem que ela seja chamada.
 * @param {Function} func A função a ser "debounced".
 * @param {number} delay O tempo de espera em milissegundos.
 * @returns {Function} A nova função "debounced".
 */
export function debounce(func, delay) {
    let timeout;
    return function(...args) {
        const context = this;
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(context, args), delay);
    };
}

/**
 * Adiciona um número de dias úteis a uma data.
 * @param {Date} startDate A data inicial.
 * @param {number} days O número de dias úteis a serem adicionados.
 * @returns {Date} A nova data.
 */
export function addBusinessDays(startDate, days) {
    let currentDate = new Date(startDate.getTime());
    let addedDays = 0;
    while (addedDays < days) {
        currentDate.setDate(currentDate.getDate() + 1);
        const dayOfWeek = currentDate.getDay();
        if (dayOfWeek !== 0 && dayOfWeek !== 6) { // 0 = Domingo, 6 = Sábado
            addedDays++;
        }
    }
    return currentDate;
}

/**
 * Calcula a diferença em dias úteis entre duas datas.
 * @param {Date} startDate A data inicial.
 * @param {Date} endDate A data final.
 * @returns {number} O número de dias úteis.
 */
export function getBusinessDaysDifference(startDate, endDate) {
    let count = 0;
    const curDate = new Date(startDate.getTime());
    while (curDate <= endDate) {
        const dayOfWeek = curDate.getDay();
        if (dayOfWeek !== 0 && dayOfWeek !== 6) {
            count++;
        }
        curDate.setDate(curDate.getDate() + 1);
    }
    return count;
}

/**
 * Formata um número como CNPJ ou CPF.
 * @param {string} value O valor a ser formatado.
 * @returns {string} O valor formatado.
 */
export function formatCnpjCpf(value) {
    if (!value) return 'N/A';
    const cnpjCpf = value.replace(/\D/g, '');
    if (cnpjCpf.length === 11) {
        return cnpjCpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    }
    if (cnpjCpf.length === 14) {
        return cnpjCpf.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    }
    return value;
}

/**
 * Cria um item de detalhe (label + valor) para o painel de detalhes do produto.
 * @param {string} label O rótulo do detalhe.
 * @param {string|number} value O valor do detalhe.
 * @returns {string} O HTML do item de detalhe.
 */
export function createDetailItem(label, value) {
    return `
        <div class="bg-gray-50 p-3 rounded-lg">
            <p class="text-sm font-medium text-gray-500">${label}</p>
            <p class="text-lg text-gray-800 font-semibold">${value ?? 'N/A'}</p>
        </div>
    `;
}

/**
 * Cria uma pílula de status visual.
 * @param {string} status O status ('ok', 'baixo', 'excesso', 'indefinido').
 * @returns {string} O HTML da pílula.
 */
export function createStatusPill(status) {
    const statusMap = {
        ok: { text: 'OK', class: 'bg-green-100 text-green-800' },
        baixo: { text: 'Baixo', class: 'bg-yellow-100 text-yellow-800' },
        excesso: { text: 'Excesso', class: 'bg-red-100 text-red-800' },
        indefinido: { text: 'Indefinido', class: 'bg-gray-100 text-gray-800' }
    };
    const { text, class: pillClass } = statusMap[status] || statusMap.indefinido;
    return `<span class="px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${pillClass}">${text}</span>`;
}

/**
 * NOVO: Posiciona um tooltip em relação ao cursor do mouse.
 * @param {MouseEvent} event - O evento do mouse.
 * @param {HTMLElement} tooltipElement - O elemento do tooltip a ser posicionado.
 */
export function positionTooltip(event, tooltipElement) {
    if (!event || !tooltipElement) return;

    tooltipElement.style.visibility = 'hidden';
    tooltipElement.classList.remove('hidden');

    // Usa getBoundingClientRect para obter dimensões precisas
    const { width: tooltipWidth, height: tooltipHeight } = tooltipElement.getBoundingClientRect(); // Declaração única


    // Usa pageX/pageY para posicionamento absoluto em relação ao documento (suporta scroll)
    let top = event.pageY - tooltipHeight - 15; // 15px de espaço acima do cursor
    let left = event.pageX - (tooltipWidth / 2);

    // Ajusta a posição para não sair do topo da tela (considerando scroll)
    if (top < window.scrollY + 10) {
        top = event.pageY + 25; // Se for sair pelo topo, mostra abaixo do cursor
    }

    // Ajusta a posição para não sair pelas laterais da janela
    const rightEdge = window.innerWidth + window.scrollX;
    if (left < window.scrollX + 5) {
        left = window.scrollX + 5;
    } else if (left + tooltipWidth > rightEdge - 5) {
        left = rightEdge - tooltipWidth - 5;
    }

    tooltipElement.style.top = `${top}px`;
    tooltipElement.style.left = `${left}px`;
    tooltipElement.style.visibility = 'visible';
    tooltipElement.style.opacity = '1';
}

function _countWeekdaysAfter(startDate, endDate) {
    if (endDate <= startDate) return 0;
    let count = 0;
    const cur = new Date(startDate.getTime());
    while (cur < endDate) {
        cur.setDate(cur.getDate() + 1);
        const dow = cur.getDay();
        if (dow !== 0 && dow !== 6) count++;
    }
    return count;
}

/**
 * Calcula o prazo em dias úteis (padrão 5 dias úteis) e o status de entrega para a Linha de Produção.
 * @param {Date} pDate Data da solicitação.
 * @param {string} statusUpper Situação atual do item em maiúsculas.
 * @param {number} [prazoDiasUteis=5] Regra de prazo em dias úteis.
 * @param {Date} [referenceDate=new Date()] Data de referência (hoje).
 * @param {Date|null} [finalizedDate=null] Data em que o item foi finalizado.
 */
export function getProducaoPrazoInfo(pDate, statusUpper = 'EM PRODUÇÃO', prazoDiasUteis = 5, referenceDate = new Date(), finalizedDate = null) {
    const fmtDate = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    const hasProdDate = Boolean(pDate && !isNaN(pDate));
    const hasFinDate = Boolean(finalizedDate && !isNaN(finalizedDate));
    const isFinalizado = statusUpper === 'FINALIZADO';

    if (!hasProdDate) {
        if (isFinalizado && hasFinDate) {
            const finDate = new Date(finalizedDate.getFullYear(), finalizedDate.getMonth(), finalizedDate.getDate());
            return {
                solicitacaoFmt: '-',
                prazoTitle: 'Finalizado Em',
                prazoFmt: fmtDate(finDate),
                finalizadoFmt: fmtDate(finDate),
                diasCorridos: null,
                diasUteisDecorridos: 0,
                badgeText: 'CONCLUÍDO',
                badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
                boxClass: 'bg-emerald-50/60 border-emerald-200',
                labelClass: 'text-emerald-800',
                prazoTextClass: 'text-emerald-950',
                isAtrasado: false
            };
        }
        return null;
    }

    const prodDate = new Date(pDate.getFullYear(), pDate.getMonth(), pDate.getDate());
    const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
    const finDate = hasFinDate ? new Date(finalizedDate.getFullYear(), finalizedDate.getMonth(), finalizedDate.getDate()) : null;
    const prazoDate = addBusinessDays(prodDate, prazoDiasUteis);

    const endRefDate = (isFinalizado && finDate) ? finDate : today;
    let diasCorridos = Math.floor((endRefDate - prodDate) / (1000 * 60 * 60 * 24));
    if (diasCorridos < 0) diasCorridos = 0;

    const diasUteisDecorridos = _countWeekdaysAfter(prodDate, today);
    const isConcluido = isFinalizado || statusUpper === 'AGUARDANDO RETIRADA';

    let prazoTitle = `Prazo (${prazoDiasUteis} d. úteis)`;
    let prazoFmt = fmtDate(prazoDate);
    let badgeText = '';
    let badgeClass = 'bg-emerald-100 text-emerald-900 border-emerald-400';
    let boxClass = 'bg-emerald-50/70 border-emerald-200';
    let labelClass = 'text-emerald-800';
    let prazoTextClass = 'text-emerald-950';
    let isAtrasado = false;

    if (isConcluido) {
        if (isFinalizado) {
            prazoTitle = 'Finalizado Em';
            prazoFmt = finDate ? fmtDate(finDate) : '-';
            badgeText = 'CONCLUÍDO';
        } else {
            badgeText = 'AGUARD. RETIRADA';
        }
        badgeClass = 'bg-emerald-100 text-emerald-900 border-emerald-300';
        boxClass = 'bg-emerald-50/60 border-emerald-200';
        labelClass = 'text-emerald-800';
        prazoTextClass = 'text-emerald-950';
    } else if (today > prazoDate) {
        const diasAtraso = Math.max(1, _countWeekdaysAfter(prazoDate, today));
        badgeText = `ATRASADO (${diasAtraso} ${diasAtraso === 1 ? 'd. útil' : 'd. úteis'})`;
        badgeClass = 'bg-red-600 text-white border-red-700';
        boxClass = 'bg-red-50 border-red-300';
        labelClass = 'text-red-800';
        prazoTextClass = 'text-red-950';
        isAtrasado = true;
    } else if (today.getTime() === prazoDate.getTime()) {
        badgeText = `VENCE HOJE (${prazoDiasUteis}º d. útil)`;
        badgeClass = 'bg-amber-500 text-white border-amber-600';
        boxClass = 'bg-amber-50 border-amber-300';
        labelClass = 'text-amber-900';
        prazoTextClass = 'text-amber-950';
    } else {
        const diasRestantes = _countWeekdaysAfter(today, prazoDate);
        if (diasRestantes === 1) {
            badgeText = 'FALTA 1 DIA ÚTIL';
            badgeClass = 'bg-amber-200 text-amber-950 border-amber-400';
            boxClass = 'bg-amber-50/80 border-amber-300';
            labelClass = 'text-amber-900';
            prazoTextClass = 'text-amber-950';
        } else {
            badgeText = `NO PRAZO (${diasUteisDecorridos}/${prazoDiasUteis} d.ú.)`;
            badgeClass = 'bg-emerald-100 text-emerald-900 border-emerald-400';
            boxClass = 'bg-emerald-50/70 border-emerald-200';
            labelClass = 'text-emerald-800';
            prazoTextClass = 'text-emerald-950';
        }
    }

    return {
        solicitacaoFmt: fmtDate(prodDate),
        prazoTitle,
        prazoFmt,
        finalizadoFmt: finDate ? fmtDate(finDate) : '',
        diasCorridos,
        diasUteisDecorridos,
        badgeText,
        badgeClass,
        boxClass,
        labelClass,
        prazoTextClass,
        isAtrasado
    };
}

/**
 * Extrai o peso unitário (em kg) de um objeto de produto do catálogo.
 * @param {object|null|undefined} prod Objeto do produto.
 * @returns {number} Peso em kg (>= 0).
 */
export function getProductUnitWeight(prod) {
    if (!prod || typeof prod !== 'object') return 0;
    const rawCandidates = [
        prod.pesoBruto,
        prod.peso_bruto,
        prod.metricas && prod.metricas.peso_bruto,
        prod.pesoLiquido,
        prod.peso_liquido,
        prod.metricas && prod.metricas.peso_liquido,
        prod.peso
    ];
    for (const raw of rawCandidates) {
        if (raw === null || raw === undefined || raw === '') continue;
        const num = typeof raw === 'number'
            ? raw
            : parseFloat(String(raw).replace(/\s/g, '').replace(',', '.'));
        if (!isNaN(num) && num > 0) return num;
    }
    return 0;
}

/**
 * Formata um peso em kg no padrão pt-BR (ex: "125,00 kg" ou "0,125 kg").
 * @param {number} kg Valor em quilogramas.
 * @returns {string}
 */
export function formatWeightKg(kg) {
    const val = Number(kg);
    if (!isFinite(val) || val <= 0) return '0,00 kg';
    const hasThirdDecimal = Math.round(val * 1000) % 10 !== 0;
    return `${val.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: hasThirdDecimal ? 3 : 2
    })} kg`;
}

/**
 * Identifica se um item pertence à linha de Estoque (pela origem ou orçamento no formato E00001).
 * @param {string} orcamento Código do orçamento.
 * @param {string} [origem=''] Origem salva no item.
 * @returns {boolean}
 */
export function isEstoqueOrcamento(orcamento, origem = '') {
    if (String(origem || '').trim().toUpperCase() === 'ESTOQUE') return true;
    return /^E\d+$/i.test(String(orcamento || '').trim());
}

/**
 * Gera o próximo código sequencial de orçamento para Estoque no formato E00001..E99999.
 * @param {Array<Array<object>>} collections Listas de pedidos/itens existentes.
 * @returns {string}
 */
export function getNextEstoqueOrcamento(collections = []) {
    let maxNum = 0;
    const inspectOrc = (raw) => {
        const match = String(raw || '').trim().match(/^E(\d+)$/i);
        if (match) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
        }
    };

    if (Array.isArray(collections)) {
        collections.forEach(list => {
            if (!Array.isArray(list)) return;
            list.forEach(item => {
                if (!item || typeof item !== 'object') return;
                inspectOrc(item.orcamento ?? item['orçamento'] ?? '');
                if (item.detalhesProducao && typeof item.detalhesProducao === 'object') {
                    Object.values(item.detalhesProducao).forEach(det => {
                        if (det && det.orcamento) inspectOrc(det.orcamento);
                    });
                }
            });
        });
    }

    const next = Math.min(maxNum + 1, 99999);
    return `E${String(next).padStart(5, '0')}`;
}