"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type Language = "en" | "pt" | "es";

export const LANGUAGES: { id: Language; label: string; native: string }[] = [
  { id: "en", label: "English", native: "English" },
  { id: "pt", label: "Portuguese", native: "Português" },
  { id: "es", label: "Spanish", native: "Español" },
];

type Vars = Record<string, string | number>;

// Dictionaries are keyed by the original Portuguese copy. English is the
// default language, so a missing English entry is a visible QA bug, while
// Portuguese always falls back to the key itself.
const en: Record<string, string> = {
  // Login
  "Não foi possível entrar.": "Could not sign you in.",
  "Erro de conexão. Tente novamente.": "Connection error. Try again.",
  "Central ao vivo de agenda, cleaners e pagamentos":
    "Live schedule, cleaners and payments hub",
  "E-mail": "Email",
  "seu@email.com": "you@email.com",
  "Senha": "Password",
  "Digite sua senha": "Enter your password",
  "Ocultar senha": "Hide password",
  "Mostrar senha": "Show password",
  "Entrando…": "Signing in…",
  "Entrar": "Sign in",
  "Entre com o e-mail e a senha cadastrados pelo administrador.":
    "Use the email and password created by the administrator.",
  "KoalaDash · Painel de operações": "KoalaDash · Operations dashboard",
  "Criar conta": "Create account",
  "Entre com o Gmail para conectar seus dados do Booking Koala.":
    "Sign in with Gmail to connect your Booking Koala data.",
  "Continuar com Google": "Continue with Google",
  "Criar conta com Gmail": "Create account with Gmail",
  "ou entre com e-mail e senha": "or sign in with email and password",
  "Já tenho conta · Entrar": "I already have an account · Sign in",
  "Sua conta é criada com o Gmail. No primeiro acesso você autoriza a leitura dos e-mails do Booking Koala.":
    "Your account is created with Gmail. On first access you authorize reading Booking Koala emails.",
  // Splash
  "Autenticando painel KoalaDash…": "Signing in to KoalaDash…",
  "Conectando agenda, cleaners e alertas…": "Connecting schedule, cleaners and alerts…",
  "Tudo pronto!": "All set!",
  "Carregando KoalaDash": "Loading KoalaDash",
  "Operação Ao Vivo": "Live operation",
  // App shell
  "Ao vivo": "Live",
  "Sincronizando Gmail…": "Syncing Gmail…",
  "Falha ao sincronizar": "Sync failed",
  "Gmail pendente": "Gmail not connected",
  "Equipe": "Team",
  "Abrir configurações": "Open settings",
  "Atualizando…": "Refreshing…",
  "Dispensar alerta": "Dismiss alert",
  "Configurar": "Configure",
  "Conecte o Gmail para subir os dados ao vivo": "Connect Gmail to load your data live",
  "Autorize a conta Gmail da sua empresa com o Google uma única vez. Assim que conectar, todas as limpezas, alertas, Square, Venmo e reviews sobem automaticamente.":
    "Authorize your company's Gmail account with Google once. As soon as it is connected, every cleaning, alert, Square, Venmo and review loads automatically.",
  "Logar com Google e Sincronizar": "Sign in with Google and sync",
  "Agenda": "Schedule",
  "Alertas": "Alerts",
  "Caixa": "Cash",
  "Seções": "Sections",
  "Falha ao sincronizar Gmail.": "Could not sync Gmail.",
  "Erro de rede ao sincronizar Gmail.": "Network error while syncing Gmail.",
  "Erro na conexão Google: {error}": "Google connection error: {error}",
  "Gmail conectado! Subindo histórico completo dos últimos 60 dias…":
    "Gmail connected! Loading the full 60-day history…",
  "Não foi possível salvar": "Could not save",
  "A confirmação voltou ao estado anterior. Tente de novo.":
    "The confirmation went back to its previous state. Try again.",
  "Push reativado neste aparelho": "Push re-enabled on this device",
  "Notificações em tempo real ativadas": "Real-time notifications enabled",
  "A inscrição foi renovada e volta a receber alertas.":
    "The subscription was renewed and will receive alerts again.",
  "Todo novo alerta ou pagamento aparecerá automaticamente aqui e no seu aparelho.":
    "Every new alert or payment will appear here and on your device automatically.",
  "Não foi possível enviar o aviso.": "Could not send the notice.",
  "Erro ao salvar recorrentes": "Could not save recurring bookings",
  // Settings
  "Ajustes": "Settings",
  "Usuários com Acesso": "Users with access",
  "Acessos": "Access",
  "{n} ativos": "{n} active",
  "Novo acesso": "New access",
  "E-mail do usuário": "User email",
  "equipe@koaladash.app": "team@koaladash.app",
  "Senha (mín. 6 caracteres)": "Password (min. 6 characters)",
  "Digite uma senha": "Enter a password",
  "Conta da Equipe": "Team account",
  "Somente o administrador principal tem acesso total.":
    "Only the main administrator has full access.",
  "Novos acessos entram como conta da equipe. Só o administrador principal conecta o Gmail e vê o financeiro completo.":
    "New accounts join as team accounts. Only the main administrator connects Gmail and sees the full financials.",
  "Criando…": "Creating…",
  "Criar acesso": "Create access",
  "Acesso criado com sucesso.": "Access created.",
  "Erro de conexão.": "Connection error.",
  "Não foi possível criar o usuário.": "Could not create the user.",
  "Não foi possível remover.": "Could not remove.",
  "Acesso removido.": "Access removed.",
  "Remover o acesso de {email}?": "Remove access for {email}?",
  "Acessos ativos ({n})": "Active access ({n})",
  "Administrador · Acesso total": "Administrator · Full access",
  "Remover": "Remove",
  "Remover {email}": "Remove {email}",
  "Configurações": "Settings",
  "Voltar para {label}": "Back to {label}",
  "Admin & Conexão Google": "Admin & Google connection",
  "Última atualização: {when}": "Last update: {when}",
  "Conectado": "Connected",
  "Pendente": "Pending",
  "Reconectar Google": "Reconnect Google",
  "Conectar Gmail": "Connect Gmail",
  "Sincronizar histórico": "Sync history",
  "Histórico completo sincronizado!": "Full history synced!",
  "Erro ao sincronizar.": "Sync error.",
  "Desconectar": "Disconnect",
  "Gmail desconectado.": "Gmail disconnected.",
  "Sua conta vê a agenda e os alertas. O financeiro completo e a conexão Google ficam com o administrador.":
    "Your account sees the schedule and alerts. Full financials and the Google connection stay with the administrator.",
  "Tema do aplicativo": "App theme",
  "Modo claro": "Light mode",
  "Modo escuro": "Dark mode",
  "Alternar modo claro": "Toggle light mode",
  "Notificações em Tempo Real": "Real-time notifications",
  "Push para cancelamentos e atrasos": "Push for cancellations and delays",
  "Ativadas": "Enabled",
  "Bloqueadas": "Blocked",
  "Instale na Tela": "Install to Home Screen",
  "Push neste aparelho": "Push on this device",
  "No iPhone, adicione o app à Tela de Início para habilitar notificações push com a tela bloqueada.":
    "On iPhone, add the app to the Home Screen to enable push notifications with the screen locked.",
  "Receba push na hora para cancelamentos, atrasos, pagamentos e novos alertas.":
    "Get push instantly for cancellations, delays, payments and new alerts.",
  "Permitir Notificações": "Allow notifications",
  "Notificações ativadas!": "Notifications enabled!",
  "Não foi possível ativar.": "Could not enable.",
  "Testar notificação": "Test notification",
  "Notificação de teste enviada!": "Test notification sent!",
  "Push reativado neste aparelho.": "Push re-enabled on this device.",
  "Não foi possível reativar.": "Could not re-enable.",
  "Reativar push": "Re-enable push",
  "Recorrentes Fixas (Semana)": "Fixed recurring (week)",
  "Mostra clientes fixos nos próximos dias até chegar o lembrete da véspera.":
    "Shows fixed clients on the coming days until the day-before reminder arrives.",
  "Remover {name}": "Remove {name}",
  "Cliente recorrente (ex.: Guadalupe Zamudio)":
    "Recurring client (e.g. Guadalupe Zamudio)",
  "Adicionar recorrente": "Add recurring",
  "Recorrente adicionada!": "Recurring booking added!",
  "Erro ao salvar.": "Could not save.",
  "Descartar aviso de instalação": "Dismiss install hint",
  "Instalar no iPhone como App": "Install on iPhone as an app",
  "No Safari, toque em Compartilhar e escolha Adicionar à Tela de Início para abrir o KoalaDash em tela cheia.":
    "In Safari, tap Share and choose Add to Home Screen to open KoalaDash full screen.",
  "Sair da conta": "Sign out",
  "Idioma do aplicativo": "App language",
  "O padrão é inglês. A escolha vale para este aparelho.":
    "English is the default. The choice applies to this device.",
  "Domingo": "Sunday",
  "Segunda": "Monday",
  "Terça": "Tuesday",
  "Quarta": "Wednesday",
  "Quinta": "Thursday",
  "Sexta": "Friday",
  "Sábado": "Saturday",
  // Shared dates and statuses
  "Hoje": "Today",
  "ontem": "yesterday",
  "dom": "Sun",
  "seg": "Mon",
  "ter": "Tue",
  "qua": "Wed",
  "qui": "Thu",
  "sex": "Fri",
  "sáb": "Sat",
  "Jan": "Jan",
  "Fev": "Feb",
  "Mar": "Mar",
  "Abr": "Apr",
  "Mai": "May",
  "Jun": "Jun",
  "Jul": "Jul",
  "Ago": "Aug",
  "Set": "Sep",
  "Out": "Oct",
  "Nov": "Nov",
  "Dez": "Dec",
  "Agendada": "Scheduled",
  "Sem On the way": "No On the way",
  "Finalizada": "Completed",
  "Atrasada": "Late",
  "Sem registro": "No record",
  "Dinheiro": "Cash",
  "Cheque": "Check",
  "Cartão": "Card",
  // Agenda
  "Todas": "All",
  "Limpando": "Cleaning",
  "A caminho": "On the way",
  "Sem OTW": "No OTW",
  "Atrasadas": "Late",
  "Finalizadas": "Completed",
  "Agendadas": "Scheduled",
  "Receita prevista": "Expected revenue",
  "hoje": "today",
  "no dia": "that day",
  "{n} ativas": "{n} active",
  "Buscar na agenda": "Search the schedule",
  "Buscar cliente, cleaner ou #booking": "Search client, cleaner or #booking",
  "Filtrar por status": "Filter by status",
  "Nenhuma limpeza confirmada para este dia.": "No confirmed cleaning for this day.",
  "Conecte o Gmail para carregar as limpezas ao vivo.": "Connect Gmail to load cleanings live.",
  "Nenhuma limpeza carregada no momento. Aguarde a sincronização do administrador.":
    "No cleanings loaded yet. Wait for the administrator's sync.",
  "Nenhuma limpeza corresponde ao filtro ou busca.":
    "No cleaning matches the filter or search.",
  "Sem profissional": "Unassigned",
  "{duration} na casa": "{duration} on site",
  "aviso às {time}": "warning at {time}",
  "{amount} por {method}": "{amount} via {method}",
  " · pago por {name}, confira": " · paid by {name}, please check",
  "adiada": "postponed",
  "recorrente": "recurring",
  "recorrente fixa": "fixed recurring",
  "Recorrente": "Recurring",
  "Pago": "Paid",
  "{label}. Toque para alterar.": "{label}. Tap to change.",
  "Confirmação da reserva": "Booking confirmation",
  "Confirmar serviço": "Confirm service",
  "Serviço confirmado": "Service confirmed",
  "Cancelar": "Cancel",
  "Serviço cancelado": "Service cancelled",
  "Limpeza": "Cleaning",
  "Booking Koala avisou às {time}: ninguém marcou On the way.":
    "Booking Koala warned at {time}: nobody marked On the way.",
  "Booking Koala avisou às {time}: ninguém fez clock in.":
    "Booking Koala warned at {time}: nobody clocked in.",
  "chegou": "arrived",
  "saiu": "left",
  "até agora": "so far",
  "Ninguém marcou On the way ou clock in ainda.":
    "Nobody marked On the way or clocked in yet.",
  "Cliente & Pagamento": "Client & Payment",
  "Pagou": "Paid",
  " (marcado)": " (marked)",
  " · nome parecido, confira": " · similar name, please check",
  "Sem pagamento registrado": "No payment on record",
  "Valor $": "Amount $",
  "Marcar pago": "Mark paid",
  "Desfazer": "Undo",
  "Abrir no Booking Koala": "Open in Booking Koala",
  "Recorrente fixa: entra completa quando chegar o lembrete da véspera.":
    "Fixed recurring: fills in completely when the day-before reminder arrives.",
  "Tirar da agenda": "Remove from schedule",
  "Recorrente fixa da semana.": "Fixed weekly recurring.",
  "Saíram da agenda deste dia": "Removed from this day's schedule",
  "Voltar pra agenda": "Back to schedule",
  "Tirada da agenda manualmente": "Removed from the schedule manually",
  "Sem lembrete do Booking Koala na véspera (provavelmente apagada)":
    "No Booking Koala reminder the day before (probably deleted)",
  // Alerts & payments
  "Limpar": "Clear",
  "Ver e-mail": "View email",
  "Todos": "All",
  "Recebidos": "Received",
  "Pendentes": "Pending",
  "Críticos": "Critical",
  "Reservas": "Bookings",
  " e no grupo do WhatsApp": " and in the WhatsApp group",
  " (WhatsApp falhou)": " (WhatsApp failed)",
  "Aviso enviado para {n} aparelho(s){wa}.": "Notice sent to {n} device(s){wa}.",
  "Aviso publicado nos Alertas{wa}.": "Notice posted in Alerts{wa}.",
  "Pagamentos": "Payments",
  "Últimos 7 dias": "Last 7 days",
  "Enviar Aviso / Push": "Send Notice / Push",
  "Escreva a notificação para a equipe…": "Write the notification for the team…",
  "App + grupo do WhatsApp": "App + WhatsApp group",
  "Enviando…": "Sending…",
  "Enviar Agora": "Send Now",
  "Filtrar {what}": "Filter {what}",
  "alertas": "alerts",
  "pagamentos": "payments",
  "Recebido hoje": "Received today",
  "Nada nos últimos 7 dias.": "Nothing in the last 7 days.",
  "limpeza de": "cleaning on",
  "Booking #{id}": "Booking #{id}",
  "Mostrar mais {shown} · restam {remaining}":
    "Show more {shown} · {remaining} left",
  // Financial hub
  "Voltar para Pagamentos": "Back to Payments",
  "Na Mesa": "On the table",
  "Total em risco / a receber": "Total at risk / to collect",
  "Em aberto": "Open",
  "Cartão recusado": "Card declined",
  "Sem cleaner": "No cleaner",
  "Tudo conciliado!": "All reconciled!",
  "Nenhuma pendência financeira nos últimos 7 dias.":
    "No financial pending items in the last 7 days.",
  "Sem cleaner atribuída": "No cleaner assigned",
  "Dinheiro a cobrar": "Cash to collect",
  "Limpeza anterior sem pagamento": "Previous cleaning unpaid",
  "Concluída hoje sem pagamento": "Completed today, unpaid",
  "Salvando...": "Saving...",
  "Marcar Pago": "Mark Paid",
  "Cobrar": "Charge",
  "Folha": "Payroll",
  "Fechamento da semana": "Week close",
  "Seg–Dom": "Mon–Sun",
  "Próx. 7 dias": "Next 7 days",
  "Período da folha": "Payroll period",
  "Bruto semana": "Gross week",
  "Folha ({pct}%)": "Payroll ({pct}%)",
  "Saldo": "Balance",
  "Percentual de repasse às cleaners:": "Cleaner payout percentage:",
  "{scheduled} agendadas · {done} feitas": "{scheduled} scheduled · {done} done",
  " · {hours} em campo": " · {hours} on site",
  "de {amount}": "of {amount}",
  "Total faturado": "Total billed",
  "A confirmar": "To confirm",
  "Repasse cleaners": "Cleaner payout",
  "A receber": "To collect",
  "Pagos": "Paid",
  "Pagamentos do dia": "Today's payments",
  "Nenhum pagamento neste filtro.": "No payment in this filter.",
  "Sem limpezas para hoje.": "No cleanings for today.",
  "Zelle or Venmo": "Zelle or Venmo",
  "Salvando…": "Saving…",
  "Confirmar": "Confirm",
  "Na mesa": "On the table",
  "Pendências financeiras dos últimos 7 dias":
    "Financial pending items from the last 7 days",
  "Folha da semana": "Weekly payroll",
  "Horas, produção e repasse por cleaner": "Hours, output and payout per cleaner",
  // Notifications, install hints and error boundary
  "Ativar notificações em tempo real": "Enable real-time notifications",
  "Ative as notificações do KoalaDash": "Enable KoalaDash notifications",
  "Receba alertas em tempo real": "Get real-time alerts",
  "Todo cancelamento, atraso, pagamento e mudança do Booking Koala aparece na hora no seu aparelho.":
    "Every cancellation, delay, payment and Booking Koala change shows up instantly on your device.",
  "Dispensar aviso de notificações": "Dismiss notifications hint",
  "Ativando notificações…": "Enabling notifications…",
  "Permitir Notificações Agora": "Allow Notifications Now",
  "Instale na Tela de Início para receber notificações no iPhone":
    "Install to the Home Screen to get notifications on iPhone",
  "O ícone oficial da KoalaDash fica salvo no seu iPhone e libera alertas em tempo real mesmo com a tela bloqueada.":
    "The official KoalaDash icon is saved on your iPhone and unlocks real-time alerts even with the screen locked.",
  "Fechar dica de instalação": "Close install hint",
  "1. Toque em Compartilhar": "1. Tap Share",
  "2. Adicionar à Tela de Início": "2. Add to Home Screen",
  "Não foi possível mostrar esta aba.": "Could not show this tab.",
  "Os dados continuam salvos. Tente de novo ou volte para a Agenda.":
    "Your data is still saved. Try again or go back to the Schedule.",
  "Tentar de novo": "Try again",
  "Voltar para Configurações": "Back to Settings",
  "Usuários cadastrados": "Registered users",
  // No Booking Koala data state
  "Nenhum dado do Booking Koala foi encontrado.":
    "No Booking Koala data was found.",
  "Confira se a conta certa do Gmail está conectada e tente sincronizar de novo.":
    "Check that the right Gmail account is connected and try syncing again.",
  "Buscando…": "Searching…",
  "Tentar novamente": "Try again",
  // Trial lock and platform accounts
  "Acesso pausado": "Access paused",
  "O período de teste desta conta terminou. Para continuar usando o KoalaDash, fale com o administrador.":
    "This account's trial has ended. To keep using KoalaDash, contact the administrator.",
  "Encerrado em {date}": "Ended on {date}",
  "Falar no WhatsApp": "Contact on WhatsApp",
  "Não foi possível carregar as contas.": "Could not load the accounts.",
  "Não foi possível atualizar a conta.": "Could not update the account.",
  "Contas Gmail": "Gmail accounts",
  "{n} contas": "{n} accounts",
  "Período de teste": "Trial period",
  "Cada login com Google cria um painel isolado com 7 dias de teste.":
    "Each Google sign-in creates an isolated workspace with a 7-day trial.",
  "Carregando…": "Loading…",
  "Nenhuma conta Gmail criada ainda.": "No Gmail account has signed up yet.",
  "Criada em {date} · {n} dias": "Created {date} · {n} days ago",
  "Bloqueada": "Blocked",
  "Expirada": "Expired",
  "Ativa · {n} dias": "Active · {n} days left",
  "Liberar +7 dias": "Release +7 days",
  "Desbloquear": "Unlock",
  "Bloquear": "Lock",
  "Ver contas, dias de teste e bloqueios":
    "See accounts, trial days and locks",
  "Dispensar aviso do Gmail": "Dismiss Gmail notice",
  // Platform-wide broadcast
  "Esta conta": "This account",
  "Todas as contas": "All accounts",
  "Destino do aviso": "Notice destination",
  "Todas as contas conectadas": "All connected accounts",
  "Aviso enviado para {n} aparelho(s) em {tenants} conta(s).":
    "Notice sent to {n} device(s) across {tenants} account(s).",
  "Entre como administrador para conectar o Gmail.":
    "Sign in as an administrator to connect Gmail.",
  // Admin tab
  "Administração": "Administration",
  "Usuários do aplicativo": "App users",
  "Contas que entraram com o Google, com os dados do perfil.":
    "Accounts that signed in with Google, with their profile data.",
  "Total": "Total",
  "Ativas": "Active",
  "Enviar aviso para todos": "Send notice to everyone",
  "O aviso aparece nos Alertas e vai por push para todos os aparelhos inscritos de todas as contas.":
    "The notice appears in Alerts and goes by push to every subscribed device of every account.",
  "Escreva a notificação para todos os usuários…":
    "Write the notification for all users…",
  "Enviar para todos": "Send to everyone",
  "último acesso {date}": "last login {date}",
  // Owner dashboard
  "Painel do proprietário": "Owner dashboard",
  "Estatísticas de uso do KoalaDash": "KoalaDash usage statistics",
  "Atualizar": "Refresh",
  "Logins hoje": "Logins today",
  "Usuários hoje": "Users today",
  "Logins nos últimos 7 dias": "Logins in the last 7 days",
  "Nenhum login registrado ainda.": "No login recorded yet.",
  "Atividade recente": "Recent activity",
  "Nenhuma atividade registrada ainda.": "No activity recorded yet.",
  "entrou": "signed in",
  "saiu do app": "signed out",
  "criou conta": "created account",
  "via Google": "via Google",
  "via senha": "via password",
  // Clicks and tab usage
  "Cliques nos últimos 7 dias": "Clicks in the last 7 days",
  "{n} eventos · {users} usuários": "{n} events · {users} users",
  "Links clicados": "Clicked links",
  "Aberturas por aba": "Tab opens",
  "Nenhum clique registrado ainda.": "No clicks recorded yet.",
  "{n} cliques · {users} usuários": "{n} clicks · {users} users",
};
const es: Record<string, string> = {
  // Login
  "Não foi possível entrar.": "No se pudo iniciar sesión.",
  "Erro de conexão. Tente novamente.": "Error de conexión. Inténtalo de nuevo.",
  "Central ao vivo de agenda, cleaners e pagamentos":
    "Centro en vivo de agenda, cleaners y pagos",
  "E-mail": "Correo",
  "seu@email.com": "tu@email.com",
  "Senha": "Contraseña",
  "Digite sua senha": "Escribe tu contraseña",
  "Ocultar senha": "Ocultar contraseña",
  "Mostrar senha": "Mostrar contraseña",
  "Entrando…": "Entrando…",
  "Entrar": "Entrar",
  "Entre com o e-mail e a senha cadastrados pelo administrador.":
    "Usa el correo y la contraseña creados por el administrador.",
  "KoalaDash · Painel de operações": "KoalaDash · Panel de operaciones",
  "Criar conta": "Crear cuenta",
  "Entre com o Gmail para conectar seus dados do Booking Koala.":
    "Entra con Gmail para conectar tus datos de Booking Koala.",
  "Continuar com Google": "Continuar con Google",
  "Criar conta com Gmail": "Crear cuenta con Gmail",
  "ou entre com e-mail e senha": "o entra con correo y contraseña",
  "Já tenho conta · Entrar": "Ya tengo cuenta · Entrar",
  "Sua conta é criada com o Gmail. No primeiro acesso você autoriza a leitura dos e-mails do Booking Koala.":
    "Tu cuenta se crea con Gmail. En el primer acceso autorizas la lectura de los correos de Booking Koala.",
  // Splash
  "Autenticando painel KoalaDash…": "Iniciando sesión en KoalaDash…",
  "Conectando agenda, cleaners e alertas…": "Conectando agenda, cleaners y alertas…",
  "Tudo pronto!": "¡Todo listo!",
  "Carregando KoalaDash": "Cargando KoalaDash",
  "Operação Ao Vivo": "Operación en vivo",
  // App shell
  "Ao vivo": "En vivo",
  "Sincronizando Gmail…": "Sincronizando Gmail…",
  "Falha ao sincronizar": "Error al sincronizar",
  "Gmail pendente": "Gmail pendiente",
  "Equipe": "Equipo",
  "Abrir configurações": "Abrir configuración",
  "Atualizando…": "Actualizando…",
  "Dispensar alerta": "Descartar alerta",
  "Configurar": "Configurar",
  "Conecte o Gmail para subir os dados ao vivo": "Conecta Gmail para cargar tus datos en vivo",
  "Autorize a conta Gmail da sua empresa com o Google uma única vez. Assim que conectar, todas as limpezas, alertas, Square, Venmo e reviews sobem automaticamente.":
    "Autoriza la cuenta de Gmail de tu empresa con Google una sola vez. Al conectarla, todas las limpiezas, alertas, Square, Venmo y reseñas se cargan automáticamente.",
  "Logar com Google e Sincronizar": "Iniciar sesión con Google y sincronizar",
  "Agenda": "Agenda",
  "Alertas": "Alertas",
  "Caixa": "Caja",
  "Seções": "Secciones",
  "Falha ao sincronizar Gmail.": "No se pudo sincronizar Gmail.",
  "Erro de rede ao sincronizar Gmail.": "Error de red al sincronizar Gmail.",
  "Erro na conexão Google: {error}": "Error de conexión con Google: {error}",
  "Gmail conectado! Subindo histórico completo dos últimos 60 dias…":
    "¡Gmail conectado! Cargando el historial completo de los últimos 60 días…",
  "Não foi possível salvar": "No se pudo guardar",
  "A confirmação voltou ao estado anterior. Tente de novo.":
    "La confirmación volvió al estado anterior. Inténtalo de nuevo.",
  "Push reativado neste aparelho": "Push reactivado en este dispositivo",
  "Notificações em tempo real ativadas": "Notificaciones en tiempo real activadas",
  "A inscrição foi renovada e volta a receber alertas.":
    "La suscripción se renovó y volverá a recibir alertas.",
  "Todo novo alerta ou pagamento aparecerá automaticamente aqui e no seu aparelho.":
    "Cada nueva alerta o pago aparecerá aquí y en tu dispositivo automáticamente.",
  "Não foi possível enviar o aviso.": "No se pudo enviar el aviso.",
  "Erro ao salvar recorrentes": "Error al guardar recurrentes",
  // Settings
  "Ajustes": "Ajustes",
  "Usuários com Acesso": "Usuarios con acceso",
  "Acessos": "Accesos",
  "{n} ativos": "{n} activos",
  "Novo acesso": "Nuevo acceso",
  "E-mail do usuário": "Correo del usuario",
  "equipe@koaladash.app": "equipo@koaladash.app",
  "Senha (mín. 6 caracteres)": "Contraseña (mín. 6 caracteres)",
  "Digite uma senha": "Escribe una contraseña",
  "Conta da Equipe": "Cuenta del equipo",
  "Somente o administrador principal tem acesso total.":
    "Solo el administrador principal tiene acceso total.",
  "Novos acessos entram como conta da equipe. Só o administrador principal conecta o Gmail e vê o financeiro completo.":
    "Los nuevos accesos entran como cuenta del equipo. Solo el administrador principal conecta Gmail y ve el financeiro completo.",
  "Criando…": "Creando…",
  "Criar acesso": "Crear acceso",
  "Acesso criado com sucesso.": "Acceso creado.",
  "Erro de conexão.": "Error de conexión.",
  "Não foi possível criar o usuário.": "No se pudo crear el usuario.",
  "Não foi possível remover.": "No se pudo eliminar.",
  "Acesso removido.": "Acceso eliminado.",
  "Remover o acesso de {email}?": "¿Eliminar el acceso de {email}?",
  "Acessos ativos ({n})": "Accesos activos ({n})",
  "Administrador · Acesso total": "Administrador · Acceso total",
  "Remover": "Eliminar",
  "Remover {email}": "Eliminar {email}",
  "Configurações": "Configuración",
  "Voltar para {label}": "Volver a {label}",
  "Admin & Conexão Google": "Admin y conexión con Google",
  "Última atualização: {when}": "Última actualización: {when}",
  "Conectado": "Conectado",
  "Pendente": "Pendiente",
  "Reconectar Google": "Reconectar Google",
  "Conectar Gmail": "Conectar Gmail",
  "Sincronizar histórico": "Sincronizar historial",
  "Histórico completo sincronizado!": "¡Historial completo sincronizado!",
  "Erro ao sincronizar.": "Error al sincronizar.",
  "Desconectar": "Desconectar",
  "Gmail desconectado.": "Gmail desconectado.",
  "Sua conta vê a agenda e os alertas. O financeiro completo e a conexão Google ficam com o administrador.":
    "Tu cuenta ve la agenda y las alertas. El financeiro completo y la conexión con Google quedan con el administrador.",
  "Tema do aplicativo": "Tema de la aplicación",
  "Modo claro": "Modo claro",
  "Modo escuro": "Modo oscuro",
  "Alternar modo claro": "Alternar modo claro",
  "Notificações em Tempo Real": "Notificaciones en tiempo real",
  "Push para cancelamentos e atrasos": "Push para cancelaciones y retrasos",
  "Ativadas": "Activadas",
  "Bloqueadas": "Bloqueadas",
  "Instale na Tela": "Instala en la pantalla",
  "Push neste aparelho": "Push en este dispositivo",
  "No iPhone, adicione o app à Tela de Início para habilitar notificações push com a tela bloqueada.":
    "En iPhone, añade la app a la pantalla de inicio para habilitar notificaciones push con la pantalla bloqueada.",
  "Receba push na hora para cancelamentos, atrasos, pagamentos e novos alertas.":
    "Recibe push al instante por cancelaciones, retrasos, pagos y nuevas alertas.",
  "Permitir Notificações": "Permitir notificaciones",
  "Notificações ativadas!": "¡Notificaciones activadas!",
  "Não foi possível ativar.": "No se pudo activar.",
  "Testar notificação": "Probar notificación",
  "Notificação de teste enviada!": "¡Notificación de prueba enviada!",
  "Push reativado neste aparelho.": "Push reactivado en este dispositivo.",
  "Não foi possível reativar.": "No se pudo reactivar.",
  "Reativar push": "Reactivar push",
  "Recorrentes Fixas (Semana)": "Recurrentes fijas (semana)",
  "Mostra clientes fixos nos próximos dias até chegar o lembrete da véspera.":
    "Muestra clientes fijos en los próximos días hasta que llegue el recordatorio de la víspera.",
  "Remover {name}": "Eliminar {name}",
  "Cliente recorrente (ex.: Guadalupe Zamudio)":
    "Cliente recurrente (ej.: Guadalupe Zamudio)",
  "Adicionar recorrente": "Añadir recurrente",
  "Recorrente adicionada!": "¡Recurrente añadida!",
  "Erro ao salvar.": "Error al guardar.",
  "Descartar aviso de instalação": "Descartar aviso de instalación",
  "Instalar no iPhone como App": "Instalar en iPhone como app",
  "No Safari, toque em Compartilhar e escolha Adicionar à Tela de Início para abrir o KoalaDash em tela cheia.":
    "En Safari, toca Compartir y elige Añadir a pantalla de inicio para abrir KoalaDash a pantalla completa.",
  "Sair da conta": "Cerrar sesión",
  "Idioma do aplicativo": "Idioma de la aplicación",
  "O padrão é inglês. A escolha vale para este aparelho.":
    "El inglés es el predeterminado. La elección aplica a este dispositivo.",
  "Domingo": "Domingo",
  "Segunda": "Lunes",
  "Terça": "Martes",
  "Quarta": "Miércoles",
  "Quinta": "Jueves",
  "Sexta": "Viernes",
  "Sábado": "Sábado",
  // Shared dates and statuses
  "Hoje": "Hoy",
  "ontem": "ayer",
  "dom": "Dom",
  "seg": "Lun",
  "ter": "Mar",
  "qua": "Mié",
  "qui": "Jue",
  "sex": "Vie",
  "sáb": "Sáb",
  "Jan": "Ene",
  "Fev": "Feb",
  "Mar": "Mar",
  "Abr": "Abr",
  "Mai": "May",
  "Jun": "Jun",
  "Jul": "Jul",
  "Ago": "Ago",
  "Set": "Sep",
  "Out": "Oct",
  "Nov": "Nov",
  "Dez": "Dic",
  "Agendada": "Agendada",
  "Sem On the way": "Sin On the way",
  "Finalizada": "Finalizada",
  "Atrasada": "Atrasada",
  "Sem registro": "Sin registro",
  "Dinheiro": "Efectivo",
  "Cheque": "Cheque",
  "Cartão": "Tarjeta",
  // Agenda
  "Todas": "Todas",
  "Limpando": "Limpiando",
  "A caminho": "En camino",
  "Sem OTW": "Sin OTW",
  "Atrasadas": "Atrasadas",
  "Finalizadas": "Finalizadas",
  "Agendadas": "Agendadas",
  "Receita prevista": "Ingresos previstos",
  "hoje": "hoy",
  "no dia": "del día",
  "{n} ativas": "{n} activas",
  "Buscar na agenda": "Buscar en la agenda",
  "Buscar cliente, cleaner ou #booking": "Buscar cliente, cleaner o #booking",
  "Filtrar por status": "Filtrar por estado",
  "Nenhuma limpeza confirmada para este dia.": "Ninguna limpieza confirmada para este día.",
  "Conecte o Gmail para carregar as limpezas ao vivo.": "Conecta Gmail para cargar las limpiezas en vivo.",
  "Nenhuma limpeza carregada no momento. Aguarde a sincronização do administrador.":
    "Ninguna limpieza cargada por ahora. Espera la sincronización del administrador.",
  "Nenhuma limpeza corresponde ao filtro ou busca.":
    "Ninguna limpieza coincide con el filtro o la búsqueda.",
  "Sem profissional": "Sin profesional",
  "{duration} na casa": "{duration} en la casa",
  "aviso às {time}": "aviso a las {time}",
  "{amount} por {method}": "{amount} por {method}",
  " · pago por {name}, confira": " · pagado por {name}, revisa",
  "adiada": "pospuesta",
  "recorrente": "recurrente",
  "recorrente fixa": "recurrente fija",
  "Recorrente": "Recurrente",
  "Pago": "Pagado",
  "{label}. Toque para alterar.": "{label}. Toca para cambiar.",
  "Confirmação da reserva": "Confirmación de la reserva",
  "Confirmar serviço": "Confirmar servicio",
  "Serviço confirmado": "Servicio confirmado",
  "Cancelar": "Cancelar",
  "Serviço cancelado": "Servicio cancelado",
  "Limpeza": "Limpieza",
  "Booking Koala avisou às {time}: ninguém marcou On the way.":
    "Booking Koala avisó a las {time}: nadie marcó On the way.",
  "Booking Koala avisou às {time}: ninguém fez clock in.":
    "Booking Koala avisó a las {time}: nadie hizo clock in.",
  "chegou": "llegó",
  "saiu": "salió",
  "até agora": "hasta ahora",
  "Ninguém marcou On the way ou clock in ainda.":
    "Nadie marcó On the way ni hizo clock in todavía.",
  "Cliente & Pagamento": "Cliente y Pago",
  "Pagou": "Pagó",
  " (marcado)": " (marcado)",
  " · nome parecido, confira": " · nombre parecido, revisa",
  "Sem pagamento registrado": "Sin pago registrado",
  "Valor $": "Monto $",
  "Marcar pago": "Marcar pagado",
  "Desfazer": "Deshacer",
  "Abrir no Booking Koala": "Abrir en Booking Koala",
  "Recorrente fixa: entra completa quando chegar o lembrete da véspera.":
    "Recurrente fija: se completa cuando llega el recordatorio de la víspera.",
  "Tirar da agenda": "Quitar de la agenda",
  "Recorrente fixa da semana.": "Recurrente fija de la semana.",
  "Saíram da agenda deste dia": "Salieron de la agenda de este día",
  "Voltar pra agenda": "Volver a la agenda",
  "Tirada da agenda manualmente": "Quitada de la agenda manualmente",
  "Sem lembrete do Booking Koala na véspera (provavelmente apagada)":
    "Sin recordatorio de Booking Koala la víspera (probablemente eliminada)",
  // Alerts & payments
  "Limpar": "Limpiar",
  "Ver e-mail": "Ver correo",
  "Todos": "Todos",
  "Recebidos": "Recibidos",
  "Pendentes": "Pendientes",
  "Críticos": "Críticos",
  "Reservas": "Reservas",
  " e no grupo do WhatsApp": " y en el grupo de WhatsApp",
  " (WhatsApp falhou)": " (WhatsApp falló)",
  "Aviso enviado para {n} aparelho(s){wa}.": "Aviso enviado a {n} dispositivo(s){wa}.",
  "Aviso publicado nos Alertas{wa}.": "Aviso publicado en Alertas{wa}.",
  "Pagamentos": "Pagos",
  "Últimos 7 dias": "Últimos 7 días",
  "Enviar Aviso / Push": "Enviar Aviso / Push",
  "Escreva a notificação para a equipe…": "Escribe la notificación para el equipo…",
  "App + grupo do WhatsApp": "App + grupo de WhatsApp",
  "Enviando…": "Enviando…",
  "Enviar Agora": "Enviar Ahora",
  "Filtrar {what}": "Filtrar {what}",
  "alertas": "alertas",
  "pagamentos": "pagos",
  "Recebido hoje": "Recibido hoy",
  "Nada nos últimos 7 dias.": "Nada en los últimos 7 días.",
  "limpeza de": "limpieza de",
  "Booking #{id}": "Booking #{id}",
  "Mostrar mais {shown} · restam {remaining}":
    "Mostrar más {shown} · quedan {remaining}",
  // Financial hub
  "Voltar para Pagamentos": "Volver a Pagos",
  "Na Mesa": "En la mesa",
  "Total em risco / a receber": "Total en riesgo / por cobrar",
  "Em aberto": "Abierto",
  "Cartão recusado": "Tarjeta rechazada",
  "Sem cleaner": "Sin cleaner",
  "Tudo conciliado!": "¡Todo conciliado!",
  "Nenhuma pendência financeira nos últimos 7 dias.":
    "Ningún pendiente financiero en los últimos 7 días.",
  "Sem cleaner atribuída": "Sin cleaner asignada",
  "Dinheiro a cobrar": "Efectivo por cobrar",
  "Limpeza anterior sem pagamento": "Limpieza anterior sin pago",
  "Concluída hoje sem pagamento": "Concluida hoy sin pago",
  "Salvando...": "Guardando...",
  "Marcar Pago": "Marcar Pagado",
  "Cobrar": "Cobrar",
  "Folha": "Nómina",
  "Fechamento da semana": "Cierre de la semana",
  "Seg–Dom": "Lun–Dom",
  "Próx. 7 dias": "Próx. 7 días",
  "Período da folha": "Período de la nómina",
  "Bruto semana": "Bruto semana",
  "Folha ({pct}%)": "Nómina ({pct}%)",
  "Saldo": "Saldo",
  "Percentual de repasse às cleaners:": "Porcentaje de reparto a las cleaners:",
  "{scheduled} agendadas · {done} feitas": "{scheduled} agendadas · {done} hechas",
  " · {hours} em campo": " · {hours} en campo",
  "de {amount}": "de {amount}",
  "Total faturado": "Total facturado",
  "A confirmar": "Por confirmar",
  "Repasse cleaners": "Reparto cleaners",
  "A receber": "Por cobrar",
  "Pagos": "Pagados",
  "Pagamentos do dia": "Pagos del día",
  "Nenhum pagamento neste filtro.": "Ningún pago en este filtro.",
  "Sem limpezas para hoje.": "Sin limpiezas para hoy.",
  "Zelle or Venmo": "Zelle o Venmo",
  "Salvando…": "Guardando…",
  "Confirmar": "Confirmar",
  "Na mesa": "En la mesa",
  "Pendências financeiras dos últimos 7 dias":
    "Pendientes financieros de los últimos 7 días",
  "Folha da semana": "Nómina de la semana",
  "Horas, produção e repasse por cleaner": "Horas, producción y reparto por cleaner",
  // Notifications, install hints and error boundary
  "Ativar notificações em tempo real": "Activar notificaciones en tiempo real",
  "Ative as notificações do KoalaDash": "Activa las notificaciones de KoalaDash",
  "Receba alertas em tempo real": "Recibe alertas en tiempo real",
  "Todo cancelamento, atraso, pagamento e mudança do Booking Koala aparece na hora no seu aparelho.":
    "Cada cancelación, retraso, pago y cambio de Booking Koala aparece al instante en tu dispositivo.",
  "Dispensar aviso de notificações": "Descartar aviso de notificaciones",
  "Ativando notificações…": "Activando notificaciones…",
  "Permitir Notificações Agora": "Permitir Notificaciones Ahora",
  "Instale na Tela de Início para receber notificações no iPhone":
    "Instala en la pantalla de inicio para recibir notificaciones en iPhone",
  "O ícone oficial da KoalaDash fica salvo no seu iPhone e libera alertas em tempo real mesmo com a tela bloqueada.":
    "El icono oficial de KoalaDash queda guardado en tu iPhone y habilita alertas en tiempo real incluso con la pantalla bloqueada.",
  "Fechar dica de instalação": "Cerrar consejo de instalación",
  "1. Toque em Compartilhar": "1. Toca Compartir",
  "2. Adicionar à Tela de Início": "2. Añadir a pantalla de inicio",
  "Não foi possível mostrar esta aba.": "No se pudo mostrar esta pestaña.",
  "Os dados continuam salvos. Tente de novo ou volte para a Agenda.":
    "Los datos siguen guardados. Inténtalo de nuevo o vuelve a la Agenda.",
  "Tentar de novo": "Intentar de nuevo",
  "Voltar para Configurações": "Volver a Configuración",
  "Usuários cadastrados": "Usuarios registrados",
  // No Booking Koala data state
  "Nenhum dado do Booking Koala foi encontrado.":
    "Ningún dato de Booking Koala fue encontrado.",
  "Confira se a conta certa do Gmail está conectada e tente sincronizar de novo.":
    "Revisa si la cuenta correcta de Gmail está conectada e intenta sincronizar de nuevo.",
  "Buscando…": "Buscando…",
  "Tentar novamente": "Intentar de nuevo",
  // Trial lock and platform accounts
  "Acesso pausado": "Acceso en pausa",
  "O período de teste desta conta terminou. Para continuar usando o KoalaDash, fale com o administrador.":
    "El período de prueba de esta cuenta terminó. Para seguir usando KoalaDash, habla con el administrador.",
  "Encerrado em {date}": "Finalizado el {date}",
  "Falar no WhatsApp": "Hablar por WhatsApp",
  "Não foi possível carregar as contas.": "No se pudieron cargar las cuentas.",
  "Não foi possível atualizar a conta.": "No se pudo actualizar la cuenta.",
  "Contas Gmail": "Cuentas de Gmail",
  "{n} contas": "{n} cuentas",
  "Período de teste": "Período de prueba",
  "Cada login com Google cria um painel isolado com 7 dias de teste.":
    "Cada inicio de sesión con Google crea un panel aislado con 7 días de prueba.",
  "Carregando…": "Cargando…",
  "Nenhuma conta Gmail criada ainda.": "Ninguna cuenta de Gmail se ha creado todavía.",
  "Criada em {date} · {n} dias": "Creada el {date} · {n} días",
  "Bloqueada": "Bloqueada",
  "Expirada": "Expirada",
  "Ativa · {n} dias": "Activa · {n} días",
  "Liberar +7 dias": "Liberar +7 días",
  "Desbloquear": "Desbloquear",
  "Bloquear": "Bloquear",
  "Ver contas, dias de teste e bloqueios":
    "Ver cuentas, días de prueba y bloqueos",
  "Dispensar aviso do Gmail": "Descartar aviso de Gmail",
  // Platform-wide broadcast
  "Esta conta": "Esta cuenta",
  "Todas as contas": "Todas las cuentas",
  "Destino do aviso": "Destino del aviso",
  "Todas as contas conectadas": "Todas las cuentas conectadas",
  "Aviso enviado para {n} aparelho(s) em {tenants} conta(s).":
    "Aviso enviado a {n} dispositivo(s) en {tenants} cuenta(s).",
  "Entre como administrador para conectar o Gmail.":
    "Entra como administrador para conectar Gmail.",
  // Admin tab
  "Administração": "Administración",
  "Usuários do aplicativo": "Usuarios de la aplicación",
  "Contas que entraram com o Google, com os dados do perfil.":
    "Cuentas que entraron con Google, con los datos del perfil.",
  "Total": "Total",
  "Ativas": "Activas",
  "Enviar aviso para todos": "Enviar aviso a todos",
  "O aviso aparece nos Alertas e vai por push para todos os aparelhos inscritos de todas as contas.":
    "El aviso aparece en Alertas y va por push a todos los dispositivos suscritos de todas las cuentas.",
  "Escreva a notificação para todos os usuários…":
    "Escribe la notificación para todos los usuarios…",
  "Enviar para todos": "Enviar a todos",
  "último acesso {date}": "último acceso {date}",
  // Owner dashboard
  "Painel do proprietário": "Panel del propietario",
  "Estatísticas de uso do KoalaDash": "Estadísticas de uso de KoalaDash",
  "Atualizar": "Actualizar",
  "Logins hoje": "Inicios de sesión hoy",
  "Usuários hoje": "Usuarios hoy",
  "Logins nos últimos 7 dias": "Inicios de sesión en los últimos 7 días",
  "Nenhum login registrado ainda.": "Ningún inicio de sesión registrado todavía.",
  "Atividade recente": "Actividad reciente",
  "Nenhuma atividade registrada ainda.": "Ninguna actividad registrada todavía.",
  "entrou": "entró",
  "saiu do app": "salió de la app",
  "criou conta": "creó cuenta",
  "via Google": "vía Google",
  "via senha": "vía contraseña",
  // Clicks and tab usage
  "Cliques nos últimos 7 dias": "Clics en los últimos 7 días",
  "{n} eventos · {users} usuários": "{n} eventos · {users} usuarios",
  "Links clicados": "Enlaces clicados",
  "Aberturas por aba": "Aperturas por pestaña",
  "Nenhum clique registrado ainda.": "Ningún clic registrado todavía.",
  "{n} cliques · {users} usuários": "{n} clics · {users} usuarios",
};

const MESSAGES: Record<Exclude<Language, "pt">, Record<string, string>> = {
  en,
  es,
};

const STORAGE_KEY = "kd_lang";
const DEFAULT_LANGUAGE: Language = "en";

function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "pt" || value === "es";
}

interface I18nValue {
  lang: Language;
  setLang: (language: Language) => void;
  t: (key: string, vars?: Vars) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(DEFAULT_LANGUAGE);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isLanguage(saved)) setLangState(saved);
    } catch {
      /* storage unavailable: keep the default */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "pt" ? "pt-BR" : lang;
  }, [lang]);

  const setLang = useCallback((language: Language) => {
    setLangState(language);
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      /* storage unavailable: the choice lasts for this session */
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Vars) => {
      const dict = lang === "pt" ? null : MESSAGES[lang];
      let out = (dict && dict[key]) || key;
      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          out = out.split(`{${name}}`).join(String(value));
        }
      }
      return out;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used inside <I18nProvider>");
  }
  return ctx;
}
