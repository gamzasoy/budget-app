/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages(https://<user>.github.io/budget-app/)에 올릴 때는 BASE_PATH=/budget-app/
const base = process.env.BASE_PATH ?? '/'
// 링크 미리보기(카톡 등)는 이미지 주소가 전체 URL이어야 한다. 배포할 때 SITE_URL=https://<user>.github.io/budget-app/
const siteUrl = process.env.SITE_URL ?? ''

const TITLE = '가계부'
const DESCRIPTION = '나만 쓰는 가계부'

/** 카톡·문자 등에 링크를 보낼 때 아이콘과 제목이 보이도록 Open Graph 태그를 넣는다 */
function linkPreview(): Plugin {
  return {
    name: 'link-preview',
    transformIndexHtml() {
      const root = siteUrl || base
      const meta = (attr: 'property' | 'name', key: string, content: string) => ({
        tag: 'meta',
        attrs: { [attr]: key, content },
        injectTo: 'head' as const,
      })
      return [
        meta('name', 'description', DESCRIPTION),
        meta('property', 'og:type', 'website'),
        meta('property', 'og:site_name', TITLE),
        meta('property', 'og:title', TITLE),
        meta('property', 'og:description', DESCRIPTION),
        ...(siteUrl ? [meta('property', 'og:url', siteUrl)] : []),
        meta('property', 'og:image', `${root}og-image.png`),
        meta('property', 'og:image:width', '1200'),
        meta('property', 'og:image:height', '630'),
        meta('property', 'og:image:alt', '분홍 돼지 저금통 가계부'),
        meta('property', 'og:locale', 'ko_KR'),
        meta('name', 'twitter:card', 'summary_large_image'),
      ]
    },
  }
}

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    linkPreview(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: '가계부',
        short_name: '가계부',
        description: DESCRIPTION,
        lang: 'ko',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fff7f2',
        theme_color: '#fff7f2',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        // 링크 미리보기 이미지는 앱에서 안 쓰니 오프라인 저장에서 뺀다
        globIgnores: ['og-image.png'],
        // 한글 폰트는 글자 범위별로 쪼개져 있어서, 쓰인 조각만 받아 두고 오프라인에서 재사용한다.
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'font',
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 200 } },
          },
        ],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
  },
})
