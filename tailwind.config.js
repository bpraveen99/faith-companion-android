/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                'bg-dark': 'var(--bg-dark)',
                'bg-card': 'var(--bg-card)',
                'text-main': 'var(--text-main)',
                'text-muted': 'var(--text-muted)',
                'accent-violet': 'var(--accent-primary)',
                'accent-blue': 'var(--accent-secondary)',
                'accent-glow': 'var(--accent-glow)',
                'text-on-accent': 'var(--text-on-accent)',
            },
            fontFamily: {
                body: ['Inter', 'system-ui', 'sans-serif'],
                serif: ['Merriweather', 'serif'],
            },
        },
    },
    plugins: [],
    future: {
        hoverOnlyWhenSupported: true,
    }
}
