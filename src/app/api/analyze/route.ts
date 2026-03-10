import { NextResponse } from 'next/server';
import { GoogleGenerativeAI, Part, GenerativeModel } from '@google/generative-ai';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
    try {
        // Inicializar el cliente de Gemini por request para evitar problemas de caché de .env con Turbopack
        const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
        const genAI = new GoogleGenerativeAI(apiKey);

        const body = await req.json();
        const { text, tone, density, fileData, language, clientName, meetingDate } = body;

        // Validación básica
        if (!text && !fileData) {
            return NextResponse.json(
                { error: 'Debe proveer texto o un archivo válido para analizar' },
                { status: 400 }
            );
        }

        // Instanciar el modelo (gemini-2.5-flash es ideal para esto)
        const modelName = "gemini-2.5-flash";
        const model = genAI.getGenerativeModel({
            model: modelName,
            generationConfig: {
                responseMimeType: "application/json",
            }
        });

        let prompt = `Actúa como un consultor de ventas B2B experto en el método "StorySelling". 
Analiza la siguiente información basándote en el tono solicitado: "${tone}". Considera también la densidad visual solicitada (nivel ${density}/5, donde 1 es más visual y 5 es más texto) para ajustar el detalle y longitud del texto.`;

        if (clientName || meetingDate) {
            prompt += `\n\nATENCIÓN PERSONALIZACIÓN: El cliente objetivo es "${clientName || 'Cliente No Especificado'}" y la reunión ocurrió el "${meetingDate || 'Fecha No Especificada'}". 
Utiliza obligatoriamente esta información para personalizar la Diapositiva 1 (Portada/Contexto). El informe debe dirigirse específicamente a este cliente.`;
        }

        if (fileData) {
            if (fileData.mimeType.startsWith('audio/')) {
                prompt += `\n\nATENCIÓN: Se ha adjuntado un archivo de audio. Escucha la grabación, identifica los puntos de dolor del cliente, la solución propuesta y las objeciones, respetando el método StorySelling. Extrae la información clave de la reunión y úsala junto al texto proporcionado (si lo hay) para generar la presentación.`;
            } else {
                prompt += `\n\nATENCIÓN: Se ha adjuntado un archivo visual (imagen o PDF). Si es una imagen o nota manuscrita, realiza un OCR interno primero para leer todo el texto visible. Extrae la información clave de la reunión de ventas y úsala junto al texto proporcionado (si lo hay) para generar la presentación.`;
            }
        }

        const idiomaSeleccionado = language === 'en' ? 'Inglés (English)' : 'Español (Spanish)';
        prompt += `\n\nIMPORTANTE: Debes redactar todo el contenido de las diapositivas (títulos y descripciones) exclusivamente en el idioma: ${idiomaSeleccionado}.`;

        prompt += `\n\nREGLA DE CONSTRUCCIÓN (DIFERENCIADOR CLAVE):
Dependiendo de la riqueza y el tamaño de la información proporcionada, debes generar un informe dinámico de entre 2 y 5 diapositivas (slides). Si la información es muy concisa, no fuerces 5; es preferible impacto táctico (ej. 2-3 slides).

Cada diapositiva DEBE tener un "layoutType" asignado de la siguiente lista para estructurarla visualmente de forma óptima:
- "EXECUTIVE_SUMMARY": Ideal para conclusiones rápidas (título, subtítulo, 3 puntos clave). Usa este en el Slide 1 si aplica.
- "PROCESS_FLOW": Ideal para metodologías, líneas de tiempo o pasos secuenciales (A -> B -> C).
- "GRID_MATRIZ": Ideal para comparaciones, divisiones de responsabilidades o cuadrantes 2x2.
- "FUNNEL_VENTAS": Ideal para pipelines, embudos de conversión o procesos de atracción-cierre.
- "STANDARD": Solo texto, usar únicamente si ninguno de los anteriores aplica.

Además, para cada diapositiva (sin importar su layout), genera un "imagePrompt" (Descripción para Prompt de Imagen). Describe en 10-15 palabras una imagen vectorial o icono de alta calidad conceptual que ilustraría perfectamente esa slide.

Debes devolver ÚNICAMENTE un objeto JSON válido. NO utilices bloques de código markdown (\`\`\`json). Devuelve el JSON puro con esta estructura exacta (ejemplo con 3 diapositivas):

{
  "title": "Título corto y comercial de la reunión",
  "speakerTone": "Análisis del sentimiento (ej: Interesado, Escéptico...)",
  "slides": [
    { 
      "layoutType": "EXECUTIVE_SUMMARY",
      "title": "Contexto y objetivo", 
      "content": "Resumen ejecutivo..." 
    },
    { 
      "layoutType": "PROCESS_FLOW",
      "title": "Roadmap de Implementación", 
      "content": "Paso 1: ... | Paso 2: ..." 
    },
    { 
      "layoutType": "GRID_MATRIZ",
      "title": "Roles y Responsabilidades", 
      "content": "Equipo A: ... | Equipo B: ..." 
    }
  ]
}

Texto o contexto base a analizar (puede ser solo un comentario si hay un adjunto visual):
"""
${text || "[Solo archivo adjunto]"}
"""`;

        const parts: (string | Part)[] = [{ text: prompt }];

        if (fileData) {
            parts.push({
                inlineData: {
                    data: fileData.data,
                    mimeType: fileData.mimeType
                }
            });
        }

        // 1. Guardar en Base de Datos de inmediato como PENDING
        const presentation = await prisma.presentation.create({
            data: {
                title: "Análisis en curso...",
                originalText: text || "Archivo adjunto",
                clientName: clientName || null,
                meetingDate: meetingDate ? new Date(meetingDate) : null,
                status: 'PENDING',
            }
        });

        // 2. Disparar el Worker Asíncrono (Fire and Forget)
        // No usamos await aquí para no bloquear la respuesta
        processPresentationInBackground(presentation.id, model, modelName, parts).catch(console.error);

        // 3. Devolver un 202 Accepted inmediato al frontend
        return NextResponse.json({
            id: presentation.id,
            status: 'PENDING',
            message: 'Análisis iniciado en segundo plano'
        }, { status: 202 });

    } catch (error: unknown) {
        console.error('Error al iniciar el endpoint /api/analyze:', error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Error interno del servidor al procesar la solicitud o guardar en base de datos' },
            { status: 500 }
        );
    }
}

// ------ WORKER EN SEGUNDO PLANO ------
async function processPresentationInBackground(
    presentationId: string,
    model: GenerativeModel,
    modelName: string,
    parts: (string | Part)[]
) {
    try {
        // Actualizar estado a PROCESSING
        await prisma.presentation.update({
            where: { id: presentationId },
            data: { status: 'PROCESSING' }
        });

        console.log(`[Worker] Iniciando llamada a Gemini para presentación ${presentationId} con modelo: ${modelName}`);

        const result = await model.generateContent(parts);
        const responseText = result.response.text();

        // Parsear el JSON (por seguridad, limpiamos si Gemini llegara a devolver formato markdown)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let parsedData: { title: string, speakerTone: string, slides: any[] };
        try {
            const cleanText = responseText.replace(/```json/g, "").replace(/```/g, "").trim();
            parsedData = JSON.parse(cleanText);
        } catch {
            console.error(`[Worker] Error al parsear el resultado de Gemini para ${presentationId}:`, responseText);
            throw new Error("La IA no devolvió un formato JSON válido");
        }

        // Descargar imágenes de Pollinations AI en caso de que existan
        const slidesWithImages = [...(parsedData.slides || [])];

        for (let i = 0; i < slidesWithImages.length; i++) {
            if (slidesWithImages[i].imagePrompt) {
                try {
                    // Llama al servicio local apuntando directamente a localhost o usando la URL de Pollinations.
                    // Como estamos en un worker de node (server-side), haremos fetch directamente a Pollinations
                    // para no tener problemas con rutas absolutas locales en Vercel.
                    const promptText = encodeURIComponent(slidesWithImages[i].imagePrompt);
                    const url = `https://image.pollinations.ai/prompt/${promptText}?width=800&height=600&nologo=true`;

                    const imgRes = await fetch(url);
                    if (imgRes.ok) {
                        const arrayBuffer = await imgRes.arrayBuffer();
                        const buffer = Buffer.from(arrayBuffer);
                        slidesWithImages[i].imageBase64 = `data:image/jpeg;base64,${buffer.toString('base64')}`;
                    }
                } catch (e) {
                    console.error(`[Worker] No se pudo generar imagen real para slide ${i}:`, e);
                }
            }
        }

        // Marcar como completado y guardar datos finales
        await prisma.presentation.update({
            where: { id: presentationId },
            data: {
                title: parsedData.title,
                speakerTone: parsedData.speakerTone,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                slidesData: slidesWithImages as any,
                status: 'COMPLETED'
            }
        });

        console.log(`[Worker] Presentación ${presentationId} generada exitosamente.`);

    } catch (error) {
        console.error(`[Worker] Error Crítico procesando presentación ${presentationId}:`, error);

        // Marcar como FAILED en base de datos para notificar al usuario
        try {
            await prisma.presentation.update({
                where: { id: presentationId },
                data: { status: 'FAILED' }
            });
        } catch (dbError) {
            console.error(`[Worker] Error al guardar el estado FAILED para ${presentationId}:`, dbError);
        }
    }
}
