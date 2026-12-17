import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
    plugins: [
        react(),
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
            manifest: {
                name: 'Unser Essensplaner',
                short_name: 'Essensplaner',
                description: 'Was essen wir als Nächstes? Planen, kochen, einkaufen.',
                lang: 'de',
                start_url: '/',
                scope: '/',
                display: 'standalone',
                orientation: 'portrait',
                // „Teilen“ auf Android: Links aus Chefkoch & Co. landen direkt im Import
                share_target: {
                    action: '/rezepte/import',
                    method: 'GET',
                    params: { title: 'titel', text: 'text', url: 'url' },
                },
                theme_color: '#d23f27',
                background_color: '#fffaf6',
                icons: [
                    { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
                    { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
            workbox: {
                globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
                globIgnores: ['**/*-{cyrillic,cyrillic-ext,vietnamese,greek}-*.woff2'],
                navigateFallback: '/index.html',
                // Datenbank-Anfragen nie aus dem Zwischenspeicher beantworten
                navigateFallbackDenylist: [/^\/auth/, /^\/rest/, /^\/api\//],
            },
        }),
    ],
});
