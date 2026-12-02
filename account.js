
// ========================================
// KORTN DIBBLN – BENUTZERVERWALTUNG
// ========================================

(() => {

    const el = id => document.getElementById(id);

    let currentUser = null;
    let currentProfile = null;
    let recoveryMode = false;
    // ========================================
    // STATUSMELDUNGEN
    // ========================================

    function showAccountMessage(message, isError = false) {

        el("accountMessage").textContent = message;

        el("accountMessage").classList.toggle(
            "account-error",
            isError
        );

    }

    function translateError(error) {

        const message = error?.message || "";

        if (error?.code === "23505") {
            return "Dieser Benutzername ist bereits vergeben.";
        }

        if (message.includes("Invalid login credentials")) {
            return "E-Mail-Adresse oder Passwort ist falsch.";
        }

        if (message.includes("Email not confirmed")) {
            return "Bitte bestätige zuerst deine E-Mail-Adresse.";
        }

        if (message.includes("rate limit")) {
            return "Zu viele Anfragen. Bitte versuche es später erneut.";
        }

        if (
            message.includes("Failed to fetch") ||
            !navigator.onLine
        ) {
            return "Keine Verbindung zum Online-Dienst.";
        }

        return message || "Ein unbekannter Fehler ist aufgetreten.";

    }

    // ========================================
    // FORMULARE SPERREN
    // ========================================

    async function runAction(button, action) {

        if (button.disabled) return;

        button.disabled = true;

        try {

            await action();

        } catch (error) {

            showAccountMessage(
                translateError(error),
                true
            );

        } finally {

            button.disabled = false;

            if (button.id === "registerSubmit") {

                validateRegisterForm();

            }

            if (button.id === "resetPasswordSubmit") {

                validateResetPassword();

            }

            if (button.id === "confirmDeleteAccount") {

                validateDeleteAccount();

            }

        }

    }

    function showPanel(panel) {

        el("authPanel").hidden =
            panel !== "auth";

        el("profilePanel").hidden =
            panel !== "profile";

        el("completeProfilePanel").hidden =
            panel !== "complete";

        el("forgotPasswordPanel").hidden =
            panel !== "forgot";

        el("resetPasswordPanel").hidden =
            panel !== "reset";

        el("deleteAccountPanel").hidden =
            panel !== "delete";

    }

    function openAuthTab(tab) {

        const login = tab === "login";

        el("loginPanel").hidden = !login;
        el("registerPanel").hidden = login;

        el("loginTab").classList.toggle(
            "selected", login
        );

        el("registerTab").classList.toggle(
            "selected", !login
        );

        showAccountMessage("");

    }

    el("loginTab").addEventListener("click", () => {
        openAuthTab("login");
    });

    el("registerTab").addEventListener("click", () => {
        openAuthTab("register");
    });

    // ========================================
    // PROFILDATEN VALIDIEREN
    // ========================================

    function validateProfile(username, displayName) {

        if (!/^[a-z0-9_]{3,24}$/.test(username)) {

            throw new Error(
                "Der Benutzername ist ungültig."
            );

        }

        if (
            displayName.length < 1 ||
            displayName.length > 40
        ) {

            throw new Error(
                "Der Anzeigename muss 1–40 Zeichen haben."
            );

        }

    }

    // ========================================
    // PROFIL LADEN
    // ========================================

    async function loadProfile() {

        const { data, error } = await supabaseClient

            .from("profiles")
            .select("id, username, display_name, created_at")
            .eq("id", currentUser.id)
            .maybeSingle();

        if (error) throw error;

        currentProfile = data;

        if (!currentProfile) {

            el("completeDisplayName").value =
                currentUser.user_metadata?.display_name || "";

            el("completeUsername").value =
                currentUser.user_metadata?.username || "";

            showPanel("complete");

            showAccountMessage(
                "Bitte vervollständige dein Spielerprofil."
            );

            return;

        }

        renderProfile();

    }

    // ========================================
    // PROFIL ANZEIGEN
    // ========================================

    function renderProfile() {

        el("profileDisplayName").textContent =
            currentProfile.display_name;

        el("profileUsername").textContent =
            "@" + currentProfile.username;

        el("profileEmail").textContent =
            currentUser.email || "";

        el("profileAvatar").textContent =
            currentProfile.display_name
                .charAt(0)
                .toUpperCase();

        el("editDisplayName").value =
            currentProfile.display_name;

        showPanel("profile");

        showAccountMessage("");

    }

    // ========================================
    // REGISTRIERUNG
    // ========================================

    el("registerForm").addEventListener(
        "submit", event => {

            event.preventDefault();

            const button = event.currentTarget
                .querySelector('button[type="submit"]');

            runAction(button, async () => {

                const displayName =
                    el("registerDisplayName").value.trim();

                const username =
                    el("registerUsername").value
                        .trim()
                        .toLowerCase();

                const email =
                    el("registerEmail").value.trim();

                const password =
                    el("registerPassword").value;

                const repeat =
                    el("registerPasswordRepeat").value;

                validateProfile(username, displayName);

                if (password.length < 8) {

                    throw new Error(
                        "Das Passwort muss mindestens 8 Zeichen haben."
                    );

                }

                if (password !== repeat) {

                    throw new Error(
                        "Die Passwörter stimmen nicht überein."
                    );

                }

                showAccountMessage(
                    "Account wird erstellt …"
                );

                const { data, error } =
                    await supabaseClient.auth.signUp({

                        email,
                        password,

                        options: {

                            emailRedirectTo:
                                new URL("./account.html", window.location.href).href,

                            data: {
                                username,
                                display_name: displayName
                            }

                        }

                    });

                if (error) throw error;

                event.target.reset();

                if (data.session) {

                    await refreshAccount();

                } else {

                    openAuthTab("login");

                    el("loginEmail").value = email;

                    showAccountMessage(
                        "Bitte überprüfe dein E-Mail-Postfach " +
                        "und bestätige deine Registrierung. " +
                        "Anschließend kannst du dich anmelden."
                    );

                }

            });

        }
    );

    // ========================================
    // ANMELDUNG
    // ========================================

    el("loginForm").addEventListener(
        "submit", event => {

            event.preventDefault();

            const button = event.currentTarget
                .querySelector('button[type="submit"]');

            runAction(button, async () => {

                showAccountMessage("Anmeldung läuft …");

                const { error } =
                    await supabaseClient.auth.signInWithPassword({

                        email:
                            el("loginEmail").value.trim(),

                        password:
                            el("loginPassword").value

                    });

                if (error) throw error;

                event.target.reset();

                await refreshAccount();

            });

        }
    );

    // ========================================
    // PROFIL ERSTMALS ERSTELLEN
    // ========================================

    el("completeProfileForm").addEventListener(
        "submit", event => {

            event.preventDefault();

            const button = event.currentTarget
                .querySelector('button[type="submit"]');

            runAction(button, async () => {

                if (!currentUser) {

                    throw new Error(
                        "Bitte melde dich zuerst an."
                    );

                }

                const username =
                    el("completeUsername").value
                        .trim()
                        .toLowerCase();

                const displayName =
                    el("completeDisplayName").value.trim();

                validateProfile(username, displayName);

                const { error } = await supabaseClient

                    .from("profiles")

                    .insert({

                        id: currentUser.id,
                        username,
                        display_name: displayName

                    });

                if (error) throw error;

                await loadProfile();

                showAccountMessage(
                    "Dein Spielerprofil wurde erstellt."
                );

            });

        }
    );

    // ========================================
    // ANZEIGENAME BEARBEITEN
    // ========================================

    el("editProfileForm").addEventListener(
        "submit", event => {

            event.preventDefault();

            const button = event.currentTarget
                .querySelector('button[type="submit"]');

            runAction(button, async () => {

                const displayName =
                    el("editDisplayName").value.trim();

                validateProfile(
                    currentProfile.username,
                    displayName
                );

                const { error } = await supabaseClient

                    .from("profiles")

                    .update({
                        display_name: displayName
                    })

                    .eq("id", currentUser.id);

                if (error) throw error;

                await loadProfile();

                showAccountMessage(
                    "Dein Anzeigename wurde gespeichert."
                );

            });

        }
    );

    // ========================================
    // ABMELDUNG
    // ========================================

    async function logout() {

        const { error } =
            await supabaseClient.auth.signOut({
                scope: "local"
            });

        if (error) throw error;

        currentUser = null;
        currentProfile = null;

        showPanel("auth");
        openAuthTab("login");

        showAccountMessage(
            "Du wurdest erfolgreich abgemeldet."
        );

    }

    el("logoutButton").addEventListener("click", () => {

        runAction(el("logoutButton"), logout);

    });

    el("completeLogoutButton").addEventListener(
        "click", () => {

            runAction(
                el("completeLogoutButton"),
                logout
            );

        }
    );

    async function refreshAccount() {

        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error) throw error;

        if (recoveryMode) {

            showPanel("reset");

            return;

        }

        if (!data.session) {

            currentUser = null;
            currentProfile = null;

            showPanel("auth");

            showAccountMessage("");

            return;

        }

        currentUser = data.session.user;

        await loadProfile();

        if (recoveryMode) {

            showPanel("reset");

        }

    }


    // ========================================
    // ACCOUNT STARTEN
    // ========================================

    async function initializeAccount() {

        if (
            typeof supabaseClient === "undefined" ||
            !supabaseClient
        ) {

            showAccountMessage(
                "Der Online-Dienst ist momentan nicht verfügbar.",
                true
            );

            return;

        }

        try {

            supabaseClient.auth.onAuthStateChange(
                (event, session) => {

                    // WIEDERHERSTELLUNGSLINK GEÖFFNET

                    if (event === "PASSWORD_RECOVERY") {

                        recoveryMode = true;

                        currentUser =
                            session?.user || null;

                        showPanel("reset");

                        validateResetPassword();

                        showAccountMessage(
                            "Du kannst jetzt ein neues " +
                            "Passwort festlegen."
                        );

                    }

                    // ABMELDUNG

                    if (event === "SIGNED_OUT") {

                        recoveryMode = false;

                        currentUser = null;
                        currentProfile = null;

                        showPanel("auth");

                        openAuthTab("login");

                    }

                }
            );

            await refreshAccount();

        } catch (error) {

            showAccountMessage(
                translateError(error),
                true
            );

        }

    }


    // ========================================
    // LIVE-PASSWORTÜBERPRÜFUNG
    // ========================================

    function validateRegisterForm() {

        const password =
            el("registerPassword").value;

        const repeat =
            el("registerPasswordRepeat").value;

        const lengthStatus =
            el("passwordLengthStatus");

        const matchStatus =
            el("passwordMatchStatus");

        const submitButton =
            el("registerSubmit");

        const validLength =
            password.length >= 8;

        const validMatch =
            password.length > 0 &&
            password === repeat;

        // PASSWORTLÄNGE

        lengthStatus.className = "password-status";

        if (validLength) {

            lengthStatus.textContent =
                "✓ Mindestens 8 Zeichen";

            lengthStatus.classList.add("valid");

        } else {

            lengthStatus.textContent =
                `○ Mindestens 8 Zeichen (${password.length}/8)`;

            if (password.length > 0) {

                lengthStatus.classList.add("invalid");

            }

        }

        // PASSWÖRTER VERGLEICHEN

        matchStatus.className = "password-status";

        if (repeat.length === 0) {

            matchStatus.textContent =
                "○ Passwort bestätigen";

        } else if (validMatch) {

            matchStatus.textContent =
                "✓ Passwörter stimmen überein";

            matchStatus.classList.add("valid");

        } else {

            matchStatus.textContent =
                "✕ Passwörter stimmen nicht überein";

            matchStatus.classList.add("invalid");

        }

        // GESAMTES FORMULAR PRÜFEN

        const validUsername =
            /^[a-z0-9_]{3,24}$/.test(
                el("registerUsername").value.trim()
            );

        const validDisplayName =
            el("registerDisplayName").value.trim().length > 0;

        const validForm =
            el("registerForm").checkValidity();

        submitButton.disabled = !(
            validLength &&
            validMatch &&
            validUsername &&
            validDisplayName &&
            validForm
        );

    }

    // ========================================
    // EINGABEN LIVE ÜBERWACHEN
    // ========================================

    el("registerForm").addEventListener(
        "input",
        validateRegisterForm
    );

    el("registerForm").addEventListener(
        "reset",
        () => {
            setTimeout(validateRegisterForm, 0);
        }
    );

    // ========================================
    // PASSWORT SICHTBAR MACHEN
    // ========================================

    const eyeIcon = `
        <svg xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round">

            <path d="M2 12s3.5-7 10-7
                    10 7 10 7-3.5 7-10 7
                    -10-7-10-7Z"/>

            <circle cx="12" cy="12" r="3"/>

        </svg>
    `;

    const eyeOffIcon = `
        <svg xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round">

            <path d="M2 2l20 20"/>

            <path d="M10.6 10.6a2 2 0 0 0
                    2.8 2.8"/>

            <path d="M9.8 5.2A12 12 0 0 1
                    12 5c6.5 0 10 7 10 7
                    a17 17 0 0 1-3 3.8"/>

            <path d="M6.5 6.5C3.6 8.6
                    2 12 2 12s3.5 7 10 7
                    a11 11 0 0 0 5.5-1.5"/>

        </svg>
    `;

    document.querySelectorAll(".password-toggle")
        .forEach(button => {

            button.innerHTML = eyeIcon;

            button.setAttribute(
                "aria-pressed", "false"
            );

            button.addEventListener("click", () => {

                const input =
                    el(button.dataset.target);

                if (!input) return;

                const showPassword =
                    input.type === "password";

                input.type = showPassword
                    ? "text"
                    : "password";

                button.innerHTML = showPassword
                    ? eyeOffIcon
                    : eyeIcon;

                button.setAttribute(
                    "aria-label",
                    showPassword
                        ? "Passwort ausblenden"
                        : "Passwort anzeigen"
                );

                button.setAttribute(
                    "aria-pressed",
                    String(showPassword)
                );

            });

        });

    // ========================================
    // FORMULAR INITIAL PRÜFEN
    // ========================================

    validateRegisterForm();



    // ========================================
    // PASSWORT VERGESSEN
    // ========================================

    el("forgotPasswordButton")
        .addEventListener("click", () => {

            el("forgotEmail").value =
                el("loginEmail").value;

            showPanel("forgot");

            showAccountMessage("");

        });

    el("backToLoginButton")
        .addEventListener("click", () => {

            showPanel("auth");

            openAuthTab("login");

        });

    // ========================================
    // WIEDERHERSTELLUNGSLINK SENDEN
    // ========================================

    el("forgotPasswordForm")
        .addEventListener("submit", event => {

            event.preventDefault();

            const button = event.currentTarget
                .querySelector('button[type="submit"]');

            runAction(button, async () => {

                const email =
                    el("forgotEmail").value.trim();

                showAccountMessage(
                    "Wiederherstellungslink wird gesendet …"
                );

                const { error } =
                    await supabaseClient.auth
                        .resetPasswordForEmail(email, {

                            redirectTo:
                                new URL(
                                    "./account.html",
                                    window.location.href
                                ).href

                        });

                if (error) throw error;

                showAccountMessage(
                    "Falls ein Account mit dieser " +
                    "E-Mail-Adresse existiert, erhältst " +
                    "du einen Wiederherstellungslink."
                );

            });

        });

    // ========================================
    // NEUES PASSWORT LIVE PRÜFEN
    // ========================================

    function validateResetPassword() {

        const password =
            el("resetPassword").value;

        const repeat =
            el("resetPasswordRepeat").value;

        const validLength =
            password.length >= 8;

        const validMatch =
            password.length > 0 &&
            password === repeat;

        const lengthStatus =
            el("resetLengthStatus");

        const matchStatus =
            el("resetMatchStatus");

        lengthStatus.className =
            "password-status";

        matchStatus.className =
            "password-status";

        if (validLength) {

            lengthStatus.textContent =
                "✓ Mindestens 8 Zeichen";

            lengthStatus.classList.add("valid");

        } else {

            lengthStatus.textContent =
                `○ Mindestens 8 Zeichen (${password.length}/8)`;

            if (password.length > 0) {

                lengthStatus.classList.add("invalid");

            }

        }

        if (!repeat) {

            matchStatus.textContent =
                "○ Passwort bestätigen";

        } else if (validMatch) {

            matchStatus.textContent =
                "✓ Passwörter stimmen überein";

            matchStatus.classList.add("valid");

        } else {

            matchStatus.textContent =
                "✕ Passwörter stimmen nicht überein";

            matchStatus.classList.add("invalid");

        }

        el("resetPasswordSubmit").disabled =
            !(validLength && validMatch);

    }

    el("resetPasswordForm").addEventListener(
        "input",
        validateResetPassword
    );

    // ========================================
    // NEUES PASSWORT SPEICHERN
    // ========================================

    el("resetPasswordForm")
        .addEventListener("submit", event => {

            event.preventDefault();

            runAction(
                el("resetPasswordSubmit"),
                async () => {

                    if (!recoveryMode) {

                        throw new Error(
                            "Der Wiederherstellungslink " +
                            "ist nicht mehr gültig."
                        );

                    }

                    const password =
                        el("resetPassword").value;

                    const repeat =
                        el("resetPasswordRepeat").value;

                    if (password.length < 8) {

                        throw new Error(
                            "Mindestens 8 Zeichen erforderlich."
                        );

                    }

                    if (password !== repeat) {

                        throw new Error(
                            "Die Passwörter stimmen nicht überein."
                        );

                    }

                    const { error } =
                        await supabaseClient.auth.updateUser({

                            password: password

                        });

                    if (error) throw error;

                    recoveryMode = false;

                    el("resetPasswordForm").reset();

                    validateResetPassword();

                    await refreshAccount();

                    showAccountMessage(
                        "Dein Passwort wurde erfolgreich geändert."
                    );

                }
            );

        });

    validateResetPassword();


    // ========================================
    // ACCOUNT LÖSCHEN
    // ========================================

    el("deleteAccountButton")
        .addEventListener("click", () => {

            el("deleteAccountForm").reset();

            validateDeleteAccount();

            showPanel("delete");

            showAccountMessage("");

        });

    // ========================================
    // ACCOUNT-LÖSCHUNG ABBRECHEN
    // ========================================

    el("cancelDeleteAccount")
        .addEventListener("click", () => {

            el("deleteAccountForm").reset();

            validateDeleteAccount();

            showPanel("profile");

            showAccountMessage("");

        });

    // ========================================
    // LÖSCHBESTÄTIGUNG PRÜFEN
    // ========================================

    function validateDeleteAccount() {

        const password =
            el("deleteAccountPassword").value;

        const confirmation =
            el("deleteAccountConfirmation").value.trim();

        el("confirmDeleteAccount").disabled = !(

            password.length > 0 &&
            confirmation === "LÖSCHEN"

        );

    }

    el("deleteAccountForm")
        .addEventListener(
            "input",
            validateDeleteAccount
        );

    // ========================================
    // ACCOUNT ENDGÜLTIG LÖSCHEN
    // ========================================

    el("deleteAccountForm")
        .addEventListener("submit", event => {

            event.preventDefault();

            runAction(
                el("confirmDeleteAccount"),
                async () => {

                    if (!currentUser) {

                        throw new Error(
                            "Du bist nicht angemeldet."
                        );

                    }

                    const password =
                        el("deleteAccountPassword").value;

                    const confirmation =
                        el("deleteAccountConfirmation")
                            .value.trim();

                    if (confirmation !== "LÖSCHEN") {

                        throw new Error(
                            "Bitte bestätige die Account-Löschung."
                        );

                    }

                    const userId = currentUser.id;

                    showAccountMessage(
                        "Passwort wird überprüft …"
                    );

                    // Passwort erneut überprüfen

                    const { data, error: loginError } =
                        await supabaseClient.auth
                            .signInWithPassword({

                                email: currentUser.email,
                                password: password

                            });

                    if (loginError) {

                        throw new Error(
                            "Das Passwort ist falsch oder " +
                            "die Anmeldung konnte nicht " +
                            "überprüft werden."
                        );

                    }

                    if (data.user?.id !== userId) {

                        throw new Error(
                            "Benutzer konnte nicht bestätigt werden."
                        );

                    }

                    showAccountMessage(
                        "Account wird gelöscht …"
                    );

                    // Serverseitige Löschfunktion aufrufen

                    const { error: deleteError } =
                        await supabaseClient.rpc(
                            "delete_own_account"
                        );

                    if (deleteError) {

                        throw deleteError;

                    }

                    // Lokale Anmeldung entfernen

                    await supabaseClient.auth.signOut({
                        scope: "local"
                    });

                    currentUser = null;
                    currentProfile = null;

                    el("deleteAccountForm").reset();

                    validateDeleteAccount();

                    showPanel("auth");

                    openAuthTab("login");

                    showAccountMessage(
                        "Dein Account wurde dauerhaft gelöscht."
                    );

                }
            );

        });

    validateDeleteAccount();


    initializeAccount();

})();
