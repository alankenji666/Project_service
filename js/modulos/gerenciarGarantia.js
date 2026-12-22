import { API_URLS } from '../apiConfig.js?v=23';

export const GerenciarGarantiaApp = (function () {
    // Referências do DOM - Visualizações
    let _overviewCards;
    let _formContainer;
    let _tableContainer;
    let _listaTransportadoras = [];

    // Referências do DOM - Botões de Navegação
    let _btnShowForm;
    let _btnShowTable;
    let _btnBackFromForm;
    let _btnBackFromTable;

    // Referências do DOM - Headers Dinâmicos
    let _mainHeader;
    let _formHeader;
    let _tableHeader;
    let _satgHeader;
    let _pedidosGarantiaHeader;

    // Referências do DOM - Formulário
    let _formPedido;
    
      let _inputCodCliente;
      let _inputCliente;
      let _inputCpfCnpj;
    let _inputNumero;
    let _inputIdNota;
    let _btnAddItemModal;
    let _modalGarantiaProduto;
    let _btnFecharGarantiaProduto;
    let _inputSearchProduto;
    let _divProdutoResults;
    
    // Novas variaveis modal Item Detalhe
    let _modalItemDetalhe, _btnFecharModalItemDetalhe, _btnCancelarItemDetalhe, _btnSalvarItemDetalhe;
    let _inputItemDetalheIndex, _inputItemDetalheNomeOriginal, _inputItemDetalheDescricao, _inputItemDetalheObservacao;
    let _itemsList;
    let _itemsEmpty;
    let _inputObservacao;
    let _inputAvaliacao;
    let _btnSubmitGarantia;
    let _btnSearchProduto;

    // Referências do DOM - Tabela
    let _tableContent;
    let _noDataMessage;
    let _searchInput;
    let _clearSearchBtn;

    let _servicosMoData = [];
    let _retornoItemData = [];
    let _satgFetchPromise = null;
    let _satgHasAttemptedLoad = false;

    // Referências do DOM - SatG
    let _satgContainer;
    let _btnShowSatg;
    let _btnBackFromSatg;
    let _satgTableContent;
    let _satgNoDataMessage;
    let _satgSearchInput;
    let _satgBadgeCount;

    // Referências do DOM - Modal Observação Sat-G
    let _satgObservationModal;
    let _satgObservationModalInfo;
    let _satgObservationHistory;
    let _satgObservationTextarea;
    let _satgObservationCharCount;
    let _saveSatgObservationBtn;
    let _cancelSatgObservationBtn;
    let _closeSatgObservationModalX;
    
    // Referências do DOM - Pedidos Garantia
    let _pedidosGarantiaContainer;
    let _btnShowPedidosGarantia;
    let _btnBackFromPedidosGarantia;
    let _pedidosGarantiaTableContent;
    let _noPedidosGarantiaMessage;
    let _pedidosGarantiaSearchInput;
    
        let _satgTopFilterBar;
    let _satgStatusSelect;
    let _satgOrcamentoSelect;
    let _satgRetornoSelect;
    let _satgResponsavelSelect;
    let _listaResponsaveis = [];
    let _usuariosMap = {};
    let _satgSortRadios;
    let _satgClearFiltersBtn;
    let _satgSortColumn = 'data';
    let _satgSortDirection = 'desc';

    let _satgFilterBtn;
    let _satgFilterDropdown;
    let _satgFilterText;
    let _satgFilterCheckboxes;
    let _modalSatg;
    let _btnFecharModalSatg;
    let _btnVerPedidoSatg;

    let _modalPedidoGarantiaDetalhes;
    let _btnFecharModalPedidoGarantia;
    let _btnEditarPedidoGarantia;
    let _btnRecusarSatg;
    let _btnSalvarObsSatg;
    let _btnAprovarPedidoSatg;
    let _btnViewVinculadoSatg;
    let _satgVinculadoAlert;
    
    let _modalSatgPrintBtn;
    let _modalSatgPrintDropdownMenu;
    let _modalSatgPrintSatgBtn;
    let _modalSatgPrintSatgNoPriceBtn;

    // Estado interno
    let _garantiaData = [];
    let _filteredData = [];
    let _currentOrderItems = [];
    let _satgData = [];
    let _filteredSatgData = [];
    let _satgCurrentPage = 1;
    const _satgPageSize = 20;
    let _currentSatgRowIndex = null;
    let _currentActiveSatgReq = null;
    let _currentEditPedidoId = null;
    let _currentEditPedidoSituacao = null;
    let _currentSatgReqForOrder = null; // Guarda o SatG vinculado ao formulário atual
    let _pedidosGarantiaData = [];
    let _itensDetalhadoGarantiaData = [];
    let _eventsBound = false;
    let _formHasChanges = false;
    let _btnBackFromFormArrow = null;

    const _normalizeStr = (str) => {
        return (str || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    };

    const _escapeHtml = (str) => {
        if (!str && str !== 0) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };

    const _parsePeso = (val) => {
        if (val === undefined || val === null || val === '') return 0;
        if (typeof val === 'number') return isNaN(val) ? 0 : val;
        let s = String(val).trim();
        if (s.includes(',') && s.includes('.')) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else if (s.includes(',')) {
            s = s.replace(',', '.');
        }
        const n = parseFloat(s.replace(/[^\d.-]/g, ''));
        return isNaN(n) ? 0 : n;
    };

    function _extractTransportadoraCodigo(str) {
        if (!str) return '';
        const parenMatches = String(str).match(/\(([^)]+)\)/g);
        if (parenMatches && parenMatches.length > 0) {
            const lastParen = parenMatches[parenMatches.length - 1];
            const numMatch = lastParen.match(/\d+/g);
            if (numMatch && numMatch.length > 0) {
                return numMatch[numMatch.length - 1];
            }
        }
        const endNumberMatch = String(str).match(/(?:cod\.?\s*transp\.?|c[oó]d(?:igo)?[:\s]*-?|-)\s*(\d+)\s*$/i);
        if (endNumberMatch && endNumberMatch[1]) {
            return endNumberMatch[1];
        }
        return '';
    }

    function _getTransportadoraDisplayName(t) {
        if (!t) return '';
        return t.nomeFantasia || t.razaoSocial || t.nome || t.fantasia || '';
    }

    function _syncTransportadoraSearchUI(valOverride) {
        const select = document.getElementById('garantia-transportadora');
        const searchInput = document.getElementById('garantia-transportadora-search');
        const clearBtn = document.getElementById('garantia-transportadora-clear-btn');
        if (!select || !searchInput) return;

        const val = (valOverride !== undefined && valOverride !== null) ? String(valOverride).trim() : (select.value || '').trim();

        if (!val) {
            searchInput.value = '';
            if (clearBtn) clearBtn.classList.add('hidden');
            return;
        }

        let found = null;
        if (_listaTransportadoras && _listaTransportadoras.length > 0) {
            // 1. Busca por código de contato/Bling (t.codigo, ex: 18152487089)
            found = _listaTransportadoras.find(t => String(t.codigo).trim() === val);
            // 2. Busca pelo código da transportadora no Bling em parênteses (ex: 54, 753)
            if (!found) {
                found = _listaTransportadoras.find(t => {
                    const uCod = _extractTransportadoraCodigo(t.nome || t.fantasia || t.nomeFantasia || t.razaoSocial);
                    return uCod && uCod === val;
                });
            }
            // 3. Se não encontrou, busca por nome/fantasia
            if (!found) {
                const normVal = _normalizeStr(val);
                found = _listaTransportadoras.find(t => {
                    const n1 = _normalizeStr(t.nomeFantasia);
                    const n2 = _normalizeStr(t.razaoSocial);
                    const n3 = _normalizeStr(t.nome);
                    const n4 = _normalizeStr(t.fantasia);
                    return (n1 && n1 === normVal) || (n2 && n2 === normVal) || (n3 && n3 === normVal) || (n4 && n4 === normVal);
                });
            }
        }

        if (found) {
            select.value = found.codigo;
            searchInput.value = _getTransportadoraDisplayName(found);
            if (clearBtn) clearBtn.classList.remove('hidden');
        } else {
            let foundText = '';
            if (select.options) {
                for (let i = 0; i < select.options.length; i++) {
                    const opt = select.options[i];
                    if (opt.value === val || _normalizeStr(opt.text) === _normalizeStr(val)) {
                        select.selectedIndex = i;
                        foundText = opt.text;
                        break;
                    }
                }
            }
            searchInput.value = foundText || val;
            if (clearBtn) clearBtn.classList.remove('hidden');
        }
    }

    function _renderTransportadoraDropdown(filterText = '') {
        const dropdown = document.getElementById('garantia-transportadora-dropdown');
        const select = document.getElementById('garantia-transportadora');
        if (!dropdown) return;

        const query = _normalizeStr(filterText);
        const currentVal = select ? String(select.value).trim() : '';

        let items = _listaTransportadoras || [];

        if ((!items || items.length === 0) && select && select.options.length > 1) {
            items = [];
            for (let i = 1; i < select.options.length; i++) {
                items.push({
                    codigo: select.options[i].value,
                    nome: select.options[i].text
                });
            }
        }

        if (query) {
            items = items.filter(t => {
                const userCod = _extractTransportadoraCodigo(t.nome || t.fantasia || t.nomeFantasia || t.razaoSocial);
                const cod = _normalizeStr(String(t.codigo || ''));
                const nome = _normalizeStr(t.nome || '');
                const fantasia = _normalizeStr(t.fantasia || t.nomeFantasia || '');
                const razao = _normalizeStr(t.razaoSocial || '');
                const disp = _normalizeStr(_getTransportadoraDisplayName(t));
                return (userCod && userCod.includes(query)) || cod.includes(query) || nome.includes(query) || fantasia.includes(query) || razao.includes(query) || disp.includes(query);
            });

            // Se o usuário digitou o código exato, prioriza no topo
            items.sort((a, b) => {
                const codA = _extractTransportadoraCodigo(a.nome || a.fantasia || a.nomeFantasia || a.razaoSocial);
                const codB = _extractTransportadoraCodigo(b.nome || b.fantasia || b.nomeFantasia || b.razaoSocial);
                if (codA === query && codB !== query) return -1;
                if (codB === query && codA !== query) return 1;
                return 0;
            });
        }

        if (!items || items.length === 0) {
            dropdown.innerHTML = `
                <div class="p-4 text-center text-xs text-gray-500">
                    Nenhuma transportadora encontrada${filterText ? ` para "<b>${_escapeHtml(filterText)}</b>"` : ''}.
                </div>
            `;
            return;
        }

        let html = '';
        items.forEach(t => {
            const displayName = _getTransportadoraDisplayName(t);
            const isSelected = String(t.codigo).trim() === currentVal;
            const codStr = (t.codigo !== undefined && t.codigo !== null) ? String(t.codigo) : '';
            const userCod = _extractTransportadoraCodigo(t.nome || t.fantasia || t.nomeFantasia || t.razaoSocial);
            const locationStr = (t.cidade || t.estado) ? `${t.cidade || ''}${t.cidade && t.estado ? '/' : ''}${t.estado || ''}` : '';

            html += `
                <div class="px-3 py-2.5 hover:bg-blue-50 cursor-pointer flex items-center justify-between text-xs transition-colors border-b border-gray-100 last:border-0 ${isSelected ? 'bg-blue-50 font-semibold text-blue-900' : 'text-gray-800'}"
                     data-codigo="${_escapeHtml(codStr)}"
                     data-nome="${_escapeHtml(displayName)}">
                    <div class="flex-1 pr-2 min-w-0">
                        <div class="truncate text-xs ${isSelected ? 'text-blue-900 font-bold' : 'text-gray-800 font-medium'}">
                            ${_escapeHtml(displayName)}
                        </div>
                        ${locationStr ? `<div class="text-[10px] text-gray-400 truncate">${_escapeHtml(locationStr)}</div>` : ''}
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${userCod ? `<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold ${isSelected ? 'bg-blue-200 text-blue-900' : 'bg-blue-50 text-blue-700 border border-blue-200'}">Cód: ${_escapeHtml(userCod)}</span>` : ''}
                        ${isSelected ? `<i class="fas fa-check text-blue-600 text-xs ml-1"></i>` : ''}
                    </div>
                </div>
            `;
        });

        dropdown.innerHTML = html;

        dropdown.querySelectorAll('[data-codigo]').forEach(itemEl => {
            itemEl.addEventListener('click', (e) => {
                e.stopPropagation();
                const cod = itemEl.getAttribute('data-codigo');
                const nome = itemEl.getAttribute('data-nome');
                _selectTransportadora(cod, nome);
            });
        });
    }

    function _selectTransportadora(cod, nome) {
        const select = document.getElementById('garantia-transportadora');
        const searchInput = document.getElementById('garantia-transportadora-search');
        const clearBtn = document.getElementById('garantia-transportadora-clear-btn');
        const dropdown = document.getElementById('garantia-transportadora-dropdown');

        if (select) {
            select.value = cod;
            select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (searchInput) {
            searchInput.value = nome;
        }
        if (clearBtn) {
            if (cod || nome) clearBtn.classList.remove('hidden');
            else clearBtn.classList.add('hidden');
        }
        if (dropdown) {
            dropdown.classList.add('hidden');
        }
    }

    function _initTransportadoraCombobox() {
        const container = document.getElementById('garantia-transportadora-container');
        const searchInput = document.getElementById('garantia-transportadora-search');
        const clearBtn = document.getElementById('garantia-transportadora-clear-btn');
        const toggleBtn = document.getElementById('garantia-transportadora-toggle-btn');
        const dropdown = document.getElementById('garantia-transportadora-dropdown');

        if (!searchInput || !dropdown) return;

        // Abrir ao focar
        searchInput.addEventListener('focus', () => {
            _renderTransportadoraDropdown('');
            dropdown.classList.remove('hidden');
            setTimeout(() => searchInput.select(), 10);
        });

        searchInput.addEventListener('click', () => {
            if (dropdown.classList.contains('hidden')) {
                _renderTransportadoraDropdown('');
                dropdown.classList.remove('hidden');
                setTimeout(() => searchInput.select(), 10);
            }
        });

        // Filtrar ao digitar
        searchInput.addEventListener('input', () => {
            const query = searchInput.value;
            if (clearBtn) {
                if (query.length > 0) clearBtn.classList.remove('hidden');
                else clearBtn.classList.add('hidden');
            }
            _renderTransportadoraDropdown(query);
            dropdown.classList.remove('hidden');
        });

        // Botão toggle chevron
        if (toggleBtn) {
            toggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (dropdown.classList.contains('hidden')) {
                    _renderTransportadoraDropdown('');
                    dropdown.classList.remove('hidden');
                    searchInput.focus();
                    setTimeout(() => searchInput.select(), 10);
                } else {
                    dropdown.classList.add('hidden');
                }
            });
        }

        // Botão limpar (X)
        if (clearBtn) {
            clearBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                _selectTransportadora('', '');
                searchInput.value = '';
                clearBtn.classList.add('hidden');
                _renderTransportadoraDropdown('');
                dropdown.classList.remove('hidden');
                searchInput.focus();
            });
        }

        // Fechar ao clicar fora
        document.addEventListener('click', (e) => {
            if (container && !container.contains(e.target)) {
                if (!dropdown.classList.contains('hidden')) {
                    dropdown.classList.add('hidden');
                    _syncTransportadoraSearchUI();
                }
            }
        });

        // Navegação por teclado
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                dropdown.classList.add('hidden');
                _syncTransportadoraSearchUI();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (!dropdown.classList.contains('hidden')) {
                    const firstOption = dropdown.querySelector('[data-codigo]');
                    if (firstOption) {
                        firstOption.click();
                    }
                }
            }
        });
    }

    const _findPedidoVinculado = (idRef) => {
        if (!idRef || !_pedidosGarantiaData || _pedidosGarantiaData.length === 0) return null;
        const refStr = String(idRef).trim();
        const cleanRef = refStr.replace('GAR-', '');
        return _pedidosGarantiaData.find(p => {
            const pId = String(p.idPedido || p.numero || p.id || '').trim();
            const pClean = pId.replace('GAR-', '');
            return pId === refStr || (cleanRef && pClean === cleanRef);
        }) || null;
    };

    const _findSatgVinculadoCurrent = () => {
        if (_currentSatgReqForOrder) return _currentSatgReqForOrder;
        const refId = _currentEditPedidoId || (_inputNumero ? _inputNumero.value.trim() : '');
        if (!refId || !_satgData || _satgData.length === 0) return null;
        const refStr = String(refId).trim();
        const cleanRef = refStr.replace('GAR-', '');
        return _satgData.find(s => {
            const sId = String(s.idPedido || '').trim();
            const sClean = sId.replace('GAR-', '');
            return (sId && (sId === refStr || (cleanRef && sClean === cleanRef)));
        }) || null;
    };

    /**
     * Inicializa o módulo, cacheia elementos e configura eventos.
     */

    /**
     * =========================================
     * Modal Serviço (M.O)
     * =========================================
     */
    function _formatMoCurrency(val) {
        if (val === undefined || val === null) return '-';
        const s = String(val).trim();
        if (!s) return '-';
        if (s.startsWith('R$')) return s;
        const clean = s.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '');
        const num = parseFloat(clean);
        if (!isNaN(num)) {
            return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(num);
        }
        return s;
    }

    function _openServicoMoModal(req, servicoMoObj = null, initialSituacao = null) {
        const modal = document.getElementById('modal-servico-mo');
        if (!modal) return;

        const titleEl = document.getElementById('modal-servico-mo-title');
        const subtitleEl = document.getElementById('modal-servico-mo-subtitle');
        const rowIndexInput = document.getElementById('servico-mo-satg-row-index');
        const idInput = document.getElementById('servico-mo-id');
        const situacaoSelect = document.getElementById('servico-mo-situacao');
        const deslocamentoInput = document.getElementById('servico-mo-deslocamento');
        const valorInput = document.getElementById('servico-mo-valor');
        const descricaoTextarea = document.getElementById('servico-mo-descricao');

        rowIndexInput.value = req.rowIndex;
        const codExibicao = req.codigo ? (String(req.codigo).trim().startsWith('SAT-G') ? req.codigo : `SAT-G: ${req.codigo}`) : '-';
        subtitleEl.innerText = `Vinculado a ${codExibicao} | Cliente: ${req.cliente || '-'}`;

        if (servicoMoObj) {
            const isReativando = ['CANCELADO', 'NÃO POSSUI', 'NAO POSSUI'].includes(String(servicoMoObj.situacao || '').trim().toUpperCase());
            titleEl.innerText = isReativando ? `Reativar Serviço (M.O): ${servicoMoObj.idServicoMO}` : `Editar Serviço (M.O): ${servicoMoObj.idServicoMO}`;
            idInput.value = servicoMoObj.idServicoMO;
            
            const rawSit = (initialSituacao !== null && initialSituacao !== undefined)
                ? initialSituacao
                : (isReativando ? 'Em Andamento' : (servicoMoObj.situacao || 'Em Andamento'));

            const matchedOpt = Array.from(situacaoSelect.options).find(opt => 
                opt.value.trim().toLowerCase() === String(rawSit).trim().toLowerCase()
            );
            situacaoSelect.value = matchedOpt ? matchedOpt.value : rawSit;

            deslocamentoInput.value = servicoMoObj.deslocamento || '';
            valorInput.value = servicoMoObj.valorMO || '';
            descricaoTextarea.value = servicoMoObj.descricao || '';
        } else {
            const novoId = 'MO-' + Math.floor(1000000000 + Math.random() * 9000000000);
            titleEl.innerText = `Novo Serviço (M.O): ${novoId}`;
            idInput.value = novoId;
            
            const rawSit = initialSituacao || 'Em Andamento';
            const matchedOpt = Array.from(situacaoSelect.options).find(opt => 
                opt.value.trim().toLowerCase() === String(rawSit).trim().toLowerCase()
            );
            situacaoSelect.value = matchedOpt ? matchedOpt.value : rawSit;

            deslocamentoInput.value = '';
            valorInput.value = '';
            descricaoTextarea.value = '';
        }

        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }

    function _initServicoMoModalEvents() {
        const modal = document.getElementById('modal-servico-mo');
        if (!modal || window._servicoMoEventsInit) return;
        window._servicoMoEventsInit = true;

        const closeBtn = document.getElementById('btn-close-servico-mo');
        const cancelBtn = document.getElementById('btn-cancel-servico-mo');
        const closeModal = () => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        };

        if (closeBtn) closeBtn.onclick = closeModal;
        if (cancelBtn) cancelBtn.onclick = closeModal;

        // Máscaras de valor
        const valorInput = document.getElementById('servico-mo-valor');
        const deslocamentoInput = document.getElementById('servico-mo-deslocamento');
        
        const attachMoneyMask = (el) => {
            if (!el) return;
            el.addEventListener('input', (e) => {
                let v = e.target.value.replace(/\D/g, '');
                if (v === '') {
                    e.target.value = '';
                    return;
                }
                v = (parseInt(v, 10) / 100).toFixed(2);
                e.target.value = 'R$ ' + v.replace('.', ',').replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1.');
            });
        };
        attachMoneyMask(valorInput);
        attachMoneyMask(deslocamentoInput);

        const form = document.getElementById('form-servico-mo');
        if (form) {
            form.onsubmit = async (e) => {
                e.preventDefault();
                const btnSave = document.getElementById('btn-save-servico-mo');
                const origHtml = btnSave.innerHTML;
                btnSave.innerHTML = '<span class="animate-pulse">Salvando...</span>';
                btnSave.disabled = true;

                const payload = {
                    idServicoMO: document.getElementById('servico-mo-id').value,
                    situacao: document.getElementById('servico-mo-situacao').value,
                    deslocamento: document.getElementById('servico-mo-deslocamento').value.trim(),
                    valorMO: document.getElementById('servico-mo-valor').value.trim(),
                    descricao: document.getElementById('servico-mo-descricao').value.trim(),
                    satgRowIndex: document.getElementById('servico-mo-satg-row-index').value
                };

                try {
                    const res = await fetch(API_URLS.GARANTIA_SERVICOS_MO, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    if (!res.ok) throw new Error();
                    
                    let existingMo = _servicosMoData.find(m => String(m.idServicoMO || '').trim() === String(payload.idServicoMO).trim());
                    if (existingMo) {
                        existingMo.situacao = payload.situacao;
                        existingMo.deslocamento = payload.deslocamento;
                        existingMo.valorMO = payload.valorMO;
                        existingMo.descricao = payload.descricao;
                    } else {
                        _servicosMoData.push({
                            idServicoMO: payload.idServicoMO,
                            situacao: payload.situacao,
                            deslocamento: payload.deslocamento,
                            valorMO: payload.valorMO,
                            descricao: payload.descricao
                        });
                    }

                    if (_currentActiveSatgReq && String(_currentActiveSatgReq.rowIndex) === String(payload.satgRowIndex)) {
                        _currentActiveSatgReq.idServicoMO = payload.idServicoMO;
                        if (_modalSatg && !_modalSatg.classList.contains('hidden')) {
                            _openSatgModal(_currentActiveSatgReq);
                        }
                    }

                    closeModal();
                    _fetchSatGData();
                } catch (err) {
                    alert('Erro ao salvar Serviço (M.O)');
                } finally {
                    btnSave.innerHTML = origHtml;
                    btnSave.disabled = false;
                }
            };
        }
    }

    /**
     * =========================================
     * Modal Retorno de Item
     * =========================================
     */
    function _renderRetornoItemTransportadoraDropdown(filterText = '') {
        const dropdown = document.getElementById('retorno-item-transportadora-dropdown');
        const input = document.getElementById('retorno-item-transportadora');
        const clearBtn = document.getElementById('retorno-item-transportadora-clear-btn');
        if (!dropdown || !input) return;

        const query = _normalizeStr(filterText);
        let items = _listaTransportadoras || [];

        if (query) {
            items = items.filter(t => {
                const userCod = _extractTransportadoraCodigo(t.nome || t.fantasia || t.nomeFantasia || t.razaoSocial);
                const cod = _normalizeStr(String(t.codigo || ''));
                const nome = _normalizeStr(t.nome || '');
                const fantasia = _normalizeStr(t.fantasia || t.nomeFantasia || '');
                const razao = _normalizeStr(t.razaoSocial || '');
                const disp = _normalizeStr(_getTransportadoraDisplayName(t));
                return (userCod && userCod.includes(query)) || cod.includes(query) || nome.includes(query) || fantasia.includes(query) || razao.includes(query) || disp.includes(query);
            });
        }

        if (!items || items.length === 0) {
            dropdown.innerHTML = `
                <div class="p-3 text-center text-xs text-gray-500">
                    Nenhuma transportadora encontrada${filterText ? ` para "<b>${_escapeHtml(filterText)}</b>"` : ''}.
                </div>
            `;
            dropdown.classList.remove('hidden');
            return;
        }

        let html = '';
        items.forEach(t => {
            const displayName = _getTransportadoraDisplayName(t);
            const isSelected = _normalizeStr(displayName) === _normalizeStr(input.value);
            const userCod = _extractTransportadoraCodigo(t.nome || t.fantasia || t.nomeFantasia || t.razaoSocial);
            const locationStr = (t.cidade || t.estado) ? `${t.cidade || ''}${t.cidade && t.estado ? '/' : ''}${t.estado || ''}` : '';

            html += `
                <div class="px-3 py-2 hover:bg-purple-50 cursor-pointer flex items-center justify-between text-xs transition-colors border-b border-gray-100 last:border-0 ${isSelected ? 'bg-purple-50 font-bold text-purple-900' : 'text-gray-800'}"
                     data-nome="${_escapeHtml(displayName)}">
                    <div class="flex-1 pr-2 min-w-0">
                        <div class="truncate text-xs ${isSelected ? 'text-purple-900 font-bold' : 'text-gray-800 font-medium'}">
                            ${_escapeHtml(displayName)}
                        </div>
                        ${locationStr ? `<div class="text-[10px] text-gray-400 truncate">${_escapeHtml(locationStr)}</div>` : ''}
                    </div>
                    ${userCod ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-100 text-purple-700 shrink-0">Cód: ${_escapeHtml(userCod)}</span>` : ''}
                </div>
            `;
        });

        dropdown.innerHTML = html;
        dropdown.classList.remove('hidden');

        dropdown.querySelectorAll('[data-nome]').forEach(itemEl => {
            itemEl.addEventListener('click', (e) => {
                e.stopPropagation();
                const nome = itemEl.getAttribute('data-nome');
                input.value = nome;
                if (clearBtn) clearBtn.classList.remove('hidden');
                dropdown.classList.add('hidden');
            });
        });
    }

    function _openRetornoItemModal(req, retornoItemObj = null, initialSituacao = null) {
        const modal = document.getElementById('modal-retorno-item');
        if (!modal) return;

        _initRetornoItemModalEvents();

        if (!_listaTransportadoras || _listaTransportadoras.length === 0) {
            fetch(API_URLS.TRANSPORTADORAS || (window.API_BASE_URL + '/transportadoras'))
                .then(res => res.ok ? res.json() : { transportadoras: [] })
                .then(data => {
                    if (data && data.transportadoras) {
                        _listaTransportadoras = data.transportadoras;
                    }
                })
                .catch(() => {});
        }

        const titleEl = document.getElementById('modal-retorno-item-title');
        const subtitleEl = document.getElementById('modal-retorno-item-subtitle');
        const rowIndexInput = document.getElementById('retorno-item-satg-row-index');
        const idInput = document.getElementById('retorno-item-id');
        const situacaoSelect = document.getElementById('retorno-item-situacao');
        const custoFreteInput = document.getElementById('retorno-item-custo-frete');
        const transportadoraInput = document.getElementById('retorno-item-transportadora');
        const transpClearBtn = document.getElementById('retorno-item-transportadora-clear-btn');
        const numeroColetaInput = document.getElementById('retorno-item-numero-coleta');
        const descricaoTextarea = document.getElementById('retorno-item-descricao');

        rowIndexInput.value = req.rowIndex;
        const codExibicao = req.codigo ? (String(req.codigo).trim().startsWith('SAT-G') ? req.codigo : `SAT-G: ${req.codigo}`) : '-';
        subtitleEl.innerText = `Vinculado a ${codExibicao} | Cliente: ${req.cliente || '-'}`;

        const satgStatus = (req.retornoItem || 'EM ANALISE').toUpperCase();

        if (retornoItemObj) {
            titleEl.innerText = `Editar Retorno de Item: ${retornoItemObj.idRetornoItem}`;
            idInput.value = retornoItemObj.idRetornoItem;

            const rawSit = (initialSituacao !== null && initialSituacao !== undefined)
                ? initialSituacao
                : (retornoItemObj.situacao || satgStatus || 'EM ANALISE');

            const matchedOpt = Array.from(situacaoSelect.options).find(opt => 
                opt.value.trim().toUpperCase() === String(rawSit).trim().toUpperCase()
            );
            situacaoSelect.value = matchedOpt ? matchedOpt.value : rawSit;

            custoFreteInput.value = retornoItemObj.custoFrete || '';
            if (transportadoraInput) {
                transportadoraInput.value = retornoItemObj.transportadora || '';
                if (transpClearBtn) {
                    if (transportadoraInput.value) transpClearBtn.classList.remove('hidden');
                    else transpClearBtn.classList.add('hidden');
                }
            }
            if (numeroColetaInput) numeroColetaInput.value = retornoItemObj.numeroColeta || '';
            descricaoTextarea.value = retornoItemObj.descricao || '';
        } else {
            const novoId = 'RET-' + Math.floor(1000000000 + Math.random() * 9000000000);
            titleEl.innerText = `Novo Retorno de Item: ${novoId}`;
            idInput.value = novoId;

            const rawSit = initialSituacao || satgStatus || 'EM ANALISE';
            const matchedOpt = Array.from(situacaoSelect.options).find(opt => 
                opt.value.trim().toUpperCase() === String(rawSit).trim().toUpperCase()
            );
            situacaoSelect.value = matchedOpt ? matchedOpt.value : rawSit;

            custoFreteInput.value = '';
            if (transportadoraInput) {
                transportadoraInput.value = '';
                if (transpClearBtn) transpClearBtn.classList.add('hidden');
            }
            if (numeroColetaInput) numeroColetaInput.value = '';
            descricaoTextarea.value = '';
        }

        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }

    function _initRetornoItemModalEvents() {
        const modal = document.getElementById('modal-retorno-item');
        if (!modal || window._retornoItemEventsInit) return;
        window._retornoItemEventsInit = true;

        const closeBtn = document.getElementById('btn-close-retorno-item');
        const cancelBtn = document.getElementById('btn-cancel-retorno-item');
        const closeModal = () => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            const dropdown = document.getElementById('retorno-item-transportadora-dropdown');
            if (dropdown) dropdown.classList.add('hidden');
        };

        if (closeBtn) closeBtn.onclick = closeModal;
        if (cancelBtn) cancelBtn.onclick = closeModal;

        // Máscara para Custo de Frete
        const custoFreteInput = document.getElementById('retorno-item-custo-frete');
        if (custoFreteInput) {
            custoFreteInput.addEventListener('input', (e) => {
                let v = e.target.value.replace(/\D/g, '');
                if (v === '') {
                    e.target.value = '';
                    return;
                }
                v = (parseInt(v, 10) / 100).toFixed(2);
                e.target.value = 'R$ ' + v.replace('.', ',').replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1.');
            });
        }

        // Combobox Transportadora
        const transpInput = document.getElementById('retorno-item-transportadora');
        const transpClearBtn = document.getElementById('retorno-item-transportadora-clear-btn');
        const transpToggleBtn = document.getElementById('retorno-item-transportadora-toggle-btn');
        const transpDropdown = document.getElementById('retorno-item-transportadora-dropdown');

        if (transpInput && transpDropdown) {
            transpInput.addEventListener('focus', () => {
                _renderRetornoItemTransportadoraDropdown(transpInput.value.trim());
            });

            transpInput.addEventListener('input', () => {
                const val = transpInput.value.trim();
                if (transpClearBtn) {
                    if (val) transpClearBtn.classList.remove('hidden');
                    else transpClearBtn.classList.add('hidden');
                }
                _renderRetornoItemTransportadoraDropdown(val);
            });

            if (transpToggleBtn) {
                transpToggleBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (transpDropdown.classList.contains('hidden')) {
                        _renderRetornoItemTransportadoraDropdown('');
                        transpInput.focus();
                    } else {
                        transpDropdown.classList.add('hidden');
                    }
                });
            }

            if (transpClearBtn) {
                transpClearBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    transpInput.value = '';
                    transpClearBtn.classList.add('hidden');
                    _renderRetornoItemTransportadoraDropdown('');
                    transpInput.focus();
                });
            }

            document.addEventListener('click', (e) => {
                const container = document.getElementById('retorno-item-transportadora-container');
                if (container && !container.contains(e.target)) {
                    transpDropdown.classList.add('hidden');
                }
            });
        }

        const form = document.getElementById('form-retorno-item');
        if (form) {
            form.onsubmit = async (e) => {
                e.preventDefault();
                const btnSave = document.getElementById('btn-save-retorno-item');
                const origHtml = btnSave.innerHTML;
                btnSave.innerHTML = '<span class="animate-pulse">Salvando...</span>';
                btnSave.disabled = true;

                const idRetorno = document.getElementById('retorno-item-id').value;
                const situacao = document.getElementById('retorno-item-situacao').value;
                const custoFrete = document.getElementById('retorno-item-custo-frete').value.trim();
                const descricao = document.getElementById('retorno-item-descricao').value.trim();
                const transportadora = document.getElementById('retorno-item-transportadora') ? document.getElementById('retorno-item-transportadora').value.trim() : '';
                const numeroColeta = document.getElementById('retorno-item-numero-coleta') ? document.getElementById('retorno-item-numero-coleta').value.trim() : '';
                const satgRowIndex = document.getElementById('retorno-item-satg-row-index').value;

                const payload = {
                    idRetornoItem: idRetorno,
                    situacao: situacao,
                    custoFrete: custoFrete,
                    descricao: descricao,
                    transportadora: transportadora,
                    numeroColeta: numeroColeta,
                    satgRowIndex: satgRowIndex
                };

                try {
                    // Adicionar histórico se a situação mudou
                    const req = _satgData.find(d => String(d.rowIndex) === String(satgRowIndex));
                    if (req) {
                        const oldSit = (req.retornoItem || 'EM ANALISE').toUpperCase();
                        if (oldSit !== situacao.toUpperCase()) {
                            const newHistoryJson = _appendSatgStatusChange(req, {
                                campo: 'Retorno Item',
                                de: oldSit,
                                para: situacao,
                                texto: `Retorno Item alterado para ${situacao} via modal`
                            });
                            await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ rowIndex: satgRowIndex, finalizado: newHistoryJson })
                            }).catch(() => {});
                        }
                    }

                    const res = await fetch(API_URLS.GARANTIA_RETORNO_ITEM, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    if (!res.ok) throw new Error();

                    closeModal();
                    _fetchSatGData();
                } catch (err) {
                    alert('Erro ao salvar Retorno de Item');
                } finally {
                    btnSave.innerHTML = origHtml;
                    btnSave.disabled = false;
                }
            };
        }
    }

    function init() {
        _cacheDomElements();
        _applySavedSatgFilterPreferences();
        if (_overviewCards) {
            _bindEvents();
            _initServicoMoModalEvents();
            _initRetornoItemModalEvents();
        }
        _showView('cards');
        render(); // Pré-carrega a tabela
        _setupMasks();
        _fetchResponsaveisList().catch(() => {});
    }

    
    function formatMoneyBR(value) {
        if (!value) return '';
        let v = String(value).replace(/\D/g, '');
        if (!v) return '';
        v = (parseInt(v, 10) / 100).toFixed(2);
        return 'R$ ' + v.replace('.', ',').replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1.');
    }

    function _setupMasks() {
        if (window._garantiaMasksConfigured) return;
        window._garantiaMasksConfigured = true;
        
        const cepInput = document.getElementById('garantia-cep');
        if (cepInput) {
            cepInput.addEventListener('input', (e) => {
                let v = e.target.value.replace(/\D/g, '');
                if (v.length > 8) v = v.slice(0, 8);
                if (v.length > 5) v = v.replace(/^(\d{5})(\d)/, '$1-$2');
                e.target.value = v;
            });
        }
    
        const freteInput = document.getElementById('garantia-valor-frete');
        if (freteInput) {
            freteInput.addEventListener('input', (e) => {
                let v = e.target.value.replace(/\D/g, '');
                if (v === '') {
                    e.target.value = '';
                    _updateUITotalValues();
                    return;
                }
                v = (parseInt(v, 10) / 100).toFixed(2);
                e.target.value = 'R$ ' + v.replace('.', ',').replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1.');
                _updateUITotalValues();
            });
        }

        const btnCep = document.getElementById('btn-search-cep');
        if (btnCep && cepInput) {
            btnCep.addEventListener('click', async () => {
                const cep = cepInput.value.replace(/\D/g, '');
                if (cep.length !== 8) {
                    alert('Por favor, digite um CEP válido com 8 dígitos.');
                    return;
                }
                
                const originalHtml = btnCep.innerHTML;
                btnCep.innerHTML = `<svg class="animate-spin h-4 w-4 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>`;
                btnCep.disabled = true;

                try {
                    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
                    const data = await response.json();
                    
                    if (data.erro) {
                        alert('CEP não encontrado.');
                    } else {
                        document.getElementById('garantia-endereco').value = data.logradouro || '';
                        document.getElementById('garantia-bairro').value = data.bairro || '';
                        document.getElementById('garantia-cidade').value = data.localidade || '';
                        
                        const estadoEl = document.getElementById('garantia-estado');
                        if (estadoEl) {
                            estadoEl.value = data.uf || '';
                        }
                        // Opcionalmente dar focus no número
                        const numEl = document.getElementById('garantia-numero-envio');
                        if (numEl) numEl.focus();
                    }
                } catch (error) {
                    console.error('Erro ao buscar CEP:', error);
                    alert('Erro ao buscar o CEP. Verifique sua conexão.');
                } finally {
                    btnCep.innerHTML = originalHtml;
                    btnCep.disabled = false;
                }
            });
        }
    }

    /**
     * Busca os elementos no DOM

     */
    function _cacheDomElements() {
        // Views
        _overviewCards = document.getElementById('garantia-overview-cards');
        _formContainer = document.getElementById('garantia-form-container');
        _tableContainer = document.getElementById('garantia-table-container');
        _satgContainer = document.getElementById('garantia-satg-container');
        _pedidosGarantiaContainer = document.getElementById('garantia-pedidos-container');

        // Navigation
        _btnShowForm = document.getElementById('btn-show-garantia-form');
        _btnShowTable = document.getElementById('btn-show-garantia-table');
        _btnShowSatg = document.getElementById('btn-show-garantia-satg');
        _btnShowPedidosGarantia = document.getElementById('btn-show-garantia-pedidos');
        _btnBackFromForm = document.getElementById('btn-back-garantia-form');
        _btnBackFromFormArrow = document.getElementById('btn-back-garantia-form-arrow');
        _btnBackFromTable = document.getElementById('btn-back-garantia-table');
        _btnBackFromSatg = document.getElementById('btn-back-garantia-satg');
        _btnBackFromPedidosGarantia = document.getElementById('btn-back-garantia-pedidos');

        // Form
        _formPedido = document.getElementById('garantia-pedido-form');
        
          
          _inputCodCliente = document.getElementById('garantia-codcliente');
        _inputCliente = document.getElementById('garantia-cliente');
        _inputCpfCnpj = document.getElementById('garantia-cpf-cnpj');
        _inputNumero = document.getElementById('garantia-numero');
        _inputIdNota = document.getElementById('garantia-id-nota');
        _inputObservacao = document.getElementById('garantia-observacao');
        _inputAvaliacao = document.getElementById('garantia-avaliacao');
        _btnSubmitGarantia = document.getElementById('btn-submit-garantia');
        
        _itemsList = document.getElementById('garantia-items-list');
        _itemsEmpty = document.getElementById('garantia-items-empty');
        
        const chk = document.getElementById('garantia-possui-envio');
        if (chk) chk.checked = false;
        const selConta = document.getElementById('garantia-frete-conta');
        if (selConta) { selConta.value = ''; selConta.classList.add('hidden'); }
        const cont = document.getElementById('garantia-envio-container');
        if (cont) cont.classList.add('hidden');
        ['garantia-destinatario', 'garantia-transportadora', 'garantia-volume', 'garantia-cep', 'garantia-endereco', 'garantia-numero-envio', 'garantia-complemento', 'garantia-bairro', 'garantia-cidade', 'garantia-estado', 'garantia-valor-frete', 'garantia-peso-total', 'garantia-tipo-embalagem', 'garantia-altura', 'garantia-largura', 'garantia-comprimento', 'garantia-frete-conta'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        _syncTransportadoraSearchUI();

        // Modal Produto
        _btnAddItemModal = document.getElementById('btn-add-garantia-item-modal');
        _modalGarantiaProduto = document.getElementById('modal-garantia-selecionar-produto');
        _btnFecharGarantiaProduto = document.getElementById('btn-fechar-garantia-produto');
        _inputSearchProduto = document.getElementById('garantia-search-produto-input');
        _divProdutoResults = document.getElementById('garantia-produto-results');
        
        // Modal Detalhe do Item
        _modalItemDetalhe = document.getElementById('modal-garantia-item-detalhe');
        _btnFecharModalItemDetalhe = document.getElementById('btn-fechar-modal-item-detalhe');
        _btnCancelarItemDetalhe = document.getElementById('btn-cancelar-item-detalhe');
        _btnSalvarItemDetalhe = document.getElementById('btn-salvar-item-detalhe');
        _inputItemDetalheIndex = document.getElementById('item-detalhe-index');
        _inputItemDetalheNomeOriginal = document.getElementById('item-detalhe-nome-original');
        _inputItemDetalheDescricao = document.getElementById('item-detalhe-descricao');
        _inputItemDetalheObservacao = document.getElementById('item-detalhe-observacao');

        // Headers
        _mainHeader = document.getElementById('garantia-main-header');
        _formHeader = document.getElementById('garantia-form-header');
        _tableHeader = document.getElementById('garantia-table-header');
        _satgHeader = document.getElementById('garantia-satg-header');

        // Table
        _tableContent = document.getElementById('garantia-table-content');
        _noDataMessage = document.getElementById('no-garantia-message');
        _searchInput = document.getElementById('garantia-search-input');
        _clearSearchBtn = document.getElementById('clear-garantia-search-btn');

        // SatG UI
        _satgTableContent = document.getElementById('garantia-satg-table-content');
        _satgNoDataMessage = document.getElementById('no-satg-message');
        _satgSearchInput = document.getElementById('garantia-satg-search-input');
        _satgBadgeCount = document.getElementById('satg-badge-count');
        _satgObservationModal = document.getElementById('satg-observation-modal');
        _satgObservationModalInfo = document.getElementById('satg-observation-modal-info');
        _satgObservationHistory = document.getElementById('satg-observation-history');
        _satgObservationTextarea = document.getElementById('satg-observation-textarea');
        _satgObservationCharCount = document.getElementById('satg-observation-char-count');
        _saveSatgObservationBtn = document.getElementById('save-satg-observation-btn');
        _cancelSatgObservationBtn = document.getElementById('cancel-satg-observation-btn');
        _closeSatgObservationModalX = document.getElementById('close-satg-observation-modal-x');
        
                _satgTopFilterBar = document.getElementById('satg-top-filter-bar');
        _satgStatusSelect = document.getElementById('satg-status-select');
        _satgOrcamentoSelect = document.getElementById('satg-orcamento-select');
        _satgRetornoSelect = document.getElementById('satg-retorno-select');
        _satgResponsavelSelect = document.getElementById('satg-responsavel-select');
        _satgSortRadios = document.querySelectorAll('.satg-sort-radio');
        _satgClearFiltersBtn = document.getElementById('satg-clear-filters-btn');

        _satgFilterBtn = document.getElementById('btn-satg-filter');
        _satgFilterDropdown = document.getElementById('satg-filter-dropdown');
        _satgFilterText = document.getElementById('satg-filter-text');
        _satgFilterCheckboxes = document.querySelectorAll('.satg-filter-checkbox');
        _modalSatg = document.getElementById('modal-satg-avaliar');
        _btnFecharModalSatg = document.getElementById('btn-fechar-modal-satg');
        _btnVerPedidoSatg = document.getElementById('btn-ver-pedido-satg');
        
        _modalPedidoGarantiaDetalhes = document.getElementById('modal-pedido-garantia-detalhes');
        _btnFecharModalPedidoGarantia = document.getElementById('btn-fechar-modal-pedido-garantia');
        _btnEditarPedidoGarantia = document.getElementById('btn-editar-pedido-garantia');
        _btnRecusarSatg = document.getElementById('btn-recusar-satg');
        _btnSalvarObsSatg = document.getElementById('btn-salvar-obs-satg');
        _btnAprovarPedidoSatg = document.getElementById('btn-aprovar-pedido-satg');
        
        // Pedidos Garantia
        _pedidosGarantiaHeader = document.getElementById('garantia-pedidos-header');
        _pedidosGarantiaTableContent = document.getElementById('garantia-pedidos-table-content');
        _noPedidosGarantiaMessage = document.getElementById('no-garantia-pedidos-message');
        _pedidosGarantiaSearchInput = document.getElementById('garantia-pedidos-search-input');
        
        // Novo: Botão para ver Sat-G vinculado dentro do form
        _btnViewVinculadoSatg = document.getElementById('btn-view-vinculado-satg');
        _satgVinculadoAlert = document.getElementById('satg-vinculado-alert');

        _modalSatgPrintBtn = document.getElementById('modal-satg-print-btn');
        _modalSatgPrintDropdownMenu = document.getElementById('modal-satg-print-dropdown-menu');
        _modalSatgPrintSatgBtn = document.getElementById('modal-satg-print-satg-btn');
        _modalSatgPrintSatgNoPriceBtn = document.getElementById('modal-satg-print-satg-sem-preco-btn');
    }

    /**
     * Reseta o form para estado inicial
     */
    function _resetGarantiaForm() {
        const formEl = document.getElementById('garantia-pedido-form');
        if (formEl) formEl.reset();
        
        _currentOrderItems = [];
        
        const chk = document.getElementById('garantia-possui-envio');
        if (chk) chk.checked = false;
        const selConta = document.getElementById('garantia-frete-conta');
        if (selConta) { selConta.value = ''; selConta.classList.add('hidden'); }
        const cont = document.getElementById('garantia-envio-container');
        if (cont) cont.classList.add('hidden');
        
        [
            'garantia-destinatario', 'garantia-transportadora', 'garantia-volume', 'garantia-cep', 'garantia-endereco', 
            'garantia-numero-envio', 'garantia-complemento', 'garantia-bairro', 'garantia-cidade', 
            'garantia-estado', 'garantia-valor-frete', 'garantia-peso-total',
            'garantia-tipo-embalagem', 'garantia-altura', 'garantia-largura', 'garantia-comprimento',
            'garantia-codcliente', 'garantia-cliente', 'garantia-cpf-cnpj', 'garantia-numero',
            'garantia-id-nota', 'garantia-observacao', 'garantia-analise'
        ].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        _syncTransportadoraSearchUI();

        if (_inputCodCliente) { _inputCodCliente.readOnly = false; _inputCodCliente.classList.remove('bg-gray-100', 'cursor-not-allowed', 'opacity-70'); _inputCodCliente.title = ""; }
        if (_inputCliente) { _inputCliente.readOnly = false; _inputCliente.classList.remove('bg-gray-100', 'cursor-not-allowed', 'opacity-70'); _inputCliente.title = ""; }
        if (_inputCpfCnpj) { _inputCpfCnpj.readOnly = false; _inputCpfCnpj.classList.remove('bg-gray-100', 'cursor-not-allowed', 'opacity-70'); _inputCpfCnpj.title = ""; }

        const tfoot = document.getElementById('garantia-items-footer');
        if (tfoot) {
            tfoot.classList.add('hidden');
            tfoot.innerHTML = '';
        }

        _renderOrderItems();

        const titleEl = document.querySelector('#garantia-form-header h1');
        if (titleEl) {
            titleEl.className = "text-xl font-bold text-gray-800 m-0 w-full flex items-center";
            titleEl.innerText = 'Novo Orçamento';
        }
        
        const situacaoContainer = document.getElementById('garantia-situacao-container');
        if (situacaoContainer) situacaoContainer.classList.add('hidden');
        
        const btnSubmit = document.getElementById('btn-submit-garantia');
        if (btnSubmit) btnSubmit.innerHTML = 'Criar Pedido de Garantia';

        _currentEditPedidoId = null;
        _currentEditPedidoSituacao = null;
        _currentSatgReqForOrder = null;
        _formHasChanges = false;
    }

    /**
     * Adiciona os Event Listeners
     */
    function _bindEvents() {
        if (_eventsBound) return;
        _eventsBound = true;

        // Navigation
        
        const btnNovaSatgManual = document.getElementById('btn-nova-satg-manual');
        const iframeModal = document.getElementById('satg-iframe-modal');
        const closeIframeBtn = document.getElementById('close-iframe-modal-btn');
        const iframe = document.getElementById('satg-form-iframe');
        const iframeLoader = document.getElementById('satg-iframe-loader');

        if (btnNovaSatgManual) {
            btnNovaSatgManual.onclick = () => {
                iframeModal.classList.remove('hidden');
                const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
                const baseUrl = isLocal ? 'formulario-satg/index.html' : 'https://project-service-3fkn.vercel.app';
                iframe.src = `${baseUrl}?origem=interno&t=${Date.now()}`;
                iframe.onload = () => {
                    iframe.classList.remove('opacity-0');
                    if (iframeLoader) iframeLoader.classList.add('hidden');
                };
            };
        }

        const btnLpGarantia = document.getElementById('btn-garantia-linha-producao');
        if (btnLpGarantia) {
            btnLpGarantia.onclick = () => {
                if (typeof window.GerenciarPedidosApp !== 'undefined' && window.GerenciarPedidosApp.openLinhaProducaoModal) {
                    window.GerenciarPedidosApp.openLinhaProducaoModal('GARANTIA');
                } else if (typeof GerenciarPedidosApp !== 'undefined' && GerenciarPedidosApp.openLinhaProducaoModal) {
                    GerenciarPedidosApp.openLinhaProducaoModal('GARANTIA');
                }
            };
        }

        if (closeIframeBtn) {
            closeIframeBtn.onclick = () => {
                iframeModal.classList.add('hidden');
                iframe.src = "about:blank"; 
                iframe.classList.add('opacity-0');
                if (iframeLoader) iframeLoader.classList.remove('hidden');
                _fetchSatGData();
            };
        }

        if (_btnShowForm) _btnShowForm.onclick = () => {
            _resetGarantiaForm();
            _showView('form');
        };
        if (_btnShowTable) _btnShowTable.onclick = () => _showView('table');
        if (_btnShowSatg) _btnShowSatg.onclick = () => { _applySavedSatgFilterPreferences(); _showView('satg'); _fetchSatGData(); };
        if (_btnShowPedidosGarantia) _btnShowPedidosGarantia.onclick = () => { _showView('pedidosGarantia'); _fetchPedidosGarantiaData(); _fetchSatGData(true); };
        
        // Back buttons
        const checkCloseForm = () => {
            if (_formHasChanges) {
                const modalConfirm = document.getElementById('garantia-save-confirm-modal');
                if (modalConfirm) {
                    modalConfirm.classList.remove('hidden');
                    modalConfirm.classList.add('flex');
                    return; // Retorna pois a ação continua nos botões do modal
                }
            }
            document.getElementById('modal-garantia-form').classList.add('hidden');
            _resetGarantiaForm();
            _fetchPedidosGarantiaData(); 
        };

        // Ligar os botões do Modal 3-way
        const saveModalCancel = document.getElementById('garantia-save-modal-cancel');
        const saveModalDiscard = document.getElementById('garantia-save-modal-discard');
        const saveModalSave = document.getElementById('garantia-save-modal-save');

        if (saveModalCancel) {
            saveModalCancel.onclick = () => {
                document.getElementById('garantia-save-confirm-modal').classList.add('hidden');
                document.getElementById('garantia-save-confirm-modal').classList.remove('flex');
            };
        }
        if (saveModalDiscard) {
            saveModalDiscard.onclick = () => {
                document.getElementById('garantia-save-confirm-modal').classList.add('hidden');
                document.getElementById('garantia-save-confirm-modal').classList.remove('flex');
                document.getElementById('modal-garantia-form').classList.add('hidden');
                _resetGarantiaForm();
                _fetchPedidosGarantiaData(); 
            };
        }
        if (saveModalSave) {
            saveModalSave.onclick = () => {
                document.getElementById('garantia-save-confirm-modal').classList.add('hidden');
                document.getElementById('garantia-save-confirm-modal').classList.remove('flex');
                const btnSubmit = document.getElementById('btn-submit-garantia');
                if (btnSubmit) btnSubmit.click();
            };
        }

        
        // Checkbox "Possui Envio?"
        const checkboxEnvio = document.getElementById('garantia-possui-envio');
        const containerEnvio = document.getElementById('garantia-envio-container');
        const selectFreteConta = document.getElementById('garantia-frete-conta');
        if (checkboxEnvio && containerEnvio) {
            checkboxEnvio.addEventListener('change', (e) => {
                _updateUITotalValues();
                if (e.target.checked) {
                    if (selectFreteConta) selectFreteConta.classList.remove('hidden');
                    if (selectFreteConta && selectFreteConta.value) {
                        containerEnvio.classList.remove('hidden');
                    } else {
                        containerEnvio.classList.add('hidden');
                    }
                    const destEl = document.getElementById('garantia-destinatario');
                    if (destEl && !destEl.value && _inputCliente && _inputCliente.value) {
                        destEl.value = _inputCliente.value.trim();
                    }
                } else {
                    if (selectFreteConta) {
                        selectFreteConta.classList.add('hidden');
                        selectFreteConta.value = '';
                    }
                    containerEnvio.classList.add('hidden');
                }
            });
            if (selectFreteConta) {
                selectFreteConta.addEventListener('change', (e) => {
                    if (e.target.value) {
                        containerEnvio.classList.remove('hidden');
                    } else {
                        containerEnvio.classList.add('hidden');
                    }
                    _renderFooter();
                });
            }
        }
        
        // Fetch Transportadoras na inicialização
        
        _listaTransportadoras = [];
        _initTransportadoraCombobox();
        fetch(API_URLS.TRANSPORTADORAS || (window.API_BASE_URL + '/transportadoras'))
            .then(res => res.ok ? res.json() : {transportadoras:[]})
            .then(data => {
                const select = document.getElementById('garantia-transportadora');
                if (select && data.transportadoras) {
                    _listaTransportadoras = data.transportadoras;
                    data.transportadoras.forEach(t => {
                        const opt = document.createElement('option');
                        opt.value = t.codigo;
                        opt.text = t.nomeFantasia || t.razaoSocial || t.nome;
                        select.appendChild(opt);
                    });
                    _syncTransportadoraSearchUI();
                }
            })
            .catch(err => console.error("Erro ao carregar transportadoras", err));

        if (_btnBackFromForm) _btnBackFromForm.onclick = checkCloseForm;
        if (_btnBackFromFormArrow) _btnBackFromFormArrow.onclick = checkCloseForm;
        const btnCloseFormX = document.getElementById('btn-close-garantia-form-x');
        if (btnCloseFormX) btnCloseFormX.onclick = checkCloseForm;
        if (_btnBackFromTable) _btnBackFromTable.onclick = () => { _showView('cards'); };
        if (_btnBackFromSatg) _btnBackFromSatg.onclick = () => { _showView('cards'); };
        if (_btnBackFromPedidosGarantia) _btnBackFromPedidosGarantia.onclick = () => _showView('cards');

        // Monitorar form para alterações
        if (_formPedido) {
            _formPedido.addEventListener('input', () => { _formHasChanges = true; });
            _formPedido.addEventListener('change', () => { _formHasChanges = true; });
        }

        // SatG Filter Toggle
        if (_satgFilterBtn) {
            _satgFilterBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                _satgFilterDropdown.classList.toggle('hidden');
            });
            // Click fora para fechar o dropdown
            document.addEventListener('click', (e) => {
                if (!_satgFilterBtn.contains(e.target) && !_satgFilterDropdown.contains(e.target)) {
                    _satgFilterDropdown.classList.add('hidden');
                }
            });
        }
        if (_satgFilterCheckboxes) {
            _satgFilterCheckboxes.forEach(cb => {
                cb.addEventListener('change', _applySatgFilters);
            });
        }

        // Novo: evento do botão para reabrir o SatG modal pelo form
        if (_btnViewVinculadoSatg) {
            _btnViewVinculadoSatg.onclick = () => {
                if (_currentSatgReqForOrder) {
                    _openSatgModal(_currentSatgReqForOrder);
                }
            };
        }

        // SatG Search
        if (_satgSearchInput) _satgSearchInput.addEventListener('input', _applySatgFilters);
        if (_satgStatusSelect) _satgStatusSelect.addEventListener('change', _applySatgFilters);
        if (_satgOrcamentoSelect) _satgOrcamentoSelect.addEventListener('change', _applySatgFilters);
        if (_satgRetornoSelect) _satgRetornoSelect.addEventListener('change', _applySatgFilters);
        if (_satgResponsavelSelect) _satgResponsavelSelect.addEventListener('change', _applySatgFilters);
        if (_satgSortRadios) {
            _satgSortRadios.forEach(radio => {
                radio.addEventListener('change', () => {
                    if (radio.value === 'finalizados') {
                        _satgSortColumn = 'data';
                        _satgSortDirection = 'desc';
                    } else {
                        _satgSortColumn = 'data';
                        _satgSortDirection = radio.value;
                    }
                    _saveSatgFilterPreferences();
                    _applySatgFilters();
                });
            });
        }

        // Ordenação por clique nos cabeçalhos da tabela SAT-G
        const satgSortHeaders = document.querySelectorAll('#satg-table th[data-sort]');
        satgSortHeaders.forEach(th => {
            th.addEventListener('click', () => {
                const col = th.dataset.sort;
                if (_satgSortColumn === col) {
                    _satgSortDirection = _satgSortDirection === 'asc' ? 'desc' : 'asc';
                } else {
                    _satgSortColumn = col;
                    // Se for data, padrão é mais recentes (desc); para texto/status, padrão é A-Z (asc)
                    _satgSortDirection = (col === 'data') ? 'desc' : 'asc';
                }

                // Sincroniza radios Novas/Urgentes caso ordenado por data e não esteja no filtro Finalizados
                if (_satgSortRadios) {
                    const isFinActive = Array.from(_satgSortRadios).some(r => r.checked && r.value === 'finalizados');
                    if (!isFinActive) {
                        _satgSortRadios.forEach(r => {
                            if (r.value !== 'finalizados') {
                                r.checked = (_satgSortColumn === 'data' && r.value === _satgSortDirection);
                            }
                        });
                    }
                }

                _saveSatgFilterPreferences();
                _applySatgFilters();
            });
        });

        if (_satgClearFiltersBtn) {
            _satgClearFiltersBtn.onclick = () => {
                if (_satgStatusSelect) _satgStatusSelect.value = 'all';
                if (_satgOrcamentoSelect) _satgOrcamentoSelect.value = 'all';
                if (_satgRetornoSelect) _satgRetornoSelect.value = 'all';
                if (_satgResponsavelSelect) _satgResponsavelSelect.value = 'all';
                if (_satgSearchInput) _satgSearchInput.value = '';
                _satgSortColumn = 'data';
                _satgSortDirection = 'desc';
                if (_satgSortRadios) {
                    _satgSortRadios.forEach(r => {
                        r.checked = (r.value === 'desc');
                    });
                }
                _clearSatgFilterPreferences();
                _applySatgFilters();
            };
        }
        if (_btnFecharModalSatg) _btnFecharModalSatg.onclick = _closeSatgModal;
        
        if (_btnFecharModalPedidoGarantia) {
            _btnFecharModalPedidoGarantia.onclick = () => {
                if (_modalPedidoGarantiaDetalhes) _modalPedidoGarantiaDetalhes.classList.add('hidden');
            };
        }

        // Fechar dropdowns customizados ao clicar fora
        document.addEventListener('click', (e) => {
            if (!e.target.closest('[data-dropdown-container]')) {
                document.querySelectorAll('.satg-custom-dropdown-menu:not(.hidden), .pedido-custom-dropdown-menu:not(.hidden), .retorno-custom-dropdown-menu:not(.hidden), .servico-mo-custom-dropdown-menu:not(.hidden), .satg-more-actions-menu:not(.hidden)').forEach(m => m.classList.add('hidden'));
            }
            if (_modalSatgPrintDropdownMenu && !e.target.closest('#modal-satg-print-dropdown-container')) {
                _modalSatgPrintDropdownMenu.classList.add('hidden');
            }
        });

        if (_modalSatgPrintBtn) {
            
        const modalSatgDownloadBtn = document.getElementById('modal-satg-download-btn');
        if (modalSatgDownloadBtn) {
            modalSatgDownloadBtn.onclick = (e) => {
                e.preventDefault();
                _handleDownloadSatG();
            };
        }

        _modalSatgPrintBtn.onclick = (e) => {
                e.stopPropagation();
                _modalSatgPrintDropdownMenu.classList.toggle('hidden');
            };
        }
        
        if (_modalSatgPrintSatgBtn) {
            _modalSatgPrintSatgBtn.onclick = (e) => {
                e.preventDefault();
                if (_modalSatgPrintDropdownMenu) _modalSatgPrintDropdownMenu.classList.add('hidden');
                _handlePrintSatG(false);
            };
        }

        if (_modalSatgPrintSatgNoPriceBtn) {
            _modalSatgPrintSatgNoPriceBtn.onclick = (e) => {
                e.preventDefault();
                if (_modalSatgPrintDropdownMenu) _modalSatgPrintDropdownMenu.classList.add('hidden');
                _handlePrintSatG(true);
            };
        }
          
          const printMarkerBtn = document.getElementById('modal-satg-print-marker-btn');
          if (printMarkerBtn) {
              printMarkerBtn.onclick = (e) => {
                  e.preventDefault();
                  if (_modalSatgPrintDropdownMenu) _modalSatgPrintDropdownMenu.classList.add('hidden');
                  _handlePrintMarkerSatG(false);
              };
          }
          
          const printMarkerSmallBtn = document.getElementById('modal-satg-print-marker-small-btn');
          if (printMarkerSmallBtn) {
              printMarkerSmallBtn.onclick = (e) => {
                  e.preventDefault();
                  if (_modalSatgPrintDropdownMenu) _modalSatgPrintDropdownMenu.classList.add('hidden');
                  _handlePrintMarkerSatG(true);
              };
          }

          const solicitarColetaSatgBtn = document.getElementById('modal-satg-solicitar-coleta-btn');
          if (solicitarColetaSatgBtn) {
              solicitarColetaSatgBtn.onclick = async (e) => {
                  e.preventDefault();
                  if (_modalSatgPrintDropdownMenu) _modalSatgPrintDropdownMenu.classList.add('hidden');
                  await _handleSolicitarColetaSatG();
              };
          }


        if (_btnRecusarSatg) _btnRecusarSatg.onclick = () => _updateSatgStatus('RECUSADO');
        
        // Modal Sat-G Observacao
        if (_cancelSatgObservationBtn) {
            _cancelSatgObservationBtn.onclick = _closeSatgObservationModal;
        }
        if (_closeSatgObservationModalX) {
            _closeSatgObservationModalX.onclick = _closeSatgObservationModal;
        }
        if (_satgObservationModal) {
            _satgObservationModal.onclick = (e) => {
                if (e.target === _satgObservationModal) _closeSatgObservationModal();
            };
        }
        if (_satgObservationTextarea) {
            _satgObservationTextarea.addEventListener('input', () => {
                if (_satgObservationCharCount) {
                    _satgObservationCharCount.innerText = _satgObservationTextarea.value.length;
                }
            });
        }
        if (_saveSatgObservationBtn) {
            _saveSatgObservationBtn.onclick = async () => {
                await _saveSatgObservation();
            };
        }
        if (_btnSalvarObsSatg) {
            _btnSalvarObsSatg.onclick = () => {
                if (_currentActiveSatgReq && _currentActiveSatgReq._isCloneDraft) {
                    _saveClonedSatgDraft(_currentActiveSatgReq);
                    return;
                }
                const req = _satgData.find(d => d.rowIndex === _currentSatgRowIndex);
                if (req && (req.idPedido || req.pedidoGerado || String(req.status || '').toUpperCase().includes('QUALIDADE'))) {
                    _updateSatgStatus(null);
                } else {
                    _updateSatgStatus('EM ANALISE');
                }
            };
        }
        if (_btnAprovarPedidoSatg) _btnAprovarPedidoSatg.onclick = _handleAprovarPedidoSatg;

        // Form - Itens
        if (_btnAddItemModal) {
            _btnAddItemModal.onclick = () => {
                _modalGarantiaProduto.classList.remove('hidden');
                _inputSearchProduto.value = '';
                _renderProdutoResults('');
                _inputSearchProduto.focus();
            };
        }
        
        if (_btnFecharGarantiaProduto) {
            _btnFecharGarantiaProduto.onclick = () => {
                _modalGarantiaProduto.classList.add('hidden');
            };
        }
        
        // Modal Detalhes do Item
        const closeItemDetalheModal = () => {
            if (_modalItemDetalhe) _modalItemDetalhe.classList.add('hidden');
        };
        if (_btnFecharModalItemDetalhe) _btnFecharModalItemDetalhe.onclick = closeItemDetalheModal;
        if (_btnCancelarItemDetalhe) _btnCancelarItemDetalhe.onclick = closeItemDetalheModal;
        
        if (_btnSalvarItemDetalhe) {
            _btnSalvarItemDetalhe.onclick = () => {
                const idx = parseInt(_inputItemDetalheIndex.value);
                if (!isNaN(idx) && idx >= 0 && idx < _currentOrderItems.length) {
                    _currentOrderItems[idx].descricaoPersonalizada = _inputItemDetalheDescricao.value.trim();
                    _currentOrderItems[idx].observacaoItem = _inputItemDetalheObservacao.value.trim();
                    _renderOrderItems(); // Atualiza a tela
                }
                closeItemDetalheModal();
                _formHasChanges = true;
            };
        }

        if (_inputSearchProduto) {
            _inputSearchProduto.addEventListener('input', (e) => {
                _renderProdutoResults(e.target.value);
            });
        }

        // Form - Submit
        if (_formPedido) {
            _formPedido.onsubmit = _submitGarantiaPedido;
        }

        // Table - Search
        if (_searchInput) {
            _searchInput.addEventListener('input', _handleSearch);
        }
        if (_clearSearchBtn) {
            _clearSearchBtn.addEventListener('click', () => {
                _searchInput.value = '';
                _handleSearch();
            });
        }
        
        // Pedidos Garantia Search
        if (_pedidosGarantiaSearchInput) {
            _pedidosGarantiaSearchInput.addEventListener('input', _renderPedidosGarantiaTable);
        }
    }

    /**
     * Alterna entre as visualizações da tela
     */
    function _showView(viewName) {
        if (!_overviewCards) return; // Segurança

        _overviewCards.classList.add('hidden');
        _formContainer.classList.add('hidden');
        _tableContainer.classList.add('hidden');
        if (_satgContainer) _satgContainer.classList.add('hidden');
        if (_satgTopFilterBar) _satgTopFilterBar.classList.add('hidden');
        if (_pedidosGarantiaContainer) _pedidosGarantiaContainer.classList.add('hidden');
        
        if (_mainHeader) _mainHeader.classList.add('hidden');
        if (_formHeader) _formHeader.classList.add('hidden');
        if (_tableHeader) _tableHeader.classList.add('hidden');
        if (_satgHeader) _satgHeader.classList.add('hidden');
        if (_pedidosGarantiaHeader) _pedidosGarantiaHeader.classList.add('hidden');

        if (viewName === 'cards') {
            _overviewCards.classList.remove('hidden');
            if (_mainHeader) _mainHeader.classList.remove('hidden');
            _currentSatgReqForOrder = null; // Limpa o estado ao voltar para cards
        } else if (viewName === 'form') {
            // Se view for form, a gente agora exibe o modal em vez de esconder a view atual
            // Então vamos reverter a ocultação das views principais que fizemos acima
            _overviewCards.classList.remove('hidden');
            if (_mainHeader) _mainHeader.classList.remove('hidden');
            
            _formContainer.classList.remove('hidden');
            if (_formHeader) _formHeader.classList.remove('hidden');
            document.getElementById('modal-garantia-form').classList.remove('hidden');
            
            // Exibe ou esconde o alerta de SatG vinculado
            if (_satgVinculadoAlert) {
                if (_currentSatgReqForOrder) {
                    _satgVinculadoAlert.classList.remove('hidden');
                } else {
                    _satgVinculadoAlert.classList.add('hidden');
                }
            }
        } else if (viewName === 'table') {
            _tableContainer.classList.remove('hidden');
            if (_tableHeader) _tableHeader.classList.remove('hidden');
        } else if (viewName === 'satg') {
            if (_satgContainer) _satgContainer.classList.remove('hidden');
            if (_satgTopFilterBar) _satgTopFilterBar.classList.remove('hidden');
            if (_satgHeader) _satgHeader.classList.remove('hidden');
        } else if (viewName === 'pedidosGarantia') {
            if (_pedidosGarantiaContainer) _pedidosGarantiaContainer.classList.remove('hidden');
            if (_pedidosGarantiaHeader) _pedidosGarantiaHeader.classList.remove('hidden');
        }
    }

    /**
     * Renderiza os resultados da busca de produtos
     */
    function _renderProdutoResults(query) {
        if (!_divProdutoResults) return;
        
        _divProdutoResults.innerHTML = '';
        
        const normalizeStr = (str) => {
            return String(str || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
        };

        const search = normalizeStr(query);
        const allProdutos = window._allProducts || [];
        
        const filtrados = allProdutos.filter(p => {
            const cod = normalizeStr(p.codigo);
            const nome = normalizeStr(p.descricao);
            return cod.includes(search) || nome.includes(search);
        }).slice(0, 30); // Limita a 30 resultados
        
        if (filtrados.length === 0) {
            _divProdutoResults.innerHTML = '<p class="text-gray-500 text-sm text-center mt-4">Nenhum produto encontrado.</p>';
            return;
        }
        
        filtrados.forEach(p => {
            // Obter imagem do produto
            let imgSrc = '';
            if (Array.isArray(p.url_imagens_externas) && p.url_imagens_externas.length > 0) {
                imgSrc = p.url_imagens_externas[0];
            } else if (typeof p.url_imagens_externas === 'string' && p.url_imagens_externas.trim()) {
                imgSrc = p.url_imagens_externas.trim();
            } else if (p.imagem) {
                imgSrc = p.imagem;
            } else if (p.imagem_url) {
                imgSrc = p.imagem_url;
            } else if (p.link_da_imagem) {
                imgSrc = p.link_da_imagem;
            } else if (Array.isArray(p.anexos) && p.anexos.length > 0) {
                imgSrc = p.anexos[0].url || p.anexos[0].link || '';
            }

            // Fallback caso outro registro no cache tenha a imagem para o mesmo código
            if (!imgSrc && p.codigo && allProdutos) {
                const match = allProdutos.find(other => 
                    other !== p && 
                    String(other.codigo || '').trim() === String(p.codigo || '').trim() && 
                    ((Array.isArray(other.url_imagens_externas) && other.url_imagens_externas.length > 0) || other.imagem || other.imagem_url)
                );
                if (match) {
                    imgSrc = (Array.isArray(match.url_imagens_externas) && match.url_imagens_externas[0]) || match.imagem || match.imagem_url || '';
                }
            }

            const estoqueVal = parseFloat(p.estoque) || 0;
            const estoqueColorClass = estoqueVal > 0 ? 'text-emerald-600' : 'text-gray-500';
            const custoVal = parseFloat(p.preco_de_custo) || parseFloat(p.preco || 0);

            const div = document.createElement('div');
            div.className = 'p-2.5 sm:p-3 hover:bg-blue-50/70 border border-gray-100 hover:border-blue-200 rounded-xl cursor-pointer transition-all flex justify-between items-center gap-3 group shadow-sm bg-white';
            div.innerHTML = `
                <div class="flex items-center gap-3.5 min-w-0 flex-1">
                    <div class="thumb-container w-14 h-14 rounded-xl bg-white border border-gray-200 flex-shrink-0 flex items-center justify-center overflow-hidden p-1 shadow-sm relative ${imgSrc ? 'cursor-zoom-in hover:border-blue-400 hover:shadow-md transition-all' : ''}" title="${imgSrc ? 'Clique para ampliar a imagem' : 'Sem foto'}">
                        ${imgSrc 
                            ? `<img src="${imgSrc}" class="w-full h-full object-contain pointer-events-none" alt="" onerror="this.parentElement.className='w-14 h-14 rounded-xl bg-gray-50 border border-gray-200 flex-shrink-0 flex flex-col items-center justify-center text-gray-400 p-1'; this.parentElement.title='Sem foto'; this.parentElement.innerHTML='<svg class=\\'w-5 h-5\\' fill=\\'none\\' stroke=\\'currentColor\\' viewBox=\\'0 0 24 24\\'><path stroke-linecap=\\'round\\' stroke-linejoin=\\'round\\' stroke-width=\\'2\\' d=\\'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z\\'/></svg><span class=\\'text-[9px] font-medium leading-tight mt-0.5\\'>Sem foto</span>';">`
                            : `<div class="flex flex-col items-center justify-center text-gray-400">
                                 <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                     <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                                 </svg>
                                 <span class="text-[9px] font-medium leading-tight mt-0.5">Sem foto</span>
                               </div>`
                        }
                    </div>
                    <div class="min-w-0 flex-1">
                        <p class="font-bold text-gray-800 text-sm leading-snug group-hover:text-blue-700 transition-colors">
                            <span class="text-blue-600 font-mono font-semibold">${p.codigo || '-'}</span>
                            <span class="text-gray-400 font-normal mx-1">-</span>
                            <span>${p.descricao || 'Sem descrição'}</span>
                        </p>
                        <div class="flex items-center gap-3 mt-1 text-xs text-gray-500">
                            <span>Estoque: <strong class="${estoqueColorClass}">${p.estoque || 0}</strong></span>
                            ${custoVal > 0 ? `<span class="text-gray-300">•</span> <span>Custo: <strong class="text-gray-700">${custoVal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></span>` : ''}
                        </div>
                    </div>
                </div>
                <button type="button" class="text-blue-600 font-bold text-sm bg-blue-50 group-hover:bg-blue-600 group-hover:text-white px-3.5 py-2 rounded-lg transition-colors flex-shrink-0 border border-blue-200 group-hover:border-blue-600">
                    Selecionar
                </button>
            `;

            if (imgSrc) {
                const thumbContainer = div.querySelector('.thumb-container');
                if (thumbContainer) {
                    thumbContainer.onclick = (e) => {
                        e.stopPropagation();
                        const modal = document.getElementById('generic-image-modal');
                        const modalImg = document.getElementById('generic-image-modal-img');
                        if (modal && modalImg) {
                            modalImg.src = imgSrc;
                            modal.classList.remove('hidden');
                            modal.classList.add('flex');
                        }
                    };
                }
            }
            
            div.onclick = () => {
                const qtdStr = prompt(`Quantidade para adicionar: ${p.descricao || 'Produto'}`, "1");
                if (qtdStr !== null) {
                    const qtd = parseFloat(qtdStr);
                    if (!isNaN(qtd) && qtd > 0) {
                        _currentOrderItems.push({
                            cod: p.codigo,
                            desc: p.descricao,
                            qtd: qtd,
                            peso: parseFloat(p.peso_bruto || p.peso_liquido || 0),
                            preco: parseFloat(p.preco_de_custo) || parseFloat(p.preco || 0),
                            status: 'OK'
                        });
                        _formHasChanges = true;
                        _renderOrderItems();
                        _modalGarantiaProduto.classList.add('hidden');
                    } else {
                        alert('Quantidade inválida.');
                    }
                }
            };
            
            _divProdutoResults.appendChild(div);
        });
    }

    /**
     * Remove um item da lista temporária do pedido
     */
    function _removeOrderItem(index) {
        _currentOrderItems.splice(index, 1);
        _formHasChanges = true;
        _renderOrderItems();
    }

    /**
     * Envia ou atualiza o status de um item de garantia na Linha de Produção
     */
    async function _sendGarantiaItemToProducao(item, index, status = 'EM PRODUÇÃO') {
        const satgObj = _findSatgVinculadoCurrent();
        const satgCodigo = satgObj ? (satgObj.codigo || '') : '';
        const idPedido = _currentEditPedidoId || (_inputNumero ? _inputNumero.value.trim() : '');
        const hoje = new Date();
        const dataIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
        const cliente = _inputCliente ? _inputCliente.value.trim() : (satgObj ? satgObj.cliente : '');

        const satgResp = satgObj ? _getUsuarioNome(satgObj.responsavel) : '';

        // Na Linha de Produção, ao voltar para FINALIZADO / OK deve registrar como FINALIZADO
        const backendStatus = (status === 'OK' || status === 'FINALIZADO') ? 'FINALIZADO' : status;

        try {
            const res = await fetch(API_URLS.UPDATE_ITEM_STATUS, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    pedidoId: idPedido,
                    numeroPedido: idPedido,
                    orcamento: satgCodigo,
                    itemCodigo: item.cod || item.id || item.desc,
                    newStatus: backendStatus,
                    itemIndex: index,
                    newDescription: item.descricaoPersonalizada || item.desc || '',
                    responsavel: item.responsavel ? String(item.responsavel).trim().toUpperCase() : '',
                    vendedor: satgResp || '',
                    quantidade: item.qtd || 1,
                    dataPedido: dataIso,
                    origem: 'Garantia',
                    cliente: cliente
                })
            });
            if (!res.ok) throw new Error('Falha ao atualizar status de produção');
            if (window._showToast) {
                window._showToast(backendStatus === 'FINALIZADO' ? 'Item marcado como Finalizado na Linha de Produção!' : 'Item enviado para Linha de Produção!', 'success');
            }
            if (typeof window.GerenciarPedidosApp !== 'undefined' && window.GerenciarPedidosApp.fetchPedidos) {
                window.GerenciarPedidosApp.fetchPedidos(true);
            }
        } catch (err) {
            console.error('Erro ao enviar item de garantia para produção:', err);
        }
    }

    /**
     * Alterna o dropdown do status do item (OK / EM PRODUÇÃO)
     */
    function _toggleGarantiaItemStatusDropdown(btn, event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const menu = btn.nextElementSibling;
        if (!menu) return;

        // Fecha todos os outros menus abertos
        document.querySelectorAll('.garantia-item-custom-dropdown-menu:not(.hidden)').forEach(m => {
            if (m !== menu) m.classList.add('hidden');
        });

        const isOpening = menu.classList.contains('hidden');
        if (isOpening) {
            // Mede espaço abaixo vs acima
            const modalContent = btn.closest('#garantia-form-container') || btn.closest('.overflow-y-auto') || btn.closest('#modal-garantia-form') || document.body;
            const btnRect = btn.getBoundingClientRect();
            const contentRect = modalContent.getBoundingClientRect();
            
            // Espaço restante abaixo do botão até a borda inferior visível do container ou da viewport
            const bottomLimit = Math.min(contentRect.bottom, window.innerHeight);
            const spaceBelow = bottomLimit - btnRect.bottom;
            const menuHeight = 100; // altura do menu com 2 itens + margens

            if (spaceBelow < menuHeight) {
                // Sem espaço abaixo: abre para CIMA (dropup)
                menu.style.bottom = 'calc(100% + 6px)';
                menu.style.top = 'auto';
            } else {
                // Espaço suficiente: abre para BAIXO
                menu.style.top = 'calc(100% + 6px)';
                menu.style.bottom = 'auto';
            }

            menu.classList.remove('hidden');
        } else {
            menu.classList.add('hidden');
        }
    }

    /**
     * Retorna a lista de nomes de responsáveis disponíveis na Linha de Produção
     * Somente quem já está com o nome em algum item da Linha de Produção, todos em MAIÚSCULAS.
     */
    function _getResponsaveisOptions() {
        let list = [];
        if (typeof window.GerenciarPedidosApp !== 'undefined' && typeof window.GerenciarPedidosApp.getAllResponsaveisList === 'function') {
            try {
                list = window.GerenciarPedidosApp.getAllResponsaveisList() || [];
            } catch (e) {
                console.warn('[GerenciarGarantia] Erro ao obter responsáveis da Linha de Produção:', e);
            }
        }
        if (!list || list.length === 0) {
            try {
                const cached = JSON.parse(localStorage.getItem('mks_lp_responsaveis_cache') || '[]');
                if (Array.isArray(cached) && cached.length > 0) {
                    list = cached;
                }
            } catch (e) {}
        }
        if (!list || list.length === 0) {
            list = ['CLEITON', 'KAKA', 'MARCAO', 'SILVIO'];
        }

        const uniqueUpper = Array.from(new Set(
            list.map(r => String(r || '').trim().toUpperCase())
                .filter(r => r && r !== '-' && r !== 'SEM_RESP' && r !== 'SEM RESPONSÁVEL' && r !== 'SEM RESPONSAVEL')
        )).sort((a, b) => a.localeCompare(b, 'pt-BR'));

        return uniqueUpper;
    }

    /**
     * Altera a situação do item selecionada via dropdown (OK / EM PRODUÇÃO)
     * Na coluna SITUAÇÃO exibe 'OK', mas na planilha/backend registra como 'FINALIZADO'
     */
    function _handleGarantiaDropdownItemStatus(index, newStatus, event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        document.querySelectorAll('.garantia-item-custom-dropdown-menu:not(.hidden)').forEach(m => m.classList.add('hidden'));

        const item = _currentOrderItems[index];
        if (!item) return;

        let targetStatus = String(newStatus || 'OK').toUpperCase().trim();
        if (targetStatus === 'PRODUCAO' || targetStatus === 'EM PRODUCAO') targetStatus = 'EM PRODUÇÃO';
        if (targetStatus !== 'EM PRODUÇÃO') targetStatus = 'OK';

        let currentStatus = String(item.status || 'OK').toUpperCase().trim();
        if (currentStatus === 'PRODUCAO' || currentStatus === 'EM PRODUCAO') currentStatus = 'EM PRODUÇÃO';
        if (currentStatus !== 'EM PRODUÇÃO') currentStatus = 'OK';

        if (targetStatus === currentStatus) return;

        if (targetStatus === 'EM PRODUÇÃO') {
            // 1. Somente pedidos com vínculo a SAT-G podem entrar na Linha de Produção
            const satgObj = _findSatgVinculadoCurrent();
            if (!satgObj) {
                alert('Este orçamento não possui vínculo com uma solicitação SAT-G.\n\nSomente itens de orçamentos vinculados a uma SAT-G podem ser enviados para a Linha de Produção.');
                return;
            }

            // Selecionar responsável via dropdown (somente nomes da Linha de Produção, em MAIÚSCULAS)
            const respOptions = _getResponsaveisOptions();
            let currentResp = String(item.responsavel || '').trim().toUpperCase();
            if (currentResp && !respOptions.includes(currentResp)) {
                currentResp = '';
            }

            const proceedWithResponsible = async (selectedResp) => {
                const upperResp = String(selectedResp || '').trim().toUpperCase();
                item.responsavel = upperResp;

                const isUnsaved = _formHasChanges || !_currentEditPedidoId;
                if (isUnsaved) {
                    const salvarAgora = confirm('Antes de enviar para produção o orçamento precisa estar salvo.\n\nDeseja Salvar agora?');
                    if (salvarAgora) {
                        item.status = 'EM PRODUÇÃO';
                        _renderOrderItems();
                        const submitBtn = document.getElementById('btn-submit-garantia');
                        if (submitBtn) submitBtn.click();
                    } else {
                        item.status = 'EM PRODUÇÃO';
                        _formHasChanges = true;
                        _renderOrderItems();
                        if (window._showToast) {
                            window._showToast(`Situação marcada como EM PRODUÇÃO${upperResp ? ' (' + upperResp + ')' : ''}. O item será registrado na produção ao salvar o orçamento.`, 'info');
                        }
                    }
                } else {
                    item.status = 'EM PRODUÇÃO';
                    _renderOrderItems();
                    await _sendGarantiaItemToProducao(item, index, 'EM PRODUÇÃO');
                }
            };

            if (window._promptGeneric) {
                window._promptGeneric(
                    "Responsável pela Produção",
                    "Selecione o responsável pelo item:",
                    proceedWithResponsible,
                    "select",
                    currentResp,
                    respOptions
                );
            } else {
                const ans = prompt("Informe o responsável pela produção:", currentResp || respOptions[0] || "");
                if (ans) proceedWithResponsible(ans);
            }
        } else {
            // Voltando para OK (na planilha e linha de produção registra como FINALIZADO)
            item.status = 'OK';
            if (!_formHasChanges && _currentEditPedidoId) {
                _renderOrderItems();
                _sendGarantiaItemToProducao(item, index, 'FINALIZADO');
            } else {
                _formHasChanges = true;
                _renderOrderItems();
            }
        }
    }

    /**
     * Alterna a situação do item entre OK e EM PRODUÇÃO (mantido para compatibilidade)
     */
    function _handleGarantiaItemStatusToggle(index) {
        const item = _currentOrderItems[index];
        if (!item) return;
        const currentStatus = String(item.status || 'OK').toUpperCase().trim();
        const isEmProducao = currentStatus === 'EM PRODUÇÃO' || currentStatus === 'PRODUCAO' || currentStatus === 'EM PRODUCAO';
        const targetStatus = isEmProducao ? 'OK' : 'EM PRODUÇÃO';
        _handleGarantiaDropdownItemStatus(index, targetStatus);
    }

    /**
     * Cria o HTML do badge com dropdown de situação do item (OK / EM PRODUÇÃO)
     * Na coluna SITUAÇÃO exibe OK, e quando selecionado OK salva como FINALIZADO na planilha.
     */
    function _createGarantiaItemStatusBadge(status, index) {
        let s = String(status || 'OK').toUpperCase().trim();
        if (s === 'CRIADO' || s === 'PENDENTE' || s === 'FINALIZADO') s = 'OK';
        let currentStatus = s;
        if (currentStatus === 'PRODUCAO' || currentStatus === 'EM PRODUCAO') currentStatus = 'EM PRODUÇÃO';

        if (!window._garantiaItemDropdownListener) {
            document.addEventListener('click', () => {
                document.querySelectorAll('.garantia-item-custom-dropdown-menu:not(.hidden)').forEach(m => m.classList.add('hidden'));
            });
            window.addEventListener('scroll', () => {
                document.querySelectorAll('.garantia-item-custom-dropdown-menu:not(.hidden)').forEach(m => m.classList.add('hidden'));
            }, true);
            window._garantiaItemDropdownListener = true;
        }

        const statusOptions = ['OK', 'EM PRODUÇÃO'];
        if (!statusOptions.includes(currentStatus)) {
            currentStatus = 'OK';
        }

        let pBadgeClass = 'bg-green-100 text-green-800 border-green-200 hover:bg-green-200';
        if (currentStatus === 'EM PRODUÇÃO') pBadgeClass = 'bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200';

        let dropdownOptions = statusOptions.map(opt => {
            let dotColor = 'bg-green-400';
            if (opt === 'EM PRODUÇÃO') dotColor = 'bg-blue-400';
            return `<button type="button" onclick="GerenciarGarantiaApp.handleDropdownItemStatus(${index}, '${opt}', event)" class="w-full text-left px-4 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2 garantia-item-dropdown-option"><span class="w-2 h-2 rounded-full ${dotColor}"></span>${opt}</button>`;
        }).join('');

        return `
        <div class="relative inline-block text-left" data-dropdown-container>
            <button type="button" onclick="GerenciarGarantiaApp.toggleItemStatusDropdown(this, event)" class="px-3 py-1 inline-flex items-center justify-between text-[11px] font-bold rounded-full border ${pBadgeClass} min-w-[120px] transition-all cursor-pointer shadow-sm">
                <span class="flex-1 text-center">${currentStatus}</span>
                <svg class="w-3 h-3 ml-1 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
            <div class="garantia-item-custom-dropdown-menu absolute right-0 w-40 bg-white border border-gray-100 rounded-xl shadow-xl z-[70] hidden overflow-hidden py-1">
                ${dropdownOptions}
            </div>
        </div>`;
    }

    /**
     * Atualiza a UI da lista de itens
     */
    function _renderOrderItems() {
        _itemsList.innerHTML = '';
        
        if (_currentOrderItems.length === 0) {
            _itemsList.innerHTML = '<tr><td colspan="7" id="garantia-items-empty" class="px-4 py-8 text-sm text-gray-500 italic text-center">Nenhum item adicionado.</td></tr>';
            _updateUIPesoTotal();
            _updateUITotalValues();
            return;
        }

        _currentOrderItems.forEach((item, index) => {
            const tr = document.createElement('tr');
            tr.className = 'cursor-pointer hover:bg-gray-50 transition-colors item-row';
            
            // Busca imagem no _allProducts
            let imgSrc = '';
            let fallbackPeso = 0;
            if (window._allProducts) {
                const prod = window._allProducts.find(p => String(p.codigo || '').trim() === String(item.cod || item.id || '').trim());
                if (prod) {
                    if (prod.url_imagens_externas && prod.url_imagens_externas.length > 0) {
                        imgSrc = prod.url_imagens_externas[0];
                    } else if (prod.imagem) {
                        imgSrc = prod.imagem;
                    }
                    fallbackPeso = parseFloat(prod.pesoBruto) || parseFloat(prod.pesoLiquido) || parseFloat(prod.metricas?.peso_bruto) || parseFloat(prod.metricas?.peso_liquido) || 0;
                }
            }
            
            let itemPeso = parseFloat(item.peso) || fallbackPeso;
            item.peso = itemPeso;
            
            const temPersonalizacao = !!item.descricaoPersonalizada || !!item.observacaoItem;
            let badgePersonalizado = '';
            if (temPersonalizacao) {
                badgePersonalizado = `
                    <div class="mt-2 bg-yellow-50 border border-yellow-100 rounded-lg p-2 text-xs w-full">
                        ${item.descricaoPersonalizada ? `<div class="mb-1"><span class="font-bold text-yellow-800">Desc. Customizada:</span> <span class="text-yellow-900">${item.descricaoPersonalizada}</span></div>` : ''}
                        ${item.observacaoItem ? `<div><span class="font-bold text-yellow-800">Obs:</span> <span class="text-yellow-900">${item.observacaoItem}</span></div>` : ''}
                    </div>
                `;
            }

            const imgHtml = imgSrc 
                ? `<img src="${imgSrc}" class="w-12 h-12 rounded-lg object-cover bg-gray-100 flex-shrink-0 border border-gray-200" title="Ver imagem">` 
                : `<div class="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 text-[10px] border border-gray-200">Sem img</div>`;

            const statusBadgeHtml = _createGarantiaItemStatusBadge(item.status, index);

            tr.innerHTML = `
                <td class="px-4 py-3">
                    <div class="flex items-start gap-3">
                        ${imgHtml}
                        <div class="flex flex-col">
                            <span class="font-medium text-gray-800">${item.desc || 'Sem descrição'}</span>
                            <span class="text-xs text-gray-400 mt-0.5">${item.cod || '-'}</span>
                            ${item.responsavel ? `<div class="mt-1"><span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-100"><svg class="w-3 h-3 mr-1 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>Resp: ${item.responsavel}</span></div>` : ''}
                            ${badgePersonalizado}
                        </div>
                    </div>
                </td>
                <td class="px-4 py-3 text-center">
                    <span class="font-black text-gray-800">${item.qtd}</span>
                </td>
                <td class="px-4 py-3 text-center" onclick="event.stopPropagation()">
                    ${statusBadgeHtml}
                </td>
                <td class="px-4 py-3">
                    <div class="flex items-center gap-2 justify-center" onclick="event.stopPropagation()">
                        <input type="text" class="garantia-item-peso-input w-20 px-2 py-1 text-sm border border-gray-300 rounded text-center focus:ring-1 focus:ring-blue-500" value="${itemPeso.toFixed(3)}">
                        <button type="button" class="garantia-item-sync-peso-btn flex-shrink-0 p-1 text-blue-500 hover:text-blue-700 bg-white rounded shadow-sm border border-gray-200 hidden transition-all" title="Salvar novo peso no cadastro do produto no Bling" data-original-peso="${itemPeso.toFixed(3)}">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"></path></svg>
                        </button>
                    </div>
                </td>
                <td class="px-4 py-3">
                    <div class="flex items-center gap-2 justify-end" onclick="event.stopPropagation()">
                        <span class="font-bold text-emerald-600">R$</span>
                        <input type="text" class="garantia-item-preco-input w-24 px-2 py-1 text-sm border border-gray-300 rounded text-right focus:ring-1 focus:ring-emerald-500 font-bold text-emerald-600" value="${(item.preco || 0).toFixed(2).replace('.', ',')}">
                        <button type="button" class="garantia-item-sync-preco-btn flex-shrink-0 p-1 text-emerald-500 hover:text-emerald-700 bg-white rounded shadow-sm border border-gray-200 hidden transition-all" title="Salvar novo preco de custo no cadastro do produto" data-original-preco="${(item.preco || 0).toFixed(2).replace('.', ',')}">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"></path></svg>
                        </button>
                    </div>
                </td>
                <td class="px-4 py-3 text-right font-bold text-slate-700 text-sm">
                    R$ ${((item.preco || 0) * (item.qtd || 1)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td class="px-4 py-3 text-center">
                    <div class="flex items-center justify-center gap-1">
                        <button type="button" class="btn-edit-item-detalhe text-blue-500 hover:text-blue-700 p-2 hover:bg-blue-50 rounded-lg transition-colors" title="Detalhes Customizados">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
                        </button>
                        <button type="button" class="btn-remove-item text-red-500 hover:text-red-700 p-2 hover:bg-red-50 rounded-lg transition-colors" title="Remover">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                        </button>
                    </div>
                </td>
            `;
            
            
            const pesoInput = tr.querySelector('.garantia-item-peso-input');
            if (pesoInput) _formatWeightInput(pesoInput);
            const syncPesoBtn = tr.querySelector('.garantia-item-sync-peso-btn');
            if (pesoInput && syncPesoBtn) {
                pesoInput.addEventListener('input', () => {
                    const originalPeso = parseFloat(syncPesoBtn.dataset.originalPeso) || 0;
                    const currentPeso = parseFloat(String(pesoInput.value).replace(/\./g, '').replace(',', '.')) || 0;
                    
                    item.peso = currentPeso;
                    _updateUIPesoTotal();
                    
                    if (Math.abs(currentPeso - originalPeso) > 0.0001) {
                        syncPesoBtn.classList.remove('hidden');
                    } else {
                        syncPesoBtn.classList.add('hidden');
                    }
                });

                syncPesoBtn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    const currentPeso = parseFloat(String(pesoInput.value).replace(/\./g, '').replace(',', '.')) || 0;
                    const originalBtnHtml = syncPesoBtn.innerHTML;
                    
                    syncPesoBtn.innerHTML = `<svg class="animate-spin h-4 w-4 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>`;
                    syncPesoBtn.disabled = true;

                    try {
                        let productIdToUpdate = null;
                        if (window._allProducts) {
                            const p = window._allProducts.find(x => String(x.codigo) === String(item.cod) || String(x.id) === String(item.id));
                            if (p) productIdToUpdate = p.id;
                        }

                        if (productIdToUpdate) {
                            // IMPORTANTE: Utiliza API_URLS do gerenciarGarantia
                            const maxRetries = 3;
                            const retryDelays = [5000, 10000, 15000];
                            let updateSuccess = false;
                            let lastError = null;
                            
                            for (let attempt = 0; attempt <= maxRetries; attempt++) {
                                try {
                                    const res = await fetch(`${API_URLS.PRODUCTS}/${productIdToUpdate}`, {
                                        method: 'PUT',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ peso_bruto: currentPeso, peso_liquido: currentPeso })
                                    });
                                    if (res.ok) {
                                        updateSuccess = true;
                                        break; // Success!
                                    }
                                    throw new Error(`HTTP Error: ${res.status}`);
                                } catch (err) {
                                    lastError = err;
                                    if (attempt < maxRetries) {
                                        console.warn(`[Peso] Falha ao atualizar (Tentativa ${attempt + 1}). Retentando em ${retryDelays[attempt]/1000}s...`);
                                        await new Promise(resolve => setTimeout(resolve, retryDelays[attempt]));
                                    }
                                }
                            }
                            if (!updateSuccess) throw lastError;
                            
                            // Atualiza o item local no array atual do pedido de garantia
                            item.peso = currentPeso;
                            item.pesoBruto = currentPeso;
                            // Recalcula o peso total para atualizar o campo "Peso Total (kg)" na UI
                            _updateUIPesoTotal();
        _updateUITotalValues();
                            
                            if (window._allProducts) {
                                const p = window._allProducts.find(x => String(x.id) === String(productIdToUpdate));
                                if (p) {
                                    p.pesoBruto = currentPeso;
                                    p.pesoLiq = currentPeso;
                                    if (!p.metricas) p.metricas = {};
                                    p.metricas.peso_bruto = currentPeso;
                                    p.metricas.peso_liquido = currentPeso;
                                }
                            }
                            if (typeof PesquisarProduto !== 'undefined' && PesquisarProduto.updateProductWeightDisplay) {
                                PesquisarProduto.updateProductWeightDisplay(productIdToUpdate, currentPeso, currentPeso);
                            }

                            syncPesoBtn.dataset.originalPeso = currentPeso;
                            syncPesoBtn.innerHTML = `<svg class="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>`;
                            setTimeout(() => {
                                syncPesoBtn.classList.add('hidden');
                                syncPesoBtn.innerHTML = originalBtnHtml;
                                syncPesoBtn.disabled = false;
                            }, 1500);

                        } else {
                            alert(`Produto ${item.cod || ''} não encontrado no catálogo local.`);
                            syncPesoBtn.innerHTML = originalBtnHtml;
                            syncPesoBtn.disabled = false;
                        }
                    } catch (error) {
                        console.error('Erro ao atualizar peso:', error);
                        alert('Erro ao atualizar o peso no Bling.');
                        syncPesoBtn.innerHTML = originalBtnHtml;
                        syncPesoBtn.disabled = false;
                    }
                });
            }

            const precoInput = tr.querySelector('.garantia-item-preco-input');
            const syncPrecoBtn = tr.querySelector('.garantia-item-sync-preco-btn');
            if (precoInput && syncPrecoBtn) {
                precoInput.addEventListener('input', (e) => {
                    let val = e.target.value.replace(/\D/g, '');
                    if (val === '') val = '000';
                    val = (parseInt(val) / 100).toFixed(2).replace('.', ',');
                    e.target.value = val;
                    
                    const originalPreco = syncPrecoBtn.dataset.originalPreco;
                    const currentPreco = precoInput.value;
                    
                    item.preco = parseFloat(currentPreco.replace('.', '').replace(',', '.'));
                    _updateUITotalValues();
                    
                    if (currentPreco !== originalPreco) syncPrecoBtn.classList.remove('hidden');
                    else syncPrecoBtn.classList.add('hidden');
                });

                syncPrecoBtn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    const currentPreco = parseFloat(String(precoInput.value).replace('.', '').replace(',', '.')) || 0;
                    const originalBtnHtml = syncPrecoBtn.innerHTML;
                    
                    syncPrecoBtn.innerHTML = '<svg class="animate-spin h-4 w-4 text-emerald-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>';
                    syncPrecoBtn.disabled = true;

                    try {
                        let productIdToUpdate = null;
                        let productCodigo = '';
                        if (window._allProducts) {
                            const p = window._allProducts.find(x => String(x.codigo) === String(item.cod) || String(x.id) === String(item.id));
                            if (p) {
                                productIdToUpdate = p.id;
                                productCodigo = p.codigo;
                            }
                        }

                        if (productIdToUpdate) {
                            const maxRetries = 3;
                            const retryDelays = [5000, 10000, 15000];
                            let updateSuccess = false;
                            
                            for (let attempt = 0; attempt <= maxRetries; attempt++) {
                                try {
                                    const res = await fetch(`${API_URLS.PRODUCTS}/${productIdToUpdate}`, {
                                        method: 'PUT',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ preco_de_custo: currentPreco, codigo: productCodigo })
                                    });
                                    if (res.ok) { updateSuccess = true; break; }
                                } catch(e) { }
                                if (!updateSuccess && attempt < maxRetries) await new Promise(r => setTimeout(r, retryDelays[attempt]));
                            }
                            
                            if (updateSuccess) {
                                syncPrecoBtn.dataset.originalPreco = precoInput.value;
                                syncPrecoBtn.classList.add('hidden');
                                if (window._allProducts) {
                                    const p = window._allProducts.find(x => String(x.id) === String(productIdToUpdate));
                                    if (p) p.preco_de_custo = currentPreco;
                                }
                                alert('Preço de custo atualizado com sucesso no Bling!');
                            } else {
                                alert('Falha ao atualizar o preço de custo no Bling.');
                            }
                        } else {
                            alert('Produto não encontrado no cache local para atualização.');
                        }
                    } catch (error) {
                        console.error('Erro ao salvar preço de custo:', error);
                        alert('Erro ao atualizar preço.');
                    } finally {
                        syncPrecoBtn.innerHTML = originalBtnHtml;
                        syncPrecoBtn.disabled = false;
                    }
                });
            }
            
            tr.querySelector('.btn-remove-item').onclick = (e) => { e.stopPropagation(); _removeOrderItem(index); };
            tr.querySelector('.btn-edit-item-detalhe').onclick = (e) => {
                e.stopPropagation();
                _inputItemDetalheIndex.value = index;
                _inputItemDetalheNomeOriginal.innerText = `${item.cod} - ${item.desc}`;
                _inputItemDetalheDescricao.value = item.descricaoPersonalizada || '';
                _inputItemDetalheObservacao.value = item.observacaoItem || '';
                
                const imgModalElement = document.getElementById('item-detalhe-imagem');
                if (imgSrc && imgModalElement) {
                    imgModalElement.src = imgSrc;
                    imgModalElement.classList.remove('hidden');
                } else if (imgModalElement) {
                    imgModalElement.classList.add('hidden');
                }
                
                if (_modalItemDetalhe) _modalItemDetalhe.classList.remove('hidden');
            };
            
            _itemsList.appendChild(tr);
        });
        
        // NOVO: Update visual UI total
        _updateUIPesoTotal();
        _updateUITotalValues();
    }

    /**
     * Formata os itens para a string do Google Sheets
     * Padrão atual: (Código, Qtd, Valor|OK) 
     * Como não temos valor, enviaremos 0.00
     */
    function _updateUIPesoTotal() {
        const el = document.getElementById('garantia-peso-total');
        if (!el) return;
        if (!_currentOrderItems || _currentOrderItems.length === 0) {
            el.value = '';
            return;
        }
        let totalPesoCalc = 0;
        _currentOrderItems.forEach(i => {
            let pPeso = 0;
            if (window._allProducts) {
                const pr = window._allProducts.find(p => String(p.codigo || '').trim() === String(i.id || i.cod).trim());
                if (pr) pPeso = _parsePeso(pr.pesoBruto || pr.peso || pr.pesoLiquido);
            }
            totalPesoCalc += (_parsePeso(i.peso || i.pesoBruto || pPeso) * parseInt(i.qtd || 1));
        });
        el.value = totalPesoCalc.toLocaleString('pt-BR', {minimumFractionDigits: 3, maximumFractionDigits: 3});
    }

    
    function _updateUITotalValues() {
        const tfoot = document.getElementById('garantia-items-footer');
        if (!tfoot) return;
        if (!_currentOrderItems || _currentOrderItems.length === 0) {
            tfoot.classList.add('hidden');
            tfoot.innerHTML = '';
            return;
        }

        tfoot.classList.remove('hidden');

        let totalItens = 0;
        _currentOrderItems.forEach(i => {
            totalItens += (parseFloat(i.preco || 0) * parseInt(i.qtd || 1));
        });

        const chkEnvio = document.getElementById('garantia-possui-envio');
        const inputFrete = document.getElementById('garantia-valor-frete');
        let freteVal = 0;
        
        if (chkEnvio && chkEnvio.checked && inputFrete && inputFrete.value.trim() !== '') {
            let fStr = String(inputFrete.value).replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '');
            freteVal = parseFloat(fStr) || 0;
        }

        const fmt = v => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
        
        let html = '';
        
        const ipiVal = totalItens * 0.0325;
        
        if (freteVal > 0) {
            html += `
                <tr class="bg-slate-50">
                    <td colspan="4" class="px-4 py-2 text-right text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Itens:</td>
                    <td class="px-4 py-2 text-right font-bold text-slate-700 text-sm">${fmt(totalItens)}</td>
                    <td></td>
                </tr>
                <tr class="bg-slate-50 border-t border-slate-200">
                    <td colspan="5" class="px-4 py-2 text-right text-[11px] font-bold text-slate-500 uppercase tracking-wider">IPI (3,25%):</td>
                    <td class="px-4 py-2 text-right font-bold text-slate-700 text-sm">${fmt(ipiVal)}</td>
                    <td></td>
                </tr>
                <tr class="bg-slate-50 border-t border-slate-200">
                    <td colspan="5" class="px-4 py-2 text-right text-[11px] font-bold text-slate-500 uppercase tracking-wider">Frete:</td>
                    <td class="px-4 py-2 text-right font-bold text-slate-700 text-sm">${fmt(freteVal)}</td>
                    <td></td>
                </tr>
                <tr class="bg-green-50 border-t border-green-200">
                    <td colspan="5" class="px-4 py-3 text-right text-[12px] font-black text-green-800 uppercase tracking-wider">Valor Total:</td>
                    <td class="px-4 py-3 text-right font-black text-green-700 text-base">${fmt(totalItens + ipiVal + freteVal)}</td>
                    <td></td>
                </tr>
            `;
        } else {
            html += `
                <tr class="bg-slate-50">
                    <td colspan="5" class="px-4 py-2 text-right text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Itens:</td>
                    <td class="px-4 py-2 text-right font-bold text-slate-700 text-sm">${fmt(totalItens)}</td>
                    <td></td>
                </tr>
                <tr class="bg-slate-50 border-t border-slate-200">
                    <td colspan="5" class="px-4 py-2 text-right text-[11px] font-bold text-slate-500 uppercase tracking-wider">IPI (3,25%):</td>
                    <td class="px-4 py-2 text-right font-bold text-slate-700 text-sm">${fmt(ipiVal)}</td>
                    <td></td>
                </tr>
                <tr class="bg-green-50 border-t border-green-200">
                    <td colspan="5" class="px-4 py-3 text-right text-[12px] font-black text-green-800 uppercase tracking-wider">Valor Total:</td>
                    <td class="px-4 py-3 text-right font-black text-green-700 text-base">${fmt(totalItens + ipiVal)}</td>
                    <td></td>
                </tr>
            `;
        }
        
        tfoot.innerHTML = html;
    }

    function _formatItemsString() {
        return _currentOrderItems.map(item => {
            const rawSt = String(item.status || '').toUpperCase().trim();
            const st = (rawSt === 'EM PRODUÇÃO' || rawSt === 'PRODUCAO' || rawSt === 'EM PRODUCAO') ? 'EM PRODUÇÃO' : 'FINALIZADO';
            return `(${item.cod || item.desc}, ${item.qtd.toFixed(2)}, ${(item.preco || 0).toFixed(2)}|${st})`;
        }).join(' ');
    }

    /**
     * Submete o formulário de pedido de garantia
     */
    async function _submitGarantiaPedido(e) {
        if (e && e.preventDefault) e.preventDefault();

        // VALIDAÇÃO DE ENVIO
        const chkE = document.getElementById('garantia-possui-envio');
        if (chkE && chkE.checked) {
            let requiredFields = [
                { id: 'garantia-destinatario', name: 'Destinatário' },
                { id: 'garantia-frete-conta', name: 'Frete por conta' },
                { id: 'garantia-transportadora', name: 'Transportadora' },
                { id: 'garantia-volume', name: 'Volume' },
                { id: 'garantia-valor-frete', name: 'Valor Frete' },
                { id: 'garantia-cep', name: 'CEP' },
                { id: 'garantia-endereco', name: 'Endereço' },
                { id: 'garantia-numero-envio', name: 'Número' },
                { id: 'garantia-bairro', name: 'Bairro' },
                { id: 'garantia-cidade', name: 'Cidade' },
                { id: 'garantia-estado', name: 'Estado (UF)' },
                { id: 'garantia-tipo-embalagem', name: 'Tipo Embalagem' }
            ];
            const tipoEmbEl = document.getElementById('garantia-tipo-embalagem');
            if (tipoEmbEl && tipoEmbEl.value && tipoEmbEl.value !== 'Nenhuma') {
                requiredFields.push({ id: 'garantia-altura', name: 'Altura (m)' });
                requiredFields.push({ id: 'garantia-largura', name: 'Largura (m)' });
                requiredFields.push({ id: 'garantia-comprimento', name: 'Comprimento (m)' });
            }

            const missing = requiredFields.filter(f => {
                const el = document.getElementById(f.id);
                return !el || !el.value.trim();
            });
            
            if (missing.length > 0) {
                const missingNames = missing.map(f => f.name).join(', ');
                alert(`Por favor, preencha os seguintes campos de envio obrigatórios:\n\n${missingNames}`);
                
                // Dar foco no primeiro campo vazio
                const firstEl = document.getElementById(missing[0].id);
                if (firstEl) {
                    if (firstEl.id === 'garantia-transportadora') {
                        const searchInput = document.getElementById('garantia-transportadora-search');
                        if (searchInput) searchInput.focus();
                    } else {
                        firstEl.focus();
                    }
                }
                return;
            }
        }

        const btnOriginalText = _btnSubmitGarantia.innerHTML;
        _btnSubmitGarantia.disabled = true;
        _btnSubmitGarantia.innerHTML = '<svg class="animate-spin h-5 w-5 mr-2 text-white" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Salvando...';

        try {
            const payload = {
                idCliente: (_inputCodCliente ? _inputCodCliente.value.trim() : ''),
                  nomeContato: _inputCliente.value.trim(),
                cpfCnpj: _inputCpfCnpj.value.trim(),
                numero: _inputNumero.value.trim(),
                idNotaFiscal: _inputIdNota.value.trim(),
                equipamento: document.getElementById('garantia-equipamento').value.trim(),
                itens: _formatItemsString(),
                observacao: _inputObservacao.value.trim(),
                avaliacao: _inputAvaliacao.value.trim(),
                itensDetalhado: _currentOrderItems
                    .filter(item => {
                        const hasCustom = !!item.descricaoPersonalizada || !!item.observacaoItem;
                        const hadCustomBefore = _itensDetalhadoGarantiaData.some(d => String(d.idProduto) === String(item.id || item.cod));
                        return hasCustom || hadCustomBefore;
                    })
                    .map(item => ({
                        idProduto: item.id || item.cod,
                        descricao: item.descricaoPersonalizada || '',
                        observacoes: item.observacaoItem || ''
                    }))
            };

            // Cálculo do pesoTotal baseado nos itens atuais
            let totalPesoCalc = 0;
            _currentOrderItems.forEach(i => {
                let pPeso = 0;
                if (window._allProducts) {
                    const pr = window._allProducts.find(p => String(p.codigo || '').trim() === String(i.id || i.cod).trim());
                    if (pr) pPeso = _parsePeso(pr.pesoBruto || pr.peso || pr.pesoLiquido);
                }
                totalPesoCalc += (_parsePeso(i.peso || i.pesoBruto || pPeso) * parseInt(i.qtd || 1));
            });
            payload.pesoTotal = totalPesoCalc;

            const chkE = document.getElementById('garantia-possui-envio');
            if (chkE && chkE.checked) {
                payload.destinatario = document.getElementById('garantia-destinatario').value.trim();
                payload.transportadora = document.getElementById('garantia-transportadora').value.trim();
                payload.volume = document.getElementById('garantia-volume').value.trim();
                payload.valorFrete = document.getElementById('garantia-valor-frete').value.trim();
                payload.cep = document.getElementById('garantia-cep').value.trim();
                payload.endereco = document.getElementById('garantia-endereco').value.trim();
                payload.numeroEndereco = document.getElementById('garantia-numero-envio').value.trim();
                payload.complemento = document.getElementById('garantia-complemento').value.trim();
                payload.bairro = document.getElementById('garantia-bairro').value.trim();
                payload.cidade = document.getElementById('garantia-cidade').value.trim();
                payload.estado = document.getElementById('garantia-estado').value.trim();
                
                const tEmb = document.getElementById('garantia-tipo-embalagem').value.trim();
                const alt = document.getElementById('garantia-altura').value.trim();
                const larg = document.getElementById('garantia-largura').value.trim();
                const comp = document.getElementById('garantia-comprimento').value.trim();
                payload.embalagem = (tEmb && tEmb !== 'Nenhuma') ? `${tEmb}/${alt}/${larg}/${comp}` : tEmb;
                payload.freteConta = document.getElementById('garantia-frete-conta').value;
            } else {
                payload.destinatario = '';
                payload.transportadora = '';
                payload.volume = '';
                payload.valorFrete = '';
                payload.cep = '';
                payload.endereco = '';
                payload.numeroEndereco = '';
                payload.complemento = '';
                payload.bairro = '';
                payload.cidade = '';
                payload.estado = '';
                payload.embalagem = '';
                payload.freteConta = '';
            }

            const isEdit = !!_currentEditPedidoId;
            let url = API_URLS.GARANTIA_PEDIDO;
            
            if (isEdit) {
                url = API_URLS.GARANTIA_PEDIDO_UPDATE || API_URLS.GARANTIA_PEDIDO; // Fallback to same URL if missing
                payload.idPedido = _currentEditPedidoId;
                const situacaoDropdown = document.getElementById('garantia-situacao');
                if (situacaoDropdown && situacaoDropdown.value) {
                    payload.situacao = situacaoDropdown.value;
                } else if (_currentEditPedidoSituacao) {
                    payload.situacao = _currentEditPedidoSituacao;
                }
            }

            const response = await fetch(url, {
                method: isEdit ? 'POST' : 'POST', // Assuming POST for both, change if needed
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error('Falha na comunicação com o servidor.');
            }

            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.message || 'Erro desconhecido');
            }
            
            // NOVO: Se tiver itens detalhados customizados, envia para a aba ItensDetalhadoGarantia
            const itensCustom = payload.itensDetalhado;
            if (itensCustom && itensCustom.length > 0) {
                const idParaSalvar = isEdit ? _currentEditPedidoId : (data.idPedido || payload.numero);
                if (idParaSalvar) {
                    try {
                        await fetch(API_URLS.GARANTIA_ITENS_DETALHE, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                idPedido: idParaSalvar,
                                itensDetalhado: itensCustom
                            })
                        });
                    } catch (errDet) {
                        console.error('Erro ao salvar itens detalhados:', errDet);
                    }
                }
            }

            alert(isEdit ? 'Pedido de Garantia atualizado com sucesso!' : 'Pedido de Garantia criado com sucesso!');
            
            // Linkar ID do Pedido no Sat-G (reaproveitando o backend) apenas se for criação
            if (!isEdit && _currentSatgReqForOrder && (data.id || data.pedidoId || data.idPedido)) {
                try {
                    await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            rowIndex: _currentSatgReqForOrder.rowIndex,
                            idPedido: data.id || data.pedidoId || data.idPedido
                        })
                    });
                    _fetchSatGData(); 
                } catch(e) {
                    console.warn("Falha ao vincular o pedido ao Sat-G:", e);
                }
            }

            // Sincronizar itens em produção com Linha de Produção
            const satgObj = _findSatgVinculadoCurrent() || _currentSatgReqForOrder;
            if (satgObj) {
                const idParaProducao = isEdit ? _currentEditPedidoId : (data.idPedido || payload.numero || data.id || (_inputNumero ? _inputNumero.value.trim() : ''));
                const hoje = new Date();
                const dataIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
                const clienteNome = (_inputCliente ? _inputCliente.value.trim() : '') || payload.nomeContato || (satgObj ? satgObj.cliente : '');
                const satgCod = satgObj.codigo || '';

                for (let idx = 0; idx < _currentOrderItems.length; idx++) {
                    const it = _currentOrderItems[idx];
                    const st = String(it.status || 'FINALIZADO').toUpperCase().trim();
                    const isEmProd = (st === 'EM PRODUÇÃO' || st === 'PRODUCAO' || st === 'EM PRODUCAO');
                    const targetSt = isEmProd ? 'EM PRODUÇÃO' : (isEdit ? 'FINALIZADO' : '');

                    if (targetSt) {
                        try {
                            await fetch(API_URLS.UPDATE_ITEM_STATUS, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    pedidoId: idParaProducao,
                                    numeroPedido: idParaProducao,
                                    orcamento: satgCod,
                                    itemCodigo: it.cod || it.id || it.desc,
                                    newStatus: targetSt,
                                    itemIndex: idx,
                                    newDescription: it.descricaoPersonalizada || it.desc || '',
                                    responsavel: it.responsavel ? String(it.responsavel).trim().toUpperCase() : '',
                                    vendedor: _getUsuarioNome(satgObj.responsavel) || '',
                                    quantidade: it.qtd || 1,
                                    dataPedido: dataIso,
                                    origem: 'Garantia',
                                    cliente: clienteNome
                                })
                            });
                        } catch (errProd) {
                            console.error('[Garantia] Erro ao sincronizar item na produção:', errProd);
                        }
                    }
                }
                if (typeof window.GerenciarPedidosApp !== 'undefined' && window.GerenciarPedidosApp.fetchPedidos) {
                    window.GerenciarPedidosApp.fetchPedidos(true);
                }
            }
            
            const editedId = _currentEditPedidoId;
            _resetGarantiaForm();
            document.getElementById('modal-garantia-form').classList.add('hidden');
            
            if (isEdit) {
                await _fetchPedidosGarantiaData();
                _applySatgFilters();
            } else {
                _fetchPedidosGarantiaData();
                _showView('satg');
            }

        } catch (err) {
            console.error('Erro ao salvar pedido:', err);
            alert('Erro ao salvar pedido de garantia: ' + err.message);
        } finally {
            _btnSubmitGarantia.disabled = false;
            _btnSubmitGarantia.innerHTML = btnOriginalText;
        }
    }

    /**
     * Parse items string to array for editing
     * (COD, QTD, VALOR STATUS)
     */
    function _parseItemsString(itemsString) {
        const items = [];
        if (!itemsString || itemsString.trim() === '-' || itemsString.trim() === '') return items;

        const regex = /\(([^)]+)\)/g;
        let match;
        
        while ((match = regex.exec(itemsString)) !== null) {
            const innerStr = match[1];
            const parts = innerStr.split(',');
            
            let codigo = parts[0] ? parts[0].trim() : '';
            let qtd = parts[1] ? parseFloat(parts[1].trim()) : 1;
            let precoEStatus = parts[2] ? parts[2].trim() : '0.00';
            
            let precoStr = precoEStatus;
            let status = 'OK';
            
            if (precoEStatus.includes('|')) {
                const s = precoEStatus.split('|');
                precoStr = s[0].trim();
                if (s[1]) {
                    const rawSt = s[1].trim().toUpperCase();
                    if (rawSt === 'PRODUCAO' || rawSt === 'EM PRODUCAO' || rawSt === 'EM PRODUÇÃO') status = 'EM PRODUÇÃO';
                    else status = 'OK';
                }
            } else if (precoEStatus.includes(' ')) {
                const s = precoEStatus.split(' ');
                precoStr = s[0].trim();
                if (s[1]) {
                    const rawSt = s[1].trim().toUpperCase();
                    if (rawSt === 'PRODUCAO' || rawSt === 'EM PRODUCAO' || rawSt === 'EM PRODUÇÃO') status = 'EM PRODUÇÃO';
                    else status = 'OK';
                }
            }
            
            let desc = codigo;
            // Tenta pegar a descrição real do cache de produtos
            if (window._allProducts) {
                const prod = window._allProducts.find(p => String(p.codigo || '').trim() === codigo);
                if (prod && prod.descricao) desc = prod.descricao;
            }

            items.push({
                cod: codigo,
                desc: desc,
                qtd: isNaN(qtd) ? 1 : qtd,
                preco: isNaN(parseFloat(precoStr)) ? 0 : parseFloat(precoStr),
                status: status
            });
        }
        return items;
    }

    /**
     * Open form in edit mode
     */
    async function _openEditPedidoForm(idPedido) {
        if (!_pedidosGarantiaData) return;
        
        const refStr = String(idPedido);
        const cleanRef = refStr.replace('GAR-', '');
        const satgAssociado = _satgData.find(s => {
            const sId = String(s.idPedido || '').replace('GAR-', '');
            return sId === cleanRef && sId !== '';
        });
        
        let pedido = _findPedidoVinculado(idPedido);

        // Se o pedido não foi encontrado ou os detalhes dos itens ainda não foram carregados, busca sob demanda
        if (!pedido || _itensDetalhadoGarantiaData.length === 0) {
            try {
                const [pedRes, detRes] = await Promise.all([
                    !pedido ? fetch(API_URLS.GARANTIA_PEDIDO) : Promise.resolve(null),
                    _itensDetalhadoGarantiaData.length === 0 ? fetch(API_URLS.GARANTIA_ITENS_DETALHE).catch(() => ({ ok: false })) : Promise.resolve(null)
                ]);

                if (pedRes && pedRes.ok) {
                    const pedData = await pedRes.json();
                    let pData = Array.isArray(pedData) ? pedData : (pedData.data || []);
                    pData.reverse();
                    _pedidosGarantiaData = pData;
                    pedido = _findPedidoVinculado(idPedido);
                }

                if (detRes && detRes.ok) {
                    const detData = await detRes.json();
                    _itensDetalhadoGarantiaData = detData.data || [];
                }
            } catch (err) {
                console.warn('Erro ao carregar pedidos ou detalhes sob demanda:', err);
            }
        }

        if (!pedido) {
            alert('Pedido não encontrado para edição.');
            return;
        }

        _resetGarantiaForm();
        _currentEditPedidoId = pedido.idPedido || idPedido;
        _currentEditPedidoSituacao = pedido.situacao || '';

        // Preencher Envio
        const chkEnvio = document.getElementById('garantia-possui-envio');
        const contEnvio = document.getElementById('garantia-envio-container');
        if (chkEnvio) {
            const hasEnvio = pedido.transportadora || pedido.volume || pedido.cep || pedido.cidade || pedido.bairro || pedido.freteConta || pedido.destinatario;
            chkEnvio.checked = !!hasEnvio;
            const selC = document.getElementById('garantia-frete-conta');
              if (selC) selC.value = (pedido.freteConta !== undefined && pedido.freteConta !== null) ? String(pedido.freteConta) : '';
            if (hasEnvio) {
                if (selC) selC.classList.remove('hidden');
                if (selC && selC.value) { 
                    if (contEnvio) contEnvio.classList.remove('hidden'); 
                } else { 
                    if (contEnvio) contEnvio.classList.add('hidden'); 
                }
            } else {
                if (selC) selC.classList.add('hidden');
                if (contEnvio) contEnvio.classList.add('hidden');
            }
            
            const destEl = document.getElementById('garantia-destinatario');
            if (destEl) destEl.value = pedido.destinatario || pedido.cliente || '';
            document.getElementById('garantia-transportadora').value = pedido.transportadora || '';
            _syncTransportadoraSearchUI(pedido.transportadora);
            document.getElementById('garantia-volume').value = pedido.volume || '';
            document.getElementById('garantia-valor-frete').value = formatMoneyBR(pedido.valorFrete) || '';
            const rawPeso = (pedido.pesoTotal !== undefined && pedido.pesoTotal !== null) ? pedido.pesoTotal : '';
            const numPeso = _parsePeso(rawPeso);
            document.getElementById('garantia-peso-total').value = numPeso > 0 ? numPeso.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : (rawPeso ? String(rawPeso) : '');
            document.getElementById('garantia-cep').value = pedido.cep || '';
            document.getElementById('garantia-endereco').value = pedido.endereco || '';
            document.getElementById('garantia-numero-envio').value = pedido.numeroEndereco || '';
            document.getElementById('garantia-complemento').value = pedido.complemento || '';
            document.getElementById('garantia-bairro').value = pedido.bairro || '';
            document.getElementById('garantia-cidade').value = pedido.cidade || '';
            document.getElementById('garantia-estado').value = pedido.estado || '';
            
            document.getElementById('garantia-frete-conta').value = (pedido.freteConta !== undefined && pedido.freteConta !== null) ? String(pedido.freteConta) : '';
            if (pedido.embalagem) {
                const parts = pedido.embalagem.split('/');
                document.getElementById('garantia-tipo-embalagem').value = parts[0] || '';
                if (parts.length > 1) {
                    document.getElementById('garantia-altura').value = parts[1] || '';
                    document.getElementById('garantia-largura').value = parts[2] || '';
                    document.getElementById('garantia-comprimento').value = parts[3] || '';
                } else {
                    document.getElementById('garantia-altura').value = '';
                    document.getElementById('garantia-largura').value = '';
                    document.getElementById('garantia-comprimento').value = '';
                }
            } else {
                document.getElementById('garantia-tipo-embalagem').value = '';
                document.getElementById('garantia-altura').value = '';
                document.getElementById('garantia-largura').value = '';
                document.getElementById('garantia-comprimento').value = '';
            }
        }

        // Change Title
        const titleEl = document.querySelector('#garantia-form-header h1');
        if (titleEl) {
            // Garante que o H1 consiga jogar elementos pra direita
            titleEl.className = "text-xl font-bold text-gray-800 m-0 flex-1 flex items-center w-full";
            // Força o pai a ocupar o espaço
            titleEl.parentElement.classList.add('w-full');
            
            let satgTitleHTML = '';
            if (satgAssociado && satgAssociado.codigo) {
                satgTitleHTML = `<span class="ml-auto text-blue-600 bg-blue-50 px-3 py-1 rounded-full text-sm border border-blue-200">${satgAssociado.codigo}</span>`;
            }
            titleEl.innerHTML = `<span>Editar Orçamento: <span class="text-gray-500">${idPedido}</span></span>${satgTitleHTML}`;
        }

        const btnSubmit = document.getElementById('btn-submit-garantia');
        if (btnSubmit) btnSubmit.innerHTML = 'Salvar Alterações';

        // Show Situation Dropdown
        const situacaoContainer = document.getElementById('garantia-situacao-container');
        if (situacaoContainer) situacaoContainer.classList.remove('hidden');

        // Populate fields
        let codFall = pedido.codigoCliente || '';
        let cliFall = pedido.cliente || pedido.nomeContato || '';
        let cpfFall = pedido.cpfCnpj || pedido.cpf || '';
        
        // Single Source of Truth: Se tem SAT-G vinculado, PUXA tudo de lá e bloqueia a edição no Orçamento
        if (typeof satgAssociado !== 'undefined' && satgAssociado) {
            codFall = satgAssociado.codigoCliente || codFall;
            cliFall = satgAssociado.cliente || cliFall;
            cpfFall = satgAssociado.cpf || cpfFall;
            
            if (_inputCodCliente) { _inputCodCliente.readOnly = true; _inputCodCliente.classList.add('bg-gray-100', 'cursor-not-allowed', 'opacity-70'); _inputCodCliente.title = "Edite os dados do cliente no SAT-G vinculado"; }
            if (_inputCliente) { _inputCliente.readOnly = true; _inputCliente.classList.add('bg-gray-100', 'cursor-not-allowed', 'opacity-70'); _inputCliente.title = "Edite os dados do cliente no SAT-G vinculado"; }
            if (_inputCpfCnpj) { _inputCpfCnpj.readOnly = true; _inputCpfCnpj.classList.add('bg-gray-100', 'cursor-not-allowed', 'opacity-70'); _inputCpfCnpj.title = "Edite os dados do cliente no SAT-G vinculado"; }
        } else {
            // Se for orçamento avulso (sem SAT-G), libera para edição normal
            if (_inputCodCliente) { _inputCodCliente.readOnly = false; _inputCodCliente.classList.remove('bg-gray-100', 'cursor-not-allowed', 'opacity-70'); _inputCodCliente.title = ""; }
            if (_inputCliente) { _inputCliente.readOnly = false; _inputCliente.classList.remove('bg-gray-100', 'cursor-not-allowed', 'opacity-70'); _inputCliente.title = ""; }
            if (_inputCpfCnpj) { _inputCpfCnpj.readOnly = false; _inputCpfCnpj.classList.remove('bg-gray-100', 'cursor-not-allowed', 'opacity-70'); _inputCpfCnpj.title = ""; }
        }

        if (_inputCodCliente) _inputCodCliente.value = codFall;
        _inputCliente.value = cliFall;
        _inputCpfCnpj.value = cpfFall;
        _inputNumero.value = pedido.numero || '';
        _inputIdNota.value = pedido.idNotaFiscal || pedido.idNota || '';
        const eqValue = pedido.equipamento || pedido.produto || '';
        const eqSelect = document.getElementById('garantia-equipamento');
        if (eqValue && !Array.from(eqSelect.options).some(opt => opt.value === eqValue)) {
            const newOpt = document.createElement('option');
            newOpt.value = eqValue;
            newOpt.text = eqValue;
            eqSelect.add(newOpt);
        }
        eqSelect.value = eqValue;
        _inputObservacao.value = pedido.observacao || '';
        _inputAvaliacao.value = pedido.avaliacao || pedido.analise || '';

        const situacaoDropdown = document.getElementById('garantia-situacao');
        if (situacaoDropdown && pedido.situacao) {
            const rawSit = String(pedido.situacao || '').trim();
            const normSit = _normalizeStr(rawSit);
            let matched = false;

            for (let opt of situacaoDropdown.options) {
                const optValNorm = _normalizeStr(opt.value);
                const optTextNorm = _normalizeStr(opt.text);

                // Trata equivalências: pendente / em aberto / em analise
                const isEquivPendente = (normSit.includes('pendente') || normSit.includes('aberto') || normSit.includes('analise')) && 
                                        (optValNorm.includes('analise') || optValNorm.includes('pendente'));

                if (optValNorm === normSit || optTextNorm === normSit || isEquivPendente) {
                    situacaoDropdown.value = opt.value;
                    matched = true;
                    break;
                }
            }

            if (!matched) {
                for (let opt of situacaoDropdown.options) {
                    const optValNorm = _normalizeStr(opt.value);
                    if (optValNorm.includes(normSit) || normSit.includes(optValNorm)) {
                        situacaoDropdown.value = opt.value;
                        matched = true;
                        break;
                    }
                }
            }

            if (!matched && rawSit) {
                const customOpt = document.createElement('option');
                customOpt.value = rawSit;
                customOpt.text = rawSit;
                situacaoDropdown.add(customOpt);
                situacaoDropdown.value = rawSit;
            }
        }

        // Populate items
        _currentOrderItems = _parseItemsString(pedido.itens);
        
        // NOVO: Preencher as descrições e observações customizadas e responsáveis da produção
        const garItems = (typeof window.GerenciarPedidosApp !== 'undefined' && window.GerenciarPedidosApp.getAllGarantiaProducaoItems)
            ? window.GerenciarPedidosApp.getAllGarantiaProducaoItems()
            : [];

        if (_currentOrderItems.length > 0) {
            const cleanPedidoRef = String(pedido.idPedido || pedido.numero || pedido.id || '').trim().replace(/^GAR-/, '');

            _currentOrderItems.forEach((item, idx) => {
                const itemRef = String(item.cod || item.id || '').trim();
                if (_itensDetalhadoGarantiaData.length > 0) {
                    const detalhe = _itensDetalhadoGarantiaData.find(d => {
                        const dPed = String(d.idPedido || '').trim().replace(/^GAR-/, '');
                        const dProd = String(d.idProduto || '').trim();
                        return (dPed === cleanRef || (cleanPedidoRef && dPed === cleanPedidoRef)) && dProd === itemRef;
                    });
                    if (detalhe) {
                        item.descricaoPersonalizada = detalhe.descricao;
                        item.observacaoItem = detalhe.observacoes;
                    }
                }
                const gi = garItems.find(g => {
                    const gPed = String(g.pedidoId || '').trim().replace(/^GAR-/, '');
                    const gSku = String(g.sku || g.codigo || '').trim();
                    return (gPed === cleanRef || (cleanPedidoRef && gPed === cleanPedidoRef)) && 
                           (String(g.itemIndex) === String(idx) || gSku === itemRef);
                });
                if (gi) {
                    if (!item.descricaoPersonalizada) {
                        item.descricaoPersonalizada = gi.descricaocomplementar || gi.descricaoPersonalizada || '';
                    }
                    if (!item.observacaoItem) {
                        item.observacaoItem = gi.observacoes || gi.observacao || '';
                    }
                    if (gi.responsavel) {
                        item.responsavel = String(gi.responsavel).trim().toUpperCase();
                    }
                    if (gi.status) {
                        let giSt = String(gi.status).toUpperCase().trim();
                        if (giSt === 'PRODUCAO' || giSt === 'EM PRODUCAO' || giSt === 'EM PRODUÇÃO') giSt = 'EM PRODUÇÃO';
                        else giSt = 'OK';
                        item.status = giSt;
                    }
                }
                if (!item.status || item.status !== 'EM PRODUÇÃO') {
                    item.status = 'OK';
                }
            });
        }
        
        _renderOrderItems();

        // Switch View
        // if (_modalPedidoGarantiaDetalhes) _modalPedidoGarantiaDetalhes.classList.add('hidden'); // NÃO fechar detalhes se quiser que fique por trás!
        if (_formContainer) _formContainer.classList.remove('hidden');
        if (_formHeader) _formHeader.classList.remove('hidden');
        document.getElementById('modal-garantia-form').classList.remove('hidden');
        
        setTimeout(() => { _formHasChanges = false; }, 50);
    }


    /**
     * Renderiza a tabela de NF-es de garantia
     */
    function render() {
        if (!_tableContent) return;

        // Pega todos os dados da NF-e globais
        const allNFe = window._allNFeData || [];

        // Filtra apenas NF-es que tenham a natureza "Remessa em Garantia"
        _garantiaData = allNFe.filter(nfe => {
            const nat = String(nfe.natureza_de_operacao || "").toLowerCase().trim();
            return nat === 'remessa em garantia';
        });

        // Ordena por data de emissão (mais recentes primeiro)
        _garantiaData.sort((a, b) => {
            const dateA = _parseDate(a.data_de_emissao);
            const dateB = _parseDate(b.data_de_emissao);
            return dateB - dateA;
        });

        _filteredData = [..._garantiaData];
        
        // Limpa o input ao entrar
        if (_searchInput && !_searchInput.value) {
            if(_clearSearchBtn) _clearSearchBtn.classList.add('hidden');
        }

        _renderTable();
    }

    /**
     * Lida com a digitação no campo de busca da tabela
     */
    function _handleSearch() {
        const query = (_searchInput.value || "").toLowerCase().trim();
        
        if (query) {
            _clearSearchBtn.classList.remove('hidden');
        } else {
            _clearSearchBtn.classList.add('hidden');
        }

        _filteredData = _garantiaData.filter(nfe => {
            const nome = String(nfe.nome_do_cliente || "").toLowerCase();
            const num = String(nfe.numero_da_nota || "").toLowerCase();
            const chave = String(nfe.chave_de_acesso || "").toLowerCase();
            const cnpjCpf = String(nfe.cnpjcpf_cliente || "").toLowerCase();
            
            return nome.includes(query) || 
                   num.includes(query) || 
                   chave.includes(query) || 
                   cnpjCpf.includes(query);
        });

        _renderTable();
    }

    /**
     * Renderiza o corpo da tabela
     */
    function _renderTable() {
        if (!_tableContent) return;
        
        _tableContent.innerHTML = '';

        if (_filteredData.length === 0) {
            _tableContent.parentElement.classList.add('hidden');
            if (_noDataMessage) _noDataMessage.classList.remove('hidden');
            return;
        }

        _tableContent.parentElement.classList.remove('hidden');
        if (_noDataMessage) _noDataMessage.classList.add('hidden');

        _filteredData.forEach(nfe => {
            const tr = document.createElement('tr');
            tr.className = "hover:bg-green-50/50 transition-colors cursor-default border-b border-gray-50 last:border-0";
            
            // Formatadores
            const dataEmissao = nfe.data_de_emissao ? nfe.data_de_emissao.split(' ')[0] : '-';
            const numNota = nfe.numero_da_nota || '-';
            const nome = nfe.nome_do_cliente || 'Cliente Não Informado';
            const valor = parseFloat(String(nfe.valor_da_nota || '0').replace(',', '.'));
            const valorFormatado = isNaN(valor) ? '-' : valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
            
            // Status Badge
            const situacao = nfe.situacao || 'Emitida';
            let badgeClass = "bg-gray-100 text-gray-800 border-gray-200";
            if (situacao.toLowerCase().includes('emitida') || situacao.toLowerCase().includes('autorizada')) badgeClass = "bg-green-100 text-green-800 border-green-200";
            else if (situacao.toLowerCase().includes('cancelada')) badgeClass = "bg-red-100 text-red-800 border-red-200";
            else if (situacao.toLowerCase().includes('pendente') || situacao.toLowerCase().includes('analise')) badgeClass = "bg-yellow-100 text-yellow-800 border-yellow-200";

            tr.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-600 font-medium">
                    ${dataEmissao}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-bold">
                    #${numNota}
                </td>
                <td class="px-6 py-4 whitespace-nowrap">
                    <div class="text-sm text-gray-900 font-bold max-w-[250px] truncate" title="${nome}">${nome}</div>
                    <div class="text-xs text-gray-500">${nfe.cnpjcpf_cliente || ''}</div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-bold">
                    ${valorFormatado}
                </td>
                <td class="px-6 py-4 whitespace-nowrap">
                    <span class="px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full border ${badgeClass}">
                        ${situacao}
                    </span>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    ${nfe.link_danfe ? `
                    <a href="${nfe.link_danfe}" target="_blank" 
                       class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors border border-blue-200 shadow-sm"
                       title="Visualizar DANFE">
                       <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                       DANFE
                    </a>
                    ` : `<span class="text-gray-400 text-xs italic">S/ Link</span>`}
                </td>
            `;

            _tableContent.appendChild(tr);
        });
    }

    /**
     * Converte data em string "DD/MM/YYYY" ou "YYYY-MM-DD" para objeto Date para ordenação
     */
    function _parseDate(dateString) {
        if (!dateString) return new Date(0);
        
        let d = String(dateString).trim();
        if (d.includes('/')) {
            const parts = d.split(' ')[0].split('/');
            if (parts.length === 3) {
                return new Date(parts[2], parts[1] - 1, parts[0]);
            }
        }
        const dt = new Date(d);
        return isNaN(dt.getTime()) ? new Date(0) : dt;
    }

    /**
     * Retorna o nome do usuário logado para auditoria
     */
    function _getLoggedUserName() {
        try {
            const userInfo = JSON.parse(localStorage.getItem('userInfo') || '{}');
            return userInfo.nome || userInfo.name || userInfo.login || userInfo.email || 'Usuário';
        } catch (e) {
            return 'Usuário';
        }
    }

    /**
     * Parseia o histórico de alterações de status armazenado na coluna AJ (finalizado).
     * Suporta tanto formato JSON (novo) quanto legado "(dd/mm/aaaa|finalizado)".
     */
    function _parseSatgStatusHistory(raw) {
        if (!raw) return [];
        if (Array.isArray(raw)) return [...raw];
        if (typeof raw === 'string') {
            const trimmed = raw.trim();
            if (trimmed.startsWith('[')) {
                try {
                    const parsed = JSON.parse(trimmed);
                    if (Array.isArray(parsed)) return parsed;
                } catch (e) {
                    console.warn('Erro ao parsear historicoStatusSatg:', e);
                }
            } else if (trimmed.includes('finalizado')) {
                let dataStr = '';
                const match = trimmed.match(/\(([^|)]+)/);
                if (match) dataStr = match[1];
                return [{
                    data: dataStr || '',
                    usuario: 'Sistema',
                    campo: 'Finalizado',
                    de: '',
                    para: 'FINALIZADO',
                    texto: 'Solicitação finalizada'
                }];
            }
        }
        return [];
    }

    /**
     * Anexa uma nova alteração de status ao histórico da coluna AJ
     */
    function _appendSatgStatusChange(req, { campo, de = '', para = '', texto = '' }) {
        if (!req) return '';
        const history = _parseSatgStatusHistory(req.finalizado);
        const d = new Date();
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        const ano = d.getFullYear();
        const hora = String(d.getHours()).padStart(2, '0');
        const min = String(d.getMinutes()).padStart(2, '0');
        const dataStr = `${dia}/${mes}/${ano} ${hora}:${min}`;
        const usuario = _getLoggedUserName();

        let desc = texto;
        if (!desc) {
            if (de && para) {
                desc = `${campo}: de "${de}" para "${para}"`;
            } else if (para) {
                desc = `${campo}: "${para}"`;
            } else {
                desc = `${campo} atualizado`;
            }
        }

        history.push({
            data: dataStr,
            usuario,
            campo,
            de,
            para,
            texto: desc
        });

        const json = JSON.stringify(history);
        req.finalizado = json;
        return json;
    }

    /**
     * Verifica se uma solicitação Sat-G está marcada como finalizada.
     * Suporta formato JSON com histórico na coluna AJ, objeto ou string legada.
     */
    function _isSatgFinalizado(item) {
        if (!item) return false;
        const val = (typeof item === 'object' && item !== null && 'finalizado' in item) ? item.finalizado : item;
        if (!val) return false;
        if (typeof val === 'boolean') return val;
        const str = String(val).trim();
        if (str.startsWith('[')) {
            try {
                const list = JSON.parse(str);
                if (Array.isArray(list) && list.length > 0) {
                    for (let i = list.length - 1; i >= 0; i--) {
                        const entry = list[i];
                        if (entry && (entry.campo === 'Finalizado' || entry.tipo === 'finalizado')) {
                            return entry.para === 'FINALIZADO' || entry.status === 'FINALIZADO';
                        }
                    }
                }
            } catch (e) {}
            return false;
        }
        const lower = str.toLowerCase();
        return lower.includes('finalizado') || lower.includes('sim') || lower === 'true' || lower.startsWith('(');
    }

    /**
     * =========================================
     * Preferências de Filtro Sat-G (localStorage)
     * =========================================
     */
    const STORAGE_KEY_SATG_FILTERS = 'mks_satg_filters_prefs';

    function _saveSatgFilterPreferences() {
        try {
            let activeRadio = 'desc';
            if (_satgSortRadios) {
                _satgSortRadios.forEach(r => {
                    if (r.checked) activeRadio = r.value;
                });
            }
            const prefs = {
                status: _satgStatusSelect ? _satgStatusSelect.value : 'all',
                orcamento: _satgOrcamentoSelect ? _satgOrcamentoSelect.value : 'all',
                retorno: _satgRetornoSelect ? _satgRetornoSelect.value : 'all',
                responsavel: _satgResponsavelSelect ? _satgResponsavelSelect.value : 'all',
                sort: _satgSortDirection,
                sortColumn: _satgSortColumn,
                activeRadio: activeRadio
            };
            localStorage.setItem(STORAGE_KEY_SATG_FILTERS, JSON.stringify(prefs));
        } catch (e) {
            console.warn('Erro ao salvar preferências de filtro SAT-G:', e);
        }
    }

    function _loadSatgFilterPreferences() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_SATG_FILTERS);
            if (!raw) return null;
            return JSON.parse(raw);
        } catch (e) {
            return null;
        }
    }

    function _clearSatgFilterPreferences() {
        try {
            localStorage.removeItem(STORAGE_KEY_SATG_FILTERS);
            _satgSortColumn = 'data';
            _satgSortDirection = 'desc';
            if (_satgSortRadios) {
                _satgSortRadios.forEach(r => {
                    r.checked = (r.value === 'desc');
                });
            }
        } catch (e) {}
    }

    function _applySavedSatgFilterPreferences() {
        const prefs = _loadSatgFilterPreferences();
        if (!prefs) return;

        if (_satgStatusSelect && prefs.status) {
            _satgStatusSelect.value = prefs.status;
        }
        if (_satgOrcamentoSelect && prefs.orcamento) {
            _satgOrcamentoSelect.value = prefs.orcamento;
        }
        if (_satgRetornoSelect && prefs.retorno) {
            _satgRetornoSelect.value = prefs.retorno;
        }
        if (_satgResponsavelSelect && prefs.responsavel) {
            _satgResponsavelSelect.value = prefs.responsavel;
        }
        if (prefs.sortColumn) {
            _satgSortColumn = prefs.sortColumn;
        }
        if (prefs.sort) {
            _satgSortDirection = prefs.sort;
        }
        if (_satgSortRadios) {
            const targetRadio = prefs.activeRadio || (prefs.sort === 'asc' ? 'asc' : 'desc');
            _satgSortRadios.forEach(r => {
                r.checked = (r.value === targetRadio);
            });
        }
    }

    function _updateSatgSortIcons() {
        const headers = document.querySelectorAll('#satg-table th[data-sort]');
        headers.forEach(th => {
            const icon = th.querySelector('.satg-sort-icon');
            if (!icon) return;
            if (th.dataset.sort === _satgSortColumn) {
                icon.textContent = _satgSortDirection === 'asc' ? '▲' : '▼';
                th.classList.add('text-blue-700');
                th.classList.remove('text-gray-500');
            } else {
                icon.textContent = '';
                th.classList.remove('text-blue-700');
                th.classList.add('text-gray-500');
            }
        });
    }

    function _getUsuarioNome(idOrCodigoOrNome) {
        if (!idOrCodigoOrNome) return '';
        const val = String(idOrCodigoOrNome).trim();
        if (_usuariosMap[val.toLowerCase()]) {
            return _usuariosMap[val.toLowerCase()].nome;
        }
        const found = _listaResponsaveis.find(u =>
            String(u.codigo).toLowerCase() === val.toLowerCase() ||
            String(u.id).toLowerCase() === val.toLowerCase() ||
            String(u.nome).toLowerCase() === val.toLowerCase()
        );
        if (found) return found.nome;
        return val;
    }

    function _getUsuarioId(idOrCodigoOrNome) {
        if (!idOrCodigoOrNome) return '';
        const val = String(idOrCodigoOrNome).trim();
        if (_usuariosMap[val.toLowerCase()]) {
            return _usuariosMap[val.toLowerCase()].codigo || _usuariosMap[val.toLowerCase()].id;
        }
        const found = _listaResponsaveis.find(u =>
            String(u.codigo).toLowerCase() === val.toLowerCase() ||
            String(u.id).toLowerCase() === val.toLowerCase() ||
            String(u.nome).toLowerCase() === val.toLowerCase()
        );
        if (found) return found.codigo || found.id;
        return val;
    }

    async function _fetchResponsaveisList() {
        const usersMap = {};

        function registerUser(codigo, nome) {
            const codStr = String(codigo || '').trim();
            const nomStr = String(nome || '').trim();
            if (!codStr && !nomStr) return;
            const userObj = {
                codigo: codStr || nomStr,
                id: codStr || nomStr,
                nome: nomStr || codStr
            };
            if (codStr) usersMap[codStr.toLowerCase()] = userObj;
            if (nomStr) usersMap[nomStr.toLowerCase()] = userObj;
        }

        // 1. Backend API (usuários cadastrados na planilha do sistema)
        try {
            if (API_URLS && API_URLS.GARANTIA_RESPONSAVEIS) {
                const res = await fetch(API_URLS.GARANTIA_RESPONSAVEIS);
                if (res.ok) {
                    const data = await res.json();
                    const list = Array.isArray(data) ? data : (data.responsaveis || []);
                    list.forEach(u => {
                        if (typeof u === 'string') {
                            registerUser(u, u);
                        } else if (u && typeof u === 'object') {
                            registerUser(u.codigo || u.id || u.nome, u.nome || u.codigo || u.id);
                        }
                    });
                }
            }
        } catch (e) {
            console.warn('Aviso ao carregar lista de responsáveis do backend:', e);
        }

        // 2. Usuários em cache do sistema (allUsersList)
        try {
            const cachedUsers = JSON.parse(localStorage.getItem('allUsersList') || '[]');
            if (Array.isArray(cachedUsers)) {
                cachedUsers.forEach(u => {
                    if (u && typeof u === 'object') {
                        registerUser(u.codigo || u.id, u.nome || u.name);
                    } else if (typeof u === 'string') {
                        registerUser(u, u);
                    }
                });
            }
        } catch(e) {}

        // 3. Usuário logado atualmente (userInfo)
        try {
            const userInfo = JSON.parse(localStorage.getItem('userInfo') || '{}');
            if (userInfo.codigo || userInfo.nome) {
                registerUser(userInfo.codigo || userInfo.id, userInfo.nome);
            }
        } catch(e) {}

        // 4. Qualquer responsável já presente nos dados de SAT-G carregados (para histórico/legado)
        if (Array.isArray(_satgData)) {
            _satgData.forEach(d => {
                if (d.responsavel && typeof d.responsavel === 'string' && d.responsavel.trim()) {
                    const val = d.responsavel.trim();
                    if (!usersMap[val.toLowerCase()]) {
                        registerUser(val, val);
                    }
                }
            });
        }

        _usuariosMap = usersMap;

        // Constrói lista única ordenada pelo nome
        const uniqueUsers = [];
        const seenCodigos = new Set();
        Object.values(usersMap).forEach(u => {
            const k = u.codigo.toLowerCase();
            if (!seenCodigos.has(k)) {
                seenCodigos.add(k);
                uniqueUsers.push(u);
            }
        });
        uniqueUsers.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
        _listaResponsaveis = uniqueUsers;

        _populateResponsaveisFilter();
    }

    function _getResponsaveisDaColuna() {
        // Somente quem está cadastrado na coluna Responsável dos dados carregados da planilha
        const codigosNaColuna = new Set();
        if (Array.isArray(_satgData)) {
            _satgData.forEach(d => {
                const r = (d.responsavel || '').trim();
                if (r) codigosNaColuna.add(r);
            });
        }

        const itens = [];
        const seenIds = new Set();
        codigosNaColuna.forEach(val => {
            const id = _getUsuarioId(val);
            const nome = _getUsuarioNome(val);
            const k = id.toLowerCase();
            if (!seenIds.has(k)) {
                seenIds.add(k);
                itens.push({ id, codigo: id, nome });
            }
        });

        itens.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
        return itens;
    }

    function _populateResponsaveisFilter() {
        if (!_satgResponsavelSelect) return;
        const currentVal = _satgResponsavelSelect.value;

        _satgResponsavelSelect.innerHTML = '<option value="all">Todos</option>';

        const itensFiltro = _getResponsaveisDaColuna();

        itensFiltro.forEach(item => {
            const opt = document.createElement('option');
            opt.value = item.id;
            opt.textContent = item.nome;
            _satgResponsavelSelect.appendChild(opt);
        });

        const prefs = _loadSatgFilterPreferences();
        const targetVal = (currentVal && currentVal !== 'all') 
            ? currentVal 
            : (prefs && prefs.responsavel ? prefs.responsavel : 'all');

        if (targetVal && Array.from(_satgResponsavelSelect.options).some(o => o.value.toLowerCase() === targetVal.toLowerCase())) {
            _satgResponsavelSelect.value = targetVal;
        } else {
            _satgResponsavelSelect.value = 'all';
        }
    }

    async function _fetchSatGData(isSilent = false, forceRefresh = false) {
        if (!isSilent && !_satgTableContent) return;
        if (_satgFetchPromise) {
            if (!forceRefresh) return _satgFetchPromise;
            try { await _satgFetchPromise; } catch (_) {}
        }

        if (!isSilent && _satgTableContent) {
            _satgTableContent.innerHTML = '<tr><td colspan="8" class="text-center py-8"><div class="flex flex-col items-center"><svg class="animate-spin h-8 w-8 text-purple-500 mb-2" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg><span class="text-sm text-gray-500">Buscando solicitações...</span></div></td></tr>';
        }

        _satgFetchPromise = (async () => {
            try {
                const [response, moResponse, retornoResponse] = await Promise.all([
                    fetch(API_URLS.GARANTIA_SATG),
                    fetch(API_URLS.GARANTIA_SERVICOS_MO).catch(() => ({ ok: false })),
                    fetch(API_URLS.GARANTIA_RETORNO_ITEM).catch(() => ({ ok: false }))
                ]);
                if (!response.ok) throw new Error('Falha ao carregar SatG');

                let data = await response.json();
                data.reverse(); // Inverte o array recém-criado ANTES de salvar na variável global
                _satgData = data;
                _satgHasAttemptedLoad = true;

                if (moResponse && moResponse.ok) {
                    const moData = await moResponse.json();
                    _servicosMoData = Array.isArray(moData) ? moData : [];
                }
                if (retornoResponse && retornoResponse.ok) {
                    const retData = await retornoResponse.json();
                    _retornoItemData = Array.isArray(retData) ? retData : [];
                }

                // Carregar pedidos e itens detalhados se a lista estiver vazia, em sync silencioso ou quando forceRefresh=true
                if (_pedidosGarantiaData.length === 0 || _itensDetalhadoGarantiaData.length === 0 || isSilent || forceRefresh) {
                    try {
                        const shouldFetchPed = _pedidosGarantiaData.length === 0 || isSilent || forceRefresh;
                        const shouldFetchDet = _itensDetalhadoGarantiaData.length === 0 || isSilent || forceRefresh;
                        const [pedRes, detRes] = await Promise.all([
                            shouldFetchPed ? fetch(API_URLS.GARANTIA_PEDIDO) : Promise.resolve(null),
                            shouldFetchDet ? fetch(API_URLS.GARANTIA_ITENS_DETALHE).catch(() => ({ ok: false })) : Promise.resolve(null)
                        ]);
                        if (pedRes && pedRes.ok) {
                            const pedData = await pedRes.json();
                            let pData = Array.isArray(pedData) ? pedData : (pedData.data || []);
                            pData.reverse(); // Evita dupla inversão em requisições paralelas
                            _pedidosGarantiaData = pData;
                        }
                        if (detRes && detRes.ok) {
                            const detData = await detRes.json();
                            _itensDetalhadoGarantiaData = detData.data || [];
                        }
                    } catch (e) {
                        console.warn("Erro ao buscar pedidos ou detalhes silenciosamente:", e);
                    }
                }

                if (_satgBadgeCount) {
                    const aguardandoCount = _satgData.filter(d => !_isSatgFinalizado(d) && String(d.status || '').toUpperCase() === 'EM ANALISE').length;
                    if (aguardandoCount > 0) {
                        _satgBadgeCount.innerText = aguardandoCount;
                        _satgBadgeCount.classList.remove('hidden');
                    } else {
                        _satgBadgeCount.classList.add('hidden');
                    }
                }

                if (_satgFilterBtn) _satgFilterBtn.parentElement.classList.add('hidden');

                await _fetchResponsaveisList();
                if (_satgTableContent) {
                    _applySatgFilters();
                }
            } catch (error) {
                console.error('Erro ao buscar SatG:', error);
                if (_satgTableContent && !isSilent) {
                    _satgTableContent.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-red-500">Erro ao carregar dados.</td></tr>';
                }
            } finally {
                _satgFetchPromise = null;
            }
        })();

        return _satgFetchPromise;
    }

    function _applySatgFilters() {
        _saveSatgFilterPreferences();
        const query = _satgSearchInput ? _satgSearchInput.value.toLowerCase().trim() : '';
        const statusFilter = _satgStatusSelect ? _satgStatusSelect.value.toLowerCase() : 'all';
        const orcamentoFilter = _satgOrcamentoSelect ? _satgOrcamentoSelect.value.toLowerCase() : 'all';
        const retornoFilter = _satgRetornoSelect ? _satgRetornoSelect.value.toLowerCase() : 'all';
        const responsavelFilter = _satgResponsavelSelect ? _satgResponsavelSelect.value : 'all';
        
        let sortOrder = 'desc';
        if (_satgSortRadios) {
            _satgSortRadios.forEach(r => {
                if (r.checked) sortOrder = r.value;
            });
        }

        const normalizeStr = (str) => {
            return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        };

        let filtered = _satgData.filter(d => {
            // 0. Filtro Finalizados vs Ativas (Novas / Urgentes)
            const isFin = _isSatgFinalizado(d);
            if (sortOrder === 'finalizados') {
                if (!isFin) return false;
            } else {
                if (isFin) return false;
            }

            // 1. Filtro Texto (Busca)
            const cleanQuery = normalizeStr(query);
            const textMatch = !cleanQuery || 
                              normalizeStr(String(d.codigo || '')).includes(cleanQuery) ||
                              normalizeStr(String(d.cliente || '')).includes(cleanQuery) ||
                              normalizeStr(String(d.cpf || '')).includes(cleanQuery) ||
                              normalizeStr(String(d.numeroSerie || '')).includes(cleanQuery);
            if (!textMatch) return false;

            // 2. Filtro Situação Garantia
            const currentStatus = String(d.status).toUpperCase();
            let statusMatch = false;
            if (statusFilter === 'all') {
                statusMatch = true;
            } else if (statusFilter === 'em analise') {
                statusMatch = currentStatus.includes('ANALISE') || currentStatus.includes('ANÁLISE') || currentStatus.trim() === '';
            } else if (statusFilter === 'aprovado') {
                statusMatch = currentStatus.includes('APROVADO');
            } else if (statusFilter === 'recusado') {
                statusMatch = currentStatus.includes('RECUSADO') || currentStatus.includes('ARQUIVADO');
            } else if (statusFilter === 'nao qualidade' || statusFilter === 'não qualidade') {
                statusMatch = currentStatus.includes('QUALIDADE');
            }
            if (!statusMatch) return false;

            // 3. Filtro Situação Orçamento
            let visualOrcamentoStatus = 'EM ANALISE';
            if (currentStatus.includes('RECUSADO')) {
                visualOrcamentoStatus = 'CANCELADO';
            } else if (d.idPedido) {
                const pVinculado = typeof _pedidosGarantiaData !== 'undefined' ? _findPedidoVinculado(d.idPedido) : null;
                if (pVinculado && pVinculado.situacao) {
                    visualOrcamentoStatus = pVinculado.situacao.toUpperCase();
                    if (visualOrcamentoStatus === 'PENDENTE') visualOrcamentoStatus = 'EM ANALISE';
                }
            }

            let orcMatch = false;
            if (orcamentoFilter === 'all') {
                orcMatch = true;
            } else {
                const normPStatus = normalizeStr(visualOrcamentoStatus);
                const normFilter = normalizeStr(orcamentoFilter);
                if (normPStatus.includes(normFilter)) orcMatch = true;
            }
            if (!orcMatch) return false;

            // 4. Filtro Situação Retorno
            let visualRetornoStatus = (d.retornoItem || 'EM ANALISE').toUpperCase();
            if (visualRetornoStatus === 'FINALIZADO') {
                visualRetornoStatus = 'RETORNADO';
            }
            if (currentStatus.includes('RECUSADO')) {
                visualRetornoStatus = 'CANCELADO';
            }
            let retMatch = false;
            if (retornoFilter === 'all') {
                retMatch = true;
            } else {
                const normRStatus = normalizeStr(visualRetornoStatus);
                const normRFilter = normalizeStr(retornoFilter);
                if (normRFilter === 'retornado' || normRFilter === 'finalizado') {
                    retMatch = (normRStatus === 'retornado' || normRStatus === 'finalizado');
                } else if (normRFilter.includes('nao retornado')) {
                    retMatch = normRStatus.includes('nao retornado');
                } else if (normRFilter.includes('nao necessario')) {
                    retMatch = normRStatus.includes('nao necessario');
                } else {
                    retMatch = (normRStatus === normRFilter || normRStatus.includes(normRFilter));
                }
            }
            if (!retMatch) return false;
            // 5. Filtro Responsável
            if (responsavelFilter !== 'all') {
                const currentResp = (d.responsavel || '').trim();
                const currentId = _getUsuarioId(currentResp).toLowerCase();
                const currentNome = _getUsuarioNome(currentResp).toLowerCase();
                const target = responsavelFilter.toLowerCase();
                const match = currentId === target || currentNome === target || currentResp.toLowerCase() === target;
                if (!match) return false;
            }


            return true;
        });

        // Funções auxiliares para valores visuais das colunas para ordenação
        const getVisualOrcamento = (d) => {
            const currentStatus = String(d.status || '').toUpperCase();
            if (currentStatus.includes('RECUSADO')) return 'CANCELADO';
            if (d.idPedido) {
                const pVinculado = typeof _pedidosGarantiaData !== 'undefined' ? _findPedidoVinculado(d.idPedido) : null;
                if (pVinculado && pVinculado.situacao) {
                    let pStatus = pVinculado.situacao.toUpperCase();
                    if (pStatus === 'PENDENTE') pStatus = 'EM ANALISE';
                    return pStatus;
                }
            }
            return 'EM ANALISE';
        };

        const getVisualRetorno = (d) => {
            const currentStatus = String(d.status || '').toUpperCase();
            let visualRetornoStatus = (d.retornoItem || 'EM ANALISE').toUpperCase();
            if (visualRetornoStatus === 'FINALIZADO') visualRetornoStatus = 'RETORNADO';
            if (currentStatus.includes('RECUSADO')) visualRetornoStatus = 'CANCELADO';
            return visualRetornoStatus;
        };

        const getVisualServicoMo = (d) => {
            const idMo = String(d.idServicoMO || '').trim();
            const servicoMoObj = idMo && typeof _servicosMoData !== 'undefined' ? _servicosMoData.find(m => String(m.idServicoMO || '').trim() === idMo) : null;
            const situacaoMoUpper = servicoMoObj ? String(servicoMoObj.situacao || '').toUpperCase() : '';
            const isMoAtivo = servicoMoObj && situacaoMoUpper && situacaoMoUpper !== 'CANCELADO';
            if (!isMoAtivo) return 'NÃO POSSUI';
            if (situacaoMoUpper === 'FINALIZADO') return 'FINALIZADO';
            return 'EM ANDAMENTO';
        };

        // Ordenar os dados por coluna selecionada
        filtered.sort((a, b) => {
            let res = 0;
            if (_satgSortColumn === 'data') {
                const dateA = _parseDate(a.data).getTime();
                const dateB = _parseDate(b.data).getTime();
                res = dateA - dateB;
                if (res === 0) {
                    res = String(a.codigo || '').localeCompare(String(b.codigo || ''), 'pt-BR', { numeric: true });
                }
            } else if (_satgSortColumn === 'cliente') {
                const cliA = String(a.cliente || '').trim().toLowerCase();
                const cliB = String(b.cliente || '').trim().toLowerCase();
                res = cliA.localeCompare(cliB, 'pt-BR');
            } else if (_satgSortColumn === 'garantia') {
                const statA = String(a.status || '').toUpperCase();
                const statB = String(b.status || '').toUpperCase();
                res = statA.localeCompare(statB, 'pt-BR');
            } else if (_satgSortColumn === 'orcamento') {
                res = getVisualOrcamento(a).localeCompare(getVisualOrcamento(b), 'pt-BR');
            } else if (_satgSortColumn === 'retorno') {
                res = getVisualRetorno(a).localeCompare(getVisualRetorno(b), 'pt-BR');
            } else if (_satgSortColumn === 'servico_mo') {
                res = getVisualServicoMo(a).localeCompare(getVisualServicoMo(b), 'pt-BR');
            } else if (_satgSortColumn === 'finalizado') {
                const finA = _isSatgFinalizado(a) ? 1 : 0;
                const finB = _isSatgFinalizado(b) ? 1 : 0;
                res = finA - finB;
            }

            // Desempate por data mais recente caso os valores sejam iguais
            if (res === 0) {
                const dateA = _parseDate(a.data).getTime();
                const dateB = _parseDate(b.data).getTime();
                return dateB - dateA;
            }

            return _satgSortDirection === 'asc' ? res : -res;
        });

        _filteredSatgData = filtered;

        _satgCurrentPage = 1;
        _updateSatgSortIcons();
        _renderSatgTable();
    }

    /**
     * =========================================
     * Lógica Pedidos Garantia
     * =========================================
     */
    async function _fetchPedidosGarantiaData() {
        if (!_pedidosGarantiaTableContent) return;
        
        _pedidosGarantiaTableContent.innerHTML = '<tr><td colspan="4" class="text-center py-8"><div class="flex flex-col items-center"><svg class="animate-spin h-8 w-8 text-blue-500 mb-2" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg><span class="text-sm text-gray-500">Buscando pedidos...</span></div></td></tr>';

        try {
            const [response, detalheResponse] = await Promise.all([
                fetch(API_URLS.GARANTIA_PEDIDO),
                fetch(API_URLS.GARANTIA_ITENS_DETALHE).catch(() => ({ ok: false }))
            ]);
            
            if (!response.ok) throw new Error('Falha ao carregar Pedidos de Garantia');
            
            let data = await response.json();
            
            let pData = Array.isArray(data) ? data : (data.data || []);
            pData.reverse(); 
            _pedidosGarantiaData = pData;
            
            if (detalheResponse && detalheResponse.ok) {
                const detalheData = await detalheResponse.json();
                _itensDetalhadoGarantiaData = detalheData.data || [];
            }
            
            _renderPedidosGarantiaTable();
        } catch (error) {
            console.error('Erro ao buscar Pedidos de Garantia:', error);
            _pedidosGarantiaTableContent.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-red-500">Erro ao carregar dados.</td></tr>';
        }
    }

    function _renderPedidosGarantiaTable() {
        if (!_pedidosGarantiaTableContent) return;
        _pedidosGarantiaTableContent.innerHTML = '';

        const query = (_pedidosGarantiaSearchInput ? _pedidosGarantiaSearchInput.value : '').toLowerCase().trim();

        const filtered = _pedidosGarantiaData.filter(d => {
            if (!query) return true;
            return String(d.idPedido || d.numero || d.id || '').toLowerCase().includes(query) ||
                   String(d.cliente || d.nome || '').toLowerCase().includes(query) ||
                   String(d.cpf || d.cpfCnpj || '').toLowerCase().includes(query);
        });

        if (filtered.length === 0) {
            _pedidosGarantiaTableContent.parentElement.classList.add('hidden');
            if (_noPedidosGarantiaMessage) _noPedidosGarantiaMessage.classList.remove('hidden');
            return;
        }

        _pedidosGarantiaTableContent.parentElement.classList.remove('hidden');
        if (_noPedidosGarantiaMessage) _noPedidosGarantiaMessage.classList.add('hidden');

        filtered.forEach(req => {
            const tr = document.createElement('tr');
            tr.className = "hover:bg-blue-50/50 transition-colors border-b border-gray-50 last:border-0";
            
            const numeroDisplay = req.numero || req.idPedido || req.id || '-';
            const dataDisplay = req.data || req.dataCriacao || '-';
            // Use the equipment text, fallback to others just in case of old data
            const itensDisplay = req.equipamento || req.produto || req.itens || req.produtos || '-';
            const clienteDisplay = req.cliente || req.nomeContato || req.contato || req.empresa || '-';
            
            tr.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-600 font-medium">
                    <div class="font-bold text-gray-800">#${numeroDisplay}</div>
                    <div class="text-xs text-gray-500">${dataDisplay ? dataDisplay.split('T')[0].split(' ')[0] : '-'}</div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap">
                    <div class="text-sm text-gray-900 font-bold max-w-[200px] truncate" title="${clienteDisplay}">${clienteDisplay}</div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap">
                    <div class="text-sm text-gray-600 max-w-[200px] truncate" title="${itensDisplay}">${itensDisplay}</div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-center text-sm font-medium">
                    <button class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors border border-blue-200 shadow-sm" title="Editar">
                        Editar
                    </button>
                </td>
            `;
            
            const btnVer = tr.querySelector('button');
            btnVer.onclick = () => {
                _openEditPedidoForm(req.idPedido || req.numero || req.id);
            };

            _pedidosGarantiaTableContent.appendChild(tr);
        });
    }

    function _renderSatgTable() {
        if (!_satgTableContent) return;
        _satgTableContent.innerHTML = '';

        if (_filteredSatgData.length === 0) {
            _satgTableContent.parentElement.classList.add('hidden');
            if (_satgNoDataMessage) _satgNoDataMessage.classList.remove('hidden');
            const wrapper = document.getElementById('satg-pagination-wrapper');
            if(wrapper) wrapper.classList.add('hidden');
            return;
        }

        _satgTableContent.parentElement.classList.remove('hidden');
        if (_satgNoDataMessage) _satgNoDataMessage.classList.add('hidden');

                const wrapper = document.getElementById('satg-pagination-wrapper');
        if(wrapper) wrapper.classList.remove('hidden');

        const totalItems = _filteredSatgData.length;
        const totalPages = Math.ceil(totalItems / _satgPageSize) || 1;
        if (_satgCurrentPage > totalPages) _satgCurrentPage = totalPages;
        if (_satgCurrentPage < 1) _satgCurrentPage = 1;

        const startIndex = (_satgCurrentPage - 1) * _satgPageSize;
        const endIndex = Math.min(startIndex + _satgPageSize, totalItems);
        const pagedData = _filteredSatgData.slice(startIndex, endIndex);

        const info = document.getElementById('satg-pagination-info');
        if (info) info.innerHTML = `Mostrando <span class="font-bold">${startIndex + 1}</span> a <span class="font-bold">${endIndex}</span> de <span class="font-bold">${totalItems}</span> itens`;

        const pageText = document.getElementById('satg-page-text');
        if (pageText) pageText.innerText = `Página ${_satgCurrentPage} de ${totalPages}`;

        const prevBtn = document.getElementById('satg-prev-btn');
        if (prevBtn) {
            prevBtn.disabled = _satgCurrentPage === 1;
            prevBtn.onclick = () => { _satgCurrentPage--; _renderSatgTable(); };
        }
        
        const nextBtn = document.getElementById('satg-next-btn');
        if (nextBtn) {
            nextBtn.disabled = _satgCurrentPage === totalPages;
            nextBtn.onclick = () => { _satgCurrentPage++; _renderSatgTable(); };
        }

        pagedData.forEach(req => {
            const isFinalizado = _isSatgFinalizado(req);
            const tr = document.createElement('tr');
            tr.className = "hover:bg-purple-50/50 transition-colors border-b border-gray-50 last:border-0" + (isFinalizado ? " bg-green-50/20" : "");
            
            let badgeClass = 'bg-yellow-100 text-yellow-800 border-yellow-200';
            const statusUpper = String(req.status || '').toUpperCase();
            if (statusUpper.includes('APROVADO')) badgeClass = 'bg-green-100 text-green-800 border-green-200';
            else if (statusUpper.includes('RECUSADO')) badgeClass = 'bg-red-100 text-red-800 border-red-200';
            else if (statusUpper.includes('QUALIDADE')) badgeClass = 'bg-orange-100 text-orange-800 border-orange-200';
            
            const isNaoQualidade = statusUpper.includes('QUALIDADE');

            let pedidoStatusBadge = '<span class="px-2.5 py-1 inline-flex text-[11px] font-bold rounded-full border bg-yellow-100 text-yellow-800 border-yellow-200 uppercase" title="Aguardando vínculo">EM ANALISE</span>';
            if (statusUpper.includes('RECUSADO')) {
                pedidoStatusBadge = '<span class="px-2.5 py-1 inline-flex text-[11px] font-bold rounded-full border bg-red-100 text-red-800 border-red-200 uppercase" title="Garantia Recusada">CANCELADO</span>';
            }
            let pedidoVinculado = null;
            let pBadgeClass = '';
            if (req.idPedido || isNaoQualidade) {
                pedidoVinculado = req.idPedido ? _findPedidoVinculado(req.idPedido) : null;
                let pStatus = (pedidoVinculado && pedidoVinculado.situacao) ? pedidoVinculado.situacao.toUpperCase() : (isNaoQualidade ? 'EM ANALISE' : '');
                if (pStatus === 'PENDENTE') pStatus = 'EM ANALISE';

                if (pStatus) {
                    pBadgeClass = 'bg-gray-100 text-gray-800 border-gray-200';
                    if (pStatus.includes('EM ANDAMENTO')) pBadgeClass = 'bg-blue-100 text-blue-800 border-blue-200';
                    else if (pStatus.includes('EM ANALISE')) pBadgeClass = 'bg-yellow-100 text-yellow-800 border-yellow-200';
                    else if (pStatus.includes('AGUARDANDO')) pBadgeClass = 'bg-orange-100 text-orange-800 border-orange-200';
                    else if (pStatus.includes('PRONTO')) pBadgeClass = 'bg-indigo-100 text-indigo-800 border-indigo-200';
                    else if (pStatus.includes('ENVIADO') || pStatus.includes('FINALIZADO')) pBadgeClass = 'bg-green-100 text-green-800 border-green-200';
                    else if (pStatus.includes('CANCELADO')) pBadgeClass = 'bg-red-100 text-red-800 border-red-200';
                    
                    const pStatusList = ['EM ANALISE', 'Em Andamento', 'Aguardando Peça', 'Pronto Para Envio', 'Enviado', 'Finalizado', 'Cancelado'];
                    let dropdownOptions = pStatusList.map(s => {
                        let dotColor = 'bg-gray-400';
                        const su = s.toUpperCase();
                        if (su.includes('EM ANDAMENTO')) dotColor = 'bg-blue-400';
                        else if (su.includes('EM ANALISE')) dotColor = 'bg-yellow-400';
                        else if (su.includes('AGUARDANDO')) dotColor = 'bg-orange-400';
                        else if (su.includes('PRONTO')) dotColor = 'bg-indigo-400';
                        else if (su.includes('ENVIADO') || su.includes('FINALIZADO')) dotColor = 'bg-green-400';
                        else if (su.includes('CANCELADO')) dotColor = 'bg-red-400';
                        return `<button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="${s}"><span class="w-2 h-2 rounded-full ${dotColor} shrink-0"></span>${su}</button>`;
                    }).join('');

                    pedidoStatusBadge = `
                    <div class="relative inline-block text-left" data-dropdown-container>
                        <button type="button" class="pedido-custom-dropdown-btn px-2.5 py-0.5 inline-flex items-center justify-between text-[10px] font-bold rounded-full border ${pBadgeClass} min-w-[115px] transition-all hover:shadow-sm">
                            <span class="flex-1 text-center">${pStatus}</span>
                            <svg class="w-3 h-3 ml-1 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                        </button>
                        <div class="pedido-custom-dropdown-menu absolute left-1/2 -translate-x-1/2 mt-1.5 w-48 bg-white border border-gray-100 rounded-xl shadow-xl z-50 hidden overflow-hidden py-1">
                            ${dropdownOptions}
                        </div>
                    </div>`;
                } else if (req.idPedido) {
                    pedidoStatusBadge = `<span class="px-2 py-0.5 inline-flex text-[10px] font-bold rounded-full border bg-gray-100 text-gray-800 border-gray-200 uppercase min-w-[105px] justify-center" title="Sincronizando...">PROCESSANDO...</span>`;
                }
            }

            let retornoStatus = (req.retornoItem || 'EM ANALISE').toUpperCase();
            if (retornoStatus === 'FINALIZADO') retornoStatus = 'RETORNADO';

            const idRetorno = String(req.idRetornoItem || '').trim();
            const retornoItemObj = idRetorno && typeof _retornoItemData !== 'undefined' ? _retornoItemData.find(r => String(r.idRetornoItem || '').trim() === idRetorno) : null;
            if (retornoItemObj && retornoItemObj.situacao && (!req.retornoItem || req.retornoItem === 'EM ANALISE')) {
                retornoStatus = retornoItemObj.situacao.toUpperCase();
            }

            let retornoBadgeClass = 'bg-gray-100 text-gray-800 border-gray-200';
            if (retornoStatus === 'EM ANALISE') retornoBadgeClass = 'bg-yellow-100 text-yellow-800 border-yellow-200';
            else if (retornoStatus === 'SOLICITADO') retornoBadgeClass = 'bg-blue-100 text-blue-800 border-blue-200';
            else if (retornoStatus === 'RETORNADO') retornoBadgeClass = 'bg-green-100 text-green-800 border-green-200';
            else if (retornoStatus === 'NÃO RETORNADO' || retornoStatus === 'NAO RETORNADO') retornoBadgeClass = 'bg-red-100 text-red-800 border-red-200';
            else if (retornoStatus === 'NÃO NECESSARIO' || retornoStatus === 'NAO NECESSARIO' || retornoStatus === 'NÃO NECESSÁRIO' || retornoStatus === 'NAO NECESSÁRIO') retornoBadgeClass = 'bg-purple-100 text-purple-800 border-purple-200';
            else if (retornoStatus === 'CANCELADO') retornoBadgeClass = 'bg-red-100 text-red-800 border-red-200';

            let retornoDropdownHtml = `
            <div class="relative inline-block text-left" data-dropdown-container>
                <button type="button" class="retorno-custom-dropdown-btn px-2.5 py-0.5 inline-flex items-center justify-between text-[10px] font-bold rounded-full border ${retornoBadgeClass} min-w-[110px] transition-all hover:shadow-sm" title="Clique para alterar situação ou editar retorno">
                    <span class="flex-1 text-center">${retornoStatus}</span>
                    <svg class="w-3 h-3 ml-1 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                </button>
                <div class="retorno-custom-dropdown-menu absolute left-1/2 -translate-x-1/2 mt-1.5 w-48 bg-white border border-gray-100 rounded-xl shadow-xl z-50 hidden overflow-hidden py-1">
                    <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-yellow-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="EM ANALISE"><span class="w-2 h-2 rounded-full bg-yellow-400 shrink-0"></span>EM ANALISE</button>
                    <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-blue-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="SOLICITADO"><span class="w-2 h-2 rounded-full bg-blue-400 shrink-0"></span>SOLICITADO</button>
                    <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-green-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="RETORNADO"><span class="w-2 h-2 rounded-full bg-green-500 shrink-0"></span>RETORNADO</button>
                    <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-red-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="NÃO RETORNADO"><span class="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>NÃO RETORNADO</button>
                    <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-purple-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="NÃO NECESSARIO"><span class="w-2 h-2 rounded-full bg-purple-400 shrink-0"></span>NÃO NECESSARIO</button>
                    <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-red-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="CANCELADO"><span class="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>CANCELADO</button>
                    <div class="border-t border-gray-100 my-1"></div>
                    <button class="w-full text-left px-3.5 py-2 text-xs font-bold text-blue-600 hover:bg-blue-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="EDITAR">
                        <svg class="w-3.5 h-3.5 text-blue-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                        Editar Dados Retorno
                    </button>
                </div>
            </div>`;

            if (statusUpper.includes('RECUSADO')) {
                retornoDropdownHtml = '<span class="px-2 py-0.5 inline-flex text-[10px] font-bold rounded-full border bg-red-100 text-red-800 border-red-200 uppercase min-w-[110px] justify-center" title="Garantia Recusada">CANCELADO</span>';
            }

            const idMo = String(req.idServicoMO || '').trim();
            const servicoMoObj = idMo ? _servicosMoData.find(m => String(m.idServicoMO || '').trim() === idMo) : null;
            const situacaoMoRaw = servicoMoObj ? (servicoMoObj.situacao || 'Em Andamento') : 'Não Possui';
            const situacaoMoUpper = situacaoMoRaw.toUpperCase();
            const isMoCancelado = situacaoMoUpper === 'CANCELADO' || situacaoMoUpper === 'NÃO POSSUI' || situacaoMoUpper === 'NAO POSSUI';
            const isMoAtivo = !!(servicoMoObj && servicoMoObj.idServicoMO && !isMoCancelado);

            let servicoMoDisplay = 'NÃO POSSUI';
            let servicoMoBadgeClass = 'bg-gray-100 text-gray-800 border-gray-200';
            if (isMoAtivo) {
                if (situacaoMoUpper === 'FINALIZADO') {
                    servicoMoDisplay = 'FINALIZADO';
                    servicoMoBadgeClass = 'bg-green-100 text-green-800 border-green-200';
                } else {
                    servicoMoDisplay = 'EM ANDAMENTO';
                    servicoMoBadgeClass = 'bg-blue-100 text-blue-800 border-blue-200';
                }
            }

            let servicoMoDropdownHtml = `
            <div class="relative inline-block text-left" data-dropdown-container>
                <button type="button" class="servico-mo-custom-dropdown-btn px-2.5 py-0.5 inline-flex items-center justify-between text-[10px] font-bold rounded-full border ${servicoMoBadgeClass} min-w-[105px] transition-all hover:shadow-sm" title="${isMoAtivo ? 'Clique para alterar situação ou editar M.O' : 'Não possui M.O'}">
                    <span class="flex-1 text-center">${servicoMoDisplay}</span>
                    <svg class="w-3 h-3 ml-1 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                </button>
                <div class="servico-mo-custom-dropdown-menu absolute left-1/2 -translate-x-1/2 mt-1.5 w-44 bg-white border border-gray-100 rounded-xl shadow-xl z-50 hidden overflow-hidden py-1">
                    <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="Não Possui"><span class="w-2 h-2 rounded-full bg-gray-400 shrink-0"></span>NÃO POSSUI</button>
                    <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-blue-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="Em Andamento"><span class="w-2 h-2 rounded-full bg-blue-400 shrink-0"></span>EM ANDAMENTO</button>
                    <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-green-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="Finalizado"><span class="w-2 h-2 rounded-full bg-green-500 shrink-0"></span>FINALIZADO</button>
                    ${isMoAtivo ? `
                    <div class="border-t border-gray-100 my-1"></div>
                    <button class="w-full text-left px-3.5 py-2 text-xs font-bold text-blue-600 hover:bg-blue-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="EDITAR">
                        <svg class="w-3.5 h-3.5 text-blue-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                        Editar Dados M.O
                    </button>
                    ` : ''}
                </div>
            </div>`;

            const hasSatgObs = Boolean(
                req.observacaoSatg && (
                    (Array.isArray(req.observacaoSatg) && req.observacaoSatg.length > 0) ||
                    (typeof req.observacaoSatg === 'string' && req.observacaoSatg.trim() !== '' && req.observacaoSatg.trim() !== '[]')
                )
            );

            tr.innerHTML = `
                <td class="w-12 px-2.5 py-2.5 whitespace-nowrap text-center text-xs font-medium">
                    <div class="flex items-center justify-center gap-1.5">
                        <input type="checkbox" class="satg-finalizado-checkbox h-4 w-4 rounded border-gray-300 text-green-600 focus:ring-green-500 cursor-pointer" data-row-index="${req.rowIndex}" ${isFinalizado ? 'checked' : ''} title="${isFinalizado ? 'Finalizado (clique para reabrir)' : 'Clique para finalizar esta solicitação'}">
                        <span class="btn-observacao-satg cursor-pointer p-1 rounded-full hover:bg-gray-200 transition-colors inline-flex items-center justify-center" data-row-index="${req.rowIndex}" title="${hasSatgObs ? 'Ver / Adicionar Observação (possui anotações)' : 'Adicionar Observação'}">
                            <svg class="h-4 w-4 ${hasSatgObs ? 'text-red-500' : 'text-gray-400'} hover:scale-110 transition-transform pointer-events-none" viewBox="0 0 20 20" fill="currentColor">
                                <path d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"/>
                            </svg>
                        </span>
                    </div>
                </td>
                <td class="px-2.5 py-2.5 whitespace-nowrap text-xs text-gray-600 font-medium">
                    <div class="font-bold text-gray-800 text-xs">${req.codigo || '-'}</div>
                    <div class="text-[11px] text-gray-500">${req.data ? (req.data.includes(' ') ? req.data.split(':').slice(0, 2).join(':') : req.data) : '-'}</div>
                </td>
                <td class="px-2.5 py-2.5 whitespace-normal max-w-[200px]">
                    <div class="text-xs font-semibold text-gray-900 line-clamp-2" title="${req.cliente}">${req.cliente || '-'}</div>
                </td>
                <td class="px-2.5 py-2.5 whitespace-nowrap text-center">
                    <div class="relative inline-block text-left" data-dropdown-container>
                        <button type="button" class="satg-custom-dropdown-btn px-2.5 py-0.5 inline-flex items-center justify-between text-[10px] font-bold rounded-full border ${badgeClass} min-w-[105px] transition-all hover:shadow-sm" data-current="${statusUpper}">
                            <span class="flex-1 text-center">${statusUpper}</span>
                            <svg class="w-3 h-3 ml-1 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                        </button>
                        <div class="satg-custom-dropdown-menu absolute left-1/2 -translate-x-1/2 mt-1.5 w-44 bg-white border border-gray-100 rounded-xl shadow-xl z-50 hidden overflow-hidden py-1">
                            <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-yellow-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="EM ANALISE"><span class="w-2 h-2 rounded-full bg-yellow-400 shrink-0"></span>EM ANALISE</button>
                            <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-green-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="APROVADO"><span class="w-2 h-2 rounded-full bg-green-500 shrink-0"></span>APROVADO</button>
                            <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-red-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="RECUSADO"><span class="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>RECUSADO</button>
                            <button class="w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-orange-50 transition-colors flex items-center gap-2.5 whitespace-nowrap" data-value="NÃO QUALIDADE"><span class="w-2 h-2 rounded-full bg-orange-500 shrink-0"></span>NÃO QUALIDADE</button>
                        </div>
                    </div>
                </td>
                <td class="px-2.5 py-2.5 whitespace-nowrap text-center">
                    ${pedidoStatusBadge}
                </td>
                <td class="px-2.5 py-2.5 whitespace-nowrap text-center">
                    ${retornoDropdownHtml}
                </td>
                <td class="px-2.5 py-2.5 whitespace-nowrap text-center">
                    ${servicoMoDropdownHtml}
                </td>
                <td class="px-2.5 py-2.5 whitespace-nowrap text-right text-xs font-medium flex justify-end gap-1 items-center">
                    <button class="btn-avaliar-satg inline-flex items-center gap-1 px-2.5 py-1 bg-purple-50 text-purple-700 rounded-lg hover:bg-purple-100 transition-colors border border-purple-200 shadow-sm text-xs font-semibold" title="${statusUpper === 'EM ANALISE' ? 'Avaliar Solicitação' : 'Ver Detalhe Sat-G'}">
                        ${statusUpper === 'EM ANALISE' ? 'Avaliar' : 'Sat-G'}
                    </button>
                    ${req.idPedido ? 
                        `<button class="btn-ver-pedido inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors border border-blue-200 shadow-sm text-xs font-semibold" title="Ver Orçamento Vinculado: ${req.idPedido}" data-id="${req.idPedido}">
                            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path></svg>
                            Orçamento
                        </button>` 
                        : ''
                    }
                    <div class="relative inline-block text-left" data-dropdown-container>
                        <button type="button" class="btn-satg-more-actions inline-flex items-center justify-center w-7 h-7 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-100 border border-transparent hover:border-gray-200 transition-colors" title="Mais opções">
                            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z"></path>
                            </svg>
                        </button>
                        <div class="satg-more-actions-menu hidden absolute right-0 mt-1.5 w-44 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden py-1 text-left">
                            <button type="button" class="btn-clonar-satg w-full text-left px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-purple-50 hover:text-purple-700 transition-colors flex items-center gap-2">
                                <svg class="w-3.5 h-3.5 text-purple-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                                Clonar SAT
                            </button>
                        </div>
                    </div>
                </td>
            `;

            // Event Listeners for Custom Dropdowns
            const garBtn = tr.querySelector('.satg-custom-dropdown-btn');
            const garMenu = tr.querySelector('.satg-custom-dropdown-menu');
            if (garBtn && garMenu) {
                garBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const isOpening = garMenu.classList.contains('hidden');
                    document.querySelectorAll('.satg-custom-dropdown-menu:not(.hidden), .pedido-custom-dropdown-menu:not(.hidden), .retorno-custom-dropdown-menu:not(.hidden), .servico-mo-custom-dropdown-menu:not(.hidden), .satg-more-actions-menu:not(.hidden)').forEach(m => {
                        if (m !== garMenu) m.classList.add('hidden');
                    });
                    if (isOpening) {
                        const tableWrapper = garBtn.closest('.overflow-x-auto') || document.body;
                        const btnRect = garBtn.getBoundingClientRect();
                        const wrapRect = tableWrapper.getBoundingClientRect();
                        const bottomLimit = Math.min(wrapRect.bottom, window.innerHeight);
                        if (bottomLimit - btnRect.bottom < 160 && btnRect.top - wrapRect.top > 160) {
                            garMenu.classList.remove('mt-1.5');
                            garMenu.classList.add('mb-1.5', 'bottom-full');
                        } else {
                            garMenu.classList.remove('mb-1.5', 'bottom-full');
                            garMenu.classList.add('mt-1.5');
                        }
                        garMenu.classList.remove('hidden');
                    } else {
                        garMenu.classList.add('hidden');
                    }
                });
                garMenu.querySelectorAll('button').forEach(btn => {
                    btn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        garMenu.classList.add('hidden');
                        const newStatus = btn.dataset.value;
                        if (newStatus === statusUpper) return;
                        
                        garBtn.classList.add('animate-pulse', 'opacity-50');
                        garBtn.disabled = true;
                        try {
                            const newHistoryJson = _appendSatgStatusChange(req, {
                                campo: 'Garantia',
                                de: statusUpper,
                                para: newStatus,
                                texto: `Garantia alterada para ${newStatus}`
                            });

                            // Se o usuário selecionou NÃO QUALIDADE e ainda não possui orçamento vinculado,
                            // auto-cria o orçamento como 'EM ANALISE' para liberar Orçamento, Retorno e Serviço imediatamente!
                            if (newStatus === 'NÃO QUALIDADE' && !req.idPedido) {
                                const idGerado = 'GAR-' + Math.floor(Date.now() / 1000).toString();
                                await fetch(API_URLS.GARANTIA_PEDIDO, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                        idPedido: idGerado,
                                        numero: idGerado,
                                        situacao: 'EM ANALISE',
                                        cliente: req.cliente || '',
                                        cpfCnpj: req.cpf || '',
                                        observacao: req.problema || 'Não Qualidade',
                                        equipamento: req.equipamento || req.produto || '',
                                        itens: ''
                                    })
                                });
                                await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ rowIndex: req.rowIndex, status: newStatus, idPedido: idGerado, finalizado: newHistoryJson })
                                });
                                req.idPedido = idGerado;
                                await _fetchPedidosGarantiaData();
                            } else {
                                const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ rowIndex: req.rowIndex, status: newStatus, finalizado: newHistoryJson })
                                });
                                if (!res.ok) throw new Error();
                            }
                            _fetchSatGData();
                        } catch (err) {
                            alert("Erro ao atualizar status da Garantia");
                            _fetchSatGData();
                        }
                    });
                });
            }

            const pedBtn = tr.querySelector('.pedido-custom-dropdown-btn');
            const pedMenu = tr.querySelector('.pedido-custom-dropdown-menu');
            if (pedBtn && pedMenu && (req.idPedido || isNaoQualidade)) {
                pedBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    document.querySelectorAll('.satg-custom-dropdown-menu:not(.hidden), .pedido-custom-dropdown-menu:not(.hidden), .retorno-custom-dropdown-menu:not(.hidden), .servico-mo-custom-dropdown-menu:not(.hidden), .satg-more-actions-menu:not(.hidden)').forEach(m => {
                        if (m !== pedMenu) m.classList.add('hidden');
                    });
                    pedMenu.classList.toggle('hidden');
                });
                pedMenu.querySelectorAll('button').forEach(btn => {
                    btn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        pedMenu.classList.add('hidden');
                        const newStatus = btn.dataset.value;
                        const pStatus = pedidoVinculado ? (pedidoVinculado.situacao || '').toUpperCase() : '';
                        if (newStatus.toUpperCase() === pStatus) return;
                        
                        pedBtn.classList.add('animate-pulse', 'opacity-50');
                        pedBtn.disabled = true;
                        try {
                            const newHistoryJson = _appendSatgStatusChange(req, {
                                campo: 'Orçamento',
                                de: pStatus || 'EM ANALISE',
                                para: newStatus,
                                texto: `Orçamento alterado para ${newStatus}`
                            });

                            if (req.idPedido || (pedidoVinculado && pedidoVinculado.idPedido)) {
                                const updateUrl = API_URLS.GARANTIA_PEDIDO_UPDATE || API_URLS.GARANTIA_PEDIDO; 
                                const targetId = (pedidoVinculado && pedidoVinculado.idPedido) ? pedidoVinculado.idPedido : req.idPedido;
                                const res = await fetch(updateUrl, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ idPedido: targetId, situacao: newStatus })
                                });
                                if (!res.ok) throw new Error();
                                await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ rowIndex: req.rowIndex, finalizado: newHistoryJson })
                                });
                            } else {
                                // Cria orçamento vinculado sob demanda se ainda não possuía (NÃO QUALIDADE)
                                const idGerado = 'GAR-' + Math.floor(Date.now() / 1000).toString();
                                await fetch(API_URLS.GARANTIA_PEDIDO, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                        idPedido: idGerado,
                                        numero: idGerado,
                                        situacao: newStatus,
                                        cliente: req.cliente || '',
                                        cpfCnpj: req.cpf || '',
                                        observacao: req.problema || 'Não Qualidade',
                                        equipamento: req.equipamento || req.produto || '',
                                        itens: ''
                                    })
                                });
                                await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ rowIndex: req.rowIndex, idPedido: idGerado, finalizado: newHistoryJson })
                                });
                                req.idPedido = idGerado;
                            }
                            await _fetchPedidosGarantiaData();
                            _fetchSatGData();
                        } catch (err) {
                            alert("Erro ao atualizar status do Orçamento");
                            _fetchSatGData();
                        }
                    });
                });
            }
            
            const retBtn = tr.querySelector('.retorno-custom-dropdown-btn');
            const retMenu = tr.querySelector('.retorno-custom-dropdown-menu');
            if (retBtn && retMenu) {
                retBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    document.querySelectorAll('.satg-custom-dropdown-menu:not(.hidden), .pedido-custom-dropdown-menu:not(.hidden), .retorno-custom-dropdown-menu:not(.hidden), .servico-mo-custom-dropdown-menu:not(.hidden), .satg-more-actions-menu:not(.hidden)').forEach(m => {
                        if (m !== retMenu) m.classList.add('hidden');
                    });
                    retMenu.classList.toggle('hidden');
                });
                retMenu.querySelectorAll('button').forEach(btn => {
                    btn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        retMenu.classList.add('hidden');
                        const chosenVal = btn.dataset.value;
                        
                        if (chosenVal === 'EDITAR') {
                            _openRetornoItemModal(req, retornoItemObj);
                            return;
                        }

                        const newRetorno = chosenVal;
                        if (newRetorno === retornoStatus) return;
                        
                        retBtn.classList.add('animate-pulse', 'opacity-50');
                        retBtn.disabled = true;
                        try {
                            const newHistoryJson = _appendSatgStatusChange(req, {
                                campo: 'Retorno Item',
                                de: retornoStatus,
                                para: newRetorno,
                                texto: `Retorno Item alterado para ${newRetorno}`
                            });

                            if (idRetorno) {
                                await fetch(API_URLS.GARANTIA_RETORNO_ITEM_UPDATE_STATUS, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ idRetornoItem: idRetorno, situacao: newRetorno, satgRowIndex: req.rowIndex })
                                }).catch(() => {});
                            }

                            const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ rowIndex: req.rowIndex, retornoItem: newRetorno, finalizado: newHistoryJson })
                            });
                            if (!res.ok) throw new Error();
                            
                            req.retornoItem = newRetorno; // Atualiza o objeto atual pra não precisar esperar o fetch pra abrir modal
                            
                            _fetchSatGData(); // Atualiza a tabela silenciosamente ao fundo
                            
                            // Se marcou como NÃO RETORNADO, abre o modal de observação
                            if (newRetorno === 'NÃO RETORNADO' || newRetorno === 'NAO RETORNADO') {
                                if (typeof _openSatgObservationModal === 'function') {
                                    _openSatgObservationModal(req);
                                    // Opcional: preencher textarea
                                    const tx = document.getElementById('satg-observation-textarea');
                                    if (tx) {
                                        tx.value = "Motivo do Não Retorno: ";
                                        tx.focus();
                                        // coloca cursor no fim
                                        tx.selectionStart = tx.value.length;
                                    }
                                }
                            }
                        } catch (err) {
                            alert('Erro ao atualizar Retorno de Item');
                            _fetchSatGData();
                        }
                    });
                });
            }

            const servicoMoBtn = tr.querySelector('.servico-mo-custom-dropdown-btn');
            const servicoMoMenu = tr.querySelector('.servico-mo-custom-dropdown-menu');
            if (servicoMoBtn && servicoMoMenu) {
                servicoMoBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    document.querySelectorAll('.satg-custom-dropdown-menu:not(.hidden), .pedido-custom-dropdown-menu:not(.hidden), .retorno-custom-dropdown-menu:not(.hidden), .servico-mo-custom-dropdown-menu:not(.hidden), .satg-more-actions-menu:not(.hidden)').forEach(m => {
                        if (m !== servicoMoMenu) m.classList.add('hidden');
                    });
                    servicoMoMenu.classList.toggle('hidden');
                });
                servicoMoMenu.querySelectorAll('button').forEach(btn => {
                    btn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        servicoMoMenu.classList.add('hidden');
                        const chosenVal = btn.dataset.value;
                        
                        if (chosenVal === 'EDITAR') {
                            _openServicoMoModal(req, servicoMoObj);
                            return;
                        }

                        if (!isMoAtivo) {
                            if (chosenVal === 'Não Possui') return;
                            
                            servicoMoBtn.classList.add('animate-pulse', 'opacity-50');
                            servicoMoBtn.disabled = true;
                            try {
                                const idMoGerado = 'MO-' + Math.floor(Date.now() / 1000).toString();
                                const newHistoryJson = _appendSatgStatusChange(req, {
                                    campo: 'Serviço (M.O)',
                                    de: 'Não Possui',
                                    para: chosenVal,
                                    texto: `Serviço (M.O) criado como ${chosenVal}`
                                });
                                await fetch(API_URLS.GARANTIA_SERVICOS_MO, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                        idServicoMO: idMoGerado,
                                        situacao: chosenVal,
                                        deslocamento: '',
                                        descricao: req.problema || 'Serviço M.O',
                                        valorMO: '',
                                        satgRowIndex: req.rowIndex
                                    })
                                });
                                await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ rowIndex: req.rowIndex, finalizado: newHistoryJson })
                                });
                                req.idServicoMO = idMoGerado;
                                await _fetchSatGData();
                            } catch (err) {
                                alert('Erro ao salvar situação do Serviço (M.O)');
                                _fetchSatGData();
                            }
                        } else {
                            if (chosenVal === 'Não Possui') {
                                const confirmCancel = confirm('Deseja cancelar o Serviço (M.O) vinculado a esta solicitação Sat-G?');
                                if (!confirmCancel) return;
                                
                                servicoMoBtn.classList.add('animate-pulse', 'opacity-50');
                                servicoMoBtn.disabled = true;
                                try {
                                    const newHistoryJson = _appendSatgStatusChange(req, {
                                        campo: 'Serviço (M.O)',
                                        de: situacaoMoUpper || 'Ativo',
                                        para: 'Cancelado',
                                        texto: 'Serviço (M.O) cancelado'
                                    });
                                    await fetch(API_URLS.GARANTIA_SERVICOS_MO_UPDATE_STATUS, {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ idServicoMO: idMo, situacao: 'Cancelado', satgRowIndex: req.rowIndex })
                                    });
                                    await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ rowIndex: req.rowIndex, finalizado: newHistoryJson })
                                    });
                                    if (servicoMoObj) servicoMoObj.situacao = 'Cancelado';
                                    _fetchSatGData();
                                } catch (err) {
                                    alert('Erro ao cancelar Serviço (M.O)');
                                    _fetchSatGData();
                                }
                            } else {
                                if (chosenVal.toUpperCase() === situacaoMoUpper) return;
                                
                                servicoMoBtn.classList.add('animate-pulse', 'opacity-50');
                                servicoMoBtn.disabled = true;
                                try {
                                    const newHistoryJson = _appendSatgStatusChange(req, {
                                        campo: 'Serviço (M.O)',
                                        de: situacaoMoUpper,
                                        para: chosenVal,
                                        texto: `Serviço (M.O) alterado para ${chosenVal}`
                                    });
                                    await fetch(API_URLS.GARANTIA_SERVICOS_MO_UPDATE_STATUS, {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ idServicoMO: idMo, situacao: chosenVal, satgRowIndex: req.rowIndex })
                                    });
                                    await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ rowIndex: req.rowIndex, finalizado: newHistoryJson })
                                    });
                                    if (servicoMoObj) servicoMoObj.situacao = chosenVal;
                                    _fetchSatGData();
                                } catch (err) {
                                    alert('Erro ao atualizar situação do Serviço (M.O)');
                                    _fetchSatGData();
                                }
                            }
                        }
                    });
                });
            }

            const btnObs = tr.querySelector('.btn-observacao-satg');
            if (btnObs) {
                btnObs.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const targetReq = req || _satgData.find(d => String(d.rowIndex) === String(btnObs.dataset.rowIndex));
                    if (targetReq) _openSatgObservationModal(targetReq);
                };
            }

            const btnAvaliar = tr.querySelector('.btn-avaliar-satg');
            if (btnAvaliar) btnAvaliar.onclick = () => _openSatgModal(req);

            const btnVerPedido = tr.querySelector('.btn-ver-pedido');
            if (btnVerPedido) {
                btnVerPedido.onclick = () => _openEditPedidoForm(req.idPedido);
            }

            const moreBtn = tr.querySelector('.btn-satg-more-actions');
            const moreMenu = tr.querySelector('.satg-more-actions-menu');
            if (moreBtn && moreMenu) {
                moreBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const isOpening = moreMenu.classList.contains('hidden');
                    document.querySelectorAll('.satg-custom-dropdown-menu:not(.hidden), .pedido-custom-dropdown-menu:not(.hidden), .retorno-custom-dropdown-menu:not(.hidden), .servico-mo-custom-dropdown-menu:not(.hidden), .satg-more-actions-menu:not(.hidden)').forEach(m => {
                        if (m !== moreMenu) m.classList.add('hidden');
                    });
                    if (isOpening) {
                        const tableWrapper = moreBtn.closest('.overflow-x-auto') || document.body;
                        const btnRect = moreBtn.getBoundingClientRect();
                        const wrapRect = tableWrapper.getBoundingClientRect();
                        const bottomLimit = Math.min(wrapRect.bottom, window.innerHeight);
                        if (bottomLimit - btnRect.bottom < 120 && btnRect.top - wrapRect.top > 120) {
                            moreMenu.classList.remove('mt-1.5');
                            moreMenu.classList.add('mb-1.5', 'bottom-full');
                        } else {
                            moreMenu.classList.remove('mb-1.5', 'bottom-full');
                            moreMenu.classList.add('mt-1.5');
                        }
                        moreMenu.classList.remove('hidden');
                    } else {
                        moreMenu.classList.add('hidden');
                    }
                });
                const cloneBtn = moreMenu.querySelector('.btn-clonar-satg');
                if (cloneBtn) {
                    cloneBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        moreMenu.classList.add('hidden');
                        _openCloneSatgModal(req);
                    });
                }
            }

            const chkFinalizado = tr.querySelector('.satg-finalizado-checkbox');
            if (chkFinalizado) {
                chkFinalizado.addEventListener('change', async (e) => {
                    const isChecking = e.target.checked;
                    
                    if (isChecking) {
                        const confirmFinalizar = confirm(`Deseja finalizar esta solicitação SAT-G (${req.codigo || 'Sem código'})?`);
                        if (!confirmFinalizar) {
                            e.target.checked = false;
                            return;
                        }
                        
                        const now = new Date();
                        const dia = String(now.getDate()).padStart(2, '0');
                        const mes = String(now.getMonth() + 1).padStart(2, '0');
                        const ano = now.getFullYear();
                        const finalizadoStr = `(${dia}/${mes}/${ano}|finalizado)`;
                        
                        chkFinalizado.disabled = true;
                        try {
                            const newHistoryJson = _appendSatgStatusChange(req, {
                                campo: 'Finalizado',
                                de: 'EM ATENDIMENTO',
                                para: 'FINALIZADO',
                                texto: 'Solicitação marcada como FINALIZADA'
                            });
                            const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ rowIndex: req.rowIndex, finalizado: newHistoryJson })
                            });
                            if (!res.ok) throw new Error();
                            req.finalizado = newHistoryJson;
                            _fetchSatGData();
                        } catch (err) {
                            alert('Erro ao finalizar solicitação SAT-G');
                            chkFinalizado.checked = false;
                            chkFinalizado.disabled = false;
                        }
                    } else {
                        const confirmReabrir = confirm(`Deseja desmarcar como finalizado e reabrir esta solicitação SAT-G (${req.codigo || 'Sem código'})?`);
                        if (!confirmReabrir) {
                            e.target.checked = true;
                            return;
                        }
                        
                        chkFinalizado.disabled = true;
                        try {
                            const newHistoryJson = _appendSatgStatusChange(req, {
                                campo: 'Finalizado',
                                de: 'FINALIZADO',
                                para: 'REABERTO',
                                texto: 'Solicitação REABERTA'
                            });
                            const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ rowIndex: req.rowIndex, finalizado: newHistoryJson })
                            });
                            if (!res.ok) throw new Error();
                            req.finalizado = newHistoryJson;
                            _fetchSatGData();
                        } catch (err) {
                            alert('Erro ao reabrir solicitação SAT-G');
                            chkFinalizado.checked = true;
                            chkFinalizado.disabled = false;
                        }
                    }
                });
            }

            _satgTableContent.appendChild(tr);
        });

        // Delegação de eventos garantida na tabela para observação
        if (_satgTableContent && !_satgTableContent.dataset.obsDelegationBound) {
            _satgTableContent.dataset.obsDelegationBound = 'true';
            _satgTableContent.addEventListener('click', (e) => {
                const btn = e.target.closest('.btn-observacao-satg');
                if (btn) {
                    e.preventDefault();
                    e.stopPropagation();
                    const rIdx = btn.dataset.rowIndex;
                    const targetReq = _satgData.find(d => String(d.rowIndex) === String(rIdx));
                    if (targetReq) {
                        _openSatgObservationModal(targetReq);
                    }
                }
            });
        }
    }

    function _openSatgModal(req, isReadOnly = false) {
        if (!req) return;
        try {
            if (!_modalSatg) {
                _cacheDomElements();
            }
            if (!_modalSatg) {
                _modalSatg = document.getElementById('modal-satg-avaliar');
            }
            if (!_modalSatg) {
                console.error('Modal Sat-G não encontrado no DOM!');
                return;
            }

            const btnFecharHeader = _btnFecharModalSatg || document.getElementById('btn-fechar-modal-satg');
            if (btnFecharHeader) btnFecharHeader.onclick = _closeSatgModal;

            if (_modalSatg && !_modalSatg._backdropBound) {
                _modalSatg._backdropBound = true;
                _modalSatg.addEventListener('click', (e) => {
                    if (e.target === _modalSatg) {
                        _closeSatgModal();
                    }
                });
            }

            const isCloneDraft = Boolean(req && req._isCloneDraft);
            if (isCloneDraft) isReadOnly = false;

            _currentSatgRowIndex = isCloneDraft ? null : req.rowIndex;
            _currentActiveSatgReq = req;

            const titleTextEl = document.getElementById('satg-modal-title-text');
            if (titleTextEl) {
                titleTextEl.innerText = isCloneDraft ? 'Clonar Solicitação' : (isReadOnly ? 'Visualizar Solicitação' : 'Avaliar Solicitação');
            }

            const elCodigo = document.getElementById('satg-modal-codigo');
            if (elCodigo) elCodigo.innerText = isCloneDraft ? 'NOVA (gerada ao salvar)' : (req.codigo || '-');

            const cloneBanner = document.getElementById('satg-clone-draft-banner');
            const cloneSourceInfo = document.getElementById('satg-clone-source-info');
            if (cloneBanner) {
                cloneBanner.classList.toggle('hidden', !isCloneDraft);
                if (isCloneDraft && cloneSourceInfo) {
                    const origCod = req._clonedFromCodigo || 'SAT-G';
                    const orcInfo = req._clonedFromIdPedido ? ' • Ao salvar, você poderá optar por clonar também o orçamento vinculado' : '';
                    cloneSourceInfo.innerText = `Copiada de ${origCod} • Data: ${req.data || 'Atual'} • Status inicial: EM ANALISE${orcInfo}`;
                }
            }

        function _openCustomPrompt(title, initialValue, callback, type = null) {
            const modal = document.getElementById('modal-generic-edit');
            const titleEl = document.getElementById('modal-generic-edit-title');
            const labelEl = document.getElementById('modal-generic-edit-label');
            const inputEl = document.getElementById('modal-generic-edit-input');
            const btnCancel = document.getElementById('btn-cancel-generic-edit');
            const btnSave = document.getElementById('btn-save-generic-edit');
            const btnClose = document.getElementById('btn-close-generic-edit');

            if (!modal) return;

            titleEl.innerText = 'Editar Campo';
            labelEl.innerText = title;
            inputEl.value = (type === 'telefone' && initialValue) ? _formatPhoneBR(initialValue) : (initialValue || '');
            
            // Remove listeners antigos
            const newBtnSave = btnSave.cloneNode(true);
            btnSave.parentNode.replaceChild(newBtnSave, btnSave);
            const newBtnCancel = btnCancel.cloneNode(true);
            btnCancel.parentNode.replaceChild(newBtnCancel, btnCancel);
            const newBtnClose = btnClose.cloneNode(true);
            btnClose.parentNode.replaceChild(newBtnClose, btnClose);
            const newInput = inputEl.cloneNode(true);
            inputEl.parentNode.replaceChild(newInput, inputEl);

            const closeModal = () => {
                modal.classList.add('hidden');
                modal.classList.remove('flex');
            };

            newBtnCancel.onclick = closeModal;
            newBtnClose.onclick = closeModal;

            // Função de máscara
            newInput.addEventListener('input', (e) => {
                let v = e.target.value;
                if (type === 'cpf') {
                    let digits = v.replace(/\D/g, "").substring(0, 14);
                    if (digits.length <= 11) {
                        v = digits.replace(/(\d{3})(\d)/, "$1.$2")
                                  .replace(/(\d{3})(\d)/, "$1.$2")
                                  .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
                    } else {
                        v = digits.replace(/^(\d{2})(\d)/, "$1.$2")
                                  .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
                                  .replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3/$4")
                                  .replace(/(\d{4})(\d)/, "$1-$2");
                    }
                    e.target.value = v;
                } else if (type === 'data') {
                    let digits = v.replace(/\D/g, "").substring(0, 8);
                    if (digits.length <= 2) {
                        v = digits;
                    } else if (digits.length <= 4) {
                        v = digits.substring(0, 2) + '/' + digits.substring(2);
                    } else {
                        v = digits.substring(0, 2) + '/' + digits.substring(2, 4) + '/' + digits.substring(4);
                    }
                    e.target.value = v;
                } else if (type === 'telefone') {
                    e.target.value = _formatPhoneBR(v);
                }
            });
            
            // Força a formatação inicial
            newInput.dispatchEvent(new Event('input'));

            newBtnSave.onclick = () => {
                closeModal();
                const valToSave = (type === 'telefone') ? _formatPhoneBR(newInput.value) : newInput.value;
                callback(valToSave);
            };

            newInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') newBtnSave.click();
            });

            modal.classList.remove('hidden');
            modal.classList.add('flex');
            setTimeout(() => newInput.focus(), 100);
        }

        function injectEditPencil(elementId, column, key, currentValue, type = 'text') {
            const el = document.getElementById(elementId);
            if (!el) return;
            
            // Remove o botão se já existir dentro do próprio elemento
            el.querySelectorAll('.btn-edit-satg-field').forEach(b => b.remove());
            if (isReadOnly) return;
            
            // Cria o botão para ficar inline ao lado do texto
            const btn = document.createElement('button');
            btn.className = 'btn-edit-satg-field text-blue-600 hover:bg-gray-200 p-1.5 rounded-full transition-colors ml-2 align-middle inline-flex';
            btn.title = 'Editar Campo';
            btn.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>`;
            
            btn.onclick = async () => {
                let labelText = key;
                const labelEl = el.parentElement.querySelector('p:first-child, span:first-child');
                if (labelEl && labelEl !== el) {
                    labelText = labelEl.innerText.replace(':', '');
                }
                
                _openCustomPrompt(labelText, currentValue || '', async (newValue) => {
                    if (newValue !== null && newValue.trim() !== (currentValue || '').trim()) {
                        if (isCloneDraft) {
                            req[key] = newValue;
                            const obsDraftEl = document.getElementById('satg-modal-observacao');
                            const acaoDraftEl = document.getElementById('satg-modal-acao-pecas');
                            if (obsDraftEl) req.observacao = obsDraftEl.value;
                            if (acaoDraftEl) req.acaoPecas = acaoDraftEl.value;
                            _openSatgModal(req);
                            return;
                        }
                        el.innerText = 'Salvando...';
                        try {
                            const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    rowIndex: req.rowIndex,
                                    updates: [ { column: column, value: newValue } ]
                                })
                            }, type);
                            const data = await res.json();
                            if (data.success || !data.error) {
                                // Update local data temporarily to avoid full reload flicker
                                req[key] = newValue;
                                _openSatgModal(req); // Re-render modal silently
                                _fetchSatGData(true); // reload table silencioso no fundo
                            } else {
                                alert('Erro ao salvar: ' + (data.message || 'Desconhecido'));
                                el.innerText = currentValue || '-';
                            }
                        } catch(e) {
                            console.error(e);
                            alert('Erro ao salvar campo.');
                            el.innerText = currentValue || '-';
                        }
                    }
                }, type);
            };
            
            el.appendChild(btn);
        }

        document.getElementById('satg-modal-codcliente').innerText = req.codigoCliente || '-';
        injectEditPencil('satg-modal-codcliente', 'AG', 'codigoCliente', req.codigoCliente);

        const respSelect = document.getElementById('satg-modal-responsavel-select');
        if (respSelect) {
            respSelect.innerHTML = '<option value="">Sem Responsável</option>';
            const responsaveisColuna = _getResponsaveisDaColuna();
            responsaveisColuna.forEach(user => {
                const opt = document.createElement('option');
                opt.value = user.codigo || user.id;
                opt.textContent = user.nome;
                respSelect.appendChild(opt);
            });

            const currentRespId = _getUsuarioId(req.responsavel);
            if (currentRespId && !Array.from(respSelect.options).some(o => o.value.toLowerCase() === currentRespId.toLowerCase())) {
                const opt = document.createElement('option');
                opt.value = currentRespId;
                opt.textContent = _getUsuarioNome(req.responsavel);
                respSelect.appendChild(opt);
            }

            respSelect.value = currentRespId || '';

            if (isReadOnly) {
                respSelect.disabled = true;
                respSelect.classList.add('bg-gray-100', 'cursor-default');
                respSelect.classList.remove('cursor-pointer');
                respSelect.onchange = null;
            } else {
                respSelect.disabled = false;
                respSelect.classList.remove('bg-gray-100', 'cursor-default');
                respSelect.classList.add('cursor-pointer');
                respSelect.onchange = async () => {
                    const novoRespId = respSelect.value;
                    if (isCloneDraft) {
                        req.responsavel = novoRespId;
                        return;
                    }
                    try {
                        respSelect.disabled = true;
                        const nomeExibicao = _getUsuarioNome(novoRespId);
                        const oldNome = _getUsuarioNome(req.responsavel) || 'Sem responsável';
                        const newHistoryJson = _appendSatgStatusChange(req, {
                            campo: 'Responsável',
                            de: oldNome,
                            para: nomeExibicao || 'Sem responsável',
                            texto: `Responsável alterado para ${nomeExibicao || 'Sem responsável'}`
                        });

                        const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                rowIndex: req.rowIndex,
                                responsavel: novoRespId,
                                finalizado: newHistoryJson
                            })
                        });
                        if (!res.ok) throw new Error();
                        req.responsavel = novoRespId;
                        req.finalizado = newHistoryJson;
                        _fetchSatGData(true);
                        if (window._showToast) window._showToast(`Responsável atualizado: ${nomeExibicao || 'Sem Responsável'}`, 'success');
                    } catch(e) {
                        console.error(e);
                        alert('Erro ao atualizar Responsável');
                        respSelect.value = currentRespId || '';
                    } finally {
                        respSelect.disabled = false;
                    }
                };
            }
        }

        
        document.getElementById('satg-modal-cliente').innerText = req.cliente || '-';
        injectEditPencil('satg-modal-cliente', 'C', 'cliente', req.cliente);
        
        document.getElementById('satg-modal-cpf').innerText = req.cpf || '-';
        injectEditPencil('satg-modal-cpf', 'D', 'cpf', req.cpf, 'cpf');
        
        const phoneTxt = req.telefone ? _formatPhoneBR(req.telefone) : '-';
        document.getElementById('satg-modal-telefone').innerHTML = `<span class="align-middle">${phoneTxt}</span>`;
        injectEditPencil('satg-modal-telefone', 'F', 'telefone', phoneTxt, 'telefone');

        if (req.telefone && req.telefone.length > 7) {
            let phoneDigits = req.telefone.replace(/\D/g, '');
            if (phoneDigits) {
                if ((phoneDigits.length === 12 || phoneDigits.length === 13) && phoneDigits.startsWith('55')) {
                    phoneDigits = phoneDigits.substring(2);
                }
                const wppHtml = `<a href="https://wa.me/55${phoneDigits}" target="_blank" class="text-green-500 hover:text-green-600 align-middle inline-flex ml-2 transition-transform hover:scale-110" title="Chamar no WhatsApp">
                    <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 00-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>
                </a>`;
                document.getElementById('satg-modal-telefone').insertAdjacentHTML('beforeend', wppHtml);
            }
        }
        
        document.getElementById('satg-modal-email').innerText = req.email || '-';
        injectEditPencil('satg-modal-email', 'G', 'email', req.email);
        
        document.getElementById('satg-modal-nf').innerText = req.notaFiscal || '-';
        injectEditPencil('satg-modal-nf', 'M', 'notaFiscal', req.notaFiscal);
        
        const revendaSelect = document.getElementById('satg-modal-revenda');
        if (revendaSelect) {
            revendaSelect.value = req.revenda || '';
            if (isReadOnly) {
                revendaSelect.disabled = true;
                revendaSelect.classList.add('bg-gray-100', 'cursor-default');
                revendaSelect.classList.remove('cursor-pointer');
                revendaSelect.onchange = null;
            } else {
                revendaSelect.disabled = false;
                revendaSelect.classList.remove('bg-gray-100', 'cursor-default');
                revendaSelect.classList.add('cursor-pointer');
                revendaSelect.onchange = async () => {
                    const newValue = revendaSelect.value;
                    if (isCloneDraft) {
                        req.revenda = newValue;
                        return;
                    }
                    try {
                        const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                rowIndex: req.rowIndex,
                                updates: [ { column: 'H', value: newValue } ]
                            })
                        });
                        if (!res.ok) throw new Error();
                        req.revenda = newValue;
                        _fetchSatGData(true);
                        if (window._showToast) window._showToast('Revenda atualizada com sucesso', 'success');
                    } catch(e) {
                        console.error(e);
                        alert('Erro ao atualizar Revenda');
                        revendaSelect.value = req.revenda || '';
                    }
                };
            }
        }
        
        document.getElementById('satg-modal-local-revenda').innerText = req.localRevenda || '-';
        injectEditPencil('satg-modal-local-revenda', 'I', 'localRevenda', req.localRevenda);
        
        document.getElementById('satg-modal-equipamento').innerText = req.equipamento || req.produto || '-';
        injectEditPencil('satg-modal-equipamento', 'J', 'equipamento', req.equipamento || req.produto);
        
        document.getElementById('satg-modal-serie').innerText = req.numeroSerie || '-';
        injectEditPencil('satg-modal-serie', 'K', 'numeroSerie', req.numeroSerie);
        
        document.getElementById('satg-modal-pedido').innerText = req.numeroRequisicao || '-';
        injectEditPencil('satg-modal-pedido', 'L', 'numeroRequisicao', req.numeroRequisicao);
        
        document.getElementById('satg-modal-data-compra').innerText = req.dataCompra || '-';
        injectEditPencil('satg-modal-data-compra', 'N', 'dataCompra', req.dataCompra, 'data');
        
        document.getElementById('satg-modal-entrega').innerText = req.dataEntregaTecnica || '-';
        injectEditPencil('satg-modal-entrega', 'O', 'dataEntregaTecnica', req.dataEntregaTecnica, 'data');
        
        const tipoSelect = document.getElementById('satg-modal-tipo-equipamento');
        if (tipoSelect) {
            tipoSelect.value = req.tipoEquipamento || '';
            if (isReadOnly) {
                tipoSelect.disabled = true;
                tipoSelect.classList.add('bg-gray-100', 'cursor-default');
                tipoSelect.classList.remove('cursor-pointer');
                tipoSelect.onchange = null;
            } else {
                tipoSelect.disabled = false;
                tipoSelect.classList.remove('bg-gray-100', 'cursor-default');
                tipoSelect.classList.add('cursor-pointer');
                tipoSelect.onchange = async () => {
                    const newValue = tipoSelect.value;
                    if (isCloneDraft) {
                        req.tipoEquipamento = newValue;
                        return;
                    }
                    try {
                        const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                rowIndex: req.rowIndex,
                                updates: [ { column: 'AF', value: newValue } ]
                            })
                        });
                        if (!res.ok) throw new Error();
                        req.tipoEquipamento = newValue;
                        _fetchSatGData(true);
                    } catch(err) {
                        alert('Erro ao salvar tipo de equipamento.');
                        tipoSelect.value = req.tipoEquipamento || '';
                    }
                };
            }
        }
        
        document.getElementById('satg-modal-aplicacao').innerText = req.aplicacao || '-';
        injectEditPencil('satg-modal-aplicacao', 'P', 'aplicacao', req.aplicacao);
        
        document.getElementById('satg-modal-chassi').innerText = req.chassiEndereco || '-';
        injectEditPencil('satg-modal-chassi', 'Q', 'chassiEndereco', req.chassiEndereco);
        
        const operacaoSelect = document.getElementById('satg-modal-operacao');
        if (operacaoSelect) {
            operacaoSelect.value = req.emOperacao || '';
            if (isReadOnly) {
                operacaoSelect.disabled = true;
                operacaoSelect.classList.add('bg-gray-100', 'cursor-default');
                operacaoSelect.classList.remove('cursor-pointer');
                operacaoSelect.onchange = null;
            } else {
                operacaoSelect.disabled = false;
                operacaoSelect.classList.remove('bg-gray-100', 'cursor-default');
                operacaoSelect.classList.add('cursor-pointer');
                operacaoSelect.onchange = async () => {
                    const newValue = operacaoSelect.value;
                    if (isCloneDraft) {
                        req.emOperacao = newValue;
                        return;
                    }
                    try {
                        const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                rowIndex: req.rowIndex,
                                updates: [ { column: 'R', value: newValue } ]
                            })
                        });
                        if (!res.ok) throw new Error();
                        req.emOperacao = newValue;
                        _fetchSatGData(true);
                        if (window._showToast) window._showToast('Status "Em Operação" atualizado com sucesso', 'success');
                    } catch(e) {
                        console.error(e);
                        alert('Erro ao atualizar status "Em Operação"');
                        operacaoSelect.value = req.emOperacao || '';
                    }
                };
            }
        }
        
        document.getElementById('satg-modal-parada').innerText = req.dataParada || '-';
        injectEditPencil('satg-modal-parada', 'S', 'dataParada', req.dataParada, 'data');
        
        document.getElementById('satg-modal-preventiva').innerText = req.dataUltimaPreventiva || '-';
        injectEditPencil('satg-modal-preventiva', 'T', 'dataUltimaPreventiva', req.dataUltimaPreventiva, 'data');
        
        document.getElementById('satg-modal-onde-esta').innerText = req.ondeEstaProblema || '-';
        injectEditPencil('satg-modal-onde-esta', 'AE', 'ondeEstaProblema', req.ondeEstaProblema);
        
        document.getElementById('satg-modal-sintoma').innerText = req.sintoma || '-';
        injectEditPencil('satg-modal-sintoma', 'U', 'sintoma', req.sintoma);
        
        document.getElementById('satg-modal-problema').innerText = req.problema || '-';
        injectEditPencil('satg-modal-problema', 'V', 'problema', req.problema);
        
        document.getElementById('satg-modal-prediagnostico').innerText = req.preDiagnostico || '-';
        injectEditPencil('satg-modal-prediagnostico', 'W', 'preDiagnostico', req.preDiagnostico);
        
        const fotosContainer = document.getElementById('satg-modal-fotos-container');
        fotosContainer.innerHTML = '';
        if (req.fotos && req.fotos !== 'Sem anexo' && req.fotos.trim() !== '') {
            const links = req.fotos.split('\\n');
            links.forEach((link, index) => {
                if (link.trim() !== '') {
                    const a = document.createElement('a');
                    a.href = link.trim();
                    a.target = '_blank';
                    a.className = 'px-3 py-1.5 bg-blue-50 text-blue-700 rounded border border-blue-200 hover:bg-blue-100 transition-colors font-medium';
                    a.innerHTML = `<svg class="w-4 h-4 inline-block mr-1 -mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg> Anexo ${index + 1}`;
                    fotosContainer.appendChild(a);
                }
            });
        } else {
            fotosContainer.innerHTML = '<span class="text-gray-500 italic">Sem anexo</span>';
        }
        
        const elObs = document.getElementById('satg-modal-observacao');
        if (elObs) {
            elObs.value = req.observacao || '';
            elObs.readOnly = isReadOnly;
            if (isReadOnly) {
                elObs.classList.add('bg-gray-100', 'cursor-default');
            } else {
                elObs.classList.remove('bg-gray-100', 'cursor-default');
            }
        }

        const elAcaoPecas = document.getElementById('satg-modal-acao-pecas');
        if (elAcaoPecas) {
            elAcaoPecas.value = req.acaoPecas || req.acao_pecas || req.acao || '';
            elAcaoPecas.readOnly = isReadOnly;
            if (isReadOnly) {
                elAcaoPecas.classList.add('bg-gray-100', 'cursor-default');
            } else {
                elAcaoPecas.classList.remove('bg-gray-100', 'cursor-default');
            }
        }

        const moContainer = document.getElementById('satg-modal-mo-container');
        if (moContainer) {
            const idMo = String(req.idServicoMO || '').trim();
            const servicoMoObj = (idMo && typeof _servicosMoData !== 'undefined')
                ? _servicosMoData.find(m => String(m.idServicoMO || '').trim() === idMo)
                : null;
            const situacaoMoRaw = servicoMoObj ? (servicoMoObj.situacao || 'Em Andamento') : 'Não Possui';
            const situacaoMoUpper = situacaoMoRaw.toUpperCase();
            const isMoCancelado = situacaoMoUpper === 'CANCELADO' || situacaoMoUpper === 'NÃO POSSUI' || situacaoMoUpper === 'NAO POSSUI';
            const isMoAtivo = !!(servicoMoObj && servicoMoObj.idServicoMO && !isMoCancelado);

            if (isMoAtivo) {
                moContainer.classList.remove('hidden');
                const elId = document.getElementById('satg-modal-mo-id');
                if (elId) elId.innerText = servicoMoObj.idServicoMO || '';
                const elSit = document.getElementById('satg-modal-mo-situacao');
                if (elSit) elSit.innerText = servicoMoObj.situacao || 'Em Andamento';
                const elDesl = document.getElementById('satg-modal-mo-deslocamento');
                if (elDesl) elDesl.innerText = _formatMoCurrency(servicoMoObj.deslocamento);
                const elVal = document.getElementById('satg-modal-mo-valor');
                if (elVal) elVal.innerText = _formatMoCurrency(servicoMoObj.valorMO);
                
                const descWrap = document.getElementById('satg-modal-mo-desc-wrapper');
                const descEl = document.getElementById('satg-modal-mo-descricao');
                if (descWrap && descEl) {
                    if (servicoMoObj.descricao && String(servicoMoObj.descricao).trim()) {
                        descWrap.classList.remove('hidden');
                        descEl.innerText = servicoMoObj.descricao;
                    } else {
                        descWrap.classList.add('hidden');
                    }
                }

                const editBtn = document.getElementById('satg-modal-mo-edit-btn');
                if (editBtn) {
                    if (isReadOnly) {
                        editBtn.classList.add('hidden');
                    } else {
                        editBtn.classList.remove('hidden');
                        editBtn.onclick = () => {
                            _openServicoMoModal(req, servicoMoObj);
                        };
                    }
                }
            } else {
                moContainer.classList.add('hidden');
            }
        }
        
        const printDropdownContainer = document.getElementById('modal-satg-print-dropdown-container');
        const downloadBtn = document.getElementById('modal-satg-download-btn');
        const btnRecusar = document.getElementById('btn-recusar-satg');
        const btnSalvar = document.getElementById('btn-salvar-obs-satg');
        const btnAprovar = document.getElementById('btn-aprovar-pedido-satg');
        const btnFecharViewOnly = document.getElementById('btn-fechar-satg-viewonly');
        const badgeSemOrcamento = document.getElementById('badge-satg-sem-orcamento');
        const pedidoLigado = isCloneDraft ? '' : (req.idPedido || req.pedidoGerado);

        if (btnFecharViewOnly) {
            btnFecharViewOnly.onclick = _closeSatgModal;
        }

        if (isCloneDraft) {
            if (printDropdownContainer) printDropdownContainer.classList.add('hidden');
            if (downloadBtn) downloadBtn.classList.add('hidden');
            if (btnRecusar) btnRecusar.classList.add('hidden');
            if (btnAprovar) btnAprovar.classList.add('hidden');
            if (badgeSemOrcamento) {
                badgeSemOrcamento.classList.add('hidden');
                badgeSemOrcamento.classList.remove('inline-flex');
            }
            const btnVerPedido = _btnVerPedidoSatg || document.getElementById('btn-ver-pedido-satg');
            if (btnVerPedido) {
                btnVerPedido.classList.add('hidden');
                btnVerPedido.classList.remove('flex');
            }
            if (btnFecharViewOnly) {
                btnFecharViewOnly.innerText = 'Cancelar';
                btnFecharViewOnly.classList.remove('hidden');
            }
            if (btnSalvar) {
                btnSalvar.classList.remove('hidden');
                btnSalvar.innerText = 'Salvar SAT';
                btnSalvar.className = 'px-5 py-2 text-white font-bold bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors shadow-md';
            }
        } else if (isReadOnly) {
            if (printDropdownContainer) printDropdownContainer.classList.remove('hidden');
            if (downloadBtn) downloadBtn.classList.add('hidden');
            if (btnRecusar) btnRecusar.classList.add('hidden');
            if (btnSalvar) btnSalvar.classList.add('hidden');
            if (btnAprovar) btnAprovar.classList.add('hidden');
            if (btnFecharViewOnly) {
                btnFecharViewOnly.innerText = 'Fechar';
                btnFecharViewOnly.classList.remove('hidden');
            }

            const btnVerPedido = _btnVerPedidoSatg || document.getElementById('btn-ver-pedido-satg');
            if (pedidoLigado) {
                if (btnVerPedido) {
                    btnVerPedido.classList.remove('hidden');
                    btnVerPedido.classList.add('flex');
                    btnVerPedido.onclick = () => _openPedidoGarantiaModal(pedidoLigado, true);
                }
                if (badgeSemOrcamento) {
                    badgeSemOrcamento.classList.add('hidden');
                    badgeSemOrcamento.classList.remove('inline-flex');
                }
            } else {
                if (btnVerPedido) {
                    btnVerPedido.classList.add('hidden');
                    btnVerPedido.classList.remove('flex');
                }
                if (badgeSemOrcamento) {
                    badgeSemOrcamento.classList.remove('hidden');
                    badgeSemOrcamento.classList.add('inline-flex');
                }
            }
        } else {
            if (printDropdownContainer) printDropdownContainer.classList.remove('hidden');
            if (downloadBtn) downloadBtn.classList.remove('hidden');
            if (btnRecusar) btnRecusar.classList.remove('hidden');
            if (btnSalvar) {
                btnSalvar.classList.remove('hidden');
                btnSalvar.innerText = 'Salvar Avaliação';
                btnSalvar.className = 'px-4 py-2 text-gray-700 font-semibold bg-white border border-gray-300 hover:bg-gray-50 rounded-lg transition-colors shadow-sm';
            }
            if (btnFecharViewOnly) {
                btnFecharViewOnly.innerText = 'Fechar';
                btnFecharViewOnly.classList.add('hidden');
            }
            if (badgeSemOrcamento) {
                badgeSemOrcamento.classList.add('hidden');
                badgeSemOrcamento.classList.remove('inline-flex');
            }

            const btnVerPedido = _btnVerPedidoSatg || document.getElementById('btn-ver-pedido-satg');
            if (pedidoLigado) {
                if (btnAprovar) btnAprovar.classList.add('hidden');
                if (btnVerPedido) {
                    btnVerPedido.classList.remove('hidden');
                    btnVerPedido.classList.add('flex');
                    btnVerPedido.onclick = () => {
                        _closeSatgModal();
                        _openEditPedidoForm(pedidoLigado);
                    };
                }
            } else {
                if (btnAprovar) {
                    btnAprovar.classList.remove('hidden');
                    btnAprovar.innerHTML = `
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                        Criar Pedido (Garantia)
                    `;
                    btnAprovar.className = "px-5 py-2 text-white font-bold bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors shadow-md flex items-center gap-2";
                    btnAprovar.onclick = _handleAprovarPedidoSatg;
                }
                if (btnVerPedido) {
                    btnVerPedido.classList.add('hidden');
                    btnVerPedido.classList.remove('flex');
                }
            }
        }

        _modalSatg.classList.remove('hidden');
        _modalSatg.classList.add('flex');
        } catch (err) {
            console.error('Erro ao abrir modal SAT-G:', err);
        }
    }

    function _closeSatgModal() {
        if (_modalSatg) {
            _modalSatg.classList.add('hidden');
            _modalSatg.classList.remove('flex');
        }
        const badgeSemOrcamento = document.getElementById('badge-satg-sem-orcamento');
        if (badgeSemOrcamento) {
            badgeSemOrcamento.classList.add('hidden');
            badgeSemOrcamento.classList.remove('inline-flex');
        }
        const moContainer = document.getElementById('satg-modal-mo-container');
        if (moContainer) {
            moContainer.classList.add('hidden');
        }
        _currentSatgRowIndex = null;
        _currentActiveSatgReq = null;
    }

    function _getMoPrintHtml(req, hidePrices = false) {
        if (!req) return '';
        const idMo = String(req.idServicoMO || '').trim();
        const servicoMoObj = (idMo && typeof _servicosMoData !== 'undefined')
            ? _servicosMoData.find(m => String(m.idServicoMO || '').trim() === idMo)
            : null;
        const situacaoMoRaw = servicoMoObj ? (servicoMoObj.situacao || 'Em Andamento') : 'Não Possui';
        const situacaoMoUpper = situacaoMoRaw.toUpperCase();
        const isMoCancelado = situacaoMoUpper === 'CANCELADO' || situacaoMoUpper === 'NÃO POSSUI' || situacaoMoUpper === 'NAO POSSUI';
        const isMoAtivo = !!(servicoMoObj && servicoMoObj.idServicoMO && !isMoCancelado);

        if (!isMoAtivo) return '';

        const deslocamentoFmt = _formatMoCurrency(servicoMoObj.deslocamento);
        const valorMoFmt = _formatMoCurrency(servicoMoObj.valorMO);

        return `
            <div class="section" style="margin-top: 15px;">
                <div class="section-title">Mão de Obra Vinculada: ${servicoMoObj.idServicoMO}</div>
                <div class="grid" style="margin-top: 6px;">
                    <div class="field" style="flex: 1;">
                        <span class="field-label">Situação</span>
                        <span class="field-value">${servicoMoObj.situacao || 'Em Andamento'}</span>
                    </div>
                    ${hidePrices ? '' : `
                    <div class="field" style="flex: 1;">
                        <span class="field-label">Deslocamento</span>
                        <span class="field-value">${deslocamentoFmt}</span>
                    </div>
                    <div class="field" style="flex: 1;">
                        <span class="field-label">Valor de Mão de Obra</span>
                        <span class="field-value">${valorMoFmt}</span>
                    </div>
                    `}
                </div>
                ${servicoMoObj.descricao && String(servicoMoObj.descricao).trim() ? `
                <div class="problema-box" style="background: #f8fafc; border-color: #cbd5e1; margin-top: 6px;">
                    <span class="problema-label" style="color: #475569;">Descrição do Serviço</span>
                    <div style="font-size: 13px; color: #1e293b; white-space: pre-wrap;">${servicoMoObj.descricao}</div>
                </div>
                ` : ''}
            </div>
        `;
    }

    function _getPedidoPrintHtml(idPedido, hidePrices = false) {
        if (!idPedido) return '';
        const pedido = _pedidosGarantiaData.find(p => String(p.id) === String(idPedido) || String(p.numero) === String(idPedido));
        if (!pedido) return '';
        
        let htmlItens = '';
        let totalValor = 0;
        let totalPeso = _parsePeso(pedido.pesoTotal);
        const parsedItens = _parseItemsString(pedido.itens);
        const fmtBRL = v => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

        if (totalPeso === 0 && parsedItens && parsedItens.length > 0) {
            parsedItens.forEach(i => {
                const itemRef = String(i.cod || i.id || '').trim();
                let pPeso = _parsePeso(i.peso || i.pesoBruto);
                if (!pPeso && window._allProducts) {
                    const prod = window._allProducts.find(p => String(p.codigo || '').trim() === itemRef);
                    if (prod) pPeso = _parsePeso(prod.pesoBruto || prod.peso || prod.pesoLiquido);
                }
                totalPeso += (pPeso * parseInt(i.qtd || 1));
            });
        }

        if (parsedItens && parsedItens.length > 0) {
            const cleanPed = String(pedido.idPedido || pedido.numero || '').trim().replace(/^GAR-/, '');
            parsedItens.forEach(i => {
                const itemRef = String(i.cod || i.id || '').trim();
                const detalhe = _itensDetalhadoGarantiaData.find(d => {
                    const dPed = String(d.idPedido || '').trim().replace(/^GAR-/, '');
                    return (cleanPed && dPed === cleanPed) && String(d.idProduto).trim() === itemRef;
                });
                
                // Busca a imagem no cache
                let imgSrc = '';
                if (window._allProducts) {
                    const prod = window._allProducts.find(p => String(p.codigo || '').trim() === itemRef);
                    if (prod) {
                        if (prod.url_imagens_externas && prod.url_imagens_externas.length > 0) {
                            imgSrc = prod.url_imagens_externas[0];
                        } else if (prod.imagem) {
                            imgSrc = prod.imagem;
                        }
                    }
                }
                
                const precoItem = parseFloat(i.preco || 0);
                const qtdItem = parseInt(i.qtd || 1);
                totalValor += (precoItem * qtdItem);

                const descFinal = detalhe && detalhe.descricao ? detalhe.descricao : (i.desc || i.nome || '-');
                const obsFinal = detalhe && detalhe.observacoes ? `<div style="color: #c2410c; margin-top: 4px; font-weight: bold; font-size: 11px;">Obs: ${detalhe.observacoes}</div>` : '';
                
                const imgHtml = imgSrc && !imgSrc.includes('placehold.co') 
                    ? `<img src="${imgSrc}" style="width:44px;height:44px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0;flex-shrink:0;">` 
                    : `<div style="width:44px;height:44px;background:#f1f5f9;border-radius:6px;border:1px solid #e2e8f0;flex-shrink:0;"></div>`;

                htmlItens += `
                    <tr>
                        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;">
                            <div style="display:flex;align-items:center;gap:12px;">
                                ${imgHtml}
                                <div>
                                    <div style="font-weight:600;font-size:13px;color:#1e293b;">${descFinal}</div>
                                    ${obsFinal}
                                    <div style="font-size:11px;color:#94a3b8;margin-top:2px;">Cód: ${i.cod || '-'}</div>
                                </div>
                            </div>
                        </td>
                        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:center;color:#475569;">${qtdItem}</td>
                        ${hidePrices ? '' : `
                            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;color:#475569;">${fmtBRL(precoItem)}</td>
                            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;color:#1e293b;">${fmtBRL(precoItem * qtdItem)}</td>
                        `}
                    </tr>
                `;
            });
        }
        
        let freteVal = 0;
        if (pedido.valorFrete && String(pedido.freteConta) === '1') {
            let fStr = String(pedido.valorFrete).replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '');
            freteVal = parseFloat(fStr) || 0;
        }

        const ipiPrint = totalValor * 0.0325;
        const totalPrint = totalValor + ipiPrint + freteVal;

        let totalFooter = '';
        if (parsedItens && parsedItens.length > 0) {
            if (hidePrices) {
                totalFooter = `
                    <tr style="background:#f8fafc;">
                        <td colspan="2" style="padding:12px 14px;font-weight:700;font-size:13px;color:#475569;">
                            <span style="color: #4b5563; font-size: 12px; font-weight: normal;">Peso Total: <b style="color: #1e293b;">${totalPeso.toLocaleString('pt-BR', {minimumFractionDigits: 3, maximumFractionDigits: 3})} kg</b></span>
                        </td>
                    </tr>
                `;
            } else {
                totalFooter = `
                    <tr style="background:#f8fafc;">
                        <td colspan="3" style="padding:12px 14px;font-weight:700;font-size:13px;color:#475569;">
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <span style="color: #4b5563; font-size: 12px; font-weight: normal;">Peso Total: <b style="color: #1e293b;">${totalPeso.toLocaleString('pt-BR', {minimumFractionDigits: 3, maximumFractionDigits: 3})} kg</b></span>
                                <span>Total Itens:</span>
                            </div>
                        </td>
                        <td style="padding:12px 14px;font-weight:700;font-size:14px;color:#475569;text-align:right;">${fmtBRL(totalValor)}</td>
                    </tr>
                    <tr style="background:#f8fafc; border-top: 1px solid #e2e8f0;">
                        <td colspan="3" style="padding:8px 14px;font-weight:700;font-size:13px;color:#475569; text-align: right;">
                            IPI (3,25%):
                        </td>
                        <td style="padding:8px 14px;font-weight:700;font-size:14px;color:#475569;text-align:right;">
                            ${fmtBRL(ipiPrint)}
                        </td>
                    </tr>
                    ${freteVal > 0 ? `
                    <tr style="background:#f8fafc; border-top: 1px solid #e2e8f0;">
                        <td colspan="3" style="padding:8px 14px;font-weight:700;font-size:13px;color:#475569; text-align: right;">
                            Frete (FOB):
                        </td>
                        <td style="padding:8px 14px;font-weight:700;font-size:14px;color:#475569;text-align:right;">
                            ${fmtBRL(freteVal)}
                        </td>
                    </tr>` : ''}
                    <tr style="background:#dcfce7; border-top: 1px solid #bbf7d0;">
                        <td colspan="3" style="padding:12px 14px;font-weight:700;font-size:14px;color:#166534; text-align: right;">
                            Valor Total:
                        </td>
                        <td style="padding:12px 14px;font-weight:700;font-size:15px;color:#166534;text-align:right;">
                            ${fmtBRL(totalPrint)}
                        </td>
                    </tr>
                `;
            }
        }

        const colSpanTotal = hidePrices ? 2 : 4;

        return `
            <div class="section" style="margin-top: 20px;">
                <div class="section-title">Orçamento Vinculado: ${pedido.numero || '-'}</div>
                
                <div style="margin-top: 15px;">
                    <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: .06em; margin-bottom: 8px;">Itens do Orçamento</div>
                    <table style="width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; font-family: Arial, sans-serif;">
                        <thead>
                            <tr>
                                <th style="background: #1e40af; color: #fff; padding: 10px 14px; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; text-align: left;">Produto</th>
                                <th style="background: #1e40af; color: #fff; padding: 10px 14px; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; text-align: center; width: 50px;">Qtd</th>
                                ${hidePrices ? '' : `
                                    <th style="background: #1e40af; color: #fff; padding: 10px 14px; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; text-align: right; width: 95px;">Vl. Unitário</th>
                                    <th style="background: #1e40af; color: #fff; padding: 10px 14px; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; text-align: right; width: 95px;">Valor Total</th>
                                `}
                            </tr>
                        </thead>
                        <tbody>
                            ${htmlItens || `<tr><td colspan="${colSpanTotal}" style="padding: 12px; text-align: center; color: #888;">Nenhum item encontrado</td></tr>`}
                            ${totalFooter}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    async function _handleSolicitarColetaSatG(req = null) {
        if (!req && _currentSatgRowIndex) {
            req = _satgData.find(d => d.rowIndex === _currentSatgRowIndex);
        }
        if (!req && _currentActiveSatgReq) req = _currentActiveSatgReq;
        if (!req) return;

        if (typeof window.openSolicitarColetaModal !== 'function') {
            alert('Módulo de solicitação de coleta indisponível no momento.');
            return;
        }

        if (!_listaTransportadoras || _listaTransportadoras.length === 0) {
            try {
                const resT = await fetch(API_URLS.TRANSPORTADORAS || (window.API_BASE_URL + '/transportadoras'));
                if (resT.ok) {
                    const dataT = await resT.json();
                    if (dataT && dataT.transportadoras) _listaTransportadoras = dataT.transportadoras;
                }
            } catch (e) {}
        }

        let pedido = req.idPedido ? _findPedidoVinculado(req.idPedido) : null;
        if (req.idPedido && !pedido) {
            try {
                await _fetchPedidosGarantiaData();
                pedido = _findPedidoVinculado(req.idPedido);
            } catch (e) {}
        }

        const idRetorno = String(req.idRetornoItem || '').trim();
        const retornoItemObj = idRetorno && typeof _retornoItemData !== 'undefined'
            ? _retornoItemData.find(r => String(r.idRetornoItem || '').trim() === idRetorno)
            : null;

        let transportadoraEmail = '';
        const transpRef = String((pedido && pedido.transportadora) || (retornoItemObj && retornoItemObj.transportadora) || '').trim();
        if (transpRef && Array.isArray(_listaTransportadoras) && _listaTransportadoras.length > 0) {
            const normRef = _normalizeStr(transpRef);
            const foundTransp = _listaTransportadoras.find(t =>
                String(t.codigo || '').trim() === transpRef ||
                _extractTransportadoraCodigo(t.nome || t.fantasia || t.nomeFantasia || t.razaoSocial) === transpRef ||
                _normalizeStr(_getTransportadoraDisplayName(t)) === normRef ||
                _normalizeStr(t.nome || t.razaoSocial || '') === normRef
            );
            if (foundTransp && foundTransp.email) {
                transportadoraEmail = String(foundTransp.email).trim();
            }
        }

        let enderecoStr = '';
        let cidadeUf = req.localRevenda && req.localRevenda !== '-' ? String(req.localRevenda).trim() : '';
        let cep = '';
        let volumes = '1';
        let pesoTotal = '0';
        let dimensoes = '32 cm x 68 cm x 15 cm';
        let freteConta = '';

        if (pedido) {
            if (pedido.endereco || pedido.bairro) {
                const endParts = [
                    pedido.endereco || '',
                    pedido.numeroEndereco ? pedido.numeroEndereco : ''
                ].filter(Boolean).join(', ');
                const extraParts = [
                    pedido.complemento || '',
                    pedido.bairro || ''
                ].filter(Boolean).join(' - ');
                enderecoStr = [endParts, extraParts].filter(Boolean).join(' - ').trim();
            }
            if (pedido.cidade || pedido.estado) {
                cidadeUf = [pedido.cidade || '', pedido.estado || ''].filter(Boolean).join(' - ').trim();
            }
            if (pedido.cep) cep = String(pedido.cep).trim();
            if (pedido.volume) volumes = String(pedido.volume).trim();

            const pesoNum = _parsePeso(pedido.pesoTotal);
            if (pesoNum > 0) pesoTotal = pesoNum.toFixed(1);

            if (pedido.embalagem && String(pedido.embalagem).includes('/')) {
                const p = String(pedido.embalagem).split('/');
                if (p.length >= 4 && p[1] && p[2] && p[3]) {
                    dimensoes = `${p[2].trim()} cm x ${p[3].trim()} cm x ${p[1].trim()} cm`;
                }
            }

            if (pedido.freteConta !== undefined && pedido.freteConta !== null) {
                freteConta = String(pedido.freteConta).trim();
            }
        }

        const codSatgDisplay = req.codigo
            ? (String(req.codigo).trim().toUpperCase().startsWith('SAT-G') ? String(req.codigo).trim() : `SAT-G: ${String(req.codigo).trim()}`)
            : '';

        const pickValidDoc = (...candidates) => {
            for (const raw of candidates) {
                const s = String(raw || '').trim();
                const digits = s.replace(/\D/g, '');
                if (digits.length === 11 || digits.length === 14) return s;
            }
            return '';
        };
        const resolvedCnpj = pickValidDoc(req.cpf, req.cpfCnpj, pedido && pedido.cpfCnpj, pedido && pedido.cpf);

        const pickValidText = (...candidates) => {
            for (const raw of candidates) {
                const s = String(raw || '').trim();
                if (s && s !== '-' && s.toLowerCase() !== 'sistema') return s;
            }
            return '';
        };

        const nfGarantia = String((pedido && (pedido.idNotaFiscal || pedido.idNota)) || '').trim();
        window.openSolicitarColetaModal({
            codigoSatg: codSatgDisplay,
            cliente: pickValidText(pedido && pedido.destinatario, req.cliente, pedido && pedido.cliente),
            cnpj: resolvedCnpj,
            enderecoStr,
            cidadeUf,
            cep,
            freteConta,
            volumes,
            pesoTotal,
            dimensoes,
            notaFiscal: nfGarantia && nfGarantia !== '-' ? nfGarantia : '',
            transportadoraEmail
        });
    }

    function _handlePrintSatG(hidePrices = false) {
        if (!_currentSatgRowIndex && !_currentActiveSatgReq) return;
        let req = _satgData.find(d => d.rowIndex === _currentSatgRowIndex);
        if (!req && _currentActiveSatgReq) req = _currentActiveSatgReq;
        if (!req) return;

        const win = window.open('', '_blank', 'width=850,height=750');
        if (!win) {
            alert('Por favor, permita pop-ups no seu navegador para imprimir.');
            return;
        }

        let htmlEnvio = '';
        if (req.idPedido) {
            const pedido = _pedidosGarantiaData.find(p => String(p.id) === String(req.idPedido) || String(p.numero) === String(req.idPedido));
            if (pedido && pedido.transportadora) {
                let nomeTransp = pedido.transportadora;
                if (typeof _listaTransportadoras !== 'undefined') {
                    const foundTransp = _listaTransportadoras.find(t => String(t.codigo) === String(pedido.transportadora));
                    if (foundTransp) nomeTransp = foundTransp.nome;
                }
                
                const fullEndereco = `${pedido.endereco || '-'}, ${pedido.numeroEndereco || '-'} ${pedido.complemento ? ' - ' + pedido.complemento : ''} - ${pedido.bairro || '-'}, ${pedido.cidade || '-'}/${pedido.estado || '-'} - CEP: ${pedido.cep || '-'}`;
                let emb = pedido.embalagem || 'Nenhuma';
                if (emb !== 'Nenhuma' && emb.includes('/')) {
                    const p = emb.split('/');
                    if (p.length === 4) {
                        emb = `${p[0]} - ${p[1]}x${p[2]}x${p[3]}`;
                    }
                }
                const vol = pedido.volume ? ` (${pedido.volume} Vol)` : '';
                  const freteContaMap = {
                      '0': '0 - CIF',
                      '1': '1 - FOB',
                      '2': '2 - Terceiros',
                      '3': '3 - Próprio Rem.',
                      '4': '4 - Próprio Dest.',
                      '9': '9 - Sem Transp.'
                  };
                  const fContaStr = freteContaMap[pedido.freteConta] || pedido.freteConta || '-';


                htmlEnvio = `
                <div class="section">
                    <div class="section-title">Dados de Envio</div>
                    ${pedido.destinatario ? `
                    <div class="grid" style="margin-bottom: 8px;">
                        <div class="field" style="flex: 1;">
                            <span class="field-label">Destinatário</span>
                            <span class="field-value">${pedido.destinatario}</span>
                        </div>
                    </div>` : ''}
                    <div class="grid" style="margin-bottom: 8px;">
                        <div class="field" style="flex: 2;">
                            <span class="field-label">Transportadora</span>
                            <span class="field-value">${nomeTransp}</span>
                        </div>
                        <div class="field" style="flex: 1.5; white-space: nowrap;">
                            <span class="field-label">Embalagem / Vol</span>
                            <span class="field-value" style="font-size: 11px;">${emb}${vol}</span>
                        </div>
                        ${hidePrices ? '' : `
                        <div class="field" style="flex: 1;">
                            <span class="field-label">Valor Frete</span>
                            <span class="field-value">${pedido.valorFrete || '-'}</span>
                        </div>`}
                        <div class="field" style="flex: 1;">
                            <span class="field-label">Frete por</span>
                            <span class="field-value" style="font-size: 11px;">${fContaStr}</span>
                        </div>
                    </div>
                    <div class="grid">
                        <div class="field" style="flex: 1;">
                            <span class="field-label">Endereço de Entrega Completo</span>
                            <span class="field-value" style="font-size: 11px;">${fullEndereco}</span>
                        </div>
                    </div>
                </div>
                `;
            }
        }

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Impressão Sat-G ${req.codigo}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 0; padding: 30px; color: #333; }
                    .header { text-align: center; margin-bottom: 20px; padding-bottom: 10px; border-bottom: 2px solid #ddd; }
                    .header h1 { margin: 0; color: #4F46E5; }
                    .header p { margin: 5px 0; color: #666; }
                    .section { margin-bottom: 8px; }
                    .section-title { font-size: 11px; text-transform: uppercase; color: #666; border-bottom: 1px solid #eee; padding-bottom: 2px; margin-bottom: 6px; }
                    .grid { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
                    .field { flex: 1; min-width: auto; background: #f9f9f9; padding: 4px 8px; border-radius: 5px; }
                    .field-label { font-size: 9px; text-transform: uppercase; color: #888; margin-bottom: 0px; display: block; font-weight: bold; }
                    .field-value { font-size: 12px; font-weight: bold; }
                    .problema-box { background: #fef2f2; border: 1px solid #fecaca; padding: 8px; border-radius: 5px; margin-top: 6px; }
                    .problema-label { font-size: 9px; text-transform: uppercase; color: #dc2626; margin-bottom: 0px; display: block; font-weight: bold; }
                    
                    @media print {
                        body { padding: 0; }
                        button { display: none; }
                        .field { border: 1px solid #eee; }
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>Solicitação de Garantia SAT-G</h1>
                    <p>Código: <b>${req.codigo || '-'}</b> &nbsp;|&nbsp; Data: <b>${req.data ? (req.data.includes(' ') ? req.data.split(':').slice(0, 2).join(':') : req.data) : '-'}</b></p>
                </div>
                
                <div class="section">
                    <div class="section-title" style="display: flex; justify-content: space-between; align-items: center;">
                        <span>Dados do Cliente</span>
                        <span style="font-size: 11px; font-weight: normal; color: #4b5563; text-transform: uppercase;">Cód. Cliente: <b style="color: #111827;">${req.codigoCliente || '-'}</b></span>
                    </div>
                    <div class="grid" style="margin-bottom: 6px;">
                        <div class="field" style="flex: 1;">
                            <span class="field-label">Cliente / Empresa</span>
                            <span class="field-value">${req.cliente || '-'}</span>
                        </div>
                    </div>
                    <div class="grid">
                        <div class="field" style="flex: 1; min-width: 140px;">
                            <span class="field-label">CPF / CNPJ</span>
                            <span class="field-value">${req.cpf || '-'}</span>
                        </div>
                        <div class="field" style="flex: 1; min-width: 140px;">
                            <span class="field-label">Telefone / WhatsApp</span>
                            <span class="field-value">${req.telefone ? _formatPhoneBR(req.telefone) : '-'}</span>
                        </div>
                        <div class="field" style="flex: 1.5; min-width: 150px;">
                            <span class="field-label">E-mail</span>
                            <span class="field-value">${req.email || '-'}</span>
                        </div>
                    </div>
                </div>



                ${htmlEnvio}

                <div class="section">
                    <div class="section-title">Equipamento com Defeito</div>
                    <div class="grid">
                        <div class="field" style="flex: 2;">
                            <span class="field-label">Equipamento (Modelo e Ano)</span>
                            <span class="field-value">${req.equipamento || '-'}</span>
                        </div>
                        <div class="field">
                            <span class="field-label">Nº Série</span>
                            <span class="field-value">${req.numeroSerie || '-'}</span>
                        </div>
                        <div class="field">
                            <span class="field-label">Nota Fiscal</span>
                            <span class="field-value">${req.notaFiscal || '-'}</span>
                        </div>
                        <div class="field">
                            <span class="field-label">Nº Pedido</span>
                            <span class="field-value">${req.numeroRequisicao || '-'}</span>
                        </div>
                    </div>
                    
                    <div class="problema-box">
                        <span class="problema-label">Problema Detalhado</span>
                        <div style="font-size: 14px; white-space: pre-wrap;">${req.problema || '-'}</div>
                    </div>
                    
                    <div class="problema-box" style="background: #f8fafc; border-color: #cbd5e1; margin-top: 15px;">
                        <span class="problema-label" style="color: #475569;">Avaliação Interna (Constatação do Problema) *</span>
                        <div style="font-size: 14px; white-space: pre-wrap;">${req.observacao || '-'}</div>
                    </div>
                </div>
                
                ${_getMoPrintHtml(req, hidePrices)}
                
                ${_getPedidoPrintHtml(req.idPedido, hidePrices)}
                
                <div style="text-align: center; margin-top: 40px;">
                    <button onclick="window.print()" style="background: #4F46E5; color: white; border: none; padding: 10px 20px; font-size: 16px; border-radius: 5px; cursor: pointer;">Imprimir</button>
                </div>
                <script>
                    window.onload = function() { window.print(); }
                </script>
            </body>
            </html>
        `;

        win.document.open();
        win.document.write(html);
        win.document.close();
    }

    function _downloadSatGPdfMake(req, filename) {
        function fieldCard(label, value, options = {}) {
            return {
                table: {
                    widths: ['*'],
                    body: [[
                        {
                            stack: [
                                { text: String(label || '').toUpperCase(), fontSize: 6.5, bold: true, color: options.labelColor || '#64748b', margin: [0, 0, 0, 2] },
                                { text: String(value || '-'), fontSize: options.fontSize || 9, bold: options.bold !== undefined ? options.bold : true, color: options.textColor || '#0f172a' }
                            ],
                            fillColor: options.bgColor || '#f8fafc'
                        }
                    ]]
                },
                layout: {
                    hLineWidth: () => 0.75,
                    vLineWidth: () => 0.75,
                    hLineColor: () => options.borderColor || '#e2e8f0',
                    vLineColor: () => options.borderColor || '#e2e8f0',
                    paddingLeft: () => 6,
                    paddingRight: () => 6,
                    paddingTop: () => 4,
                    paddingBottom: () => 4
                }
            };
        }

        function sectionHeader(title, rightText = '') {
            const bodyRow = [
                { text: title.toUpperCase(), fontSize: 8.5, bold: true, color: '#475569', border: [false, false, false, true], borderColor: ['#e2e8f0', '#e2e8f0', '#cbd5e1', '#cbd5e1'], margin: [0, 5, 0, 3] }
            ];
            if (rightText) {
                bodyRow.push({ text: rightText, fontSize: 8.5, bold: true, color: '#475569', alignment: 'right', border: [false, false, false, true], borderColor: ['#e2e8f0', '#e2e8f0', '#cbd5e1', '#cbd5e1'], margin: [0, 5, 0, 3] });
            } else {
                bodyRow.push({ text: '', border: [false, false, false, true], borderColor: ['#e2e8f0', '#e2e8f0', '#cbd5e1', '#cbd5e1'] });
            }
            return {
                table: {
                    widths: ['*', 'auto'],
                    body: [bodyRow]
                },
                layout: 'noBorders',
                margin: [0, 6, 0, 4]
            };
        }

        const codigoStr = String(req.codigo || '-').startsWith('SAT-G') ? req.codigo : `SAT-G: ${req.codigo || '-'}`;
        const dataStr = req.data ? (req.data.includes(' ') ? req.data.split(':').slice(0, 2).join(':') : req.data) : '-';
        const phoneStr = req.telefone ? _formatPhoneBR(req.telefone) : '-';

        let dadosEnvio = null;
        if (req.idPedido) {
            const pedido = _pedidosGarantiaData.find(p => String(p.id) === String(req.idPedido) || String(p.numero) === String(req.idPedido));
            if (pedido && pedido.transportadora) {
                let nomeTransp = pedido.transportadora;
                if (typeof _listaTransportadoras !== 'undefined') {
                    const foundTransp = _listaTransportadoras.find(t => String(t.codigo) === String(pedido.transportadora));
                    if (foundTransp) nomeTransp = foundTransp.nome;
                }
                const fullEndereco = `${pedido.endereco || '-'}${pedido.numeroEndereco ? ', ' + pedido.numeroEndereco : ''}${pedido.complemento ? ' - ' + pedido.complemento : ''} - ${pedido.bairro || '-'}, ${pedido.cidade || '-'}/${pedido.estado || '-'} - CEP: ${pedido.cep || '-'}`;
                let emb = pedido.embalagem || 'Nenhuma';
                if (emb !== 'Nenhuma' && emb.includes('/')) {
                    const p = emb.split('/');
                    if (p.length === 4) emb = `${p[0]} - ${p[1]}x${p[2]}x${p[3]}`;
                }
                const vol = pedido.volume ? ` (${pedido.volume} Vol)` : '';
                const freteContaMap = {
                    '0': '0 - CIF',
                    '1': '1 - FOB',
                    '2': '2 - Terceiros',
                    '3': '3 - Próprio Rem.',
                    '4': '4 - Próprio Dest.',
                    '9': '9 - Sem Transp.'
                };
                const fContaStr = freteContaMap[pedido.freteConta] || pedido.freteConta || '-';

                dadosEnvio = {
                    destinatario: pedido.destinatario || '',
                    transportadora: nomeTransp,
                    embalagemVol: `${emb}${vol}`,
                    valorFrete: pedido.valorFrete || '-',
                    fretePor: fContaStr,
                    enderecoCompleto: fullEndereco
                };
            }
        }

        let dadosOrcamento = null;
        if (req.idPedido) {
            const pedido = _pedidosGarantiaData.find(p => String(p.id) === String(req.idPedido) || String(p.numero) === String(req.idPedido));
            if (pedido) {
                const parsedItens = _parseItemsString(pedido.itens);
                let totalValor = 0;
                let totalPeso = _parsePeso(pedido.pesoTotal);
                const fmtBRL = v => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

                if (totalPeso === 0 && parsedItens && parsedItens.length > 0) {
                    parsedItens.forEach(i => {
                        const itemRef = String(i.cod || i.id || '').trim();
                        let pPeso = _parsePeso(i.peso || i.pesoBruto);
                        if (!pPeso && window._allProducts) {
                            const prod = window._allProducts.find(p => String(p.codigo || '').trim() === itemRef);
                            if (prod) pPeso = _parsePeso(prod.pesoBruto || prod.peso || prod.pesoLiquido);
                        }
                        totalPeso += (pPeso * parseInt(i.qtd || 1));
                    });
                }

                const itensLinhas = [];
                if (parsedItens && parsedItens.length > 0) {
                    const cleanPed = String(pedido.idPedido || pedido.numero || '').trim().replace(/^GAR-/, '');
                    parsedItens.forEach(i => {
                        const itemRef = String(i.cod || i.id || '').trim();
                        const detalhe = _itensDetalhadoGarantiaData.find(d => {
                            const dPed = String(d.idPedido || '').trim().replace(/^GAR-/, '');
                            return (cleanPed && dPed === cleanPed) && String(d.idProduto).trim() === itemRef;
                        });
                        const precoItem = parseFloat(i.preco || 0);
                        const qtdItem = parseInt(i.qtd || 1);
                        totalValor += (precoItem * qtdItem);

                        const descFinal = detalhe && detalhe.descricao ? detalhe.descricao : (i.desc || i.nome || '-');
                        const obsFinal = detalhe && detalhe.observacoes ? String(detalhe.observacoes) : '';

                        itensLinhas.push({
                            codigo: i.cod || '-',
                            descricao: descFinal,
                            observacao: obsFinal,
                            quantidade: qtdItem,
                            valorUnitarioFormatado: fmtBRL(precoItem),
                            valorTotalFormatado: fmtBRL(precoItem * qtdItem)
                        });
                    });
                }

                let freteVal = 0;
                if (pedido.valorFrete && String(pedido.freteConta) === '1') {
                    let fStr = String(pedido.valorFrete).replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '');
                    freteVal = parseFloat(fStr) || 0;
                }

                const ipiVal = totalValor * 0.0325;
                const totalFinal = totalValor + ipiVal + freteVal;

                dadosOrcamento = {
                    numero: pedido.numero || '-',
                    itens: itensLinhas,
                    pesoTotalStr: `${totalPeso.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg`,
                    totalItensFmt: fmtBRL(totalValor),
                    ipiFmt: fmtBRL(ipiVal),
                    freteVal: freteVal,
                    freteFmt: fmtBRL(freteVal),
                    totalFinalFmt: fmtBRL(totalFinal)
                };
            }
        }

        const content = [];

        // Cabeçalho
        content.push({ text: 'Solicitação de Garantia SAT-G', fontSize: 16, bold: true, color: '#4F46E5', alignment: 'center', margin: [0, 0, 0, 3] });
        content.push({ 
            text: [
                { text: 'Código: ', color: '#64748b' }, 
                { text: codigoStr, bold: true, color: '#0f172a' }, 
                { text: '   |   Data: ', color: '#64748b' }, 
                { text: dataStr, bold: true, color: '#0f172a' }
            ], 
            alignment: 'center', 
            fontSize: 9.5, 
            margin: [0, 0, 0, 10] 
        });
        content.push({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 539, y2: 0, lineWidth: 1.5, lineColor: '#e2e8f0' }], margin: [0, 0, 0, 8] });

        // 1. Dados do Cliente
        content.push(sectionHeader('Dados do Cliente', `CÓD. CLIENTE: ${req.codigoCliente || '-'}`));
        content.push(fieldCard('Cliente / Empresa', req.cliente));
        content.push({
            columns: [
                { width: '*', ...fieldCard('CPF / CNPJ', req.cpf) },
                { width: '*', ...fieldCard('Telefone / WhatsApp', phoneStr) },
                { width: '*', ...fieldCard('E-mail', req.email) }
            ],
            columnGap: 5,
            margin: [0, 4, 0, 4]
        });

        // 2. Dados de Envio
        if (dadosEnvio) {
            content.push(sectionHeader('Dados de Envio'));
            if (dadosEnvio.destinatario) {
                content.push(fieldCard('Destinatário', dadosEnvio.destinatario, { fontSize: 8.5 }));
            }
            content.push({
                columns: [
                    { width: '38%', ...fieldCard('Transportadora', dadosEnvio.transportadora) },
                    { width: '28%', ...fieldCard('Embalagem / Vol', dadosEnvio.embalagemVol, { fontSize: 8.5 }) },
                    { width: '17%', ...fieldCard('Valor Frete', dadosEnvio.valorFrete) },
                    { width: '17%', ...fieldCard('Frete por', dadosEnvio.fretePor, { fontSize: 8.5 }) }
                ],
                columnGap: 5,
                margin: [0, 0, 0, 4]
            });
            content.push(fieldCard('Endereço de Entrega Completo', dadosEnvio.enderecoCompleto, { fontSize: 8.5 }));
        }

        // 3. Equipamento com Defeito
        content.push(sectionHeader('Equipamento com Defeito'));
        content.push({
            columns: [
                { width: '40%', ...fieldCard('Equipamento (Modelo e Ano)', req.equipamento) },
                { width: '20%', ...fieldCard('Nº Série', req.numeroSerie) },
                { width: '20%', ...fieldCard('Nota Fiscal', req.notaFiscal) },
                { width: '20%', ...fieldCard('Nº Pedido', req.numeroRequisicao) }
            ],
            columnGap: 5,
            margin: [0, 0, 0, 4]
        });

        // Problema Detalhado
        content.push({
            table: {
                widths: ['*'],
                body: [[
                    {
                        stack: [
                            { text: 'PROBLEMA DETALHADO', fontSize: 6.5, bold: true, color: '#dc2626', margin: [0, 0, 0, 2] },
                            { text: String(req.problema || '-'), fontSize: 8.5, color: '#7f1d1d' }
                        ],
                        fillColor: '#fef2f2'
                    }
                ]]
            },
            layout: {
                hLineWidth: () => 0.75,
                vLineWidth: () => 0.75,
                hLineColor: () => '#fecaca',
                vLineColor: () => '#fecaca',
                paddingLeft: () => 6,
                paddingRight: () => 6,
                paddingTop: () => 4,
                paddingBottom: () => 4
            },
            margin: [0, 2, 0, 4]
        });

        // Avaliação Interna
        content.push({
            table: {
                widths: ['*'],
                body: [[
                    {
                        stack: [
                            { text: 'AVALIAÇÃO INTERNA (CONSTATAÇÃO DO PROBLEMA) *', fontSize: 6.5, bold: true, color: '#475569', margin: [0, 0, 0, 2] },
                            { text: String(req.observacao || '-'), fontSize: 8.5, color: '#1e293b' }
                        ],
                        fillColor: '#f8fafc'
                    }
                ]]
            },
            layout: {
                hLineWidth: () => 0.75,
                vLineWidth: () => 0.75,
                hLineColor: () => '#cbd5e1',
                vLineColor: () => '#cbd5e1',
                paddingLeft: () => 6,
                paddingRight: () => 6,
                paddingTop: () => 4,
                paddingBottom: () => 4
            },
            margin: [0, 2, 0, 6]
        });

        // 3.5 Mão de Obra Vinculada
        const idMoPdf = String(req.idServicoMO || '').trim();
        const servicoMoObjPdf = (idMoPdf && typeof _servicosMoData !== 'undefined')
            ? _servicosMoData.find(m => String(m.idServicoMO || '').trim() === idMoPdf)
            : null;
        const situacaoMoRawPdf = servicoMoObjPdf ? (servicoMoObjPdf.situacao || 'Em Andamento') : 'Não Possui';
        const situacaoMoUpperPdf = situacaoMoRawPdf.toUpperCase();
        const isMoCanceladoPdf = situacaoMoUpperPdf === 'CANCELADO' || situacaoMoUpperPdf === 'NÃO POSSUI' || situacaoMoUpperPdf === 'NAO POSSUI';
        const isMoAtivoPdf = !!(servicoMoObjPdf && servicoMoObjPdf.idServicoMO && !isMoCanceladoPdf);

        if (isMoAtivoPdf) {
            const deslocamentoFmt = _formatMoCurrency(servicoMoObjPdf.deslocamento);
            const valorMoFmt = _formatMoCurrency(servicoMoObjPdf.valorMO);

            content.push(sectionHeader(`Mão de Obra Vinculada: ${servicoMoObjPdf.idServicoMO}`));
            content.push({
                columns: [
                    { width: '34%', ...fieldCard('Situação', servicoMoObjPdf.situacao || 'Em Andamento') },
                    { width: '33%', ...fieldCard('Deslocamento', deslocamentoFmt) },
                    { width: '33%', ...fieldCard('Valor de Mão de Obra', valorMoFmt) }
                ],
                columnGap: 5,
                margin: [0, 0, 0, 4]
            });

            if (servicoMoObjPdf.descricao && String(servicoMoObjPdf.descricao).trim()) {
                content.push({
                    table: {
                        widths: ['*'],
                        body: [[
                            {
                                stack: [
                                    { text: 'DESCRIÇÃO DO SERVIÇO', fontSize: 6.5, bold: true, color: '#475569', margin: [0, 0, 0, 2] },
                                    { text: String(servicoMoObjPdf.descricao || '-'), fontSize: 8.5, color: '#1e293b' }
                                ],
                                fillColor: '#f8fafc'
                            }
                        ]]
                    },
                    layout: {
                        hLineWidth: () => 0.75,
                        vLineWidth: () => 0.75,
                        hLineColor: () => '#cbd5e1',
                        vLineColor: () => '#cbd5e1',
                        paddingLeft: () => 6,
                        paddingRight: () => 6,
                        paddingTop: () => 4,
                        paddingBottom: () => 4
                    },
                    margin: [0, 0, 0, 6]
                });
            }
        }

        // 4. Orçamento Vinculado
        if (dadosOrcamento) {
            content.push(sectionHeader(`Orçamento Vinculado: ${dadosOrcamento.numero}`));
            
            const tableBody = [
                [
                    { text: 'PRODUTO', style: 'tableHeader' },
                    { text: 'QTD', style: 'tableHeader', alignment: 'center' },
                    { text: 'VL. UNITÁRIO', style: 'tableHeader', alignment: 'right' },
                    { text: 'VALOR TOTAL', style: 'tableHeader', alignment: 'right' }
                ]
            ];

            if (dadosOrcamento.itens && dadosOrcamento.itens.length > 0) {
                dadosOrcamento.itens.forEach(it => {
                    const stack = [
                        { text: it.descricao, fontSize: 8.5, bold: true, color: '#1e293b' }
                    ];
                    if (it.observacao) {
                        stack.push({ text: `Obs: ${it.observacao}`, fontSize: 7.5, color: '#c2410c', bold: true });
                    }
                    stack.push({ text: `Cód: ${it.codigo}`, fontSize: 7, color: '#94a3b8' });

                    tableBody.push([
                        { stack: stack },
                        { text: String(it.quantidade), alignment: 'center', fontSize: 8.5, color: '#475569' },
                        { text: it.valorUnitarioFormatado, alignment: 'right', fontSize: 8.5, color: '#475569' },
                        { text: it.valorTotalFormatado, alignment: 'right', fontSize: 8.5, bold: true, color: '#1e293b' }
                    ]);
                });
            } else {
                tableBody.push([
                    { text: 'Nenhum item encontrado', colSpan: 4, alignment: 'center', color: '#94a3b8', fontSize: 8.5 },
                    {},
                    {},
                    {}
                ]);
            }

            // Totais
            tableBody.push([
                { text: [{ text: 'Peso Total: ', color: '#64748b' }, { text: dadosOrcamento.pesoTotalStr, bold: true, color: '#1e293b' }, { text: '   |   Total Itens:', color: '#64748b' }], colSpan: 3, fontSize: 8.5, fillColor: '#f8fafc' },
                {},
                {},
                { text: dadosOrcamento.totalItensFmt, alignment: 'right', fontSize: 8.5, bold: true, fillColor: '#f8fafc' }
            ]);

            tableBody.push([
                { text: 'IPI (3,25%):', colSpan: 3, alignment: 'right', fontSize: 8.5, bold: true, color: '#475569', fillColor: '#f8fafc' },
                {},
                {},
                { text: dadosOrcamento.ipiFmt, alignment: 'right', fontSize: 8.5, bold: true, fillColor: '#f8fafc' }
            ]);

            if (dadosOrcamento.freteVal > 0) {
                tableBody.push([
                    { text: 'Frete (FOB):', colSpan: 3, alignment: 'right', fontSize: 8.5, bold: true, color: '#475569', fillColor: '#f8fafc' },
                    {},
                    {},
                    { text: dadosOrcamento.freteFmt, alignment: 'right', fontSize: 8.5, bold: true, fillColor: '#f8fafc' }
                ]);
            }

            tableBody.push([
                { text: 'Valor Total:', colSpan: 3, alignment: 'right', fontSize: 9.5, bold: true, color: '#15803d', fillColor: '#dcfce7' },
                {},
                {},
                { text: dadosOrcamento.totalFinalFmt, alignment: 'right', fontSize: 9.5, bold: true, color: '#15803d', fillColor: '#dcfce7' }
            ]);

            content.push({
                table: {
                    headerRows: 1,
                    widths: ['*', 35, 75, 75],
                    body: tableBody
                },
                layout: {
                    hLineWidth: (i, node) => i === 0 || i === 1 || i === node.table.body.length ? 1 : 0.5,
                    vLineWidth: () => 0.5,
                    hLineColor: () => '#cbd5e1',
                    vLineColor: () => '#cbd5e1',
                    paddingLeft: () => 8,
                    paddingRight: () => 8,
                    paddingTop: () => 5,
                    paddingBottom: () => 5
                },
                margin: [0, 4, 0, 10]
            });
        }

        const docDef = {
            pageSize: 'A4',
            pageOrientation: 'portrait',
            pageMargins: [28, 28, 28, 28],
            content: content,
            styles: {
                tableHeader: {
                    fillColor: '#1e40af',
                    color: '#ffffff',
                    bold: true,
                    fontSize: 8
                }
            },
            defaultStyle: {
                fontSize: 8.5
            }
        };

        pdfMake.createPdf(docDef).download(filename);
    }

    async function _handleDownloadSatG() {
        if (!_currentSatgRowIndex) return;
        const req = _satgData.find(d => d.rowIndex === _currentSatgRowIndex);
        if (!req) return;

        const btn = document.getElementById('modal-satg-download-btn');
        const originalHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.innerHTML = `<svg class="animate-spin h-4 w-4 text-indigo-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Gerando...`;
            btn.disabled = true;
        }

        let htmlEnvio = '';
        if (req.idPedido) {
            const pedido = _pedidosGarantiaData.find(p => String(p.id) === String(req.idPedido) || String(p.numero) === String(req.idPedido));
            if (pedido && pedido.transportadora) {
                let nomeTransp = pedido.transportadora;
                if (typeof _listaTransportadoras !== 'undefined') {
                    const foundTransp = _listaTransportadoras.find(t => String(t.codigo) === String(pedido.transportadora));
                    if (foundTransp) nomeTransp = foundTransp.nome;
                }
                
                const fullEndereco = `${pedido.endereco || '-'}, ${pedido.numeroEndereco || '-'} ${pedido.complemento ? ' - ' + pedido.complemento : ''} - ${pedido.bairro || '-'}, ${pedido.cidade || '-'}/${pedido.estado || '-'} - CEP: ${pedido.cep || '-'}`;
                let emb = pedido.embalagem || 'Nenhuma';
                if (emb !== 'Nenhuma' && emb.includes('/')) {
                    const p = emb.split('/');
                    if (p.length === 4) {
                        emb = `${p[0]} - ${p[1]}x${p[2]}x${p[3]}`;
                    }
                }
                const vol = pedido.volume ? ` (${pedido.volume} Vol)` : '';
                  const freteContaMap = {
                      '0': '0 - CIF',
                      '1': '1 - FOB',
                      '2': '2 - Terceiros',
                      '3': '3 - Próprio Rem.',
                      '4': '4 - Próprio Dest.',
                      '9': '9 - Sem Transp.'
                  };
                  const fContaStr = freteContaMap[pedido.freteConta] || pedido.freteConta || '-';


                htmlEnvio = `
                <div class="section">
                    <div class="section-title">Dados de Envio</div>
                    ${pedido.destinatario ? `
                    <div class="grid" style="margin-bottom: 8px;">
                        <div class="field" style="flex: 1;">
                            <span class="field-label">Destinatário</span>
                            <span class="field-value">${pedido.destinatario}</span>
                        </div>
                    </div>` : ''}
                    <div class="grid" style="margin-bottom: 8px;">
                        <div class="field" style="flex: 2;">
                            <span class="field-label">Transportadora</span>
                            <span class="field-value">${nomeTransp}</span>
                        </div>
                        <div class="field" style="flex: 1.5; white-space: nowrap;">
                            <span class="field-label">Embalagem / Vol</span>
                            <span class="field-value" style="font-size: 11px;">${emb}${vol}</span>
                        </div>
                        <div class="field" style="flex: 1;">
                            <span class="field-label">Valor Frete</span>
                              <span class="field-value">${pedido.valorFrete || '-'}</span>
                          </div>
                          <div class="field" style="flex: 1;">
                              <span class="field-label">Frete por</span>
                              <span class="field-value" style="font-size: 11px;">${fContaStr}</span>
                          </div>
                    </div>
                    <div class="grid">
                        <div class="field" style="flex: 1;">
                            <span class="field-label">Endereço de Entrega Completo</span>
                            <span class="field-value" style="font-size: 11px;">${fullEndereco}</span>
                        </div>
                    </div>
                </div>
                `;
            }
        }

        const wrapper = document.createElement('div');
        wrapper.innerHTML = `
            <style>
                .pdf-body { font-family: Arial, sans-serif; margin: 0; padding: 20px; color: #333; background: white; }
                .header { text-align: center; margin-bottom: 20px; padding-bottom: 10px; border-bottom: 2px solid #ddd; }
                .header h1 { margin: 0; color: #4F46E5; }
                .header p { margin: 5px 0; color: #666; }
                .section { margin-bottom: 8px; }
                .section-title { font-size: 11px; text-transform: uppercase; color: #666; border-bottom: 1px solid #eee; padding-bottom: 2px; margin-bottom: 6px; }
                .grid { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
                .field { flex: 1; min-width: auto; background: #f9f9f9; padding: 4px 8px; border-radius: 5px; }
                .field-label { font-size: 9px; text-transform: uppercase; color: #888; margin-bottom: 0px; display: block; font-weight: bold; }
                .field-value { font-size: 12px; font-weight: bold; }
                .problema-box { background: #fef2f2; border: 1px solid #fecaca; padding: 8px; border-radius: 5px; margin-top: 6px; }
                .problema-label { font-size: 9px; text-transform: uppercase; color: #dc2626; margin-bottom: 0px; display: block; font-weight: bold; }
            </style>
            <div class="pdf-body">
                <div class="header">
                    <h1>Solicitação de Garantia SAT-G</h1>
                    <p>Código: <b>${req.codigo || '-'}</b> &nbsp;|&nbsp; Data: <b>${req.data ? (req.data.includes(' ') ? req.data.split(':').slice(0, 2).join(':') : req.data) : '-'}</b></p>
                </div>
                
                <div class="section">
                    <div class="section-title" style="display: flex; justify-content: space-between; align-items: center;">
                        <span>Dados do Cliente</span>
                        <span style="font-size: 11px; font-weight: normal; color: #4b5563; text-transform: uppercase;">Cód. Cliente: <b style="color: #111827;">${req.codigoCliente || '-'}</b></span>
                    </div>
                    <div class="grid" style="margin-bottom: 6px;">
                        <div class="field" style="flex: 1;">
                            <span class="field-label">Cliente / Empresa</span>
                            <span class="field-value">${req.cliente || '-'}</span>
                        </div>
                    </div>
                    <div class="grid">
                        <div class="field" style="flex: 1; min-width: 140px;">
                            <span class="field-label">CPF / CNPJ</span>
                            <span class="field-value">${req.cpf || '-'}</span>
                        </div>
                        <div class="field" style="flex: 1; min-width: 140px;">
                            <span class="field-label">Telefone / WhatsApp</span>
                            <span class="field-value">${req.telefone ? _formatPhoneBR(req.telefone) : '-'}</span>
                        </div>
                        <div class="field" style="flex: 1.5; min-width: 150px;">
                            <span class="field-label">E-mail</span>
                            <span class="field-value">${req.email || '-'}</span>
                        </div>
                    </div>
                </div>

                ${htmlEnvio}

                <div class="section">
                    <div class="section-title">Equipamento com Defeito</div>
                    <div class="grid">
                        <div class="field" style="flex: 2;">
                            <span class="field-label">Equipamento (Modelo e Ano)</span>
                            <span class="field-value">${req.equipamento || '-'}</span>
                        </div>
                        <div class="field">
                            <span class="field-label">Nº Série</span>
                            <span class="field-value">${req.numeroSerie || '-'}</span>
                        </div>
                        <div class="field">
                            <span class="field-label">Nota Fiscal</span>
                            <span class="field-value">${req.notaFiscal || '-'}</span>
                        </div>
                        <div class="field">
                            <span class="field-label">Nº Pedido</span>
                            <span class="field-value">${req.numeroRequisicao || '-'}</span>
                        </div>
                    </div>
                    
                    <div class="problema-box">
                        <span class="problema-label">Problema Detalhado</span>
                        <div style="font-size: 14px; white-space: pre-wrap;">${req.problema || '-'}</div>
                    </div>
                    
                    <div class="problema-box" style="background: #f8fafc; border-color: #cbd5e1; margin-top: 15px;">
                        <span class="problema-label" style="color: #475569;">Avaliação Interna (Constatação do Problema) *</span>
                        <div style="font-size: 14px; white-space: pre-wrap;">${req.observacao || '-'}</div>
                    </div>
                </div>
                
                ${_getMoPrintHtml(req, false)}
                
                ${_getPedidoPrintHtml(req.idPedido)}
            </div>
        `;

        const filename = `SAT-G: ${req.codigo || '0000'} - ${req.cliente || 'Empresa'}.pdf`;

        // Se a biblioteca pdfMake estiver carregada, gera o PDF em formato vetorial com TEXTO 100% SELECIONÁVEL
        if (typeof pdfMake !== 'undefined') {
            try {
                _downloadSatGPdfMake(req, filename);
                if (btn) {
                    btn.innerHTML = originalHtml;
                    btn.disabled = false;
                }
                return;
            } catch (errPdfMake) {
                console.warn("[SAT-G PDF] Erro ao gerar com pdfMake, tentando fallback com html2pdf:", errPdfMake);
            }
        }

        if (typeof html2pdf !== 'undefined') {
            html2pdf().set({
                margin:       10,
                filename:     filename,
                image:        { type: 'jpeg', quality: 0.98 },
                html2canvas:  { scale: 2, useCORS: true, allowTaint: true, logging: true },
                jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
            }).from(wrapper).save().then(() => {
                if (btn) {
                    btn.innerHTML = originalHtml;
                    btn.disabled = false;
                }
            }).catch(err => {
                console.error("Erro ao gerar PDF:", err);
                alert("Erro ao gerar PDF.");
                if (btn) {
                    btn.innerHTML = originalHtml;
                    btn.disabled = false;
                }
            });
        } else {
            alert('A biblioteca html2pdf não foi carregada. Tente recarregar a página.');
            if (btn) {
                btn.innerHTML = originalHtml;
                btn.disabled = false;
            }
        }
    }

    function _openCloneSatgModal(sourceReq) {
        if (!sourceReq) return;
        const now = new Date();
        const dataAtualBr = `${now.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} ${now.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
        const draftReq = {
            ...sourceReq,
            rowIndex: null,
            codigo: '',
            data: dataAtualBr,
            status: 'EM ANALISE',
            retornoItem: 'EM ANALISE',
            idRetornoItem: '',
            servicoMO: '',
            idServicoMO: '',
            idPedido: '',
            pedidoGerado: '',
            finalizado: '',
            fotos: '',
            _isCloneDraft: true,
            _clonedFromCodigo: sourceReq.codigo || '',
            _clonedFromIdPedido: sourceReq.idPedido || sourceReq.pedidoGerado || ''
        };
        _openSatgModal(draftReq, false);
    }

    async function _cloneLinkedOrcamentoForSatg(sourcePedidoId, novoSatgCodigo, newSatgRowIndex, draftSatg) {
        let sourcePedido = _findPedidoVinculado(sourcePedidoId);
        if (!sourcePedido || _itensDetalhadoGarantiaData.length === 0) {
            const [pedRes, detRes] = await Promise.all([
                !sourcePedido ? fetch(API_URLS.GARANTIA_PEDIDO) : Promise.resolve(null),
                _itensDetalhadoGarantiaData.length === 0 ? fetch(API_URLS.GARANTIA_ITENS_DETALHE).catch(() => ({ ok: false })) : Promise.resolve(null)
            ]);
            if (pedRes && pedRes.ok) {
                const pedData = await pedRes.json();
                const pData = Array.isArray(pedData) ? pedData : (pedData.data || []);
                pData.reverse();
                _pedidosGarantiaData = pData;
                sourcePedido = _findPedidoVinculado(sourcePedidoId);
            }
            if (detRes && detRes.ok) {
                const detData = await detRes.json();
                _itensDetalhadoGarantiaData = detData.data || [];
            }
        }

        if (!sourcePedido) {
            throw new Error(`Orçamento original (${sourcePedidoId}) não encontrado para clonagem.`);
        }

        const parsedItems = _parseItemsString(sourcePedido.itens || '');
        // Garante que nenhum item clonado entre como EM PRODUÇÃO na Linha de Produção
        const clonedItensStr = parsedItems.map(item => {
            const qtdNum = parseFloat(item.qtd || 0) || 0;
            const precoNum = parseFloat(item.preco || 0) || 0;
            return `(${item.cod || item.desc}, ${qtdNum.toFixed(2)}, ${precoNum.toFixed(2)}|FINALIZADO)`;
        }).join(' ');

        const totalItensNum = parsedItems.reduce((acc, it) => acc + ((parseFloat(it.qtd || 0) || 0) * (parseFloat(it.preco || 0) || 0)), 0);
        const fmtBr = (n) => Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

        const hoje = new Date();
        const hojeIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
        const newPedidoId = 'GAR-' + Math.floor(Date.now() / 1000).toString();

        const pedidoPayload = {
            idCliente: draftSatg.codigoCliente || sourcePedido.codigoCliente || '',
            nomeContato: draftSatg.cliente || sourcePedido.cliente || '',
            cpfCnpj: draftSatg.cpf || sourcePedido.cpfCnpj || '',
            numero: newPedidoId,
            data: hojeIso,
            situacao: 'EM ANALISE',
            totalProdutos: fmtBr(totalItensNum),
            totalPedido: fmtBr(totalItensNum * 1.0325),
            idNotaFiscal: '',
            equipamento: sourcePedido.equipamento || draftSatg.equipamento || draftSatg.produto || '',
            itens: clonedItensStr,
            observacao: sourcePedido.observacao || '',
            avaliacao: sourcePedido.avaliacao || '',
            destinatario: sourcePedido.destinatario || '',
            transportadora: sourcePedido.transportadora || '',
            volume: sourcePedido.volume || '',
            pesoTotal: sourcePedido.pesoTotal || '',
            valorFrete: sourcePedido.valorFrete || '',
            cep: sourcePedido.cep || '',
            endereco: sourcePedido.endereco || '',
            numeroEndereco: sourcePedido.numeroEndereco || '',
            complemento: sourcePedido.complemento || '',
            bairro: sourcePedido.bairro || '',
            cidade: sourcePedido.cidade || '',
            estado: sourcePedido.estado || '',
            embalagem: sourcePedido.embalagem || '',
            freteConta: (sourcePedido.freteConta !== undefined && sourcePedido.freteConta !== null) ? String(sourcePedido.freteConta) : ''
        };

        const pedCreateRes = await fetch(API_URLS.GARANTIA_PEDIDO, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pedidoPayload)
        });
        if (!pedCreateRes.ok) {
            throw new Error('Falha ao criar orçamento clonado.');
        }
        const pedCreateData = await pedCreateRes.json();
        const createdPedidoId = pedCreateData.idPedido || newPedidoId;

        const cleanSourceRef = String(sourcePedido.idPedido || sourcePedido.numero || sourcePedidoId || '').trim().replace(/^GAR-/, '');
        const customDetails = _itensDetalhadoGarantiaData
            .filter(d => String(d.idPedido || '').trim().replace(/^GAR-/, '') === cleanSourceRef)
            .map(d => ({
                idProduto: d.idProduto,
                descricao: d.descricao || '',
                observacoes: d.observacoes || ''
            }));
        if (customDetails.length > 0) {
            await fetch(API_URLS.GARANTIA_ITENS_DETALHE, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idPedido: createdPedidoId, itensDetalhado: customDetails })
            }).catch(errDet => console.warn('Erro ao clonar detalhes customizados do orçamento:', errDet));
        }

        if (newSatgRowIndex) {
            const linkRes = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    rowIndex: newSatgRowIndex,
                    idPedido: createdPedidoId
                })
            });
            if (!linkRes.ok) {
                throw new Error(`Orçamento ${createdPedidoId} criado, mas falhou ao vincular na SAT-G ${novoSatgCodigo}.`);
            }
        } else {
            throw new Error(`Orçamento ${createdPedidoId} criado, mas não foi possível localizar a linha da SAT-G ${novoSatgCodigo} para vincular.`);
        }

        return createdPedidoId;
    }

    async function _saveClonedSatgDraft(draftReq) {
        if (!draftReq || !draftReq._isCloneDraft) return;

        const obsVal = document.getElementById('satg-modal-observacao')?.value?.trim() || '';
        const acaoVal = document.getElementById('satg-modal-acao-pecas')?.value?.trim() || '';
        draftReq.observacao = obsVal;
        draftReq.acaoPecas = acaoVal;

        const btnSalvar = _btnSalvarObsSatg || document.getElementById('btn-salvar-obs-satg');
        const originalText = btnSalvar ? btnSalvar.innerText : 'Salvar SAT';
        if (btnSalvar) {
            btnSalvar.innerText = 'Salvando SAT...';
            btnSalvar.disabled = true;
        }

        try {
            const createUrl = API_URLS.GARANTIA_SATG_CREATE || `${API_URLS.GARANTIA_SATG}/public-submit`;
            const createRes = await fetch(createUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    cliente: draftReq.cliente || '',
                    cpf: draftReq.cpf || '',
                    nomeContato: draftReq.nomeContato || '',
                    telefone: draftReq.telefone || '',
                    email: draftReq.email || '',
                    revenda: draftReq.revenda || '',
                    localRevenda: draftReq.localRevenda || '',
                    equipamento: draftReq.equipamento || draftReq.produto || '',
                    numeroSerie: draftReq.numeroSerie || '',
                    numeroRequisicao: draftReq.numeroRequisicao || '',
                    notaFiscal: draftReq.notaFiscal || '',
                    dataCompra: draftReq.dataCompra || '',
                    dataEntregaTecnica: draftReq.dataEntregaTecnica || '',
                    aplicacao: draftReq.aplicacao || '',
                    chassiEndereco: draftReq.chassiEndereco || '',
                    emOperacao: draftReq.emOperacao || '',
                    dataParada: draftReq.dataParada || '',
                    dataUltimaPreventiva: draftReq.dataUltimaPreventiva || '',
                    sintoma: draftReq.sintoma || '',
                    problema: draftReq.problema || '',
                    preDiagnostico: draftReq.preDiagnostico || '',
                    ondeEstaProblema: draftReq.ondeEstaProblema || '',
                    tipoEquipamento: draftReq.tipoEquipamento || '',
                    codigoCliente: draftReq.codigoCliente || '',
                    responsavel: draftReq.responsavel || '',
                    observacao: obsVal,
                    acaoPecas: acaoVal,
                    observacaoSatg: draftReq.observacaoSatg || ''
                })
            });

            const createData = await createRes.json();
            if (!createRes.ok || createData.error) {
                throw new Error(createData.message || 'Erro ao criar SAT-G clonada.');
            }

            const novoCodigo = createData.codigo || '';
            let newRowIndex = createData.rowIndex || null;

            // Fallback caso o servidor remoto ainda não retorne rowIndex ou não persista observacao/acaoPecas no public-submit
            if (!newRowIndex && novoCodigo) {
                const listRes = await fetch(API_URLS.GARANTIA_SATG);
                if (listRes.ok) {
                    const rows = await listRes.json();
                    const found = Array.isArray(rows)
                        ? rows.find(r => String(r.codigo || '').trim() === String(novoCodigo).trim())
                        : null;
                    if (found) newRowIndex = found.rowIndex;
                }
            }

            if (newRowIndex && (obsVal || acaoVal || draftReq.observacaoSatg)) {
                await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        rowIndex: newRowIndex,
                        observacao: obsVal,
                        acaoPecas: acaoVal,
                        observacaoSatg: draftReq.observacaoSatg || ''
                    })
                }).catch(errUp => console.warn('Aviso ao complementar campos extras na SAT clonada:', errUp));
            }

            let clonedPedidoId = '';
            if (draftReq._clonedFromIdPedido) {
                const wantsCloneOrder = confirm(
                    `Nova SAT-G criada com sucesso: ${novoCodigo}!\n\n` +
                    `A SAT original possui o orçamento ${draftReq._clonedFromIdPedido}.\n` +
                    `Deseja clonar o orçamento também (com situação "EM ANALISE" e sem enviar itens à Linha de Produção)?`
                );
                if (wantsCloneOrder) {
                    try {
                        clonedPedidoId = await _cloneLinkedOrcamentoForSatg(
                            draftReq._clonedFromIdPedido,
                            novoCodigo,
                            newRowIndex,
                            draftReq
                        );
                    } catch (errPed) {
                        console.error('Erro ao clonar orçamento vinculado:', errPed);
                        alert(`SAT-G ${novoCodigo} foi criada, mas houve falha ao clonar o orçamento: ${errPed.message}`);
                    }
                }
            }

            _closeSatgModal();
            // Força recarga completa de SatG, PedidosGarantia e ItensDetalhado (ignora promise antiga em voo)
            await _fetchSatGData(false, true);

            if (clonedPedidoId) {
                alert(`SAT-G clonada (${novoCodigo}) e Orçamento clonado (${clonedPedidoId} - EM ANALISE) criados com sucesso!\n\nO orçamento clonado será aberto agora para você conferir ou editar.`);
                await _openEditPedidoForm(clonedPedidoId);
            } else {
                alert(`Nova SAT-G clonada criada com sucesso: ${novoCodigo}!`);
            }
        } catch (err) {
            console.error('Erro ao salvar SAT-G clonada:', err);
            alert('Falha ao criar SAT-G clonada: ' + err.message);
        } finally {
            if (btnSalvar) {
                btnSalvar.innerText = originalText;
                btnSalvar.disabled = false;
            }
        }
    }

    async function _updateSatgStatus(status = null, isFromCreatePedido = false) {
        if (!_currentSatgRowIndex) return;
        
        const observacao = document.getElementById('satg-modal-observacao').value.trim();
        
        const payload = { rowIndex: _currentSatgRowIndex };
        if (status) payload.status = status;
        if (observacao !== undefined) payload.observacao = observacao;
        const elAcaoPecas = document.getElementById('satg-modal-acao-pecas');
        if (elAcaoPecas) payload.acaoPecas = elAcaoPecas.value.trim();

        const reqActual = _satgData.find(d => d.rowIndex === _currentSatgRowIndex);
        if (status && reqActual && status !== reqActual.status) {
            const newHistoryJson = _appendSatgStatusChange(reqActual, {
                campo: 'Garantia',
                de: reqActual.status || 'EM ANALISE',
                para: status,
                texto: `Garantia avaliada como ${status}`
            });
            payload.finalizado = newHistoryJson;
        }

        if (status === 'APROVADO' || status === 'RECUSADO' || status === 'NÃO QUALIDADE') {
            const respSelect = document.getElementById('satg-modal-responsavel-select');
            if (respSelect && respSelect.value) {
                payload.responsavel = respSelect.value;
            } else {
                try {
                    const userInfo = JSON.parse(localStorage.getItem('userInfo') || '{}');
                    payload.responsavel = userInfo.codigo || userInfo.id || userInfo.nome || '';
                } catch (e) {}
            }
        } else if (status === 'EM ANALISE') {
            payload.responsavel = '';
        }

        const btnToUpdate = status === 'RECUSADO' ? _btnRecusarSatg : _btnSalvarObsSatg;
        const originalText = btnToUpdate.innerText;
        btnToUpdate.innerText = 'Salvando...';
        btnToUpdate.disabled = true;

        try {
            const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error('Erro ao atualizar SatG');
            
            if (status !== 'APROVADO' && !isFromCreatePedido) {
                alert('Atualizado com sucesso!');
                _closeSatgModal();
                _fetchSatGData(); // Recarrega os dados
            }
        } catch (error) {
            console.error('Erro:', error);
            alert('Falha ao atualizar. Tente novamente.');
            throw error; // Re-throw para parar o aprovar se falhar
        } finally {
            btnToUpdate.innerText = originalText;
            btnToUpdate.disabled = false;
        }
    }

    function _handleAprovarPedidoSatg() {
        const reqActual = _satgData.find(d => d.rowIndex === _currentSatgRowIndex);
        const currentSt = reqActual ? String(reqActual.status || '').toUpperCase() : '';
        const targetStatus = currentSt.includes('QUALIDADE') ? 'NÃO QUALIDADE' : 'APROVADO';

        // Atualiza a planilha primeiro preservando NÃO QUALIDADE ou definindo APROVADO e a observação
        _updateSatgStatus(targetStatus, true).then(() => {
            // Agora preenche o formulário de "Criar Pedido" com os dados do cliente e redireciona a view
            const req = _satgData.find(d => d.rowIndex === _currentSatgRowIndex);
            if (req) {
                if (_inputCodCliente) _inputCodCliente.value = req.codigoCliente || '';
                if (_inputCodCliente) _inputCodCliente.value = req.codigoCliente || '';
                _inputCliente.value = req.cliente || '';
                _inputCpfCnpj.value = req.cpf || '';
                _inputNumero.value = ''; // Começa vazio para gerar um novo ID, se quiser manter usar req.idPedido
                _inputIdNota.value = ''; // NF-e Garantia nasce vazia para não misturar com a NF antiga de origem
                
                _inputObservacao.value = req.problema || '';
                _inputAvaliacao.value = document.getElementById('satg-modal-observacao').value.trim();
                
                // NOVO: Adiciona o equipamento no campo próprio e deixa os itens vazios
                const reqEqValue = req.equipamento || req.produto || '';
                const reqEqSelect = document.getElementById('garantia-equipamento');
                if (reqEqValue && !Array.from(reqEqSelect.options).some(opt => opt.value === reqEqValue)) {
                    const newReqOpt = document.createElement('option');
                    newReqOpt.value = reqEqValue;
                    newReqOpt.text = reqEqValue;
                    reqEqSelect.add(newReqOpt);
                }
                reqEqSelect.value = reqEqValue;
                
                // Lista vazia para o usuário preencher com as peças
                _currentOrderItems = [];
                _renderOrderItems();
                // Salva os dados do request para mostrar no botão do form
                _currentSatgReqForOrder = req;
            }
            
            _closeSatgModal();
            _fetchSatGData(); // Tira o aprovado da lista
            _showView('form'); // Mostra a tela de criar pedido
        }).catch(err => {
            // Se falhou ao atualizar, o erro foi logado e o modal continua aberto
            console.error("Falhou ao aprovar Sat-G", err);
        });
    }

    /**
     * Abre o modal de Detalhes do Pedido Garantia
     */
    async function _openPedidoGarantiaModal(idPedido, isReadOnly = false) {
        if (!_modalPedidoGarantiaDetalhes) {
            _cacheDomElements();
        }
        if (!_modalPedidoGarantiaDetalhes) {
            _modalPedidoGarantiaDetalhes = document.getElementById('modal-pedido-garantia-detalhes');
        }
        if (!_modalPedidoGarantiaDetalhes) return;

        const btnFecharX = document.getElementById('btn-fechar-modal-pedido-garantia');
        if (btnFecharX) {
            btnFecharX.onclick = () => {
                _modalPedidoGarantiaDetalhes.classList.add('hidden');
            };
        }
        const btnFecharFooter = document.getElementById('btn-fechar-modal-pedido-garantia-footer');
        if (btnFecharFooter) {
            btnFecharFooter.onclick = () => {
                _modalPedidoGarantiaDetalhes.classList.add('hidden');
            };
        }

        if (!_modalPedidoGarantiaDetalhes._backdropBound) {
            _modalPedidoGarantiaDetalhes._backdropBound = true;
            _modalPedidoGarantiaDetalhes.addEventListener('click', (e) => {
                if (e.target === _modalPedidoGarantiaDetalhes) {
                    _modalPedidoGarantiaDetalhes.classList.add('hidden');
                }
            });
        }
        
        const refStr = String(idPedido);
        
        let modalTitleId = idPedido;
        const satgAssociadoTitle = _satgData.find(s => String(s.idPedido) === refStr);
        if (satgAssociadoTitle && satgAssociadoTitle.codigo) {
            modalTitleId = satgAssociadoTitle.codigo;
        }
        document.getElementById('modal-pedido-garantia-id').innerText = modalTitleId;

        let pedido = _pedidosGarantiaData.find(p => 
            String(p.idPedido || '') === refStr || 
            String(p.numero || '') === refStr || 
            String(p.id || '') === refStr
        );

        if (!pedido) {
            document.getElementById('modal-pedido-garantia-cliente').innerText = 'Carregando...';
            document.getElementById('modal-pedido-garantia-cpf').innerText = '-';
            document.getElementById('modal-pedido-garantia-data').innerText = '-';
            document.getElementById('modal-pedido-garantia-situacao').innerText = '-';
            document.getElementById('modal-pedido-garantia-equipamento').innerText = '-';
            document.getElementById('modal-pedido-garantia-itens').innerText = '-';
            _modalPedidoGarantiaDetalhes.classList.remove('hidden');

            // Tenta buscar os dados se a aba pedidos ainda não foi carregada
            await _fetchPedidosGarantiaData();
            
            pedido = _pedidosGarantiaData.find(p => 
                String(p.idPedido || '') === refStr || 
                String(p.numero || '') === refStr || 
                String(p.id || '') === refStr
            );
        }
        
        if (pedido) {
            let equipamento = pedido.equipamento || pedido.produto || '';
            // Se o pedido é antigo e não tem equipamento salvo, tenta pegar do Sat-G associado
            if (!equipamento || equipamento === '-') {
                if (satgAssociadoTitle) equipamento = satgAssociadoTitle.equipamento || satgAssociadoTitle.produto || '';
            }

            document.getElementById('modal-pedido-garantia-cliente').innerText = pedido.cliente || '-';
            document.getElementById('modal-pedido-garantia-cpf').innerText = pedido.cpfCnpj || pedido.cpf || '-';
            document.getElementById('modal-pedido-garantia-data').innerText = pedido.data ? pedido.data.split(' ')[0] : '-';
            document.getElementById('modal-pedido-garantia-situacao').innerText = pedido.situacao || '-';
            document.getElementById('modal-pedido-garantia-equipamento').innerText = equipamento || '-';
            document.getElementById('modal-pedido-garantia-itens').innerHTML = _renderItensGarantiaHTML(pedido.itens, pedido.idPedido || pedido.numero);
        } else {
            document.getElementById('modal-pedido-garantia-cliente').innerText = 'Não encontrado';
        }

        const btnEditar = _btnEditarPedidoGarantia || document.getElementById('btn-editar-pedido-garantia');
        if (btnEditar) {
            if (isReadOnly) {
                btnEditar.classList.add('hidden');
            } else {
                btnEditar.classList.remove('hidden');
                btnEditar.onclick = () => {
                    _openEditPedidoForm(idPedido);
                };
            }
        }

        _modalPedidoGarantiaDetalhes.classList.remove('hidden');
    }

    /**
     * Parseia a string de itens e retorna HTML formatado
     */
    function _renderItensGarantiaHTML(itensStr, pedidoId = '') {
        if (!itensStr || itensStr.trim() === '') {
            return '<span class="text-gray-500 italic">Nenhum item adicionado</span>';
        }
        
        const regex = /\(([^)]+)\)/g;
        let match;
        const items = [];
        while ((match = regex.exec(itensStr)) !== null) {
            items.push(match[1]);
        }

        if (items.length === 0) {
            return `<span class="text-gray-700 whitespace-pre-line">${itensStr.replace(/\|/g, '\n')}</span>`;
        }

        let html = `
        <div class="overflow-x-auto bg-white rounded-xl border border-gray-100 shadow-sm mt-2">
            <table class="min-w-full divide-y divide-gray-100 text-sm text-left">
                <thead class="bg-gray-50/50">
                    <tr>
                        <th class="px-5 py-4 text-xs font-black text-gray-400 uppercase tracking-widest w-full">Produto</th>
                        <th class="px-5 py-4 text-xs font-black text-gray-400 uppercase tracking-widest whitespace-nowrap text-right">Valor</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-100/80">
        `;
        
        items.forEach((itemStr, index) => {
            const parts = itemStr.split(',');
            let codigo = parts[0] ? parts[0].trim() : '-';
            let precoEStatus = parts[2] ? parts[2].trim() : '-';
            
            // Extrai o preço (tira o status se tiver)
            let precoStr = precoEStatus;
            if (precoEStatus.includes('|')) {
                precoStr = precoEStatus.split('|')[0].trim();
            } else if (precoEStatus.includes(' ')) {
                const splitPS = precoEStatus.split(' ');
                precoStr = splitPS[0].trim();
            }
            
            let precoFormatado = '-';
            if (precoStr && !isNaN(parseFloat(precoStr))) {
                precoFormatado = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(parseFloat(precoStr));
            }
            
            // Busca dados do produto no cache
            let nomeProduto = codigo;
            let imgSrc = "https://placehold.co/48x48/e2e8f0/64748b?text=...";
            if (window._allProducts) {
                const prod = window._allProducts.find(p => String(p.codigo || '').trim() === codigo);
                if (prod) {
                    if (prod.descricao) nomeProduto = prod.descricao;
                    if (prod.url_imagens_externas && prod.url_imagens_externas.length > 0) {
                        imgSrc = prod.url_imagens_externas[0];
                    } else if (prod.imagem) {
                        imgSrc = prod.imagem;
                    }
                }
            }

            // Descrição personalizada se disponível
            let customDescHtml = '';
            if (pedidoId && _itensDetalhadoGarantiaData && _itensDetalhadoGarantiaData.length > 0) {
                const cleanPed = String(pedidoId || '').trim().replace(/^GAR-/, '');
                const detalhe = _itensDetalhadoGarantiaData.find(d => {
                    const dPed = String(d.idPedido || '').trim().replace(/^GAR-/, '');
                    const dProd = String(d.idProduto || '').trim();
                    return dPed === cleanPed && dProd === codigo;
                });
                if (detalhe && (detalhe.descricao || detalhe.observacoes)) {
                    customDescHtml = `
                        <div class="mt-2 bg-yellow-50 border border-yellow-200/60 rounded px-2.5 py-1.5 text-xs text-left max-w-sm">
                            ${detalhe.descricao ? `<div class="text-yellow-900 leading-tight"><span class="font-bold text-yellow-800">Desc. Customizada:</span> ${detalhe.descricao}</div>` : ''}
                            ${detalhe.observacoes ? `<div class="text-yellow-900 leading-tight mt-1"><span class="font-bold text-yellow-800">Obs:</span> ${detalhe.observacoes}</div>` : ''}
                        </div>
                    `;
                }
            }

            html += `
                <tr class="hover:bg-gray-50/80 transition-all duration-200">
                    <td class="px-5 py-4">
                        <div class="flex items-center gap-4">
                            <button type="button" title="Clique para ampliar a imagem" 
                                onclick="document.getElementById('generic-image-modal-img').src='${imgSrc}'; document.getElementById('generic-image-modal').classList.remove('hidden'); document.getElementById('generic-image-modal').classList.add('flex');"
                                class="focus:outline-none rounded-xl focus:ring-2 focus:ring-blue-500 overflow-hidden ring-1 ring-gray-200 shadow-sm transition-transform hover:scale-105 active:scale-95 bg-white">
                                <img src="${imgSrc}" 
                                     alt="${nomeProduto}" class="w-14 h-14 object-cover cursor-zoom-in"
                                     onerror="this.src='https://placehold.co/48x48/e2e8f0/64748b?text=?'">
                            </button>
                            <div class="flex flex-col justify-center">
                                <p class="font-bold text-gray-800 text-sm leading-tight">${nomeProduto}</p>
                                <div class="flex items-center gap-2 mt-1">
                                    <span class="text-xs font-semibold text-gray-400 bg-gray-100 px-2 py-0.5 rounded-md tracking-wide">${codigo}</span>
                                </div>
                                ${customDescHtml}
                            </div>
                        </div>
                    </td>
                    <td class="px-5 py-4 text-right">
                        <span class="font-bold text-gray-700 whitespace-nowrap text-[15px]">${precoFormatado}</span>
                    </td>
                </tr>
            `;
        });
        
        html += `
                </tbody>
            </table>
        </div>`;
        return html;
    }

    function _switchSatgModalTab(tab = 'manual') {
        const tabManual = document.getElementById('tab-satg-obs-manual');
        const tabHist = document.getElementById('tab-satg-obs-historico');
        const panelManual = document.getElementById('satg-obs-manual-panel');
        const panelHist = document.getElementById('satg-obs-historico-panel');

        if (!tabManual || !tabHist || !panelManual || !panelHist) return;

        if (tab === 'historico') {
            tabHist.classList.remove('border-transparent', 'text-gray-500', 'hover:bg-gray-100');
            tabHist.classList.add('border-blue-600', 'text-blue-600', 'bg-white', 'shadow-sm');

            tabManual.classList.remove('border-blue-600', 'text-blue-600', 'bg-white', 'shadow-sm');
            tabManual.classList.add('border-transparent', 'text-gray-500', 'hover:bg-gray-100');

            panelManual.classList.add('hidden');
            panelHist.classList.remove('hidden');
        } else {
            tabManual.classList.remove('border-transparent', 'text-gray-500', 'hover:bg-gray-100');
            tabManual.classList.add('border-blue-600', 'text-blue-600', 'bg-white', 'shadow-sm');

            tabHist.classList.remove('border-blue-600', 'text-blue-600', 'bg-white', 'shadow-sm');
            tabHist.classList.add('border-transparent', 'text-gray-500', 'hover:bg-gray-100');

            panelHist.classList.add('hidden');
            panelManual.classList.remove('hidden');
        }
    }

    function _renderSatgStatusHistory(history) {
        const container = document.getElementById('satg-status-history');
        if (!container) return;

        if (!history || history.length === 0) {
            container.innerHTML = `
                <div class="flex flex-col items-center justify-center py-10 text-gray-400 text-center">
                    <svg class="w-12 h-12 mb-2 opacity-40 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                    <p class="text-sm font-semibold text-gray-600">Nenhuma alteração de status registrada.</p>
                    <p class="text-xs text-gray-400 mt-1 max-w-xs">As alterações de Garantia, Orçamento, Retorno, Serviço e Finalização aparecerão aqui automaticamente.</p>
                </div>
            `;
            return;
        }

        const html = history.map((entry) => {
            let data = '';
            let usuario = 'Sistema';
            let campo = 'Status';
            let texto = '';

            if (typeof entry === 'object' && entry !== null) {
                data = entry.data || entry.date || '';
                usuario = entry.usuario || entry.user || 'Sistema';
                campo = entry.campo || 'Status';
                texto = entry.texto || entry.text || '';
            } else if (typeof entry === 'string') {
                texto = entry;
                if (entry.includes(' - ')) {
                    const parts = entry.split(' - ');
                    data = parts[0];
                    texto = parts.slice(1).join(' - ');
                }
            }

            let badgeBg = 'bg-gray-100 text-gray-700 border-gray-200';
            let iconSvg = '<svg class="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>';

            const campoUpper = String(campo).toUpperCase();
            const textoUpper = String(texto).toUpperCase();

            if (campoUpper.includes('GARANTIA')) {
                badgeBg = 'bg-blue-50 text-blue-700 border-blue-200';
                iconSvg = '<svg class="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>';
            } else if (campoUpper.includes('ORÇAMENTO') || campoUpper.includes('ORCAMENTO')) {
                badgeBg = 'bg-amber-50 text-amber-700 border-amber-200';
                iconSvg = '<svg class="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"/></svg>';
            } else if (campoUpper.includes('RETORNO')) {
                badgeBg = 'bg-purple-50 text-purple-700 border-purple-200';
                iconSvg = '<svg class="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>';
            } else if (campoUpper.includes('SERVIÇO') || campoUpper.includes('SERVICO') || campoUpper.includes('M.O')) {
                badgeBg = 'bg-cyan-50 text-cyan-700 border-cyan-200';
                iconSvg = '<svg class="w-4 h-4 text-cyan-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>';
            } else if (campoUpper.includes('RESPONSÁVEL') || campoUpper.includes('RESPONSAVEL')) {
                badgeBg = 'bg-slate-100 text-slate-700 border-slate-200';
                iconSvg = '<svg class="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>';
            } else if (campoUpper.includes('FINALIZADO')) {
                if (textoUpper.includes('REABERTO') || textoUpper.includes('REABERTA')) {
                    badgeBg = 'bg-orange-50 text-orange-700 border-orange-200';
                    iconSvg = '<svg class="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>';
                } else {
                    badgeBg = 'bg-green-50 text-green-700 border-green-200';
                    iconSvg = '<svg class="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>';
                }
            }

            return `
                <div class="p-3 bg-white border border-gray-100 rounded-xl shadow-sm hover:border-gray-200 transition-all flex items-start gap-3">
                    <div class="w-8 h-8 rounded-lg ${badgeBg} border flex items-center justify-center shrink-0 mt-0.5">
                        ${iconSvg}
                    </div>
                    <div class="flex-1 min-w-0">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded border ${badgeBg}">${campo}</span>
                            <span class="text-[11px] text-gray-400 font-medium whitespace-nowrap">${data}</span>
                        </div>
                        <p class="text-sm font-semibold text-gray-800 mt-1 leading-snug">${texto}</p>
                        <div class="flex items-center gap-1.5 mt-1 text-[11px] text-gray-500 font-medium">
                            <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
                            <span>${usuario}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = html;
        container.scrollTop = container.scrollHeight;
    }

    function _ensureSatgObservationModalElements() {
        if (!_satgObservationModal || !document.body.contains(_satgObservationModal)) {
            _satgObservationModal = document.getElementById('satg-observation-modal');
        }
        if (!_satgObservationModalInfo) _satgObservationModalInfo = document.getElementById('satg-observation-modal-info');
        if (!_satgObservationHistory) _satgObservationHistory = document.getElementById('satg-observation-history');
        if (!_satgObservationTextarea) _satgObservationTextarea = document.getElementById('satg-observation-textarea');
        if (!_satgObservationCharCount) _satgObservationCharCount = document.getElementById('satg-observation-char-count');
        if (!_saveSatgObservationBtn) _saveSatgObservationBtn = document.getElementById('save-satg-observation-btn');
        if (!_cancelSatgObservationBtn) _cancelSatgObservationBtn = document.getElementById('cancel-satg-observation-btn');
        if (!_closeSatgObservationModalX) _closeSatgObservationModalX = document.getElementById('close-satg-observation-modal-x');

        const tabManual = document.getElementById('tab-satg-obs-manual');
        const tabHist = document.getElementById('tab-satg-obs-historico');
        const closeHistBtn = document.getElementById('close-satg-status-history-btn');

        if (tabManual) tabManual.onclick = () => _switchSatgModalTab('manual');
        if (tabHist) tabHist.onclick = () => _switchSatgModalTab('historico');
        if (closeHistBtn) closeHistBtn.onclick = _closeSatgObservationModal;

        if (_cancelSatgObservationBtn) {
            _cancelSatgObservationBtn.onclick = _closeSatgObservationModal;
        }
        if (_closeSatgObservationModalX) {
            _closeSatgObservationModalX.onclick = _closeSatgObservationModal;
        }
        if (_satgObservationModal) {
            _satgObservationModal.onclick = (e) => {
                if (e.target === _satgObservationModal) _closeSatgObservationModal();
            };
        }
        if (_satgObservationTextarea) {
            _satgObservationTextarea.oninput = () => {
                if (_satgObservationCharCount) {
                    _satgObservationCharCount.innerText = _satgObservationTextarea.value.length;
                }
            };
        }
        if (_saveSatgObservationBtn) {
            _saveSatgObservationBtn.onclick = async () => {
                await _saveSatgObservation();
            };
        }
    }

    function _closeSatgObservationModal() {
        _ensureSatgObservationModalElements();
        if (_satgObservationModal) {
            _satgObservationModal.classList.add('hidden');
            _satgObservationModal.style.display = 'none';
        }
    }

    function _openSatgObservationModal(req) {
        if (!req) {
            console.warn('[SatG Observation] Chamado sem req válido');
            return;
        }
        _ensureSatgObservationModalElements();
        if (!_satgObservationModal) {
            console.error('[SatG Observation] Modal #satg-observation-modal não encontrado no DOM!');
            return;
        }
        
        _satgObservationModal.dataset.rowIndex = req.rowIndex;
        if (_satgObservationModalInfo) {
            _satgObservationModalInfo.innerHTML = `Editando observação para SAT-G <b>${req.codigo || 'N/A'}</b> - ${req.cliente || 'N/A'}`;
        }
        
        _switchSatgModalTab('manual');

        let history = [];
        try {
            if (typeof req.observacaoSatg === 'string' && req.observacaoSatg.startsWith('[')) {
                history = JSON.parse(req.observacaoSatg);
            } else if (Array.isArray(req.observacaoSatg)) {
                history = [...req.observacaoSatg];
            } else if (req.observacaoSatg && typeof req.observacaoSatg === 'string' && req.observacaoSatg.trim() !== '') {
                history = [req.observacaoSatg];
            }
        } catch (e) {
            console.error("Erro ao fazer parse do histórico Sat-G", e);
            if (req.observacaoSatg) {
                history = [String(req.observacaoSatg)];
            }
        }

        const statusHistory = _parseSatgStatusHistory(req.finalizado);

        _renderSatgObservationHistory(history);
        _renderSatgStatusHistory(statusHistory);

        const badgeObs = document.getElementById('badge-satg-obs-count');
        if (badgeObs) {
            badgeObs.textContent = history.length;
            badgeObs.classList.toggle('hidden', history.length === 0);
        }

        const badgeStatus = document.getElementById('badge-satg-status-count');
        if (badgeStatus) {
            badgeStatus.textContent = statusHistory.length;
            badgeStatus.classList.toggle('hidden', statusHistory.length === 0);
        }

        if (_satgObservationTextarea) _satgObservationTextarea.value = '';
        if (_satgObservationCharCount) _satgObservationCharCount.innerText = '0';
        _satgObservationModal.classList.remove('hidden');
        _satgObservationModal.style.display = 'flex';
        if (_satgObservationTextarea) {
            setTimeout(() => _satgObservationTextarea.focus(), 50);
        }
    }

    function _showConfirmation(title, message) {
        return new Promise((resolve) => {
            const modal = document.getElementById('confirmation-modal');
            const titleEl = document.getElementById('confirmation-modal-title');
            const contentEl = document.getElementById('confirmation-modal-content');
            const yesBtn = document.getElementById('confirm-yes-btn');
            const noBtn = document.getElementById('confirm-no-btn');

            if (titleEl) titleEl.textContent = title;
            if (contentEl) contentEl.innerHTML = message;
            if (modal) modal.classList.remove('hidden');

            const onConfirm = () => {
                if (yesBtn) yesBtn.removeEventListener('click', onConfirm);
                if (noBtn) noBtn.removeEventListener('click', onCancel);
                if (modal) modal.classList.add('hidden');
                resolve(true);
            };

            const onCancel = () => {
                if (yesBtn) yesBtn.removeEventListener('click', onConfirm);
                if (noBtn) noBtn.removeEventListener('click', onCancel);
                if (modal) modal.classList.add('hidden');
                resolve(false);
            };

            if (yesBtn) yesBtn.addEventListener('click', onConfirm, { once: true });
            if (noBtn) noBtn.addEventListener('click', onCancel, { once: true });
        });
    }

    function _renderSatgObservationHistory(history) {
        if (!_satgObservationHistory) _satgObservationHistory = document.getElementById('satg-observation-history');
        if (!_satgObservationHistory) return;

        if (!history || history.length === 0) {
            _satgObservationHistory.innerHTML = '<p class="text-center text-gray-500 py-4">Nenhuma observação registrada.</p>';
            return;
        }

        const chatHtml = history.map((obs, idx) => {
            let timestamp = '';
            let message = '';
            if (typeof obs === 'string') {
                const parts = obs.split(' - ');
                timestamp = parts.length > 1 ? parts[0] : '';
                message = parts.length > 1 ? parts.slice(1).join(' - ') : obs;
            } else if (obs && typeof obs === 'object') {
                message = obs.text || obs.message || obs.observacao || '';
                timestamp = obs.date || obs.data || obs.timestamp || '';
                try {
                    if (timestamp && typeof timestamp === 'string' && timestamp.includes('T')) {
                        const d = new Date(timestamp);
                        timestamp = d.toLocaleDateString('pt-BR') + ', ' + d.toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit', second:'2-digit'});
                    }
                } catch(e) {}
            } else {
                message = String(obs || '');
            }

            return `
            <div class="relative group p-3 rounded-lg bg-blue-100 text-gray-800 max-w-md self-start mb-3">
                <button class="delete-obs-satg-btn absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity w-5 h-5 flex items-center justify-center rounded-full bg-red-100 hover:bg-red-200 text-red-500 hover:text-red-700" 
                    data-obs-index="${idx}" title="Excluir esta observação">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-3 h-3 pointer-events-none">
                        <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"/>
                    </svg>
                </button>
                <p class="text-sm whitespace-pre-wrap pr-4">${message}</p>
                <div class="flex items-center justify-end mt-1">
                    <span class="text-xs text-gray-500 mr-1">${timestamp}</span>
                    <span title="Salvo"><svg class="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg></span>
                </div>
            </div>`;
        }).join('');
        _satgObservationHistory.innerHTML = chatHtml;
        _satgObservationHistory.scrollTop = _satgObservationHistory.scrollHeight;

        _satgObservationHistory.querySelectorAll('.delete-obs-satg-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const confirmed = await _showConfirmation('Excluir Observação', 'Tem certeza que deseja excluir esta mensagem? Esta ação não pode ser desfeita.');
                if (!confirmed) return;
                
                const idx = parseInt(btn.dataset.obsIndex, 10);
                const rowIndex = _satgObservationModal ? _satgObservationModal.dataset.rowIndex : null;
                const req = _satgData.find(d => String(d.rowIndex) === String(rowIndex));
                if (req) {
                    let currHistory = [];
                    try {
                        if (typeof req.observacaoSatg === 'string' && req.observacaoSatg.startsWith('[')) {
                            currHistory = JSON.parse(req.observacaoSatg);
                        } else if (Array.isArray(req.observacaoSatg)) {
                            currHistory = [...req.observacaoSatg];
                        }
                        if (Array.isArray(currHistory)) {
                            currHistory.splice(idx, 1);
                            const newObservacaoJSON = currHistory.length > 0 ? JSON.stringify(currHistory) : '';
                            
                            try {
                                const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ rowIndex: req.rowIndex, observacaoSatg: newObservacaoJSON })
                                });
                                if (!res.ok) throw new Error();
                                req.observacaoSatg = newObservacaoJSON;
                                _openSatgObservationModal(req); // reload modal
                                _fetchSatGData();
                            } catch (err) {
                                alert("Erro ao excluir observação");
                            }
                        }
                    } catch (err) {}
                }
            });
        });
    }

    async function _saveSatgObservation() {
        _ensureSatgObservationModalElements();
        const rowIndex = _satgObservationModal ? _satgObservationModal.dataset.rowIndex : null;
        const newText = _satgObservationTextarea ? _satgObservationTextarea.value.trim() : '';
        if (!rowIndex || !newText) return;

        const req = _satgData.find(d => String(d.rowIndex) === String(rowIndex));
        if (!req) return;

        // Tenta ler o historico existente
        let history = [];
        try {
            if (typeof req.observacaoSatg === 'string' && req.observacaoSatg.startsWith('[')) {
                history = JSON.parse(req.observacaoSatg);
            } else if (Array.isArray(req.observacaoSatg)) {
                history = [...req.observacaoSatg];
            } else if (req.observacaoSatg && typeof req.observacaoSatg === 'string' && req.observacaoSatg.trim() !== '') {
                history = [req.observacaoSatg]; // fallback for legacy strings
            }
        } catch (e) {}

        const d = new Date();
        const timestampStr = d.toLocaleDateString('pt-BR') + ', ' + d.toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit', second:'2-digit'});
        const newMsgStr = `${timestampStr} - ${newText}`;
        history.push(newMsgStr);

        const newObservacaoJSON = JSON.stringify(history);

        const originalBtnText = _saveSatgObservationBtn ? _saveSatgObservationBtn.innerText : 'Salvar';
        if (_saveSatgObservationBtn) {
            _saveSatgObservationBtn.innerText = 'Salvando...';
            _saveSatgObservationBtn.disabled = true;
        }

        try {
            const res = await fetch(API_URLS.GARANTIA_SATG_UPDATE, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rowIndex: req.rowIndex, observacaoSatg: newObservacaoJSON })
            });
            if (!res.ok) throw new Error();
            
            // Atualizar cache local 
            req.observacaoSatg = newObservacaoJSON;
            
            if (_satgObservationTextarea) _satgObservationTextarea.value = '';
            if (_satgObservationCharCount) _satgObservationCharCount.innerText = '0';
            _closeSatgObservationModal();
            
            _fetchSatGData();
        } catch (err) {
            alert('Erro ao salvar observação');
        } finally {
            if (_saveSatgObservationBtn) {
                _saveSatgObservationBtn.innerText = originalBtnText;
                _saveSatgObservationBtn.disabled = false;
            }
        }
    }

    function resetToSelector() {
        _showView('cards');
    }

    function _formatPhoneBR(phone) {
        if (!phone) return '';
        let raw = String(phone).trim();
        let isExplicitDDI = raw.startsWith('+55') || raw.startsWith('+ 55') || raw.startsWith('+');
        let digits = raw.replace(/\D/g, '');
        if (!digits) return '';

        if (isExplicitDDI && digits.startsWith('55')) {
            digits = digits.substring(2);
        } else if (digits.length > 11 && digits.startsWith('55')) {
            digits = digits.substring(2);
        }

        if (digits.length >= 11 && digits.startsWith('0')) {
            digits = digits.substring(1);
        }

        digits = digits.substring(0, 11);

        if (digits.length <= 2) return `(${digits}`;
        if (digits.length <= 6) return `(${digits.substring(0, 2)}) ${digits.substring(2)}`;
        if (digits.length <= 10) return `(${digits.substring(0, 2)}) ${digits.substring(2, 6)}-${digits.substring(6)}`;
        return `(${digits.substring(0, 2)}) ${digits.substring(2, 7)}-${digits.substring(7)}`;
    }

    function _formatWeightInput(inputEl) {
        if (!inputEl) return;
        
        function formatValue(value) {
            let clean = String(value).replace(/[^0-9]/g, '');
            if (!clean) return '0,000';
            
            let grams = parseInt(clean, 10);
            let valFloat = grams / 1000;
            
            return valFloat.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
        }
        
        if (inputEl.value) {
            let val = parseFloat(String(inputEl.value).replace(',', '.')) || 0;
            inputEl.value = val.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
        }
        
        inputEl.addEventListener('input', function(e) {
            let val = this.value;
            this.value = formatValue(val);
        });
    }
    

    function _handlePrintMarkerSatG(smallMarker = false) {
        if (!_currentSatgRowIndex && !_currentActiveSatgReq) return;
        let req = _satgData.find(d => d.rowIndex === _currentSatgRowIndex);
        if (!req && _currentActiveSatgReq) req = _currentActiveSatgReq;
        if (!req) return;
        
        const printWindow = window.open('', '_blank', 'width=850,height=750');
        if (!printWindow) {
            alert('Por favor, permita pop-ups no seu navegador para imprimir.');
            return;
        }
        
        const cliente = (req.cliente || '-').toUpperCase();
        const satgNum = req.codigo || '';
        const pedido = req.idPedido ? _findPedidoVinculado(req.idPedido) : null;
        const nfeNum = String((pedido && (pedido.idNotaFiscal || pedido.idNota)) || '').trim();
        
        let transpNome = '';
        if (pedido && pedido.transportadora) {
            transpNome = String(pedido.transportadora);
            if (typeof _listaTransportadoras !== 'undefined') {
                const foundTransp = _listaTransportadoras.find(t => String(t.codigo) === String(pedido.transportadora));
                if (foundTransp) transpNome = foundTransp.nome;
            }
        }
        
        function isInvalidOrRetirada(tNome, cliNome) {
            if (!tNome) return true;
            const t = String(tNome).trim().toUpperCase();
            if (!t || t === '-' || t === '0' || t === 'NULL' || t === 'UNDEFINED') return true;

            const retiradaTerms = [
                'RETIRADA', 'BALCAO', 'BALCÃO', 'CLIENTE RETIRA', 'RETIRA CLIENTE', 
                'SEM FRETE', 'SEM TRANSPORTE', 'SEM TRANSPORTADORA', 'SEM OCORRENCIA',
                'TRANSPORTE PROPRIO', 'TRANSPORTE PRÓPRIO', 'PROPRIO', 'PRÓPRIO',
                'ENTREGA PROPRIA', 'ENTREGA PRÓPRIA', 'A RETIRAR', 'VAI RETIRAR'
            ];
            if (retiradaTerms.some(term => t.includes(term))) return true;

            if (cliNome) {
                const c = String(cliNome).trim().toUpperCase();
                if (c) {
                    if (t === c || c.includes(t) || t.includes(c)) return true;
                    const wordsT = t.replace(/[^\w\s]/gi, '').split(/\s+/).filter(w => w.length > 2);
                    const wordsC = c.replace(/[^\w\s]/gi, '').split(/\s+/).filter(w => w.length > 2);
                    if (wordsT.length >= 2 && wordsC.length >= 2) {
                        if (wordsT[0] === wordsC[0] && wordsT[1] === wordsC[1]) return true;
                    } else if (wordsT.length === 1 && wordsC.length >= 1) {
                        if (wordsT[0] === wordsC[0]) return true;
                    }
                }
            }
            return false;
        }

        if (transpNome && !isInvalidOrRetirada(transpNome, cliente)) {
            transpNome = transpNome.trim().toUpperCase();
        } else {
            transpNome = '';
        }
        
        const now = new Date().toLocaleString('pt-BR');
        const pageMedia = smallMarker ? '@page { size: A6 portrait; margin: 0; }' : '@page { size: A4 landscape; margin: 0; }';
        const nameFontSize = smallMarker ? '70px' : '180px';
        const serviceFontSize = smallMarker ? '26px' : '52px';
        const detailsFontSize = smallMarker ? '18px' : '34px';
        const detailsLargeSize = smallMarker ? '20px' : '38px';
        
        const html = `\<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Marcador - ${cliente}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { 
            font-family: 'Arial Black', Gadget, sans-serif; 
            background: #fff; 
            padding: 10px; 
            display: flex; 
            flex-direction: column; 
            justify-content: center; 
            align-items: center; 
            width: 100vw;
            height: 100vh;
            text-align: center;
            overflow: hidden;
        }

        .container {
            width: 100%;
            max-width: 100%;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
        }

        .company-name { 
            font-size: ${nameFontSize}; 
            font-weight: 900; 
            color: #000; 
            line-height: 0.95;
            margin-bottom: 15px;
            word-wrap: break-word;
            width: 100%;
            text-transform: uppercase;
        }

        .mks-service { 
            font-size: ${serviceFontSize}; 
            font-weight: normal; 
            color: #000; 
            margin-bottom: 10px;
            font-family: Arial, sans-serif;
            border-top: 8px solid #000;
            padding-top: 15px;
            display: inline-block;
            width: 80%;
        }

        .vendedor { 
            font-size: ${detailsFontSize}; 
            color: #333; 
            font-family: Arial, sans-serif;
            font-weight: normal;
        }

        .footer {
            position: fixed;
            bottom: 10px;
            right: 15px;
            font-size: 9px;
            color: #999;
            font-family: Arial, sans-serif;
        }

        @media print {
            body { padding: 0< margin: 0; height: 100vh; width: 100vw; }
            ${pageMedia}
        }
    </style>
</head>
<body>
    <div class="container" id="print-container">
        <div class="company-name" id="company-name">${cliente}</div>
        <div class="mks-service">MKS - Service</div>
        <br>
        <div class="vendedor" style="font-size: ${detailsLargeSize};"><strong>${satgNum}</strong> | <strong>NF-e: ${nfeNum}</strong></div>
        ${transpNome ? `<div class="vendedor" style="margin-top: 15px; font-size: ${detailsLargeSize};">Transportadora: <strong>${transpNome}</strong></div>` : ''}
    </div>
    <div class="footer">Gerado em ${now}</div>
    <script>
        window.onload = function(){ 
            const el = document.getElementById('company-name');
            const container = document.getElementById('print-container');
            
            let fontSize = ${smallMarker ? '70' : '180'}; 
            el.style.fontSize = fontSize + 'px';
            
            function isTooBig() {
                return container.offsetHeight > window.innerHeight * 0.98;
            }

            while (isTooBig() && fontSize > 40) {
                fontSize -= 2;
                el.style.fontSize = fontSize + 'px';
            }
            window.print(); 
        };
    </script>
</body>
</html>`;
        printWindow.document.write(html);
        printWindow.document.close();
    }


    function openObservationModal(rowIndex) {
        const req = _satgData.find(d => String(d.rowIndex) === String(rowIndex));
        if (req) {
            _openSatgObservationModal(req);
        } else {
            console.warn('[SAT-G] Solicitação não encontrada para rowIndex:', rowIndex);
        }
    }

    /**
     * Atualização em tempo real quando o status de um item de garantia é alterado na Linha de Produção
     */
    function _updateItemStatusRealTime(data) {
        if (!data) return;
        const targetPid = String(data.pedidoId || data.numeroPedido || '').trim();
        const targetSku = String(data.itemCodigo || '').trim();
        const targetIdx = (data.itemIndex !== undefined && data.itemIndex !== null && data.itemIndex !== '') ? String(data.itemIndex) : '';
        const newStatus = data.newStatus ? String(data.newStatus).toUpperCase().trim() : '';
        const newResp = data.responsavel !== undefined ? String(data.responsavel).trim().toUpperCase() : undefined;

        let normalizedStatus = 'OK';
        if (newStatus === 'PRODUCAO' || newStatus === 'EM PRODUCAO' || newStatus === 'EM PRODUÇÃO') {
            normalizedStatus = 'EM PRODUÇÃO';
        } else {
            normalizedStatus = 'OK';
        }

        // 1. Atualizar o item no pedido em edição se o formulário estiver aberto
        const isEditingCurrent = _currentEditPedidoId && (
            String(_currentEditPedidoId).trim() === targetPid || 
            String(_currentEditPedidoId).trim().replace('GAR-', '') === targetPid.replace('GAR-', '')
        );

        if (isEditingCurrent && _currentOrderItems && _currentOrderItems.length > 0) {
            let matchedItem = null;
            if (targetIdx !== '' && _currentOrderItems[parseInt(targetIdx)]) {
                matchedItem = _currentOrderItems[parseInt(targetIdx)];
            } else if (targetSku) {
                matchedItem = _currentOrderItems.find(it => String(it.cod || it.id || '').trim() === targetSku);
            }

            if (matchedItem) {
                matchedItem.status = normalizedStatus;
                if (newResp !== undefined) matchedItem.responsavel = newResp;
                if (data.newDescription !== undefined) {
                    matchedItem.descricaoPersonalizada = data.newDescription;
                }
                _renderOrderItems();
            }
        }

        // 2. Atualizar em _pedidosGarantiaData para refletir ao reabrir
        if (_pedidosGarantiaData && _pedidosGarantiaData.length > 0) {
            const pedido = _pedidosGarantiaData.find(p => {
                const pid = String(p.idPedido || p.numero || p.id || '').trim();
                return pid === targetPid || pid.replace('GAR-', '') === targetPid.replace('GAR-', '');
            });
            if (pedido && pedido.itens) {
                const parsed = _parseItemsString(pedido.itens);
                let changed = false;
                parsed.forEach((it, idx) => {
                    const match = (targetIdx !== '' && String(idx) === targetIdx) || (targetSku && String(it.cod || it.id || '').trim() === targetSku);
                    if (match) {
                        it.status = normalizedStatus;
                        changed = true;
                    }
                });
                if (changed) {
                    pedido.itens = parsed.map(it => `(${it.cod || it.desc}, ${it.qtd.toFixed(2)}, ${(it.preco || 0).toFixed(2)}|${it.status === 'EM PRODUÇÃO' ? 'EM PRODUÇÃO' : 'FINALIZADO'})`).join(' ');
                }
            }
        }
    }

    function _getSatgByPedidoOrCode(idPedido, orcamento) {
        if (!_satgData || _satgData.length === 0) return null;
        const cleanPed = String(idPedido || '').trim().replace(/^GAR-/, '');
        const cleanOrc = String(orcamento || '').trim().replace(/^SAT-G:\s*/i, '');

        return _satgData.find(s => {
            const sPed = String(s.idPedido || '').trim().replace(/^GAR-/, '');
            const sCod = String(s.codigo || '').trim().replace(/^SAT-G:\s*/i, '');
            if (cleanPed && sPed && sPed === cleanPed) return true;
            if (cleanOrc && sCod && sCod === cleanOrc) return true;
            return false;
        }) || null;
    }

    function getSatgResponsavel(idPedido, orcamento) {
        if (!_satgData || _satgData.length === 0) {
            if (!_satgHasAttemptedLoad && typeof _fetchSatGData === 'function') {
                _satgHasAttemptedLoad = true;
                _fetchSatGData(true).then(() => {
                    if (_satgData && _satgData.length > 0 && window.GerenciarPedidosApp && typeof window.GerenciarPedidosApp.showProductionLine === 'function') {
                        const lpModal = document.getElementById('production-line-modal');
                        if (lpModal && !lpModal.classList.contains('hidden')) {
                            window.GerenciarPedidosApp.showProductionLine();
                        }
                    }
                }).catch(() => {});
            }
            return '';
        }
        const sat = _getSatgByPedidoOrCode(idPedido, orcamento);
        if (sat && sat.responsavel) {
            return _getUsuarioNome(sat.responsavel);
        }
        return '';
    }

    async function ensureConsultaData() {
        const tasks = [];
        if (!_satgData || _satgData.length === 0) {
            tasks.push(_fetchSatGData(true).catch(() => {}));
        }
        if (!_pedidosGarantiaData || _pedidosGarantiaData.length === 0) {
            tasks.push(_fetchPedidosGarantiaData().catch(() => {}));
        }
        if (tasks.length > 0) await Promise.all(tasks);
    }

    return {
        init,
        render,
        refreshSatG: _fetchSatGData,
        resetToSelector,
        openObservationModal,
        openSatgObservationModal: _openSatgObservationModal,
        openSatgModal: _openSatgModal,
        openPedidoGarantiaModal: _openPedidoGarantiaModal,
        toggleItemStatusDropdown: _toggleGarantiaItemStatusDropdown,
        handleDropdownItemStatus: _handleGarantiaDropdownItemStatus,
        handleItemStatusToggle: _handleGarantiaItemStatusToggle,
        updateItemStatusRealTime: _updateItemStatusRealTime,
        getSatgResponsavel: getSatgResponsavel,
        getUsuarioNome: _getUsuarioNome,
        getPedidoById: _findPedidoVinculado,
        getSatgByPedidoOrCode: _getSatgByPedidoOrCode,
        ensureConsultaData: ensureConsultaData
    };
})();

if (typeof window !== 'undefined') {
    window.GerenciarGarantiaApp = GerenciarGarantiaApp;
    window.toggleGarantiaItemDropdown = GerenciarGarantiaApp.toggleItemStatusDropdown;
}
