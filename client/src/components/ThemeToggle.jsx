import { useTheme } from '../context/ThemeContext';
import { SunIcon, MoonIcon } from './Icons';

export default function ThemeToggle({ className = '' }) {
    const { theme, toggleTheme } = useTheme();
    const isDark = theme === 'dark';

    return (
        <button
            type="button"
            className={`theme-toggle ${className}`.trim()}
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-pressed={isDark}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
            <span className="theme-toggle-icon">
                {isDark ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            </span>
            <span className="theme-toggle-label">
                {isDark ? 'Light' : 'Dark'}
            </span>
        </button>
    );
}
