import { useState, useEffect, useRef } from "react";
import { Language, translations } from "@/lib/i18n";
import BrandLogo from "./BrandLogo";

interface HeaderProps {
    uiLanguage: Language;
    setUiLanguage: (lang: Language) => void;
    theme: 'light' | 'dark';
    setTheme: (theme: 'light' | 'dark') => void;
}

export default function Header({ uiLanguage, setUiLanguage, theme, setTheme }: HeaderProps) {
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const settingsRef = useRef<HTMLDivElement>(null);
    const t = translations[uiLanguage];

    // Close settings if clicked outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
                setIsSettingsOpen(false);
            }
        }
        if (isSettingsOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isSettingsOpen]);
    return (
        <header className="sticky top-0 z-50 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-all">
            <div className="px-4 py-3 flex items-center justify-between max-w-lg mx-auto md:max-w-none md:px-8">
                <div className="flex items-center gap-2">
                    <BrandLogo theme={theme} />
                    <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white hidden sm:block">Sales-to-Slide AI</h1>
                </div>

                <div className="flex items-center gap-3">
                    {/* Compact Pill Language Selector */}
                    <button
                        onClick={() => setUiLanguage(uiLanguage === 'es' ? 'en' : 'es')}
                        className="group flex items-center h-8 bg-slate-100 dark:bg-slate-800 rounded-full border border-slate-200 dark:border-slate-700 hover:border-primary/50 dark:hover:border-primary/50 transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20 overflow-hidden"
                    >
                        <span className={`px-2.5 h-full flex items-center justify-center text-[11px] font-bold transition-colors ${uiLanguage === 'es' ? 'bg-white dark:bg-slate-700 text-primary shadow-sm' : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-300'}`}>ES</span>
                        <span className={`px-2.5 h-full flex items-center justify-center text-[11px] font-bold transition-colors ${uiLanguage === 'en' ? 'bg-white dark:bg-slate-700 text-primary shadow-sm' : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-300'}`}>EN</span>
                    </button>

                    <div className="w-px h-6 bg-slate-200 dark:bg-slate-700"></div>

                    <div className="relative" ref={settingsRef}>
                        <button
                            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                            aria-label="Ajustes"
                            className={`w-10 h-10 flex items-center justify-center border hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-primary dark:hover:text-primary rounded-full shadow-sm transition-all active:scale-95 group relative z-50
                                ${isSettingsOpen ? 'bg-slate-100 dark:bg-slate-700 text-primary border-primary/30' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'}`}
                        >
                            <span className={`material-symbols-outlined text-[20px] transition-transform duration-300 ${isSettingsOpen ? 'rotate-90' : 'group-hover:rotate-45'}`}>settings</span>
                        </button>

                        {/* Popover Settings Menu */}
                        {isSettingsOpen && (
                            <div className="absolute right-0 top-[calc(100%+12px)] w-72 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-5 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                                {/* Triangle pointer */}
                                <div className="absolute -top-2 right-3 w-4 h-4 bg-white dark:bg-slate-800 border-t border-l border-slate-200 dark:border-slate-700 rotate-45 transform origin-center z-[-1]"></div>

                                <div className="mb-4">
                                    <h3 className="text-slate-900 dark:text-white font-bold text-sm">{t.appSettings.title}</h3>
                                    <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">{t.appSettings.subtitle}</p>
                                </div>

                                <div className="space-y-4">
                                    {/* Theme Selector */}
                                    <div>
                                        <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-2">
                                            <span className="material-symbols-outlined text-[16px] text-primary">dark_mode</span>
                                            {t.appSettings.theme}
                                        </h4>
                                        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-900/50 rounded-lg">
                                            <button
                                                onClick={() => setTheme('light')}
                                                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold rounded-md transition-all ${theme === 'light' ? 'bg-white dark:bg-slate-700 text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                            >
                                                <span className="material-symbols-outlined text-[14px]">light_mode</span> {t.appSettings.themeLight}
                                            </button>
                                            <button
                                                onClick={() => setTheme('dark')}
                                                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold rounded-md transition-all ${theme === 'dark' ? 'bg-white dark:bg-slate-700 text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                            >
                                                <span className="material-symbols-outlined text-[14px]">dark_mode</span> {t.appSettings.themeDark}
                                            </button>
                                        </div>
                                    </div>

                                    {/* Language Selector in Popover (Optional redundancy, but keeps consistency) */}
                                    <div>
                                        <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-2">
                                            <span className="material-symbols-outlined text-[16px] text-primary">translate</span>
                                            {t.appSettings.language}
                                        </h4>
                                        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-900/50 rounded-lg">
                                            <button
                                                onClick={() => setUiLanguage('es')}
                                                className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all ${uiLanguage === 'es' ? 'bg-white dark:bg-slate-700 text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                            >
                                                {t.appSettings.langEs}
                                            </button>
                                            <button
                                                onClick={() => setUiLanguage('en')}
                                                className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all ${uiLanguage === 'en' ? 'bg-white dark:bg-slate-700 text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                            >
                                                {t.appSettings.langEn}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
}
