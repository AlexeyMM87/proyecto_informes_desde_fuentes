# Contexto y Arquitectura del Proyecto: Sales-to-Slide AI

## 1. Visión General

**Sales-to-Slide AI** es una aplicación SaaS B2B diseñada para transformar automáticamente información de reuniones de ventas (audios, documentos, transcripciones) en presentaciones ejecutivas (PowerPoint y PDF) utilizando el método de "StorySelling" e Inteligencia Artificial.

**Empresa / Marca:** OptImA Soluciones Conectadas.

## 2. Stack Tecnológico

* **Frontend:** Next.js (App Router), React, Tailwind CSS v4 (con soporte de Modo Oscuro nativo basado en clases).
* **Iconografía y Tipografía:** Material Symbols Outlined, Lucide React, fuente 'Manrope'.
* **Backend / API:** Next.js API Routes (`/api/analyze` y `/api/generate-image`).
* **Inteligencia Artificial:** Google Generative AI (`gemini-2.5-flash`) para el procesamiento multimodal (texto, imágenes preliminares/OCR, audio).
* **Generación de Imágenes:** Pollinations AI para la instanciación de imágenes reales basadas en prompts de Gemini (`imagePrompt`), servidas mediante proxy Base64 para el DOM y exportadores.
* **Base de Datos / Backend Persistente:** Prisma (Integrado con tu infraestructura NAS).
* **Herramientas de Exportación:**
  * `pptxgenjs` (Generación nativa de presentaciones `.pptx`).
  * `html2canvas` + `jspdf` (Generación de exportaciones físicas a PDF desde componentes DOM).
* **Internacionalización (i18n):** Sistema local e independiente (`src/lib/i18n.ts`) manejando variables `uiLanguage` y `reportLanguage` de manera ortogonal.

## 3. Arquitectura de Interfaz de Usuario (UI)

La interfaz de usuario abraza el sistema de diseño pixel-perfect "Stitch", promoviendo fondos sutiles, componentes de cristal (backdrop-blur), bordes redondeados y una experiencia fluida.

* **Header Global:** Contenedor superior fijo (`sticky`) que aloja el `BrandLogo` reactivo al tema, un selector de idioma de la UI tipo "Pill", y un Popover minimalista de "Ajustes de Aplicación" (para forzar cambio de Tema Claro/Oscuro).
* **View 1 (Dashboard / Ingesta):** Pantalla principal enfocada en la acción. Área "Hero" para arrastrar y soltar archivos, junto a un textarea expandible para pegar contexto. Incluye un feed lateral convertido a lista para la "Actividad Reciente".
  * *Grabación de Audio Nativa:* Integración con `MediaRecorder` para grabar el micrófono del usuario in-app. Convierte grabaciones en `Blob` -> `File` (WebM) de máximo 60 minutos, con UI visual de grabación interactiva (temporizador, botón de uso y cancelación).
* **View 2 (Modal de Ajustes de Presentación):** Modal centrado superpuesto ("Layer 2"). Configura los metadatos de la presentación a punto de generarse: Cliente, Fecha, Tono (Corporativo/Directo/Persuasivo), Densidad (Texto vs Imágenes), Color de Marca, y el Idioma estricto de redacción del reporte.
* **View 3 (Processing / Loading State):** Animación inmersiva circular indicando que el agente de IA está analizando los adjuntos o transcripciones, con textos secuenciales para apaciguar la espera del usuario.
* **View 4 y 5 (Lienzo y Resultados):** (Pendientes de estilización intensiva). Mostrarán la grilla de diapositivas interactivamente editables, acompañadas del bloque fijo de botones de Exportación (PPTX/PDF) y la acción de Iniciar un Análisis Nuevo.

## 4. Lógica Clave de Negocio

1. **Desacoplamiento Estricto de Idiomas (i18n):**
    * `uiLanguage` (Estado de App Frontal): Sólo domina las etiquetas y textos dentro de botones, prompts y modales de la web para el usuario.
    * `reportLanguage` (Estado para Payload Backend): Le dictamina únicamente a *Gemini* en qué idioma construir el cuerpo principal de las diapositivas de ventas. Nunca interfiere con el layout.
2. **Comportamiento de Marca "OptImA":**
    * El componente `BrandLogo` vigila activamente el modo visual y renderiza la variante Naranja/Blanco si existe `.dark`, o Naranja/Azul si la app está iluminada.
3. **Ingeniería de Prompt:**
    * `/api/analyze` obliga a *Gemini 2.5* a estructurar arrays JSON que contengan obligatoriamente objetos con clave `title` y `content`.
    * Bajo la premisa del modelo "StorySelling", los prompts se adaptan según si el input trae audios, imágenes manuscritas, o simple texto, detectando pain-points y reescribiéndolos para ser persuasivos al comprador.

## 5. Decisiones de Intervención Recientes

* **Extracción de Configuración de Tema:** Se prohibió que el panel de variables de diapositivas modificara el tema del sitio; siendo esto movido al Header aislando la intención de sistema contra la intención documental.
* **Refactorización UX Modal:** Se reemplazaron botones radiales engorrosos por un selector `<select>` nativo para simplificar el flujo espacial en View 2.
* **Integración de Imágenes Reales (V2.1):** Sustitución de *placeholders* en el Renderizado y PPTX por un endpoint local `/api/generate-image` que interactúa de manera asíncrona con *Pollinations AI* para servir gráficos limpios.
* **Control Estricto de Layouts PPTX (V2.1):** Uso forzado de `shrinkText: true` y bounding boxes fijos (`43%` max width) para que bajo un modelo de 2 columnas estándar, los textos de PPTX nunca desborden.
* **Limpieza Agresiva de Markdown (V2.1):** Toda sintaxis de AI (hashtags, bold, italics, bullets) desaparece a nivel código a través de expresiones regulares duras antes de popular DOM, jsPDF, y `pptxgenjs` para un exporte prístino.
* **Manejo Riguroso de PDF Padding (V2.1):** Se establecen márgenes internos globales protectores (40px) en validadores *jsPDF* asegurando cero solapamiento con los Masters (logo, páginas).

---
*Nota IA: Este archivo (`PROJECT_CONTEXT.md`) representa la Memoria y Fuente de Verdad Arquitectónica del sistema. Deberás consultar y ajustar su contenido a medida que se desplieguen fases de arquitectura profunda.*
