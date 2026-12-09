import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

// Asegurar que exista la carpeta de capturas
const screenshotsDir = path.resolve('test-results', 'screenshots');
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir, { recursive: true });
}

const PAGES_TO_TEST = [
  { name: 'home', path: '/' },
  { name: 'zona-capital-federal', path: '/capital-federal/' },
  { name: 'zona-partido-de-la-costa', path: '/partido-de-la-costa/' },
  { name: 'zona-san-bernardo', path: '/san-bernardo/' },
  { name: 'zona-mar-de-ajo', path: '/mar-de-ajo/' },
  { name: 'zona-pinamar', path: '/pinamar/' },
  { name: 'zona-villa-gesell', path: '/villa-gesell/' },
  { name: 'zona-mar-del-plata', path: '/mar-del-plata/' },
  { name: 'zona-interior-buenos-aires', path: '/interior-buenos-aires/' },
  { name: 'blog-index', path: '/blog/' },
  { name: 'blog-post', path: '/blog/por-que-se-cae-techo-peugeot-307/' },
];

test.describe('Mobile Viewport (375px) — Validaciones y Reglas de Negocio', () => {

  for (const pageInfo of PAGES_TO_TEST) {
    test(`Página ${pageInfo.name} cumple reglas mobile (sin scroll horizontal, 1 h1, captura)`, async ({ page }) => {
      await page.goto(pageInfo.path, { waitUntil: 'networkidle' });

      // 1. Regla SEO/Estructura: Exactamente un solo <h1>
      const h1Count = await page.locator('h1').count();
      expect(h1Count, `La página ${pageInfo.path} debe tener exactamente un <h1>`).toBe(1);

      // 2. Regla Mobile: Cero desborde horizontal (scrollWidth <= 375px)
      const hasHorizontalScroll = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth ||
               document.body.scrollWidth > window.innerWidth;
      });
      expect(hasHorizontalScroll, `La página ${pageInfo.path} no debe tener scroll horizontal a 375px`).toBe(false);

      // 3. Captura de pantalla full-page para auditoría visual
      const screenshotPath = path.join(screenshotsDir, `${pageInfo.name}-full-375.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
      expect(fs.existsSync(screenshotPath)).toBe(true);
    });
  }

  test('Barra flotante de WhatsApp se activa con el scroll y tiene enlace válido', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const stickyBar = page.locator('#mobile-sticky-bar');
    await expect(stickyBar).toBeAttached();

    // En la parte superior (scrollY = 0), la barra flotante está oculta
    const isHiddenInitially = await stickyBar.evaluate(el => el.classList.contains('opacity-0') || el.classList.contains('translate-y-24'));
    expect(isHiddenInitially, 'La barra flotante debe iniciar oculta en el top de la página').toBe(true);

    // Hacemos scroll hacia abajo
    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(400); // Pequeña espera para la transición CSS

    // Debe hacerse visible
    const isVisibleAfterScroll = await stickyBar.evaluate(el => el.classList.contains('opacity-100') || el.classList.contains('translate-y-0'));
    expect(isVisibleAfterScroll, 'La barra flotante debe aparecer tras scrollear más de 80px').toBe(true);

    // Validar enlace de WhatsApp
    const waLink = stickyBar.locator('a');
    const href = await waLink.getAttribute('href');
    expect(href, 'El botón flotante debe tener un enlace https://wa.me/').toContain('https://wa.me/');

    // Validar que window.gtag exista globalmente y despache whatsapp_click al dataLayer
    const hasWhatsappEvent = await page.evaluate(() => {
      if (typeof (window as unknown as { gtag?: unknown }).gtag !== 'function') return false;
      const cta = document.querySelector<HTMLAnchorElement>('a.cta-hero-whatsapp');
      if (!cta) return false;
      cta.addEventListener('click', (e) => e.preventDefault(), { once: true });
      cta.click();
      const dl = (window as unknown as { dataLayer?: Array<IArguments | unknown[]> }).dataLayer || [];
      return dl.some((entry) => Array.from(entry as ArrayLike<unknown>)[0] === 'event' && Array.from(entry as ArrayLike<unknown>)[1] === 'whatsapp_click');
    });
    expect(hasWhatsappEvent, 'El clic en CTA de WhatsApp debe registrar whatsapp_click en window.dataLayer').toBe(true);
  });

  // Techo de altura de #zonas con las 5 regiones cerradas (antes del rework: ~4991 px; medido tras el rework: ~844 px)
  const MAX_ALTURA_ZONAS = 1100;

  test('Home: #zonas es un acordeón compacto con 27 enlaces y 5 regiones cerradas', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const zonas = page.locator('#zonas');
    const regiones = zonas.locator('details');

    // SEO: los 27 enlaces de zona están en el DOM inicial aunque los acordeones estén cerrados
    await expect(zonas.locator('details a[href^="/"]')).toHaveCount(27);

    // 5 regiones, todas cerradas al cargar
    await expect(regiones).toHaveCount(5);
    for (let i = 0; i < 5; i++) {
      const abierta = await regiones.nth(i).evaluate((el) => (el as HTMLDetailsElement).open);
      expect(abierta, `La región ${i} debe iniciar cerrada`).toBe(false);
    }

    // Altura compacta
    const box = await zonas.boundingBox();
    expect(box, '#zonas debe existir').not.toBeNull();
    expect(box!.height, 'Alto de #zonas con todo cerrado (px)').toBeLessThan(MAX_ALTURA_ZONAS);

    // Área táctil mínima de 44 px en cada encabezado de región
    for (let i = 0; i < 5; i++) {
      const sBox = await regiones.nth(i).locator('summary').boundingBox();
      expect(sBox!.height, `summary ${i} debe medir al menos 44 px`).toBeGreaterThanOrEqual(44);
    }

    await zonas.screenshot({ path: path.join(screenshotsDir, 'home-zonas-cerradas-375.png') });

    // Abrir "Zona Sur y Gran La Plata" (la región más grande: 10 zonas)
    const sur = zonas.locator('details', { hasText: 'Zona Sur y Gran La Plata' });
    await sur.locator('summary').click();
    await page.waitForTimeout(400);
    expect(await sur.evaluate((el) => (el as HTMLDetailsElement).open), 'Zona Sur debe abrirse al tocar').toBe(true);
    const linksSur = sur.locator('a[href^="/"]');
    await expect(linksSur).toHaveCount(10);
    for (let i = 0; i < 10; i++) {
      const lBox = await linksSur.nth(i).boundingBox();
      expect(lBox!.height, `enlace ${i} de Zona Sur debe medir al menos 44 px`).toBeGreaterThanOrEqual(44);
    }

    // Sin scroll horizontal con la región más grande abierta
    const hasHorizontalScroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(hasHorizontalScroll, 'No debe haber scroll horizontal con Zona Sur abierta').toBe(false);

    await zonas.screenshot({ path: path.join(screenshotsDir, 'home-zonas-zona-sur-abierta-375.png') });

    // Banner de rescate a WhatsApp conserva el enlace y el tracking
    const banner = zonas.locator('a[href^="https://wa.me/"]');
    await expect(banner).toHaveCount(1);
    await expect(banner).toHaveAttribute('onclick', /.+/);
  });

});
