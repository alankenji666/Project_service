
      /**
       * apiConfig.js
       * 
       * Centraliza todas as URLs de API da aplicação.
       * Isso facilita a manutenção e a troca entre ambientes (desenvolvimento/produção).
       */
      
      export const API_URLS = {
          // APIs de Autenticação e Usuários
          LOGIN: 'https://bling-proxy-api-255108547424.southamerica-east1.run.app/auth/login',
          GET_ALL_USERS: 'https://bling-proxy-api-255108547424.southamerica-east1.run.app/auth/get-all-users',
          UPDATE_USER: 'https://bling-proxy-api-255108547424.southamerica-east1.run.app/auth/update-user',
      
          // APIs de Dados (Google Apps Script)
          PRODUCTS: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/produtos",
          ORDERS_TERCEIROS: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/pedidos-terceiros",
          ORDERS_FABRICA: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/pedidos-fabrica",
          LOJA_INTEGRADA_ORDERS: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/loja-integrada/orders",
          LOJA_INTEGRADA_PRODUCTS: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/loja-integrada/produtos",
          ORDERS_BLING: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/pedidos",
          NFE: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/nfe-lista",
          SAIDAS_FABRICA: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/saidas-estoque", // Agora usa a mesma planilha de Garantia
          SAIDAS_GARANTIA: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/saidas-estoque",
          GARANTIA_PEDIDO: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/pedido",
          GARANTIA_PEDIDO_UPDATE: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/pedido/update",
          GARANTIA_ITENS_DETALHE: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/pedido/itens-detalhe",
          GARANTIA_SATG: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/satg",
          GARANTIA_SATG_CREATE: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/satg/public-submit",
          GARANTIA_SATG_UPDATE: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/satg/update",
          GARANTIA_RESPONSAVEIS: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/responsaveis",
          GARANTIA_SERVICOS_MO: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/servicos-mo",
          GARANTIA_SERVICOS_MO_UPDATE_STATUS: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/servicos-mo/update-status",
          GARANTIA_RETORNO_ITEM: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/retorno-item",
          GARANTIA_RETORNO_ITEM_UPDATE_STATUS: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/garantia/retorno-item/update-status",
          SANAI_PEDIDOS: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/sanai/pedidos",
          SANAI_PEDIDOS_UPDATE: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/sanai/pedidos/update",
      
          // APIs de Ações (Cloud Functions)
          WEBHOOK_LAUNCH: "https://bling-proxy-api-255108547424.southamerica-east1.run.app",
          ORDERS_UPDATE: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/estoque/update-stock",
          NFE_CONFERENCIA: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/nfe/conferencia",
          NFE_OBSERVATION: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/nfe/conferencia/observacao",
          SAIDA_FABRICA_LAUNCH: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/saida-fabrica",
          SAIDA_GARANTIA_LAUNCH: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/saida-garantia",
          ORDER_OBSERVATION: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/pedidos/observacao",
      
          // APIs de Observações
          TERCEIROS_OBSERVATION: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/add-requisition-observation",
          FABRICA_OBSERVATION: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/add-fabrica-observation",
          SAIDA_FABRICA_OBSERVATION: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/add-fabrica-observation", // Reutiliza a mesma API de fábrica
          SAIDA_GARANTIA_OBSERVATION: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/add-garantia-observation",
      
          // APIs de Atendimento WhatsApp
          ATENDIMENTOS_GET: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/whatsapp/get-atendimentos",
          ATENDIMENTO_STATUS_UPDATE: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/whatsapp/update-status",
          ATENDIMENTO_START: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/whatsapp/iniciar-atendimento",
    
          // Árvore de Peças por Equipamento
          PECAS_EQUIPAMENTO: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/pecas-equipamento",
    
          // Edição de Descrição de Item de Requisição
          UPDATE_ITEM_DESCRIPTION: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/pedidos/update-item-description",
    
          // Edição de Status de Item de Pedido
          UPDATE_ITEM_STATUS: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/pedidos/update-item-status",

          // Gestão de Transportadoras
          TRANSPORTADORAS: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/transportadoras",
          TRANSPORTADORAS_SYNC: "https://bling-proxy-api-255108547424.southamerica-east1.run.app/transportadoras/sync",
      };