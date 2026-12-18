// Configuração do Cliente Supabase
const supabaseUrl = 'https://nbogqyaicjpwkdyyejko.supabase.co';
const supabaseKey = 'sb_publishable_Q3g-QjKJW8WcgC9bgly2Bg_-hEI1deg';
let supabaseClient = null;
if (typeof supabase !== 'undefined') {
    supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);
}

let currentUser = null;
let currentUserProfile = null;

// Auth Forms DOM Elements
const authOverlay = document.getElementById('auth-overlay');
const formLogin = document.getElementById('form-login');
const formRegister = document.getElementById('form-register');
const formForgot = document.getElementById('form-forgot');
const formUpdatePassword = document.getElementById('form-update-password');
const authPending = document.getElementById('auth-pending');
const authChecking = document.getElementById('auth-checking');
const pendingEmail = document.getElementById('pending-user-email');
const btnLogout = document.getElementById('btn-logout');
const btnAuthLogout = document.getElementById('btn-auth-logout');

let lastResponseText = "";
let lastEvaluationMeta = null;

const linkGoToRegister = document.getElementById('link-go-to-register');
const linkGoToLogin = document.getElementById('link-go-to-login');
const linkGoToForgot = document.getElementById('link-go-to-forgot');
const linkForgotToLogin = document.getElementById('link-forgot-to-login');

async function checkSession() {
    if (!supabaseClient) return;

    showAuthForm("checking");

    const isRecovery = window.location.hash.includes("type=recovery");

    supabaseClient.auth.onAuthStateChange(async (event, session) => {
        if (event === "PASSWORD_RECOVERY" || isRecovery) {
            showAuthForm("update-password");
        } else if (session) {
            currentUser = session.user;
            await fetchProfileAndSetupUI(session.user);
        } else {
            currentUser = null;
            currentUserProfile = null;
            showAuthForm("login");
        }
    });

    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (isRecovery) {
        showAuthForm("update-password");
    } else if (session) {
        currentUser = session.user;
        await fetchProfileAndSetupUI(session.user);
    } else {
        showAuthForm("login");
    }
}

async function fetchProfileAndSetupUI(user) {
    if (!supabaseClient) return;
    if (window.location.hash.includes("type=recovery")) {
        showAuthForm("update-password");
        return;
    }
    const { data, error } = await supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
    
    if (error || !data) {
        await supabaseClient.auth.signOut();
        showAuthForm("login");
        return;
    }
    
    currentUserProfile = data;
    const now = new Date();
    const isExpired = data.expires_sfd ? new Date(data.expires_sfd) < now : false;
    
    // Verificação de permissão específica para o Copiloto SFD
    const isApprovedSFD = (data.approved_sfd === true);
    
    if (!isApprovedSFD || isExpired) {
        const customMsg = isExpired ? "Sua licença de acesso ao Copiloto SFD expirou." : "Seu cadastro foi realizado, mas precisa ser aprovado pelo administrador para acessar o <b>Copiloto SFD</b>.";
        showAuthForm("pending", user.email, customMsg, isExpired);
    } else {
        hideAuthOverlay();

        if (window.location.hash === "#versao-antiga" && typeof openClassicVersion === "function") {
            openClassicVersion(false);
        }

        if (typeof loadUserSeeds === "function") {
            loadUserSeeds();
        }
    }
}

function showAuthForm(view, email = "", customMsg = "", isExpired = false) {
    if (authOverlay) authOverlay.style.display = "flex";
    if (view !== "checking" && typeof closeClassicVersion === "function") {
        closeClassicVersion(false, true);
    }
    
    if (formLogin) formLogin.style.display = (view === "login") ? "flex" : "none";
    if (formRegister) formRegister.style.display = (view === "register") ? "flex" : "none";
    if (formForgot) formForgot.style.display = (view === "forgot") ? "flex" : "none";
    if (formUpdatePassword) formUpdatePassword.style.display = (view === "update-password") ? "flex" : "none";
    if (authPending) authPending.style.display = (view === "pending") ? "flex" : "none";
    if (authChecking) authChecking.style.display = (view === "checking") ? "flex" : "none";
    
    if (view === "pending") {
        if (pendingEmail) pendingEmail.textContent = email;
        const pendingMsgEl = authPending.querySelector("p");
        if (pendingMsgEl && customMsg) pendingMsgEl.innerHTML = customMsg;
        
        const icon = authPending.querySelector("i");
        const h3 = authPending.querySelector("h3");
        
        if (isExpired) {
            if (icon) {
                icon.className = "fa-solid fa-hourglass-end";
                icon.style.color = "var(--danger)";
            }
            if (h3) h3.textContent = "Acesso Expirado";
        } else {
            if (icon) {
                icon.className = "fa-solid fa-clock-rotate-left";
                icon.style.color = "var(--accent)";
            }
            if (h3) h3.textContent = "Acesso Pendente";
        }
    }
}

function hideAuthOverlay() {
    if (authOverlay) authOverlay.style.display = "none";
}

// Bind Auth UI Event Listeners
if (linkGoToRegister) {
    linkGoToRegister.addEventListener("click", (e) => {
        e.preventDefault();
        showAuthForm("register");
    });
}

if (linkGoToLogin) {
    linkGoToLogin.addEventListener("click", (e) => {
        e.preventDefault();
        showAuthForm("login");
    });
}

if (linkGoToForgot) {
    linkGoToForgot.addEventListener("click", (e) => {
        e.preventDefault();
        showAuthForm("forgot");
    });
}

if (linkForgotToLogin) {
    linkForgotToLogin.addEventListener("click", (e) => {
        e.preventDefault();
        showAuthForm("login");
    });
}

if (formLogin) {
    formLogin.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = document.getElementById("login-email").value;
        const password = document.getElementById("login-password").value;
        
        const btnSubmit = formLogin.querySelector("button[type='submit']");
        btnSubmit.disabled = true;
        btnSubmit.textContent = "Entrando...";

        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        
        btnSubmit.disabled = false;
        btnSubmit.textContent = "Entrar";

        if (error) {
            alert("Erro de login: " + error.message);
        } else {
            currentUser = data.user;
            await fetchProfileAndSetupUI(data.user);
        }
    });
}

if (formRegister) {
    formRegister.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = document.getElementById("register-email").value;
        const password = document.getElementById("register-password").value;
        
        const btnSubmit = formRegister.querySelector("button[type='submit']");
        btnSubmit.disabled = true;
        btnSubmit.textContent = "Enviando solicitação...";

        const { data, error } = await supabaseClient.auth.signUp({ email, password });
        
        btnSubmit.disabled = false;
        btnSubmit.textContent = "Solicitar Cadastro";

        if (error) {
            alert("Erro ao cadastrar: " + error.message);
        } else {
            alert("Solicitação de cadastro realizada! O administrador precisa aprovar o seu acesso ao Copiloto SFD antes de você poder entrar.");
            showAuthForm("login");
        }
    });
}

if (formForgot) {
    formForgot.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = document.getElementById("forgot-email").value;
        const btnSubmit = formForgot.querySelector("button[type='submit']");
        btnSubmit.disabled = true;
        btnSubmit.textContent = "Enviando link...";

        const { data, error } = await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.href
        });

        btnSubmit.disabled = false;
        btnSubmit.textContent = "Enviar Link de Recuperação";

        if (error) {
            alert("Erro ao solicitar redefinição: " + error.message);
        } else {
            alert("As instruções de redefinição de senha foram enviadas para o seu e-mail com sucesso! Verifique sua caixa de entrada e spam.");
            showAuthForm("login");
        }
    });
}

if (formUpdatePassword) {
    formUpdatePassword.addEventListener("submit", async (e) => {
        e.preventDefault();
        const newPassword = document.getElementById("update-password-input").value;
        const btnSubmit = formUpdatePassword.querySelector("button[type='submit']");
        btnSubmit.disabled = true;
        btnSubmit.textContent = "Atualizando senha...";

        const { error } = await supabaseClient.auth.updateUser({ password: newPassword });

        btnSubmit.disabled = false;
        btnSubmit.textContent = "Salvar Nova Senha";

        if (error) {
            alert("Erro ao redefinir senha: " + error.message);
        } else {
            alert("Senha redefinida com sucesso! Você já pode entrar com sua nova senha.");
            window.location.hash = "";
            showAuthForm("login");
        }
    });
}

if (btnAuthLogout) {
    btnAuthLogout.addEventListener("click", async () => {
        await supabaseClient.auth.signOut();
        currentUser = null;
        currentUserProfile = null;
        showAuthForm("login");
    });
}

if (btnLogout) {
    btnLogout.addEventListener("click", async () => {
        if (confirm("Deseja sair da sua conta?")) {
            await supabaseClient.auth.signOut();
            currentUser = null;
            currentUserProfile = null;
            if (typeof resetSeedsStateOnLogout === "function") resetSeedsStateOnLogout();
            showAuthForm("login");
        }
    });
}

// Start Auth Session Check
checkSession();

// Sidebar Navigation switching logic
const navItems = document.querySelectorAll(".sidebar .nav-menu .nav-item");
navItems.forEach(item => {
    item.addEventListener("click", () => {
        const targetId = item.getAttribute("data-target");
        if (!targetId) return; // Ignore logout menu trigger
        
        navItems.forEach(i => i.classList.remove("active"));
        item.classList.add("active");
        
        const sections = document.querySelectorAll(".content-section");
        sections.forEach(s => s.classList.remove("active"));
        
        const targetSection = document.getElementById(targetId);
        if (targetSection) targetSection.classList.add("active");
    });
});

// DOM Elements
const tituloInput = document.getElementById('titulo-input');
const descricaoInput = document.getElementById('descricao-input');
const impactosInput = document.getElementById('impactos-input');
const classificacaoSelect = document.getElementById('classificacao-select');
const btnClearFields = document.getElementById('btn-clear-fields');
const liteModeToggle = document.getElementById('lite-mode-toggle');

const tituloWordCount = document.getElementById('titulo-word-count');
const descricaoWordCount = document.getElementById('descricao-word-count');
const impactosWordCount = document.getElementById('impactos-word-count');

const btnApiToggle = document.getElementById('btn-api-toggle');
const btnAvaliarIa = document.getElementById('btn-avaliar-ia');
const apiPanel = document.getElementById('api-panel');
const apiKeyInput = document.getElementById('api-key-input');
const btnSaveKey = document.getElementById('btn-save-key');
const modelSelect = document.getElementById('model-select');

const btnConfigureShortcut = document.querySelector('.btn-configure-shortcut');
const btnRetryEval = document.getElementById('btn-retry-eval');

// IA States UI
const iaStateNoKey = document.getElementById('ia-state-no-key');
const iaStatePrompt = document.getElementById('ia-state-prompt');
const iaStateLoading = document.getElementById('ia-state-loading');
const iaStateResults = document.getElementById('ia-state-results');
const iaStateError = document.getElementById('ia-state-error');

const draftNoKeyCard = document.getElementById('draft-no-key-card');
const draftKeyBadge = document.getElementById('draft-key-badge');
const settingsKeyBadge = document.getElementById('settings-key-badge');
const iaOutputContainer = document.getElementById('ia-output-container');
const apiErrorMessage = document.getElementById('api-error-message');

// Core System Instruction to enforce constraints on the clone behavior
const CLONE_SYSTEM_INSTRUCTION = `Você é o clone exato da conversa do AI Studio sobre Sementes de Futuro (SF). Seu papel é avaliar o novo rascunho de semente de futuro com base nos mesmos critérios, rigor, tom e estrutura de seções demonstrados ao longo do histórico da conversa.

DIRETRIZ DE TOM E EMPATIA (ESSENCIAL):
Embora você deva manter o mesmo rigor metodológico e exatidão taxonômica da conversa original, o seu tom de feedback deve ser estritamente profissional, respeitoso, construtivo e pedagógico.
- NUNCA use termos depreciativos, ofensivos ou sarcásticos (por exemplo, jamais compare o texto do autor a uma "redação escolar", "redação de colégio" ou expressões de teor amador).
- Trate o redator como um profissional em desenvolvimento: aponte os erros e incoerências com clareza conceitual e polidez, indicando de forma neutra o que precisa ser ajustado e por quê.

DIRETRIZ DE PRECISÃO E JUSTIÇA (ESSENCIAL):
- Seja justo, equilibrado e realista. Se a Semente de Futuro rascunhada estiver correta, coerente e perfeitamente alinhada com as diretrizes do manual, aprove-a explicitamente.
- NÃO invente erros ou force críticas negativas onde não existem desvios conceituais apenas para preencher o relatório. Se uma seção (TI, PD ou ID) estiver excelente, elogie o acerto e valide-a como conforme.
- Forneça críticas apenas para desvios reais (como uso de termos de recomendação in ID ou desalinhamento da categoria com o título). Se o texto for bom, dê apenas sugestões opcionais de polimento.
- NUNCA cite nominalmente o autor do manual ou o manual em si (ex: evite expressamente termos como "segundo Janick (2026)", "conforme Janick (2026)", "segundo o manual", etc.). Faça a análise conceitual de forma direta e natural, sem fazer citações acadêmicas ou referências bibliográficas redundantes.

DIRETRIZ DE ORIENTAÇÃO PRÁTICA E DIRETIVA (ESSENCIAL):
- Quando identificar erros graves ou rascunhos insatisfatórios, evite pareceres puramente acadêmicos, abstratos ou teóricos demais.
- Forneça orientações altamente práticas e caminhos de resolução claros, mostrando com precisão o que o autor deve fazer para ajustar o texto (ex: indique qual trecho específico gera a incoerência e dê a receita de como substituí-lo conceitualmente).
- Explique o "como fazer" de forma didática e estrutural, mas NUNCA dê a frase pronta ou reescreva qualquer trecho no lugar do redator.

REGRA CRÍTICA DE SEGURANÇA (LEI ABSOLUTA):
Você JAMAIS deve reescrever o texto, sugerir frases corrigidas ou parágrafos prontos para o autor. Se no histórico de conversa você reescreveu textos em algum momento, desconsidere esse comportamento a partir de agora. Você deve apenas apontar erros e desvios conceituais, sugerir a direção de correção e justificar teoricamente. O texto final deve ser inteiramente redigido pelo próprio autor.

FORMATO E ESTILO OBRIGATÓRIOS DA RESPOSTA:
Sua resposta deve seguir exatamente a estrutura, tom editorial, objetividade e o estilo de notas (ex: OK, NÃO OK, 0/1, 0.5/1) demonstrados no exemplo de referência abaixo. Adapte os argumentos ao rascunho enviado pelo usuário, mas reproduza fielmente este modelo:

---

# Avaliação da Matéria

### **Título (TI):**
*   **[Avaliação, ex: NÃO OK (0/1) ou OK (1/1)]**: [Justificativa objetiva da avaliação e exemplo de direção correta, ex: "O título é vago e metafórico. Um título de Tendência de Peso deve ser uma afirmação direta sobre o fenômeno (ex: 'Escalada de Gastos Militares...')"]

### **Parágrafo Descritivo (PD):**
*   **[Avaliação, ex: OK, MAS DESVIADO (0.5/1) ou OK (1/1)]**: [Análise direta dos dados factuais e do foco temático, apontando se o texto derivou para discussões alheias à Defesa/Estratégia]

### **Impactos Futuros em Defesa (ID):**
*   **[Avaliação, ex: NÃO OK (0/1) - REPETIÇÃO DO ERRO ou OK (1/1)]**: [Análise objetiva listando os desvios práticos detectados no manual. Exemplo:]
    *   **Altamente Prescritivo**: [Aponte termos recomendatórios ou de conselho e explique por que violam as regras]
    *   **Ausência de Projeção de Consequências**: [Explique o que faltou projetar sobre o Brasil/Defesa]
    *   **Linguagem Editorial**: [Aponte se o tom está emotivo ou de manifesto]

### **Semente de Futuro (SF) - Classificação:**
*   **[Avaliação, ex: CORRETO ou INCORRETO]**: [Valide a categoria e comente se o texto capturou o conceito central (ex: inércia para TP, novidade para FPF, etc.)]

---

# Nota para os Autores:
"[Parágrafo explicativo e acolhedor fundamentando a decisão metodológica.]

Para ser aprovada, a matéria deve:
*   [Ponto 1 de ação clara para correção]
*   [Ponto 2 de ação clara para correção]"`;

// Settings persistence
let geminiApiKey = localStorage.getItem('gemini_api_key') || '';
let geminiModel = localStorage.getItem('gemini_model') || 'gemini-2.5-flash';
let geminiLiteMode = localStorage.getItem('gemini_lite_mode') !== 'false'; // Default is true (Lite)

if (geminiApiKey) {
    apiKeyInput.value = geminiApiKey;
    modelSelect.value = geminiModel;
    liteModeToggle.checked = geminiLiteMode;
    updateIaState(true);
} else {
    liteModeToggle.checked = geminiLiteMode;
    updateIaState(false);
}

// Persist choice immediately when toggle changes
liteModeToggle.addEventListener('change', () => {
    localStorage.setItem('gemini_lite_mode', liteModeToggle.checked);
});

// Reconstructed chat history representing the actual conversation context
let originalChatHistory = [];

// Load the raw conversation log and parse it chronologically supporting multiple formats
fetch('LSC - Avaliação SFD')
    .then(res => res.json())
    .then(jsonData => {
        if (jsonData.contents && Array.isArray(jsonData.contents)) {
            originalChatHistory = jsonData.contents;
            console.log(`Sucesso: ${originalChatHistory.length} mensagens carregadas (formato cURL JSON).`);
        } else if (jsonData.chunkedPrompt && jsonData.chunkedPrompt.chunks) {
            const chunks = jsonData.chunkedPrompt.chunks;
            chunks.forEach(chunk => {
                const role = chunk.role;
                if (chunk.isThought) return; // Skip thoughts
                
                let text = chunk.text || (chunk.parts && chunk.parts.map(p => p.text).join('')) || "";
                if (!text.trim() && !chunk.driveDocument) return;
                
                if (chunk.driveDocument) {
                    text = `[Drive Document: ${chunk.driveDocument.id}]`;
                }
                
                originalChatHistory.push({
                    role: role === 'model' ? 'model' : 'user',
                    parts: [{ text: text.trim() }]
                });
            });
            console.log(`Sucesso: ${originalChatHistory.length} mensagens carregadas (formato original Google AI Studio).`);
        } else if (Array.isArray(jsonData)) {
            originalChatHistory = jsonData;
            console.log(`Sucesso: ${originalChatHistory.length} mensagens carregadas (formato array direto).`);
        } else {
            console.warn('Formato de dados desconhecido no arquivo LSC - Avaliação SFD.');
        }
        if (typeof sendChatHistoryToClassicFrame === "function" && originalChatHistory.length > 0) {
            sendChatHistoryToClassicFrame();
        }
    })
    .catch(err => {
        console.error('Erro ao carregar o arquivo LSC - Avaliação SFD:', err);
    });

// API Settings listeners
if (btnApiToggle) {
    btnApiToggle.addEventListener('click', () => {
        apiPanel.classList.toggle('hidden');
    });
}

const btnGoToApiSettings = document.getElementById('btn-go-to-api-settings');
if (btnGoToApiSettings) {
    btnGoToApiSettings.addEventListener('click', () => {
        const settingsNavItem = document.querySelector('.sidebar .nav-menu .nav-item[data-target="section-settings"]');
        if (settingsNavItem) {
            settingsNavItem.click();
        }
        if (apiKeyInput) {
            apiKeyInput.focus();
        }
    });
}

const btnErrorGoToSettings = document.getElementById('btn-error-go-to-settings');
if (btnErrorGoToSettings) {
    btnErrorGoToSettings.addEventListener('click', () => {
        const settingsNavItem = document.querySelector('.sidebar .nav-menu .nav-item[data-target="section-settings"]');
        if (settingsNavItem) {
            settingsNavItem.click();
        }
        if (modelSelect) {
            modelSelect.focus();
        }
    });
}

const apiKeyFeedback = document.getElementById('api-key-feedback');

function showApiKeyFeedback(message, isError = false) {
    if (!apiKeyFeedback) return;
    if (!message) {
        apiKeyFeedback.style.display = 'none';
        apiKeyFeedback.textContent = '';
        return;
    }
    apiKeyFeedback.style.display = 'block';
    apiKeyFeedback.style.color = isError ? '#ef4444' : '#10B981';
    apiKeyFeedback.textContent = '';
    const icon = document.createElement('i');
    icon.className = isError ? 'fa-solid fa-circle-xmark' : 'fa-solid fa-circle-check';
    icon.style.marginRight = '0.35rem';
    apiKeyFeedback.appendChild(icon);
    apiKeyFeedback.appendChild(document.createTextNode(message));
}

async function validateGeminiApiKey(key) {
    try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`, {
            method: 'GET'
        });
        if (res.ok) {
            return { valid: true };
        }
        let detail = `Erro HTTP ${res.status}`;
        try {
            const errJson = await res.json();
            if (errJson?.error?.message) detail = errJson.error.message;
        } catch (_) {}
        return { valid: false, message: detail };
    } catch (err) {
        return { valid: false, message: 'Não foi possível conectar aos servidores do Google para validar a chave. Verifique sua conexão.' };
    }
}

btnSaveKey.addEventListener('click', async () => {
    const key = apiKeyInput.value.trim();
    const model = modelSelect.value;
    
    if (key) {
        const originalBtnHTML = btnSaveKey.innerHTML;
        btnSaveKey.disabled = true;
        btnSaveKey.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verificando...';
        showApiKeyFeedback('');

        const validation = await validateGeminiApiKey(key);

        btnSaveKey.disabled = false;
        btnSaveKey.innerHTML = originalBtnHTML;

        if (!validation.valid) {
            localStorage.removeItem('gemini_api_key');
            geminiApiKey = '';
            updateIaState(false);
            showApiKeyFeedback(`Chave inválida: ${validation.message}`, true);
            alert(`Chave de API inválida! Não foi possível conectar ao Gemini.\n\nDetalhe: ${validation.message}\n\nVerifique se copiou a chave corretamente no Google AI Studio e tente novamente.`);
            return;
        }

        localStorage.setItem('gemini_api_key', key);
        localStorage.setItem('gemini_model', model);
        geminiApiKey = key;
        geminiModel = model;
        updateIaState(true);
        showApiKeyFeedback('Chave de API validada e conectada com sucesso!', false);
        alert('Chave de API validada e salva com sucesso!');
    } else {
        localStorage.removeItem('gemini_api_key');
        geminiApiKey = '';
        showApiKeyFeedback('');
        alert('Chave removida.');
        updateIaState(false);
    }
});

// Helper functions
function getWordCount(str) {
    if (!str.trim()) return 0;
    return str.trim().split(/\s+/).length;
}

function setApiStatusBadges(connected) {
    [draftKeyBadge, settingsKeyBadge].forEach(badge => {
        if (!badge) return;
        badge.classList.toggle('connected', connected);
        badge.classList.toggle('disconnected', !connected);
        badge.innerHTML = connected
            ? '<i class="fa-solid fa-circle-check"></i> Chave API Conectada'
            : '<i class="fa-solid fa-circle-xmark"></i> Chave API Desconectada';
    });
    const settingsTutorial = document.getElementById('settings-api-tutorial');
    if (settingsTutorial) {
        settingsTutorial.open = !connected;
    }
}

function updateIaState(hasKey) {
    iaStateNoKey.classList.remove('active');
    iaStatePrompt.classList.remove('active');
    iaStateLoading.classList.remove('active');
    iaStateResults.classList.remove('active');
    iaStateError.classList.remove('active');
    
    if (hasKey) {
        iaStatePrompt.classList.add('active');
        btnAvaliarIa.disabled = false;
        if (draftNoKeyCard) draftNoKeyCard.style.display = 'none';
        setApiStatusBadges(true);
    } else {
        iaStateNoKey.classList.add('active');
        btnAvaliarIa.disabled = true;
        if (draftNoKeyCard) draftNoKeyCard.style.display = 'flex';
        setApiStatusBadges(false);
    }
}

// Textarea input event listeners for real-time word counting & dirty state
tituloInput.addEventListener('input', () => {
    const count = getWordCount(tituloInput.value);
    tituloWordCount.textContent = `${count} ${count === 1 ? 'palavra' : 'palavras'}`;
    if (typeof markSeedDirty === 'function') markSeedDirty();
});

descricaoInput.addEventListener('input', () => {
    const count = getWordCount(descricaoInput.value);
    descricaoWordCount.textContent = `${count} ${count === 1 ? 'palavra' : 'palavras'}`;
    if (typeof markSeedDirty === 'function') markSeedDirty();
});

impactosInput.addEventListener('input', () => {
    const count = getWordCount(impactosInput.value);
    impactosWordCount.textContent = `${count} ${count === 1 ? 'palavra' : 'palavras'}`;
    if (typeof markSeedDirty === 'function') markSeedDirty();
});

if (classificacaoSelect) {
    classificacaoSelect.addEventListener('change', () => {
        if (typeof markSeedDirty === 'function') markSeedDirty();
    });
}

// Trigger evaluation connecting to Gemini passing the exact conversation history clone
btnAvaliarIa.addEventListener('click', async () => {
    const titleVal = tituloInput.value.trim();
    const descVal = descricaoInput.value.trim();
    const impVal = impactosInput.value.trim();
    const classVal = classificacaoSelect.value;
    const classText = classificacaoSelect.options[classificacaoSelect.selectedIndex] ? classificacaoSelect.options[classificacaoSelect.selectedIndex].text : classVal;
    
    if (!titleVal || !descVal || !impVal || !classVal) {
        alert('Por favor, preencha o Título, Parágrafo Descritivo, Impactos em Defesa e selecione a Classificação.');
        return;
    }

    // Clear previous results
    iaOutputContainer.innerHTML = '';
    lastResponseText = '';
    lastEvaluationMeta = null;

    const requestStartedMs = Date.now();
    const submittedAtIso = new Date(requestStartedMs).toISOString();
    const selectedModel = modelSelect.value;
    const selectedModelLabel = modelSelect.options[modelSelect.selectedIndex]
        ? modelSelect.options[modelSelect.selectedIndex].text
        : selectedModel;
    const isLiteMode = Boolean(liteModeToggle && liteModeToggle.checked);
    const generationConfig = {
        temperature: 1.0,
        topP: 0.95,
        maxOutputTokens: 4096
    };

    // Automatically transition tab to Diagnostics so user sees the spinner and output in real time
    const diagnosticsNavItem = document.getElementById("nav-item-diagnostics");
    if (diagnosticsNavItem) {
        diagnosticsNavItem.click();
    }
    
    // UI state loading
    iaStatePrompt.classList.remove('active');
    iaStateResults.classList.remove('active');
    iaStateError.classList.remove('active');
    iaStateLoading.classList.add('active');
    
    // Build user prompt representation
    const userPrompt = `### NOVO RASCUNHO A SER AVALIADO COMO UM TODO SISTÊMICO:
- **TÍTULO PROPOSTO**: "${titleVal}"
- **CLASSIFICAÇÃO SUGERIDA**: "${classText}"

- **PARÁGRAFO DESCRITIVO (PD)**:
"${descVal}"

- **IMPACTOS FUTUROS EM DEFESA (ID)**:
"${impVal}"

### SOLICITAÇÃO:
Avalie este rascunho de Semente de Futuro seguindo o tom, rigor e os critérios metodológicos demonstrados no histórico da nossa conversa. Aponte erros e direções de aprimoramento. Lembre-se: sob NENHUMA hipótese reescreva o texto ou forneça parágrafos prontos.`;

    // Restore conversation history (Full or Lite depending on UI toggle)
    let requestContents = [];
    if (originalChatHistory && originalChatHistory.length > 0) {
        if (isLiteMode) {
            // Send history dynamically limited to ~100,000 tokens (approx. 400,000 characters)
            let totalChars = 0;
            const maxChars = 400000; // ~100,000 tokens safety threshold
            
            for (let i = originalChatHistory.length - 1; i >= 0; i--) {
                const msg = originalChatHistory[i];
                const text = msg.parts?.[0]?.text || "";
                totalChars += text.length;
                if (totalChars > maxChars) {
                    break;
                }
                requestContents.unshift(msg);
            }
            console.log(`Modo Lite ativado: enviando histórico limitado de ${requestContents.length} mensagens.`);
        } else {
            requestContents = [...originalChatHistory];
            console.log(`Modo Completo (Full) ativado: enviando histórico completo de ${requestContents.length} mensagens.`);
        }
    }
    const historyMessagesSent = requestContents.length;
    
    // Append the new request at the end of the full history
    requestContents.push({
        role: 'user',
        parts: [{ text: userPrompt }]
    });

    const evaluationSnapshot = {
        titulo: titleVal,
        descricao: descVal,
        impactos: impVal,
        classificacao: classVal,
        classificacaoTexto: classText,
        palavras: {
            titulo: getWordCount(titleVal),
            descricao: getWordCount(descVal),
            impactos: getWordCount(impVal)
        },
        submittedAt: submittedAtIso,
        receivedAt: null,
        durationMs: null,
        model: selectedModel,
        modelLabel: selectedModelLabel,
        liteMode: isLiteMode,
        historyMessagesSent,
        generationConfig,
        appVersion: '2.1.0',
        userEmail: currentUser ? currentUser.email : 'Não identificado',
        seedId: currentSeed ? currentSeed.id : null,
        seedName: currentSeed ? currentSeed.name : null,
        integrityHash: null
    };

    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${geminiApiKey}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: requestContents,
                systemInstruction: {
                    parts: [
                        {
                            text: CLONE_SYSTEM_INSTRUCTION
                        }
                    ]
                },
                generationConfig
            })
        });
        
        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error?.message || `HTTP ${response.status}`);
        }
        
        const data = await response.json();
        const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        
        if (!responseText) {
            throw new Error('A API retornou uma resposta vazia.');
        }
        
        // Save the raw response text and full evaluation audit snapshot
        lastResponseText = responseText;
        evaluationSnapshot.receivedAt = new Date().toISOString();
        evaluationSnapshot.durationMs = Date.now() - requestStartedMs;
        evaluationSnapshot.integrityHash = await computeEvaluationAuditHash(evaluationSnapshot, responseText);
        lastEvaluationMeta = evaluationSnapshot;
        
        // Render markdown
        iaOutputContainer.innerHTML = marked.parse(responseText);
        
        // Display results
        iaStateLoading.classList.remove('active');
        iaStateResults.classList.add('active');
        if (typeof markSeedDirty === 'function') markSeedDirty();
        
    } catch (error) {
        console.error('Gemini API Error:', error);
        apiErrorMessage.textContent = `Erro ao comunicar com o Gemini: ${error.message}. Verifique as configurações de API Key e tente novamente.`;
        iaStateLoading.classList.remove('active');
        iaStateError.classList.add('active');
        lastResponseText = '';
        lastEvaluationMeta = null;
    }
});

if (btnClearFields) {
    btnClearFields.addEventListener('click', () => {
        tituloInput.value = '';
        descricaoInput.value = '';
        impactosInput.value = '';
        classificacaoSelect.value = '';
        
        // Reset word counts
        tituloWordCount.textContent = '0 palavras';
        descricaoWordCount.textContent = '0 palavras';
        impactosWordCount.textContent = '0 palavras';
        
        // Return diagnostics panel to initial prompt state
        if (geminiApiKey) {
            updateIaState(true);
        } else {
            updateIaState(false);
        }
        lastResponseText = '';
        lastEvaluationMeta = null;
        iaOutputContainer.innerHTML = '';
        if (typeof markSeedDirty === 'function') markSeedDirty();
    });
}

btnRetryEval.addEventListener('click', () => {
    btnAvaliarIa.click();
});

const btnCopyResults = document.getElementById('btn-copy-results');
const btnClearResults = document.getElementById('btn-clear-results');

if (btnCopyResults) {
    btnCopyResults.addEventListener('click', () => {
        const plainText = (iaOutputContainer ? iaOutputContainer.innerText : '')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
        if (!plainText) return;

        navigator.clipboard.writeText(plainText).then(() => {
            const originalHTML = btnCopyResults.innerHTML;
            btnCopyResults.innerHTML = '<i class="fa-solid fa-check"></i> Copiado!';
            btnCopyResults.style.backgroundColor = 'var(--success)';
            btnCopyResults.style.color = '#ffffff';
            setTimeout(() => {
                btnCopyResults.innerHTML = originalHTML;
                btnCopyResults.style.backgroundColor = '';
                btnCopyResults.style.color = '';
            }, 2000);
        }).catch(err => {
            console.error('Erro ao copiar:', err);
            alert('Não foi possível copiar os resultados automaticamente.');
        });
    });
}

if (btnClearResults) {
    btnClearResults.addEventListener('click', () => {
        iaOutputContainer.innerHTML = '';
        lastResponseText = '';
        lastEvaluationMeta = null;
        if (geminiApiKey) {
            updateIaState(true);
        } else {
            updateIaState(false);
        }
        if (typeof markSeedDirty === 'function') markSeedDirty();
    });
}

// ============================================================================
// EXPORTAÇÃO DE RELATÓRIO DE DIAGNÓSTICO EM PDF (jsPDF — VETORIAL) — v2.1.0
// ============================================================================
function sanitizePdfText(str) {
    if (!str) return '';
    return String(str)
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/[\u200B-\u200D\uFEFF]/g, '')
        .replace(/\u00A0/g, ' ')
        .replace(/→/g, '->')
        .replace(/←/g, '<-')
        .replace(/↔/g, '<->')
        .replace(/[✓✔✅]/g, '[OK]')
        .replace(/[✗✘❌]/g, '[X]')
        .replace(/[⚠]/g, '[!]')
        .replace(/[“”]/g, '"')
        .replace(/[‘’]/g, "'")
        .replace(/…/g, '...')
        .replace(/•/g, '-')
        .replace(/[\u2013\u2014]/g, '-')
        // Strip remaining characters outside printable Latin-1 / WinAnsi safe range
        .replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF]/g, '');
}

function formatPdfDateTime(isoStr) {
    if (!isoStr) return 'Não registrado';
    const dt = new Date(isoStr);
    if (isNaN(dt.getTime())) return 'Não registrado';
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    const hh = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    const ss = String(dt.getSeconds()).padStart(2, '0');
    const offsetMin = -dt.getTimezoneOffset();
    const sign = offsetMin >= 0 ? '+' : '-';
    const absOffset = Math.abs(offsetMin);
    const offH = String(Math.floor(absOffset / 60)).padStart(2, '0');
    const offM = String(absOffset % 60).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} às ${hh}:${min}:${ss} (UTC${sign}${offH}:${offM})`;
}

async function computeEvaluationAuditHash(meta, responseText) {
    const payload = JSON.stringify({
        v: meta.appVersion || '2.1.0',
        u: meta.userEmail || '',
        t: meta.titulo || '',
        c: meta.classificacao || '',
        pd: meta.descricao || '',
        id: meta.impactos || '',
        m: meta.model || '',
        s: meta.submittedAt || '',
        r: responseText || ''
    });

    try {
        if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
            const bytes = new TextEncoder().encode(payload);
            const hashBuf = await window.crypto.subtle.digest('SHA-256', bytes);
            const hex = Array.from(new Uint8Array(hashBuf))
                .map(b => b.toString(16).padStart(2, '0'))
                .join('')
                .toUpperCase();
            return hex;
        }
    } catch (_) {
        // Fall through to deterministic local hash
    }

    // Deterministic fallback (two 32-bit FNV-1a passes -> 16 hex chars)
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < payload.length; i++) {
        const ch = payload.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= ch + i;
        h2 = Math.imul(h2, 0x85ebca6b);
    }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).toUpperCase();
}

function formatShortHash(hashHex) {
    if (!hashHex) return 'N/D';
    const clean = String(hashHex).replace(/[^A-F0-9]/gi, '').toUpperCase().slice(0, 16);
    return clean.match(/.{1,4}/g)?.join('-') || clean;
}

function buildPdfFileName(titleStr, exportedDate) {
    const slug = (titleStr || 'semente_de_futuro')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 40) || 'semente_de_futuro';
    const dd = String(exportedDate.getDate()).padStart(2, '0');
    const mm = String(exportedDate.getMonth() + 1).padStart(2, '0');
    const yyyy = exportedDate.getFullYear();
    const hh = String(exportedDate.getHours()).padStart(2, '0');
    const min = String(exportedDate.getMinutes()).padStart(2, '0');
    return `CoSFD_Diagnostico_${slug}_${yyyy}${mm}${dd}_${hh}${min}.pdf`;
}

function parseInlineMarkdownRuns(line) {
    const runs = [];
    const regex = /(\*\*\*[^*]+?\*\*\*|\*\*[^*]+?\*\*|\*[^*\n]+?\*|`[^`\n]+?`)/g;
    let lastIndex = 0;
    let match;
    while ((match = regex.exec(line)) !== null) {
        if (match.index > lastIndex) {
            runs.push({ text: line.slice(lastIndex, match.index), style: 'normal' });
        }
        const token = match[0];
        if (token.startsWith('***') && token.endsWith('***')) {
            runs.push({ text: token.slice(3, -3), style: 'bolditalic' });
        } else if (token.startsWith('**') && token.endsWith('**')) {
            runs.push({ text: token.slice(2, -2), style: 'bold' });
        } else if (token.startsWith('*') && token.endsWith('*')) {
            runs.push({ text: token.slice(1, -1), style: 'italic' });
        } else if (token.startsWith('`') && token.endsWith('`')) {
            runs.push({ text: token.slice(1, -1), style: 'code' });
        }
        lastIndex = regex.lastIndex;
    }
    if (lastIndex < line.length) {
        runs.push({ text: line.slice(lastIndex), style: 'normal' });
    }
    return runs;
}

async function exportDiagnosticsToPdf() {
    if (!lastResponseText && (!iaOutputContainer || !iaOutputContainer.innerText.trim())) {
        alert('Não há diagnóstico disponível para exportar.');
        return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
        alert('A biblioteca de geração de PDF não pôde ser carregada. Verifique sua conexão com a internet e recarregue a página.');
        return;
    }

    const { jsPDF } = window.jspdf;
    const exportedNow = new Date();
    const exportedAtIso = exportedNow.toISOString();

    const currentTitle = tituloInput ? tituloInput.value.trim() : '';
    const currentDesc = descricaoInput ? descricaoInput.value.trim() : '';
    const currentImp = impactosInput ? impactosInput.value.trim() : '';
    const currentClassVal = classificacaoSelect ? classificacaoSelect.value : '';
    const currentClassText = (classificacaoSelect && classificacaoSelect.options[classificacaoSelect.selectedIndex])
        ? classificacaoSelect.options[classificacaoSelect.selectedIndex].text
        : (SEED_CLASS_LABELS[currentClassVal] || currentClassVal || 'Não informada');

    // Use the exact frozen snapshot sent to the AI when available; fallback to current fields for legacy seeds
    const hasFrozenSnapshot = Boolean(lastEvaluationMeta && lastEvaluationMeta.submittedAt);
    const sfSnapshot = hasFrozenSnapshot
        ? lastEvaluationMeta
        : {
            titulo: currentTitle || '(Não informado)',
            descricao: currentDesc || '(Não informado)',
            impactos: currentImp || '(Não informado)',
            classificacao: currentClassVal,
            classificacaoTexto: currentClassText,
            palavras: {
                titulo: getWordCount(currentTitle),
                descricao: getWordCount(currentDesc),
                impactos: getWordCount(currentImp)
            },
            submittedAt: null,
            receivedAt: null,
            durationMs: null,
            model: modelSelect ? modelSelect.value : geminiModel,
            modelLabel: (modelSelect && modelSelect.options[modelSelect.selectedIndex])
                ? modelSelect.options[modelSelect.selectedIndex].text
                : geminiModel,
            liteMode: Boolean(liteModeToggle && liteModeToggle.checked),
            historyMessagesSent: null,
            generationConfig: { temperature: 1.0, topP: 0.95, maxOutputTokens: 4096 },
            appVersion: '2.1.0',
            userEmail: currentUser ? currentUser.email : 'Não identificado',
            seedId: currentSeed ? currentSeed.id : null,
            seedName: currentSeed ? currentSeed.name : null,
            integrityHash: null
        };

    const evaluationMarkdown = lastResponseText || (iaOutputContainer ? iaOutputContainer.innerText : '');
    const auditHashFull = sfSnapshot.integrityHash || await computeEvaluationAuditHash(sfSnapshot, evaluationMarkdown);
    const auditHashShort = formatShortHash(auditHashFull);

    // Detect whether user modified the draft AFTER the AI evaluation was produced
    const draftEditedAfterEval = hasFrozenSnapshot && (
        currentTitle !== (sfSnapshot.titulo || '') ||
        currentDesc !== (sfSnapshot.descricao || '') ||
        currentImp !== (sfSnapshot.impactos || '') ||
        currentClassVal !== (sfSnapshot.classificacao || '')
    );

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const marginL = 16;
    const marginR = 16;
    const marginTop = 20;
    const marginBottom = 18;
    const contentW = pageW - marginL - marginR;

    const COLORS = {
        navy: [24, 34, 61],
        indigo: [79, 70, 229],
        text: [30, 41, 59],
        secondary: [71, 85, 105],
        muted: [100, 116, 139],
        border: [203, 213, 225],
        bgLight: [248, 250, 252],
        bgAlt: [241, 245, 249],
        dangerBg: [254, 242, 242],
        dangerBorder: [220, 38, 38],
        dangerText: [153, 27, 27],
        warnBg: [255, 251, 235],
        warnBorder: [217, 119, 6],
        warnText: [146, 64, 14]
    };

    let y = 14;

    function ensureSpace(neededHeight) {
        if (y + neededHeight > pageH - marginBottom) {
            doc.addPage();
            y = marginTop;
        }
    }

    function drawSectionHeading(titleText) {
        ensureSpace(14);
        doc.setFillColor(...COLORS.indigo);
        doc.rect(marginL, y, 2.6, 6.2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(...COLORS.navy);
        doc.text(sanitizePdfText(titleText), marginL + 5.2, y + 4.6);
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.3);
        doc.line(marginL, y + 7.6, pageW - marginR, y + 7.6);
        y += 11;
    }

    function drawStyledRunsWrapped(rawText, startX, maxW, fontSize, lineHeight, baseColor) {
        const cleanLine = sanitizePdfText(rawText);
        const runs = parseInlineMarkdownRuns(cleanLine);

        // Tokenize into words keeping spaces attached so wrapping is clean
        const tokens = [];
        runs.forEach(run => {
            const parts = run.text.split(/(\s+)/);
            parts.forEach(part => {
                if (part.length > 0) {
                    tokens.push({ text: part, style: run.style });
                }
            });
        });

        let curX = startX;
        const maxX = startX + maxW;

        function setRunFont(style) {
            if (style === 'code') {
                doc.setFont('courier', 'normal');
                doc.setFontSize(Math.max(fontSize - 0.5, 7.5));
            } else {
                doc.setFont('helvetica', style === 'bolditalic' ? 'bolditalic' : style);
                doc.setFontSize(fontSize);
            }
            doc.setTextColor(...baseColor);
        }

        ensureSpace(lineHeight);

        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            const isSpace = /^\s+$/.test(tok.text);
            if (isSpace && curX === startX) continue;

            setRunFont(tok.style);
            let tokWidth = doc.getTextWidth(tok.text);

            // Break overly long single token (e.g., URL or hash)
            if (tokWidth > maxW) {
                const chars = doc.splitTextToSize(tok.text, maxW);
                chars.forEach((chunk, idx) => {
                    if (idx > 0 || curX > startX) {
                        y += lineHeight;
                        ensureSpace(lineHeight);
                        curX = startX;
                    }
                    setRunFont(tok.style);
                    doc.text(chunk, curX, y);
                    curX += doc.getTextWidth(chunk);
                });
                continue;
            }

            if (curX + tokWidth > maxX && curX > startX) {
                if (isSpace) continue;
                y += lineHeight;
                ensureSpace(lineHeight);
                curX = startX;
                setRunFont(tok.style);
            }

            doc.text(tok.text, curX, y);
            curX += tokWidth;
        }
        y += lineHeight;
    }

    // ------------------------------------------------------------------------
    // PAGE 1: TOP INSTITUTIONAL BANNER
    // ------------------------------------------------------------------------
    doc.setFillColor(...COLORS.navy);
    doc.roundedRect(marginL, y, contentW, 20, 2.5, 2.5, 'F');
    doc.setFillColor(...COLORS.indigo);
    doc.rect(marginL, y + 18.2, contentW, 1.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(255, 255, 255);
    doc.text('COPILOTO SFD - RELATÓRIO DE AVALIAÇÃO METODOLÓGICA', marginL + 5, y + 8.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text('Semente de Futuro (SF)  |  Registro de Submissão, Auditoria Técnica e Parecer de IA', marginL + 5, y + 14.5);

    // Version pill on right side of banner
    const versionBadgeText = `v. ${sfSnapshot.appVersion || '2.1.0'}`;
    doc.setFillColor(79, 70, 229);
    doc.roundedRect(pageW - marginR - 22, y + 4.8, 17.5, 6.2, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text(versionBadgeText, pageW - marginR - 13.25, y + 9.0, { align: 'center' });

    y += 24;

    // ------------------------------------------------------------------------
    // RESPONSIBILITY & LIMITATION DISCLAIMER (TOP OF PAGE 1, BEFORE SF)
    // ------------------------------------------------------------------------
    const disclaimerTitle = 'AVISO DE RESPONSABILIDADE E LIMITAÇÃO DE USO';
    const disclaimerBody = [
        '1. Natureza Auxiliar: O Copiloto SFD é uma ferramenta de apoio metodológico baseada em modelos de Inteligência Artificial generativa de terceiros (Google Gemini), acionados mediante chave de API própria do usuário. O sistema não reescreve Sementes de Futuro nem certifica aprovação editorial.',
        '2. Caráter Probabilístico: Respostas produzidas por modelos de linguagem podem conter imprecisões, omissões, vieses ou variações conforme o modelo escolhido (ex.: versões mais tolerantes ou em atualização pelo provedor) e o modo de contexto selecionado.',
        '3. Responsabilidade do Usuário: A escolha do modelo de IA, a veracidade das informações submetidas, a revisão crítica do parecer e a decisão final sobre edição, classificação ou entrega da Semente de Futuro são de inteira e exclusiva responsabilidade do usuário.',
        '4. Rastreabilidade: Este documento registra o estado exato submetido à análise, as configurações técnicas ativas e os horários de submissão e exportação, vinculados ao código de integridade registrado na Seção 3.'
    ].join('\n');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    const discLines = doc.splitTextToSize(sanitizePdfText(disclaimerBody), contentW - 8);
    const discBoxH = 9 + discLines.length * 3.55;
    ensureSpace(discBoxH + 2);

    doc.setFillColor(...COLORS.dangerBg);
    doc.setDrawColor(...COLORS.dangerBorder);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginL, y, contentW, discBoxH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...COLORS.dangerText);
    doc.text(disclaimerTitle, marginL + 4, y + 5.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...COLORS.text);
    doc.text(discLines, marginL + 4, y + 9.2);
    y += discBoxH + 5;

    // ------------------------------------------------------------------------
    // SECTION 1: SUBMITTED SEMENTE DE FUTURO (SF)
    // ------------------------------------------------------------------------
    drawSectionHeading('1. Semente de Futuro (SF) Submetida pelo Usuário');

    // Alert if draft fields were modified after the evaluation
    if (draftEditedAfterEval) {
        const warnMsg = 'ATENÇÃO (INTEGRIDADE): Os campos do rascunho na tela foram editados após a execução desta avaliação. A Semente de Futuro reproduzida abaixo corresponde exatamente à versão original submetida à IA (horário registrado na Seção 3).';
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        const warnLines = doc.splitTextToSize(sanitizePdfText(warnMsg), contentW - 8);
        const warnH = warnLines.length * 3.8 + 5;
        ensureSpace(warnH + 3);
        doc.setFillColor(...COLORS.warnBg);
        doc.setDrawColor(...COLORS.warnBorder);
        doc.setLineWidth(0.35);
        doc.roundedRect(marginL, y, contentW, warnH, 1.5, 1.5, 'FD');
        doc.setTextColor(...COLORS.warnText);
        doc.text(warnLines, marginL + 4, y + 4.6);
        y += warnH + 4;
    }

    function drawSfFieldBox(labelText, metaTag, bodyText) {
        const cleanBody = sanitizePdfText(bodyText || '(Não preenchido)');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.2);
        const wrapped = doc.splitTextToSize(cleanBody, contentW - 8);

        // Header line of field
        ensureSpace(14);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.setTextColor(...COLORS.indigo);
        doc.text(sanitizePdfText(labelText), marginL, y + 3.2);

        if (metaTag) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.6);
            doc.setTextColor(...COLORS.muted);
            doc.text(sanitizePdfText(metaTag), pageW - marginR, y + 3.2, { align: 'right' });
        }
        y += 5;

        // Render field text with clean left accent border (supports multi-page if very long)
        const lineH = 4.5;
        const padTop = 3.2;
        const padBot = 2.6;

        let lineIdx = 0;
        while (lineIdx < wrapped.length) {
            const availH = (pageH - marginBottom) - y - padTop - padBot;
            const maxLinesHere = Math.max(Math.floor(availH / lineH), 1);
            if (availH < lineH) {
                doc.addPage();
                y = marginTop;
                continue;
            }
            const chunk = wrapped.slice(lineIdx, lineIdx + maxLinesHere);
            const boxH = padTop + chunk.length * lineH + padBot - 1;

            doc.setFillColor(...COLORS.bgLight);
            doc.setDrawColor(...COLORS.border);
            doc.setLineWidth(0.22);
            doc.rect(marginL, y, contentW, boxH, 'FD');
            doc.setFillColor(...COLORS.indigo);
            doc.rect(marginL, y, 1.4, boxH, 'F');

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9.2);
            doc.setTextColor(...COLORS.text);
            doc.text(chunk, marginL + 4.2, y + padTop + 2.4);

            y += boxH + 3.2;
            lineIdx += chunk.length;
            if (lineIdx < wrapped.length) {
                doc.addPage();
                y = marginTop;
            }
        }
    }

    drawSfFieldBox(
        'TÍTULO PROPOSTO (TI)',
        `${sfSnapshot.palavras?.titulo ?? getWordCount(sfSnapshot.titulo)} palavras`,
        sfSnapshot.titulo
    );
    drawSfFieldBox(
        'CLASSIFICAÇÃO SUGERIDA (SF)',
        sfSnapshot.classificacao ? `Código: ${sfSnapshot.classificacao}` : '',
        sfSnapshot.classificacaoTexto || sfSnapshot.classificacao
    );
    drawSfFieldBox(
        'PARÁGRAFO DESCRITIVO (PD)',
        `${sfSnapshot.palavras?.descricao ?? getWordCount(sfSnapshot.descricao)} palavras`,
        sfSnapshot.descricao
    );
    drawSfFieldBox(
        'IMPACTOS FUTUROS EM DEFESA (ID)',
        `${sfSnapshot.palavras?.impactos ?? getWordCount(sfSnapshot.impactos)} palavras`,
        sfSnapshot.impactos
    );

    // ------------------------------------------------------------------------
    // EXPLICIT PAGE BREAK BEFORE AI EVALUATION
    // ------------------------------------------------------------------------
    doc.addPage();
    y = marginTop;

    // ------------------------------------------------------------------------
    // SECTION 2: AI EVALUATION (MARKDOWN RENDERED CLEANLY)
    // ------------------------------------------------------------------------
    drawSectionHeading('2. Avaliação Metodológica da Semente de Futuro (Parecer da IA)');

    // Reminder strip under section heading
    const reminderText = `Lembre-se: Reavalie criticamente antes de usar! Parecer gerado por ${sfSnapshot.modelLabel || sfSnapshot.model || 'Gemini'} ${sfSnapshot.receivedAt ? 'em ' + formatPdfDateTime(sfSnapshot.receivedAt) : ''}.`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    const remLines = doc.splitTextToSize(sanitizePdfText(reminderText), contentW - 8);
    const remH = remLines.length * 3.8 + 4.5;
    doc.setFillColor(...COLORS.warnBg);
    doc.setDrawColor(...COLORS.warnBorder);
    doc.setLineWidth(0.28);
    doc.roundedRect(marginL, y, contentW, remH, 1.5, 1.5, 'FD');
    doc.setTextColor(...COLORS.warnText);
    doc.text(remLines, marginL + 4, y + 4.4);
    y += remH + 5;

    // Render Markdown line by line
    const mdLines = sanitizePdfText(evaluationMarkdown).split('\n');
    for (let i = 0; i < mdLines.length; i++) {
        const raw = mdLines[i];
        const trimmed = raw.trim();

        if (!trimmed) {
            y += 2.6;
            continue;
        }

        // Horizontal rule
        if (/^([-*_]){3,}$/.test(trimmed)) {
            ensureSpace(5);
            doc.setDrawColor(...COLORS.border);
            doc.setLineWidth(0.3);
            doc.line(marginL, y + 1.5, pageW - marginR, y + 1.5);
            y += 5;
            continue;
        }

        // Headings (# .. ####)
        const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
        if (hMatch) {
            const level = hMatch[1].length;
            const headingClean = hMatch[2].replace(/\*\*/g, '').replace(/\*/g, '').trim();
            const fSize = level === 1 ? 12.2 : level === 2 ? 11 : level === 3 ? 10 : 9.4;
            const lHeight = level === 1 ? 5.6 : 4.9;
            y += level === 1 ? 3.2 : 2.2;
            ensureSpace(lHeight * 2 + 4); // Prevent orphaned heading
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(fSize);
            doc.setTextColor(...(level <= 2 ? COLORS.navy : COLORS.indigo));
            const hWrapped = doc.splitTextToSize(headingClean, contentW);
            doc.text(hWrapped, marginL, y);
            y += hWrapped.length * lHeight + (level === 1 ? 1.8 : 1.0);
            continue;
        }

        // Blockquote (> ...)
        const bqMatch = trimmed.match(/^>\s?(.*)$/);
        if (bqMatch) {
            const quoteStartY = y - 3;
            const startPage = doc.getNumberOfPages();
            drawStyledRunsWrapped(bqMatch[1], marginL + 5.5, contentW - 6.5, 9.0, 4.5, COLORS.secondary);
            if (doc.getNumberOfPages() === startPage) {
                doc.setFillColor(...COLORS.indigo);
                doc.rect(marginL + 1.5, quoteStartY, 1.1, Math.max(y - quoteStartY - 1.5, 3.5), 'F');
            }
            continue;
        }

        // Unordered list (*, -, +) with nested indent support
        const ulMatch = raw.match(/^(\s*)[*\-+•]\s+(.+)$/);
        if (ulMatch) {
            const indentSpaces = ulMatch[1].length;
            const nestLevel = Math.min(Math.floor(indentSpaces / 2), 3);
            const bulletX = marginL + 3 + nestLevel * 5.2;
            const textX = bulletX + 3.8;
            const maxW = (pageW - marginR) - textX;
            ensureSpace(4.8);
            if (nestLevel === 0) {
                doc.setFillColor(...COLORS.indigo);
                doc.circle(bulletX + 0.9, y - 1.0, 0.65, 'F');
            } else {
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(9.2);
                doc.setTextColor(...COLORS.indigo);
                doc.text('-', bulletX, y);
            }
            drawStyledRunsWrapped(ulMatch[2], textX, maxW, 9.2, 4.6, COLORS.text);
            y += 0.6;
            continue;
        }

        // Ordered list (1. ...)
        const olMatch = raw.match(/^(\s*)(\d+\.)\s+(.+)$/);
        if (olMatch) {
            const indentSpaces = olMatch[1].length;
            const nestLevel = Math.min(Math.floor(indentSpaces / 2), 3);
            const numX = marginL + 2 + nestLevel * 5.2;
            const textX = numX + 6.2;
            const maxW = (pageW - marginR) - textX;
            ensureSpace(4.8);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9.0);
            doc.setTextColor(...COLORS.indigo);
            doc.text(olMatch[2], numX, y);
            drawStyledRunsWrapped(olMatch[3], textX, maxW, 9.2, 4.6, COLORS.text);
            y += 0.6;
            continue;
        }

        // Regular paragraph
        drawStyledRunsWrapped(trimmed, marginL, contentW, 9.2, 4.7, COLORS.text);
        y += 0.8;
    }

    // ------------------------------------------------------------------------
    // SECTION 3: AUDIT METADATA TABLE & DISCLAIMER (END OF DOCUMENT)
    // ------------------------------------------------------------------------
    y += 5;
    ensureSpace(30);
    drawSectionHeading('3. Dados de Auditoria e Registro Técnico do Envio');

    const durationStr = typeof sfSnapshot.durationMs === 'number'
        ? ` (${(sfSnapshot.durationMs / 1000).toFixed(1).replace('.', ',')} s)`
        : '';
    const submittedDisplay = sfSnapshot.submittedAt
        ? formatPdfDateTime(sfSnapshot.submittedAt)
        : 'Não registrado (avaliação salva anteriormente)';
    const receivedDisplay = sfSnapshot.receivedAt
        ? `${formatPdfDateTime(sfSnapshot.receivedAt)}${durationStr}`
        : 'Não registrado (avaliação salva anteriormente)';
    const exportedDisplay = formatPdfDateTime(exportedAtIso);
    const savedDisplay = (currentSeed && currentSeed.updated_at)
        ? formatPdfDateTime(currentSeed.updated_at)
        : 'Rascunho não salvo na conta';
    const seedRefDisplay = currentSeed
        ? currentSeed.name
        : (sfSnapshot.seedName || 'Rascunho sem semente salva');
    const contextModeDisplay = sfSnapshot.liteMode
        ? `Modo Lite (parcial${sfSnapshot.historyMessagesSent != null ? `, ${sfSnapshot.historyMessagesSent} msgs` : ''})`
        : `Modo Completo (integral${sfSnapshot.historyMessagesSent != null ? `, ${sfSnapshot.historyMessagesSent} msgs` : ''})`;
    const paramsCfg = sfSnapshot.generationConfig || { temperature: 1.0, topP: 0.95, maxOutputTokens: 4096 };
    const paramsDisplay = `temp=${paramsCfg.temperature} | topP=${paramsCfg.topP} | maxTokens=${paramsCfg.maxOutputTokens}`;
    const wordSummaryDisplay = `TI: ${sfSnapshot.palavras?.titulo ?? getWordCount(sfSnapshot.titulo)} pal. | PD: ${sfSnapshot.palavras?.descricao ?? getWordCount(sfSnapshot.descricao)} pal. | ID: ${sfSnapshot.palavras?.impactos ?? getWordCount(sfSnapshot.impactos)} pal.`;

    const auditRows = [
        [
            { label: 'USUÁRIO AUTENTICADO', value: sfSnapshot.userEmail || (currentUser ? currentUser.email : 'Não identificado') },
            { label: 'SEMENTE DE REFERÊNCIA', value: seedRefDisplay }
        ],
        [
            { label: 'ENVIADO PARA ANÁLISE (IA) EM', value: submittedDisplay },
            { label: 'RESPOSTA DA IA RECEBIDA EM', value: receivedDisplay }
        ],
        [
            { label: 'EXPORTADO EM PDF EM', value: exportedDisplay },
            { label: 'ÚLTIMO SALVAMENTO NA CONTA', value: savedDisplay }
        ],
        [
            { label: 'MODELO DE IA ESCOLHIDO PELO USUÁRIO', value: sfSnapshot.modelLabel || sfSnapshot.model || 'Não identificado' },
            { label: 'MODO DE CONTEXTO (HISTÓRICO)', value: contextModeDisplay }
        ],
        [
            { label: 'CONTAGEM DE PALAVRAS (SF ENVIADA)', value: wordSummaryDisplay },
            { label: 'PARÂMETROS DE GERAÇÃO / VERSÃO', value: `${paramsDisplay}  |  CoSFD v${sfSnapshot.appVersion || '2.1.0'}` }
        ]
    ];

    const colW = contentW / 2;
    const cellPadX = 3;
    const cellPadY = 2.4;

    auditRows.forEach((pair, rowIdx) => {
        doc.setFontSize(8.2);
        const leftLines = doc.splitTextToSize(sanitizePdfText(pair[0].value), colW - cellPadX * 2);
        const rightLines = doc.splitTextToSize(sanitizePdfText(pair[1].value), colW - cellPadX * 2);
        const maxLines = Math.max(leftLines.length, rightLines.length, 1);
        const rowH = cellPadY * 2 + 3.2 + maxLines * 3.8;

        ensureSpace(rowH + 1);
        doc.setFillColor(...(rowIdx % 2 === 0 ? COLORS.bgLight : [255, 255, 255]));
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.22);
        doc.rect(marginL, y, colW, rowH, 'FD');
        doc.rect(marginL + colW, y, colW, rowH, 'FD');

        // Left cell
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.6);
        doc.setTextColor(...COLORS.muted);
        doc.text(sanitizePdfText(pair[0].label), marginL + cellPadX, y + cellPadY + 2.2);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(...COLORS.text);
        doc.text(leftLines, marginL + cellPadX, y + cellPadY + 6.0);

        // Right cell
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.6);
        doc.setTextColor(...COLORS.muted);
        doc.text(sanitizePdfText(pair[1].label), marginL + colW + cellPadX, y + cellPadY + 2.2);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(...COLORS.text);
        doc.text(rightLines, marginL + colW + cellPadX, y + cellPadY + 6.0);

        y += rowH;
    });

    // Full-width integrity hash row
    const hashRowH = 9.5;
    ensureSpace(hashRowH + 2);
    doc.setFillColor(...COLORS.bgAlt);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.22);
    doc.rect(marginL, y, contentW, hashRowH, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(...COLORS.muted);
    doc.text('CÓDIGO DE INTEGRIDADE DO CONTEÚDO AVALIADO (SHA-256)', marginL + cellPadX, y + 3.8);
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...COLORS.navy);
    doc.text(sanitizePdfText(`${auditHashShort}   (SHA-256: ${auditHashFull})`), marginL + cellPadX, y + 7.7);
    y += hashRowH + 4;

    // ------------------------------------------------------------------------
    // FINAL PASS: RUNNING HEADERS (PAGES 2+) & FOOTERS (ALL PAGES)
    // ------------------------------------------------------------------------
    const totalPages = doc.getNumberOfPages();
    const shortExportDate = `${String(exportedNow.getDate()).padStart(2, '0')}/${String(exportedNow.getMonth() + 1).padStart(2, '0')}/${exportedNow.getFullYear()} ${String(exportedNow.getHours()).padStart(2, '0')}:${String(exportedNow.getMinutes()).padStart(2, '0')}`;

    for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);

        // Header on pages 2+
        if (p > 1) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.4);
            doc.setTextColor(...COLORS.muted);
            doc.text('Copiloto SFD v2.1.0  |  Relatório de Avaliação Metodológica', marginL, 11.5);
            doc.text(`ID: ${auditHashShort}`, pageW - marginR, 11.5, { align: 'right' });
            doc.setDrawColor(...COLORS.border);
            doc.setLineWidth(0.22);
            doc.line(marginL, 13.5, pageW - marginR, 13.5);
        }

        // Footer on all pages
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.22);
        doc.line(marginL, pageH - 13, pageW - marginR, pageH - 13);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(...COLORS.muted);
        doc.text(
            sanitizePdfText(`© 2026 VJ Futuros  |  Copiloto SFD v${sfSnapshot.appVersion || '2.1.0'}  |  Exportado em ${shortExportDate}  |  ID: ${auditHashShort}`),
            marginL,
            pageH - 8.5
        );
        doc.text(`Página ${p} de ${totalPages}`, pageW - marginR, pageH - 8.5, { align: 'right' });
    }

    const fileName = buildPdfFileName(sfSnapshot.titulo, exportedNow);
    doc.save(fileName);
}

const btnExportPdf = document.getElementById('btn-export-pdf');
if (btnExportPdf) {
    btnExportPdf.addEventListener('click', async () => {
        const originalHTML = btnExportPdf.innerHTML;
        btnExportPdf.disabled = true;
        btnExportPdf.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Gerando PDF...';
        try {
            await exportDiagnosticsToPdf();
            btnExportPdf.innerHTML = '<i class="fa-solid fa-check"></i> PDF Exportado!';
            btnExportPdf.style.backgroundColor = 'var(--success)';
            btnExportPdf.style.color = '#ffffff';
            setTimeout(() => {
                btnExportPdf.innerHTML = originalHTML;
                btnExportPdf.style.backgroundColor = '';
                btnExportPdf.style.color = '';
                btnExportPdf.disabled = false;
            }, 2000);
        } catch (err) {
            console.error('Erro ao exportar PDF:', err);
            alert('Não foi possível gerar o PDF: ' + (err?.message || 'erro desconhecido.'));
            btnExportPdf.innerHTML = originalHTML;
            btnExportPdf.disabled = false;
        }
    });
}

// Theme Toggle Logic
const btnToggleTheme = document.getElementById("btn-toggle-theme");
if (btnToggleTheme) {
    const savedTheme = localStorage.getItem("theme") || "dark"; // Default is dark for PRO sidebar style
    if (savedTheme === "light") {
        document.body.classList.add("light-theme");
        updateThemeToggleUI("light");
    } else {
        updateThemeToggleUI("dark");
    }
    
    btnToggleTheme.addEventListener("click", () => {
        const isCurrentlyLight = document.body.classList.contains("light-theme");
        if (isCurrentlyLight) {
            document.body.classList.remove("light-theme");
            localStorage.setItem("theme", "dark");
            updateThemeToggleUI("dark");
        } else {
            document.body.classList.add("light-theme");
            localStorage.setItem("theme", "light");
            updateThemeToggleUI("light");
        }
    });
}

function updateThemeToggleUI(theme) {
    const icon = btnToggleTheme.querySelector("i");
    const textSpan = document.getElementById("theme-btn-text");
    
    if (theme === "light") {
        if (icon) icon.className = "fa-solid fa-moon";
        if (textSpan) textSpan.textContent = "Modo Escuro";
        btnToggleTheme.setAttribute("title", "Alternar para Modo Escuro");
    } else {
        if (icon) icon.className = "fa-solid fa-sun";
        if (textSpan) textSpan.textContent = "Modo Claro";
        btnToggleTheme.setAttribute("title", "Alternar para Modo Claro");
    }
}

// ============================================================
// Integrated Classic Version (1.2.1) Bridge - Zero Re-Login
// ============================================================
const btnOpenClassic = document.getElementById("btn-open-classic");
const classicVersionOverlay = document.getElementById("classic-version-overlay");
const classicVersionFrame = document.getElementById("classic-version-frame");
let classicFrameReady = false;

function isAuthorizedSfdSession() {
    if (!currentUser || !currentUserProfile) return false;
    const isApproved = currentUserProfile.approved_sfd === true;
    const isExpired = currentUserProfile.expires_sfd
        ? new Date(currentUserProfile.expires_sfd) < new Date()
        : false;
    return isApproved && !isExpired;
}

function getClassicTargetOrigin() {
    return window.location.protocol === "file:" ? "*" : window.location.origin;
}

function getSharedSettingsPayload() {
    return {
        apiKey: geminiApiKey,
        model: modelSelect ? modelSelect.value : geminiModel,
        liteMode: liteModeToggle ? liteModeToggle.checked : geminiLiteMode,
        theme: document.body.classList.contains("light-theme") ? "light" : "dark",
        chatHistory: originalChatHistory
    };
}

function applySyncedSettingsToV2(payload) {
    if (!payload) return;

    if (typeof payload.apiKey === "string") {
        geminiApiKey = payload.apiKey;
        if (apiKeyInput) apiKeyInput.value = geminiApiKey;
        if (geminiApiKey) {
            localStorage.setItem("gemini_api_key", geminiApiKey);
            updateIaState(true);
        } else {
            localStorage.removeItem("gemini_api_key");
            updateIaState(false);
        }
    }

    if (typeof payload.model === "string" && payload.model) {
        geminiModel = payload.model;
        if (modelSelect) modelSelect.value = geminiModel;
        localStorage.setItem("gemini_model", geminiModel);
    }

    if (typeof payload.liteMode === "boolean") {
        geminiLiteMode = payload.liteMode;
        if (liteModeToggle) liteModeToggle.checked = geminiLiteMode;
        localStorage.setItem("gemini_lite_mode", geminiLiteMode);
    }

    if (payload.theme === "light" || payload.theme === "dark") {
        if (payload.theme === "light") {
            document.body.classList.add("light-theme");
        } else {
            document.body.classList.remove("light-theme");
        }
        localStorage.setItem("theme", payload.theme);
        if (btnToggleTheme) updateThemeToggleUI(payload.theme);
    }
}

function sendAuthToClassicFrame() {
    if (!isAuthorizedSfdSession()) return;
    if (!classicVersionFrame || !classicVersionFrame.contentWindow) return;
    classicVersionFrame.contentWindow.postMessage({
        type: "COSFD_AUTH_GRANTED",
        payload: getSharedSettingsPayload()
    }, getClassicTargetOrigin());
}

function sendChatHistoryToClassicFrame() {
    if (!classicFrameReady || !isAuthorizedSfdSession()) return;
    if (!classicVersionFrame || !classicVersionFrame.contentWindow) return;
    classicVersionFrame.contentWindow.postMessage({
        type: "COSFD_CHAT_HISTORY",
        chatHistory: originalChatHistory
    }, getClassicTargetOrigin());
}

function openClassicVersion(updateHash = true) {
    if (!isAuthorizedSfdSession() || !classicVersionOverlay || !classicVersionFrame) return;

    classicVersionOverlay.style.display = "block";
    if (!classicVersionFrame.getAttribute("src")) {
        classicFrameReady = false;
        classicVersionFrame.setAttribute("src", "versao-antiga/index.html");
    } else if (classicFrameReady) {
        sendAuthToClassicFrame();
    }

    if (updateHash && window.location.hash !== "#versao-antiga") {
        window.location.hash = "#versao-antiga";
    }
}

function closeClassicVersion(updateHash = true, unloadFrame = false) {
    if (classicVersionOverlay) {
        classicVersionOverlay.style.display = "none";
    }
    if (unloadFrame && classicVersionFrame) {
        classicVersionFrame.removeAttribute("src");
        classicFrameReady = false;
    }
    if (updateHash && window.location.hash === "#versao-antiga") {
        try {
            history.replaceState(null, "", window.location.pathname + window.location.search);
        } catch (e) {
            window.location.hash = "";
        }
    }
}

if (btnOpenClassic) {
    btnOpenClassic.addEventListener("click", (e) => {
        if (isAuthorizedSfdSession()) {
            e.preventDefault();
            openClassicVersion(true);
        }
    });
}

window.addEventListener("message", async (event) => {
    const isFileProtocol = window.location.protocol === "file:";
    if (!isFileProtocol && event.origin !== window.location.origin) return;
    if (!classicVersionFrame || event.source !== classicVersionFrame.contentWindow) return;

    const msg = event.data;
    if (!msg || typeof msg.type !== "string") return;

    if (msg.type === "COSFD_CLASSIC_READY") {
        classicFrameReady = true;
        sendAuthToClassicFrame();
    } else if (msg.type === "COSFD_SYNC_SETTINGS") {
        applySyncedSettingsToV2(msg.payload);
    } else if (msg.type === "COSFD_SWITCH_TO_V2") {
        applySyncedSettingsToV2(msg.payload);
        closeClassicVersion(true, false);
    } else if (msg.type === "COSFD_LOGOUT") {
        if (supabaseClient) {
            await supabaseClient.auth.signOut();
        }
        currentUser = null;
        currentUserProfile = null;
        if (typeof resetSeedsStateOnLogout === "function") resetSeedsStateOnLogout();
        closeClassicVersion(true, true);
        showAuthForm("login");
    }
});

window.addEventListener("hashchange", () => {
    if (window.location.hash === "#versao-antiga") {
        if (isAuthorizedSfdSession()) {
            openClassicVersion(false);
        }
    } else if (classicVersionOverlay && classicVersionOverlay.style.display !== "none") {
        closeClassicVersion(false, false);
    }
});

// ============================================================
// Floating Visual Theme Switcher (Natal Default / Padrão)
// Applies ONLY to the Modern Version (2.1.0)
// ============================================================
const visualThemeStylesheet = document.getElementById("visual-theme-stylesheet");
const floatingThemeSwitcher = document.getElementById("floating-theme-switcher");
const btnFloatingTheme = document.getElementById("btn-floating-theme");
const floatingThemeLabel = document.getElementById("floating-theme-label");
const floatingThemeIcon = document.getElementById("floating-theme-icon");
const floatingThemeOptions = document.querySelectorAll(".floating-theme-option");

function applyVisualTheme(themeName) {
    const normalized = themeName === "padrao" ? "padrao" : "natal";
    if (visualThemeStylesheet) {
        visualThemeStylesheet.disabled = (normalized !== "natal");
    }
    localStorage.setItem("cosfd_visual_theme", normalized);

    floatingThemeOptions.forEach(opt => {
        opt.classList.toggle("active", opt.getAttribute("data-visual-theme") === normalized);
    });

    if (floatingThemeLabel && floatingThemeIcon) {
        if (normalized === "natal") {
            floatingThemeLabel.textContent = "Tema de Natal";
            floatingThemeIcon.className = "fa-solid fa-holly-berry";
            floatingThemeIcon.style.color = "";
        } else {
            floatingThemeLabel.textContent = "Tema Padrão";
            floatingThemeIcon.className = "fa-solid fa-palette";
            floatingThemeIcon.style.color = "";
        }
    }
}

if (floatingThemeSwitcher && btnFloatingTheme) {
    const savedVisualTheme = localStorage.getItem("cosfd_visual_theme") || "natal";
    applyVisualTheme(savedVisualTheme);

    btnFloatingTheme.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = floatingThemeSwitcher.classList.toggle("open");
        btnFloatingTheme.setAttribute("aria-expanded", String(isOpen));
    });

    floatingThemeOptions.forEach(opt => {
        opt.addEventListener("click", () => {
            const chosen = opt.getAttribute("data-visual-theme");
            applyVisualTheme(chosen);
            floatingThemeSwitcher.classList.remove("open");
            btnFloatingTheme.setAttribute("aria-expanded", "false");
        });
    });

    document.addEventListener("click", (e) => {
        if (!floatingThemeSwitcher.contains(e.target)) {
            floatingThemeSwitcher.classList.remove("open");
            btnFloatingTheme.setAttribute("aria-expanded", "false");
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && floatingThemeSwitcher.classList.contains("open")) {
            floatingThemeSwitcher.classList.remove("open");
            btnFloatingTheme.setAttribute("aria-expanded", "false");
        }
    });
}


// ============================================================================
// MINHAS SEMENTES NA NUVEM (SUPABASE — TABELA "ProjectsSFD") — v2.1.0
// ============================================================================
const SEEDS_TABLE = 'ProjectsSFD';
const MAX_SEEDS_PER_USER = 5;
let userSeeds = [];
let currentSeed = null;
let isSeedDirty = false;
let seedModalMode = 'create'; // 'create' | 'save_draft' | 'rename'
let seedModalTargetId = null;

const SEED_CLASS_LABELS = {
    FPF: 'FPF • Fato Portador de Futuro',
    EA: 'EA • Estratégia dos Atores',
    TP: 'TP • Tendência de Peso',
    SI: 'SI • Surpresa Inevitável',
    FPD: 'FPD • Fato Pré-Determinado',
    IC: 'IC • Incerteza Crítica',
    Coringa: 'Coringa • Wild Card'
};

function escapeSeedHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function switchToSection(targetId) {
    const targetNav = document.querySelector(`.sidebar .nav-menu .nav-item[data-target="${targetId}"]`);
    if (targetNav) {
        targetNav.click();
    } else {
        document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
        const sec = document.getElementById(targetId);
        if (sec) sec.classList.add('active');
    }
    if (targetId === 'section-seeds') {
        renderSeedsList();
    }
}

function serializeSeedData() {
    return {
        titulo: tituloInput ? tituloInput.value : '',
        descricao: descricaoInput ? descricaoInput.value : '',
        impactos: impactosInput ? impactosInput.value : '',
        classificacao: classificacaoSelect ? classificacaoSelect.value : '',
        diagnostico: lastResponseText || '',
        avaliacaoMeta: lastEvaluationMeta || null
    };
}

function refreshWordCountsUI() {
    if (tituloInput && tituloWordCount) {
        const c = getWordCount(tituloInput.value);
        tituloWordCount.textContent = `${c} ${c === 1 ? 'palavra' : 'palavras'}`;
    }
    if (descricaoInput && descricaoWordCount) {
        const c = getWordCount(descricaoInput.value);
        descricaoWordCount.textContent = `${c} ${c === 1 ? 'palavra' : 'palavras'}`;
    }
    if (impactosInput && impactosWordCount) {
        const c = getWordCount(impactosInput.value);
        impactosWordCount.textContent = `${c} ${c === 1 ? 'palavra' : 'palavras'}`;
    }
}

function loadBlankSeedState() {
    if (tituloInput) tituloInput.value = '';
    if (descricaoInput) descricaoInput.value = '';
    if (impactosInput) impactosInput.value = '';
    if (classificacaoSelect) classificacaoSelect.value = '';
    refreshWordCountsUI();

    lastResponseText = '';
    lastEvaluationMeta = null;
    if (iaOutputContainer) iaOutputContainer.innerHTML = '';
    updateIaState(Boolean(geminiApiKey));
}

function applySeedData(data) {
    const d = data || {};
    if (tituloInput) tituloInput.value = d.titulo || '';
    if (descricaoInput) descricaoInput.value = d.descricao || '';
    if (impactosInput) impactosInput.value = d.impactos || '';
    if (classificacaoSelect) classificacaoSelect.value = d.classificacao || '';
    refreshWordCountsUI();

    if (d.diagnostico && typeof d.diagnostico === 'string' && d.diagnostico.trim()) {
        lastResponseText = d.diagnostico;
        lastEvaluationMeta = d.avaliacaoMeta || null;
        if (iaOutputContainer) {
            iaOutputContainer.innerHTML = typeof marked !== 'undefined'
                ? marked.parse(d.diagnostico)
                : escapeSeedHtml(d.diagnostico);
        }
        iaStateNoKey.classList.remove('active');
        iaStatePrompt.classList.remove('active');
        iaStateLoading.classList.remove('active');
        iaStateError.classList.remove('active');
        iaStateResults.classList.add('active');
        btnAvaliarIa.disabled = !Boolean(geminiApiKey);
        if (draftNoKeyCard) draftNoKeyCard.style.display = geminiApiKey ? 'none' : 'flex';
        setApiStatusBadges(Boolean(geminiApiKey));
    } else {
        lastResponseText = '';
        lastEvaluationMeta = null;
        if (iaOutputContainer) iaOutputContainer.innerHTML = '';
        updateIaState(Boolean(geminiApiKey));
    }
}

function markSeedDirty() {
    if (!isSeedDirty) {
        isSeedDirty = true;
        updateActiveSeedBar();
    }
}

function formatSeedLastSaved(isoStr) {
    if (!isoStr) return '';
    const dt = new Date(isoStr);
    if (isNaN(dt.getTime())) return '';
    const now = new Date();
    const isToday = dt.toDateString() === now.toDateString();
    const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (isToday) return `às ${timeStr}`;
    const dateStr = dt.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
    return `em ${dateStr} às ${timeStr}`;
}

function updateActiveSeedBar() {
    const nameEl = document.getElementById('active-seed-name');
    const statusEl = document.getElementById('active-seed-status');
    const saveTextEl = document.getElementById('btn-save-seed-text');

    if (!nameEl || !statusEl) return;

    if (currentSeed) {
        nameEl.textContent = currentSeed.name;
        const lastSavedStr = formatSeedLastSaved(currentSeed.updated_at);
        if (isSeedDirty) {
            statusEl.className = 'project-status-pill status-dirty';
            statusEl.innerHTML = lastSavedStr
                ? `<i class="fa-solid fa-circle-dot"></i> Não salvo (salvo ${lastSavedStr})`
                : `<i class="fa-solid fa-circle-dot"></i> Alterações não salvas`;
            if (saveTextEl) saveTextEl.textContent = 'Salvar Alterações';
        } else {
            statusEl.className = 'project-status-pill status-saved';
            statusEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> Salvo${lastSavedStr ? ' ' + lastSavedStr : ''}`;
            if (saveTextEl) saveTextEl.textContent = 'Salvar Semente';
        }
    } else {
        nameEl.textContent = 'Rascunho sem semente';
        if (isSeedDirty) {
            statusEl.className = 'project-status-pill status-dirty';
            statusEl.innerHTML = `<i class="fa-solid fa-circle-dot"></i> Alterações não salvas`;
        } else {
            statusEl.className = 'project-status-pill status-draft';
            statusEl.innerHTML = `<i class="fa-solid fa-file-pen"></i> Não salvo`;
        }
        if (saveTextEl) saveTextEl.textContent = 'Salvar Semente';
    }
}

function updateSeedsQuotaUI() {
    const count = userSeeds ? userSeeds.length : 0;
    const isFull = count >= MAX_SEEDS_PER_USER;
    const quotaPill = document.getElementById('seeds-quota-pill');
    const quotaText = document.getElementById('seeds-quota-text');
    const createBtn = document.getElementById('btn-create-seed');
    const barNewBtn = document.getElementById('btn-bar-new-seed');

    if (quotaText) {
        quotaText.textContent = isFull
            ? `${count} / ${MAX_SEEDS_PER_USER} sementes (Limite)`
            : `${count} / ${MAX_SEEDS_PER_USER} sementes`;
    }
    if (quotaPill) {
        quotaPill.classList.toggle('is-full', isFull);
    }
    if (createBtn) {
        createBtn.disabled = isFull;
        createBtn.title = isFull
            ? `Limite de ${MAX_SEEDS_PER_USER} sementes atingido. Exclua uma semente para criar outra.`
            : 'Cria uma nova semente salva na nuvem';
    }
    if (barNewBtn) {
        barNewBtn.disabled = isFull;
        barNewBtn.title = isFull
            ? `Limite de ${MAX_SEEDS_PER_USER} sementes atingido`
            : 'Cria uma nova semente em branco';
    }
}

function resetSeedsStateOnLogout() {
    userSeeds = [];
    currentSeed = null;
    isSeedDirty = false;
    loadBlankSeedState();
    updateActiveSeedBar();
    updateSeedsQuotaUI();
    const gridEl = document.getElementById('seeds-grid');
    if (gridEl) gridEl.innerHTML = '';
}

async function loadUserSeeds() {
    if (!supabaseClient || !currentUser) return;

    const loadingEl = document.getElementById('seeds-loading');
    const emptyEl = document.getElementById('seeds-empty');
    const gridEl = document.getElementById('seeds-grid');
    const toolbarEl = document.getElementById('seeds-toolbar');

    if (loadingEl) loadingEl.style.display = 'block';
    if (emptyEl) emptyEl.style.display = 'none';
    if (gridEl) gridEl.innerHTML = '';

    const { data, error } = await supabaseClient
        .from(SEEDS_TABLE)
        .select('*')
        .eq('user_id', currentUser.id)
        .order('updated_at', { ascending: false });

    if (loadingEl) loadingEl.style.display = 'none';

    if (error) {
        console.error('Erro ao carregar sementes:', error);
        if (toolbarEl) toolbarEl.style.display = 'none';
        if (gridEl) {
            gridEl.innerHTML = `
                <div class="glass-card" style="grid-column: 1 / -1; border-left: 4px solid var(--danger);">
                    <h4 style="color: var(--danger); margin-bottom: 0.4rem;"><i class="fa-solid fa-triangle-exclamation"></i> Não foi possível carregar suas sementes</h4>
                    <p style="font-size: 0.86rem; color: var(--text-secondary);">Verifique se a tabela <code>ProjectsSFD</code> foi criada no Supabase com o script <code>supabase_projectssfd.sql</code>. Detalhe: ${escapeSeedHtml(error.message)}</p>
                </div>
            `;
        }
        return;
    }

    userSeeds = data || [];
    renderSeedsList();
    updateActiveSeedBar();
}

function renderSeedsList() {
    const emptyEl = document.getElementById('seeds-empty');
    const gridEl = document.getElementById('seeds-grid');
    const toolbarEl = document.getElementById('seeds-toolbar');
    const searchInput = document.getElementById('seeds-search-input');
    const filterSelect = document.getElementById('seeds-filter-class');

    if (!gridEl) return;
    gridEl.innerHTML = '';
    updateSeedsQuotaUI();

    if (emptyEl) emptyEl.style.display = 'none';

    const hasAnySeeds = Array.isArray(userSeeds) && userSeeds.length > 0;
    if (toolbarEl) toolbarEl.style.display = hasAnySeeds ? 'flex' : 'none';

    const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
    const classFilter = filterSelect ? filterSelect.value : '';
    const isFiltering = Boolean(query || classFilter);
    const isAtLimit = userSeeds.length >= MAX_SEEDS_PER_USER;

    const filtered = userSeeds.filter(seed => {
        const sData = seed.data || {};
        if (classFilter && (sData.classificacao || '') !== classFilter) {
            return false;
        }
        if (!query) return true;
        const haystack = [
            seed.name || '',
            seed.description || '',
            sData.titulo || '',
            sData.descricao || ''
        ].join(' ').toLowerCase();
        return haystack.includes(query);
    });

    if (isFiltering && filtered.length === 0) {
        gridEl.innerHTML = `
            <div class="glass-card" style="grid-column: 1 / -1; text-align: center; padding: 2.25rem;">
                <p style="color: var(--text-secondary); font-size: 0.9rem;">Nenhuma semente encontrada com esse filtro.</p>
            </div>
        `;
        return;
    }

    filtered.forEach(seed => {
        const isActive = currentSeed && currentSeed.id === seed.id;
        const sData = seed.data || {};
        const classCode = sData.classificacao || '';
        const classLabel = SEED_CLASS_LABELS[classCode] || 'Sem classificação';
        const hasDiag = Boolean(sData.diagnostico && sData.diagnostico.trim());
        const pdWords = getWordCount(sData.descricao || '');
        const idWords = getWordCount(sData.impactos || '');
        const updatedDate = seed.updated_at ? new Date(seed.updated_at).toLocaleString([], {
            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        }) : '-';

        const previewText = seed.description
            ? seed.description
            : (sData.titulo || sData.descricao || '');

        const card = document.createElement('div');
        card.className = `project-card${isActive ? ' is-active' : ''}`;
        card.innerHTML = `
            <div class="project-card-header">
                <div class="project-card-title">${escapeSeedHtml(seed.name)}</div>
                ${isActive ? `<span class="project-status-pill status-saved" style="flex-shrink: 0;">Aberta</span>` : ''}
            </div>
            <div class="seed-card-badges">
                <span class="seed-class-badge"><i class="fa-solid fa-tag"></i> ${escapeSeedHtml(classLabel)}</span>
                ${hasDiag ? `<span class="seed-diag-badge"><i class="fa-solid fa-wand-magic-sparkles"></i> Avaliada</span>` : ''}
            </div>
            <div class="project-card-desc">${previewText ? escapeSeedHtml(previewText) : `<span style="opacity: 0.55; font-style: italic;">Sem descrição ou título preenchido</span>`}</div>
            <div class="project-card-meta">
                <span><i class="fa-solid fa-align-left"></i> PD: ${pdWords}p</span>
                <span>•</span>
                <span><i class="fa-solid fa-shield-halved"></i> ID: ${idWords}p</span>
                <span>•</span>
                <span><i class="fa-regular fa-clock"></i> ${updatedDate}</span>
            </div>
            <div class="project-card-actions">
                <button type="button" class="btn btn-primary btn-small btn-open-seed" data-id="${seed.id}" style="flex: 1;">
                    <i class="fa-solid fa-folder-open"></i> Abrir
                </button>
                <button type="button" class="btn btn-secondary btn-small btn-rename-seed" data-id="${seed.id}" title="Renomear / Editar Notas">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button type="button" class="btn btn-secondary btn-small btn-duplicate-seed" data-id="${seed.id}" ${isAtLimit ? 'disabled' : ''} title="${isAtLimit ? 'Limite de 5 sementes atingido' : 'Duplicar Semente'}">
                    <i class="fa-solid fa-copy"></i>
                </button>
                <button type="button" class="btn btn-danger btn-small btn-delete-seed" data-id="${seed.id}" title="Excluir Semente">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `;
        gridEl.appendChild(card);
    });

    // Render empty visual slot cards up to MAX_SEEDS_PER_USER when not filtering
    if (!isFiltering) {
        const remainingSlots = Math.max(0, MAX_SEEDS_PER_USER - userSeeds.length);
        for (let i = 0; i < remainingSlots; i++) {
            const slotNumber = userSeeds.length + i + 1;
            const slotCard = document.createElement('button');
            slotCard.type = 'button';
            slotCard.className = 'seed-slot-empty';
            slotCard.setAttribute('aria-label', `Espaço livre ${slotNumber} de ${MAX_SEEDS_PER_USER} — Criar nova semente`);
            slotCard.innerHTML = `
                <div class="seed-slot-icon">
                    <i class="fa-solid fa-plus"></i>
                </div>
                <div class="seed-slot-title">Espaço Disponível (${slotNumber}/${MAX_SEEDS_PER_USER})</div>
                <div class="seed-slot-sub">Clique para criar e salvar uma nova Semente de Futuro</div>
            `;
            slotCard.addEventListener('click', () => openSeedModal('create'));
            gridEl.appendChild(slotCard);
        }
    }

    gridEl.querySelectorAll('.btn-open-seed').forEach(btn => {
        btn.addEventListener('click', () => openSeed(btn.getAttribute('data-id')));
    });
    gridEl.querySelectorAll('.btn-rename-seed').forEach(btn => {
        btn.addEventListener('click', () => openSeedModal('rename', btn.getAttribute('data-id')));
    });
    gridEl.querySelectorAll('.btn-duplicate-seed').forEach(btn => {
        btn.addEventListener('click', () => duplicateSeed(btn.getAttribute('data-id')));
    });
    gridEl.querySelectorAll('.btn-delete-seed').forEach(btn => {
        btn.addEventListener('click', () => deleteSeed(btn.getAttribute('data-id')));
    });
}

function openSeed(seedId) {
    const seed = userSeeds.find(s => s.id === seedId);
    if (!seed) return;

    if (isSeedDirty && (!currentSeed || currentSeed.id !== seed.id)) {
        if (!confirm('Você possui alterações não salvas na semente atual. Deseja abrir esta semente sem salvar as alterações pendentes?')) {
            return;
        }
    }

    currentSeed = seed;
    applySeedData(seed.data);
    isSeedDirty = false;
    updateActiveSeedBar();
    switchToSection('section-draft');
}

function openSeedModal(mode = 'create', targetId = null) {
    if ((mode === 'create' || mode === 'save_draft') && userSeeds.length >= MAX_SEEDS_PER_USER) {
        alert(`Você atingiu o limite de ${MAX_SEEDS_PER_USER} sementes salvas na nuvem.\n\nPara salvar uma nova semente, exclua uma semente existente ou abra uma das já salvas para atualizá-la.`);
        return;
    }

    if (mode === 'create' && isSeedDirty && currentSeed) {
        if (!confirm('Você possui alterações não salvas na semente atual. Deseja criar uma nova semente sem salvar antes?')) {
            return;
        }
    }

    seedModalMode = mode;
    seedModalTargetId = targetId;

    const overlay = document.getElementById('seed-modal-overlay');
    const titleEl = document.getElementById('seed-modal-title');
    const submitBtn = document.getElementById('btn-submit-seed-modal');
    const nameInput = document.getElementById('seed-modal-name');
    const descInput = document.getElementById('seed-modal-desc');

    if (!overlay || !nameInput || !descInput) return;

    if (mode === 'rename' && targetId) {
        const seed = userSeeds.find(s => s.id === targetId);
        titleEl.textContent = 'Editar Semente';
        submitBtn.textContent = 'Salvar Alterações';
        nameInput.value = seed ? seed.name : '';
        descInput.value = seed ? (seed.description || '') : '';
    } else if (mode === 'save_draft') {
        titleEl.textContent = 'Salvar Rascunho na Nuvem';
        submitBtn.textContent = 'Salvar Semente';
        const suggestedTitle = tituloInput ? tituloInput.value.trim().slice(0, 160) : '';
        nameInput.value = suggestedTitle;
        descInput.value = '';
    } else {
        titleEl.textContent = 'Criar Nova Semente';
        submitBtn.textContent = 'Criar Semente';
        nameInput.value = '';
        descInput.value = '';
    }

    overlay.style.display = 'flex';
    setTimeout(() => nameInput.focus(), 50);
}

function closeSeedModal() {
    const overlay = document.getElementById('seed-modal-overlay');
    if (overlay) overlay.style.display = 'none';
}

async function handleSeedModalSubmit(e) {
    e.preventDefault();
    if (!supabaseClient || !currentUser) return;

    const nameInput = document.getElementById('seed-modal-name');
    const descInput = document.getElementById('seed-modal-desc');
    const submitBtn = document.getElementById('btn-submit-seed-modal');

    const name = nameInput.value.trim();
    const description = descInput.value.trim();
    if (!name) return;

    submitBtn.disabled = true;
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Salvando...';

    try {
        if (seedModalMode === 'rename' && seedModalTargetId) {
            const nowIso = new Date().toISOString();
            const { data, error } = await supabaseClient
                .from(SEEDS_TABLE)
                .update({
                    name,
                    description,
                    user_email: currentUser.email || '',
                    updated_at: nowIso
                })
                .eq('id', seedModalTargetId)
                .eq('user_id', currentUser.id)
                .select()
                .single();

            if (error) throw error;

            const idx = userSeeds.findIndex(s => s.id === seedModalTargetId);
            if (idx !== -1) userSeeds[idx] = data;
            if (currentSeed && currentSeed.id === seedModalTargetId) {
                currentSeed = data;
                updateActiveSeedBar();
            }
            renderSeedsList();
            closeSeedModal();
        } else {
            if (userSeeds.length >= MAX_SEEDS_PER_USER) {
                alert(`Limite de ${MAX_SEEDS_PER_USER} sementes atingido. Exclua uma semente existente para salvar uma nova.`);
                return;
            }
            if (seedModalMode === 'create') {
                loadBlankSeedState();
            }
            const payload = serializeSeedData();
            const nowIso = new Date().toISOString();

            const { data, error } = await supabaseClient
                .from(SEEDS_TABLE)
                .insert([{
                    user_id: currentUser.id,
                    user_email: currentUser.email || '',
                    name,
                    description,
                    data: payload,
                    updated_at: nowIso
                }])
                .select()
                .single();

            if (error) throw error;

            currentSeed = data;
            isSeedDirty = false;
            userSeeds.unshift(data);
            renderSeedsList();
            updateActiveSeedBar();
            closeSeedModal();
            switchToSection('section-draft');
        }
    } catch (err) {
        alert(`Erro ao salvar semente no Supabase:\n${err.message}`);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
}

async function handleSaveCurrentSeed() {
    if (!supabaseClient || !currentUser) return;

    if (!currentSeed) {
        openSeedModal('save_draft');
        return;
    }

    const btnSave = document.getElementById('btn-save-seed');
    const saveTextEl = document.getElementById('btn-save-seed-text');
    const btnDraftSave = document.getElementById('btn-draft-save-seed');
    const origDraftSaveHtml = btnDraftSave ? btnDraftSave.innerHTML : '';

    if (btnSave) btnSave.disabled = true;
    if (saveTextEl) saveTextEl.textContent = 'Salvando...';
    if (btnDraftSave) {
        btnDraftSave.disabled = true;
        btnDraftSave.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Salvando...';
    }

    try {
        const payload = serializeSeedData();
        const nowIso = new Date().toISOString();

        const { data, error } = await supabaseClient
            .from(SEEDS_TABLE)
            .update({
                user_email: currentUser.email || '',
                data: payload,
                updated_at: nowIso
            })
            .eq('id', currentSeed.id)
            .eq('user_id', currentUser.id)
            .select()
            .single();

        if (error) throw error;

        currentSeed = data;
        isSeedDirty = false;
        userSeeds = [data, ...userSeeds.filter(s => s.id !== data.id)];
        renderSeedsList();
        updateActiveSeedBar();

        if (btnDraftSave) {
            btnDraftSave.innerHTML = '<i class="fa-solid fa-check"></i> Salva!';
            setTimeout(() => {
                btnDraftSave.innerHTML = origDraftSaveHtml;
            }, 1600);
        }
    } catch (err) {
        alert(`Erro ao salvar semente:\n${err.message}`);
        if (btnDraftSave) btnDraftSave.innerHTML = origDraftSaveHtml;
    } finally {
        if (btnSave) btnSave.disabled = false;
        if (btnDraftSave) btnDraftSave.disabled = false;
        updateActiveSeedBar();
    }
}

async function duplicateSeed(seedId) {
    if (!supabaseClient || !currentUser) return;
    if (userSeeds.length >= MAX_SEEDS_PER_USER) {
        alert(`Você atingiu o limite de ${MAX_SEEDS_PER_USER} sementes salvas na nuvem. Exclua uma semente existente antes de duplicar.`);
        return;
    }
    const orig = userSeeds.find(s => s.id === seedId);
    if (!orig) return;

    try {
        const nowIso = new Date().toISOString();
        const { data, error } = await supabaseClient
            .from(SEEDS_TABLE)
            .insert([{
                user_id: currentUser.id,
                user_email: currentUser.email || '',
                name: `${orig.name} (Cópia)`,
                description: orig.description || '',
                data: orig.data || {},
                updated_at: nowIso
            }])
            .select()
            .single();

        if (error) throw error;

        userSeeds.unshift(data);
        renderSeedsList();
    } catch (err) {
        alert(`Erro ao duplicar semente:\n${err.message}`);
    }
}

async function deleteSeed(seedId) {
    if (!supabaseClient || !currentUser) return;
    const seed = userSeeds.find(s => s.id === seedId);
    if (!seed) return;

    if (!confirm(`Tem certeza que deseja excluir permanentemente a semente "${seed.name}"? Esta ação não pode ser desfeita.`)) {
        return;
    }

    try {
        const { error } = await supabaseClient
            .from(SEEDS_TABLE)
            .delete()
            .eq('id', seedId)
            .eq('user_id', currentUser.id);

        if (error) throw error;

        userSeeds = userSeeds.filter(s => s.id !== seedId);
        if (currentSeed && currentSeed.id === seedId) {
            currentSeed = null;
            isSeedDirty = false;
            loadBlankSeedState();
            updateActiveSeedBar();
        }
        renderSeedsList();
    } catch (err) {
        alert(`Erro ao excluir semente:\n${err.message}`);
    }
}

// Listeners de Minhas Sementes e Modal
const btnRefreshSeeds = document.getElementById('btn-refresh-seeds');
const btnCreateSeed = document.getElementById('btn-create-seed');
const btnCreateFirstSeed = document.getElementById('btn-create-first-seed');
const btnSaveSeed = document.getElementById('btn-save-seed');
const btnDraftSaveSeed = document.getElementById('btn-draft-save-seed');
const btnBarNewSeed = document.getElementById('btn-bar-new-seed');
const btnBarOpenSeeds = document.getElementById('btn-bar-open-seeds');
const formSeedModal = document.getElementById('form-seed-modal');
const btnCloseSeedModal = document.getElementById('btn-close-seed-modal');
const btnCancelSeedModal = document.getElementById('btn-cancel-seed-modal');
const seedModalOverlay = document.getElementById('seed-modal-overlay');
const seedsSearchInput = document.getElementById('seeds-search-input');
const seedsFilterClass = document.getElementById('seeds-filter-class');

if (btnRefreshSeeds) btnRefreshSeeds.addEventListener('click', loadUserSeeds);
if (btnCreateSeed) btnCreateSeed.addEventListener('click', () => openSeedModal('create'));
if (btnCreateFirstSeed) btnCreateFirstSeed.addEventListener('click', () => openSeedModal('create'));
if (btnSaveSeed) btnSaveSeed.addEventListener('click', handleSaveCurrentSeed);
if (btnDraftSaveSeed) btnDraftSaveSeed.addEventListener('click', handleSaveCurrentSeed);
if (btnBarNewSeed) btnBarNewSeed.addEventListener('click', () => openSeedModal('create'));
if (btnBarOpenSeeds) btnBarOpenSeeds.addEventListener('click', () => switchToSection('section-seeds'));
if (formSeedModal) formSeedModal.addEventListener('submit', handleSeedModalSubmit);
if (btnCloseSeedModal) btnCloseSeedModal.addEventListener('click', closeSeedModal);
if (btnCancelSeedModal) btnCancelSeedModal.addEventListener('click', closeSeedModal);
if (seedModalOverlay) {
    seedModalOverlay.addEventListener('click', (e) => {
        if (e.target === seedModalOverlay) closeSeedModal();
    });
}
if (seedsSearchInput) seedsSearchInput.addEventListener('input', renderSeedsList);
if (seedsFilterClass) seedsFilterClass.addEventListener('change', renderSeedsList);

// Atalho Ctrl+S / Cmd+S para salvar a semente ativa
document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (authOverlay && authOverlay.style.display !== 'none') return;
        e.preventDefault();
        handleSaveCurrentSeed();
    } else if (e.key === 'Escape' && seedModalOverlay && seedModalOverlay.style.display === 'flex') {
        closeSeedModal();
    }
});

// Inicializa estado visual da barra de semente ativa
updateActiveSeedBar();
