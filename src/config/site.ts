/**
 * src/config/site.ts
 * Fuente unica de verdad para constantes globales del sitio.
 * Todos los componentes que necesiten el telefono, dominio o nombre
 * del negocio DEBEN importar desde aqui. Nunca hardcodear.
 */

export const siteUrl = 'https://307techos.com.ar';

/** Numero en formato internacional E.164 sin el '+' (para wa.me y tel:) */
export const whatsappNumber = '5491164309882';

export const businessName = '307 Techos - Retapizado a Domicilio Peugeot 307';

/**
 * ID de medicion de Google Analytics 4.
 * Se puede sobreescribir en build con PUBLIC_GA_ID; por defecto usa la propiedad oficial de produccion.
 */
export const gtagId = import.meta.env.PUBLIC_GA_ID || 'G-0RXVNSNLJF';

/** Formatea numero E.164 argentino (sin '+') para visualizacion humana. */
export function formatPhone(num: string): string {
  if (num.startsWith('54911') && num.length === 13) {
    return `+54 9 11 ${num.slice(5, 9)}-${num.slice(9)}`;
  }
  if (num.startsWith('549221') && num.length === 13) {
    return `+54 9 221 ${num.slice(6, 9)}-${num.slice(9)}`;
  }
  if (num.length === 13) {
    return `+${num.slice(0, 2)} 9 ${num.slice(3, 6)} ${num.slice(6, 9)}-${num.slice(9)}`;
  }
  return `+${num}`;
}

/** Perfiles oficiales verificados para corroboracion de entidad (JSON-LD sameAs, footer y llms.txt). */
export const socialProfiles = {
  googleBusiness: 'https://share.google/5uv4a1O9JrCMwxgwS',
  instagram: 'https://www.instagram.com/307techos/',
  facebook: 'https://www.facebook.com/profile.php?id=61596941161214',
} as const;

export const sameAsUrls: string[] = [
  socialProfiles.googleBusiness,
  socialProfiles.instagram,
  socialProfiles.facebook,
];