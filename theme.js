
// ========================================
// GEMEINSAME DESIGNVERWALTUNG
// ========================================

const THEME_KEY = "kortn-dibbln-theme-v1";
const BACKGROUND_KEY = "kortn-dibbln-background-v1";
const CUSTOM_THEME_KEY = "kortn-dibbln-custom-theme-v1";
const OPACITY_KEY = "kortn-dibbln-background-opacity-v1";

// ========================================
// FARBSCHEMATA
// ========================================

const THEMES = {

    default: {
        "--background": "#101713",
        "--card": "#1c2921",
        "--accent": "#49d98a",
        "--text": "#ffffff",
        "--text-muted": "#9ca9a0",
        "--border": "#35483b"
    },

    dark: {
        "--background": "#101012",
        "--card": "#202024",
        "--accent": "#c7c7cf",
        "--text": "#ffffff",
        "--text-muted": "#a0a0a9",
        "--border": "#38383e"
    },

    blue: {
        "--background": "#0d1525",
        "--card": "#17253d",
        "--accent": "#60a5fa",
        "--text": "#ffffff",
        "--text-muted": "#a0b2ca",
        "--border": "#2b4265"
    },

    bordeaux: {
        "--background": "#210f16",
        "--card": "#391d27",
        "--accent": "#f58a9f",
        "--text": "#ffffff",
        "--text-muted": "#c6a4ae",
        "--border": "#613443"
    },

    casino: {
        "--background": "#092c1e",
        "--card": "#124631",
        "--accent": "#e7c56d",
        "--text": "#ffffff",
        "--text-muted": "#b2c5b7",
        "--border": "#38634b"
    },

    purple: {
        "--background": "#191024",
        "--card": "#2c1c3e",
        "--accent": "#be9aff",
        "--text": "#ffffff",
        "--text-muted": "#b5a5c9",
        "--border": "#4b3562"
    },

    sgv: {
        "--background": "#07142b",
        "--card": "#10264a",
        "--accent": "#f2c94c",
        "--text": "#fff4d6",
        "--text-muted": "#b5c8e5",
        "--border": "#355b89"
    }
};

// ========================================
// SPEICHERUNG
// ========================================

function readDesignSetting(key, fallback) {
    try {
        return localStorage.getItem(key) ?? fallback;

    } catch (error) {
        console.error(error);
        return fallback;
    }
}

function saveDesignSetting(key, value) {
    try {
        localStorage.setItem(key, value);

    } catch (error) {
        console.error(
            "Design konnte nicht gespeichert werden.",
            error
        );
    }
}

// ========================================
// EIGENES DESIGN
// ========================================

function getCustomTheme() {
    const defaults = {
        background: "#101713",
        card: "#1c2921",
        accent: "#49d98a"
    };

    try {
        const saved = JSON.parse(
            readDesignSetting(CUSTOM_THEME_KEY, "null")
        );

        if (!saved) return defaults;

        const colors = { ...defaults };

        Object.keys(defaults).forEach(key => {
            if (
                typeof saved[key] === "string" &&
                /^#[0-9a-f]{6}$/i.test(saved[key])
            ) {
                colors[key] = saved[key];
            }
        });

        return colors;

    } catch (error) {
        return defaults;
    }
}

function saveCustomTheme(colors) {
    saveDesignSetting(
        CUSTOM_THEME_KEY,
        JSON.stringify(colors)
    );

    applyTheme("custom");
}

// ========================================
// KONTRASTFARBE BERECHNEN
// ========================================

function getContrastColor(hex) {
    const rgb = hex.replace("#", "");

    const channels = [0, 2, 4].map(index => {
        const value =
            parseInt(rgb.substring(index, index + 2), 16)
            / 255;

        return value <= 0.04045
            ? value / 12.92
            : Math.pow((value + 0.055) / 1.055, 2.4);
    });

    const luminance =
        channels[0] * 0.2126 +
        channels[1] * 0.7152 +
        channels[2] * 0.0722;

    return luminance > 0.179
        ? "#101010"
        : "#ffffff";
}

// ========================================
// FARBSCHEMA ANWENDEN
// ========================================

function applyTheme(themeName) {
    let theme;

    if (themeName === "custom") {
        const custom = getCustomTheme();

        theme = {
            "--background": custom.background,
            "--card": custom.card,
            "--accent": custom.accent,
            "--text": getContrastColor(custom.card),
            "--text-muted": getContrastColor(custom.card),
            "--border": custom.accent
        };

    } else {
        if (!Object.hasOwn(THEMES, themeName)) {
            themeName = "default";
        }

        theme = THEMES[themeName];
    }

    Object.entries(theme).forEach(([key, value]) => {
        document.documentElement.style.setProperty(
            key,
            value
        );
    });

    document.documentElement.style.setProperty(
        "--button-text",
        getContrastColor(theme["--accent"])
    );

    document.documentElement.dataset.theme = themeName;

    const metaTheme = document.querySelector(
        'meta[name="theme-color"]'
    );

    if (metaTheme) {
        metaTheme.content = theme["--background"];
    }

    saveDesignSetting(THEME_KEY, themeName);
}

// ========================================
// HINTERGRUND ANWENDEN
// ========================================

function applyBackground(backgroundName) {
    const allowed = [
        "default",
        "sgv",
        "cards"
    ];

    if (!allowed.includes(backgroundName)) {
        backgroundName = "default";
    }

    document.body.classList.remove(
        "background-default",
        "background-sgv",
        "background-cards"
    );

    document.body.classList.add(
        `background-${backgroundName}`
    );

    saveDesignSetting(
        BACKGROUND_KEY,
        backgroundName
    );
}

// ========================================
// HINTERGRUNDINTENSITÄT
// ========================================

function applyBackgroundOpacity(value) {
    let opacity = Number(value);

    if (!Number.isFinite(opacity)) {
        opacity = 15;
    }

    opacity = Math.max(0, Math.min(60, opacity));

    document.documentElement.style.setProperty(
        "--background-opacity",
        opacity / 100
    );

    saveDesignSetting(OPACITY_KEY, opacity);
}

// ========================================
// STANDARD WIEDERHERSTELLEN
// ========================================

function resetThemeSettings() {
    applyTheme("default");
    applyBackground("default");
    applyBackgroundOpacity(15);
}

// ========================================
// DESIGN BEIM APP-START LADEN
// ========================================

function loadThemeSettings() {
    applyTheme(
        readDesignSetting(THEME_KEY, "default")
    );

    applyBackground(
        readDesignSetting(BACKGROUND_KEY, "default")
    );

    applyBackgroundOpacity(
        readDesignSetting(OPACITY_KEY, "15")
    );
}

loadThemeSettings();
