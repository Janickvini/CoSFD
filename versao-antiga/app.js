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
    }
}

function showAuthForm(view, email = "", customMsg = "", isExpired = false) {
    if (authOverlay) authOverlay.style.display = "flex";
    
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

const isEmbeddedInV2 = window.self !== window.top;
let embeddedAuthResolved = false;

function getParentTargetOrigin() {
    return window.location.protocol === "file:" ? "*" : window.location.origin;
}

if (btnLogout) {
    btnLogout.addEventListener("click", async () => {
        if (confirm("Deseja sair da sua conta?")) {
            if (isEmbeddedInV2) {
                window.parent.postMessage({ type: "COSFD_LOGOUT" }, getParentTargetOrigin());
                return;
            }
            await supabaseClient.auth.signOut();
            currentUser = null;
            currentUserProfile = null;
            showAuthForm("login");
        }
    });
}

// Start Auth Session Check (skip separate login when authenticated inside Version 2.0)
if (!isEmbeddedInV2) {
    checkSession();
} else {
    showAuthForm("checking");
}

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
    if (typeof syncSettingsToParentV2 === 'function') syncSettingsToParentV2();
});

// Reconstructed chat history representing the actual conversation context
let originalChatHistory = [];

// Load the raw conversation log and parse it chronologically supporting multiple formats
fetch('../LSC - Avaliação SFD')
    .then(res => res.json())
    .then(jsonData => {
        if (jsonData.contents && Array.isArray(jsonData.contents)) {
            // Standard API contents format (copied directly from "Get Code" -> cURL payload)
            originalChatHistory = jsonData.contents;
            console.log(`Sucesso: ${originalChatHistory.length} mensagens carregadas (formato cURL JSON).`);
        } else if (jsonData.chunkedPrompt && jsonData.chunkedPrompt.chunks) {
            // Chunked prompt format (original chat log export)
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
            // Raw list of messages
            originalChatHistory = jsonData;
            console.log(`Sucesso: ${originalChatHistory.length} mensagens carregadas (formato array direto).`);
        } else {
            console.warn('Formato de dados desconhecido no arquivo LSC - Avaliação SFD.');
        }
    })
    .catch(err => {
        console.error('Erro ao carregar o arquivo LSC - Avaliação SFD:', err);
    });

// API Settings listeners
btnApiToggle.addEventListener('click', () => {
    apiPanel.classList.toggle('hidden');
});

if (btnConfigureShortcut) {
    btnConfigureShortcut.addEventListener('click', () => {
        apiPanel.classList.remove('hidden');
        apiKeyInput.focus();
    });
}

const btnErrorGoToSettings = document.getElementById('btn-error-go-to-settings');
if (btnErrorGoToSettings) {
    btnErrorGoToSettings.addEventListener('click', () => {
        if (apiPanel) {
            apiPanel.classList.remove('hidden');
            apiPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        if (modelSelect) {
            modelSelect.focus();
        }
    });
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
    const selectedModel = modelSelect.value;
    const selectedLiteMode = liteModeToggle.checked;
    if (key) {
        const originalBtnHTML = btnSaveKey.innerHTML;
        btnSaveKey.disabled = true;
        btnSaveKey.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verificando...';

        const validation = await validateGeminiApiKey(key);

        btnSaveKey.disabled = false;
        btnSaveKey.innerHTML = originalBtnHTML;

        if (!validation.valid) {
            localStorage.removeItem('gemini_api_key');
            geminiApiKey = '';
            updateIaState(false);
            if (typeof syncSettingsToParentV2 === 'function') syncSettingsToParentV2();
            alert(`Chave de API inválida! Não foi possível conectar ao Gemini.\n\nDetalhe: ${validation.message}\n\nVerifique se copiou a chave corretamente no Google AI Studio e tente novamente.`);
            return;
        }

        localStorage.setItem('gemini_api_key', key);
        localStorage.setItem('gemini_model', selectedModel);
        localStorage.setItem('gemini_lite_mode', selectedLiteMode);
        geminiApiKey = key;
        alert('Chave de API validada e salva com sucesso!');
        apiPanel.classList.add('hidden');
        updateIaState(true);
    } else {
        localStorage.removeItem('gemini_api_key');
        localStorage.removeItem('gemini_model');
        localStorage.removeItem('gemini_lite_mode');
        geminiApiKey = '';
        alert('Configurações removidas.');
        updateIaState(false);
    }
    if (typeof syncSettingsToParentV2 === 'function') syncSettingsToParentV2();
});

function updateIaState(hasKey) {
    iaStateNoKey.classList.remove('active');
    iaStatePrompt.classList.remove('active');
    iaStateLoading.classList.remove('active');
    iaStateResults.classList.remove('active');
    iaStateError.classList.remove('active');
    
    if (hasKey) {
        iaStatePrompt.classList.add('active');
        btnAvaliarIa.removeAttribute('disabled');
    } else {
        iaStateNoKey.classList.add('active');
        btnAvaliarIa.setAttribute('disabled', 'true');
    }
}

// Calculate word counts
function getWordCount(str) {
    const cleaned = str.trim().replace(/\s+/g, ' ');
    return cleaned === '' ? 0 : cleaned.split(' ').length;
}

// Simple listeners to update word badge elements
tituloInput.addEventListener('input', () => {
    const count = getWordCount(tituloInput.value);
    tituloWordCount.textContent = `${count} ${count === 1 ? 'palavra' : 'palavras'}`;
});

descricaoInput.addEventListener('input', () => {
    const count = getWordCount(descricaoInput.value);
    descricaoWordCount.textContent = `${count} ${count === 1 ? 'palavra' : 'palavras'}`;
});

impactosInput.addEventListener('input', () => {
    const count = getWordCount(impactosInput.value);
    impactosWordCount.textContent = `${count} ${count === 1 ? 'palavra' : 'palavras'}`;
});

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
        if (liteModeToggle.checked) {
            // Send history dynamically limited to ~100,000 tokens (approx. 400,000 characters) to fit within free tier limits
            let totalChars = 0;
            const maxChars = 400000; // ~100,000 tokens safety threshold
            
            for (let i = originalChatHistory.length - 1; i >= 0; i--) {
                const msg = originalChatHistory[i];
                const text = msg.parts?.[0]?.text || "";
                totalChars += text.length;
                if (totalChars > maxChars) {
                    break;
                }
                // Insert at the beginning to maintain chronological order
                requestContents.unshift(msg);
            }
            console.log(`Modo Lite ativado: enviando histórico limitado de ${requestContents.length} mensagens.`);
        } else {
            requestContents = [...originalChatHistory];
            console.log(`Modo Completo (Full) ativado: enviando histórico completo de ${requestContents.length} mensagens.`);
        }
    }
    
    // Append the new request at the end of the full history
    requestContents.push({
        role: 'user',
        parts: [{ text: userPrompt }]
    });

    try {
        const selectedModel = modelSelect.value;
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
                generationConfig: {
                    temperature: 1.0,
                    topP: 0.95,
                    maxOutputTokens: 4096
                }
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
        
        // Save the raw response text for clipboard copying
        lastResponseText = responseText;
        
        // Render markdown
        iaOutputContainer.innerHTML = marked.parse(responseText);
        
        // Display results
        iaStateLoading.classList.remove('active');
        iaStateResults.classList.add('active');
        
    } catch (error) {
        console.error('Gemini API Error:', error);
        apiErrorMessage.textContent = `Erro ao comunicar com o Gemini: ${error.message}. Verifique as configurações de API Key e tente novamente.`;
        iaStateLoading.classList.remove('active');
        iaStateError.classList.add('active');
        lastResponseText = '';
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
        if (geminiApiKey) {
            updateIaState(true);
        } else {
            updateIaState(false);
        }
    });
}

// Theme Toggle Logic
const btnToggleTheme = document.getElementById("btn-toggle-theme");
if (btnToggleTheme) {
    const savedTheme = localStorage.getItem("theme") || "light";
    if (savedTheme === "dark") {
        document.body.classList.add("dark-theme");
        updateThemeToggleUI("dark");
    } else {
        updateThemeToggleUI("light");
    }
    
    btnToggleTheme.addEventListener("click", () => {
        const isCurrentlyDark = document.body.classList.contains("dark-theme");
        if (isCurrentlyDark) {
            document.body.classList.remove("dark-theme");
            localStorage.setItem("theme", "light");
            updateThemeToggleUI("light");
        } else {
            document.body.classList.add("dark-theme");
            localStorage.setItem("theme", "dark");
            updateThemeToggleUI("dark");
        }
        if (typeof syncSettingsToParentV2 === "function") syncSettingsToParentV2();
    });
}

function updateThemeToggleUI(theme) {
    const btn = document.getElementById("btn-toggle-theme");
    if (!btn) return;
    const icon = btn.querySelector("i");
    const textSpan = btn.querySelector("#theme-btn-text");
    if (theme === "light") {
        icon.className = "fa-regular fa-moon";
        textSpan.textContent = "Tema Escuro";
    } else {
        icon.className = "fa-regular fa-sun";
        textSpan.textContent = "Tema Claro";
    }
}

// ============================================================
// Bridge with Parent Version 2.0 (Shared Session & Settings)
// ============================================================
function getClassicSharedPayload() {
    return {
        apiKey: geminiApiKey,
        model: modelSelect ? modelSelect.value : geminiModel,
        liteMode: liteModeToggle ? liteModeToggle.checked : geminiLiteMode,
        theme: document.body.classList.contains("dark-theme") ? "dark" : "light"
    };
}

function syncSettingsToParentV2() {
    if (!isEmbeddedInV2 || !embeddedAuthResolved) return;
    window.parent.postMessage({
        type: "COSFD_SYNC_SETTINGS",
        payload: getClassicSharedPayload()
    }, getParentTargetOrigin());
}

function applySyncedSettingsFromV2(payload) {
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
        if (payload.theme === "dark") {
            document.body.classList.add("dark-theme");
        } else {
            document.body.classList.remove("dark-theme");
        }
        localStorage.setItem("theme", payload.theme);
        updateThemeToggleUI(payload.theme);
    }

    if (Array.isArray(payload.chatHistory) && payload.chatHistory.length > 0 && originalChatHistory.length === 0) {
        originalChatHistory = payload.chatHistory;
        console.log(`Histórico compartilhado pela Versão 2.0: ${originalChatHistory.length} mensagens.`);
    }
}

const btnTryNewVersion = document.getElementById("btn-try-new-version");
if (btnTryNewVersion) {
    btnTryNewVersion.addEventListener("click", (e) => {
        if (isEmbeddedInV2) {
            e.preventDefault();
            window.parent.postMessage({
                type: "COSFD_SWITCH_TO_V2",
                payload: getClassicSharedPayload()
            }, getParentTargetOrigin());
        }
    });
}

if (isEmbeddedInV2) {
    const fallbackAuthTimer = setTimeout(() => {
        if (!embeddedAuthResolved) {
            checkSession();
        }
    }, 2500);

    window.addEventListener("message", (event) => {
        const isFileProtocol = window.location.protocol === "file:";
        if (!isFileProtocol && event.origin !== window.location.origin) return;
        if (event.source !== window.parent) return;

        const msg = event.data;
        if (!msg || typeof msg.type !== "string") return;

        if (msg.type === "COSFD_AUTH_GRANTED") {
            embeddedAuthResolved = true;
            clearTimeout(fallbackAuthTimer);
            hideAuthOverlay();
            applySyncedSettingsFromV2(msg.payload);
        } else if (msg.type === "COSFD_CHAT_HISTORY") {
            if (Array.isArray(msg.chatHistory) && msg.chatHistory.length > 0 && originalChatHistory.length === 0) {
                originalChatHistory = msg.chatHistory;
            }
        }
    });

    window.parent.postMessage({ type: "COSFD_CLASSIC_READY" }, getParentTargetOrigin());
}
