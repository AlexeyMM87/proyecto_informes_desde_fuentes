export type Language = 'es' | 'en';

export const translations = {
    es: {
        header: {
            title: "Sales-to-Slide"
        },
        dashboard: {
            titlePart1: "Transforma tus reuniones en",
            titlePart2: "presentaciones",
            subtitle: "Sube documentos, fotos de notas o graba la reunión en vivo. Nuestra IA generará slides estratégicos en segundos."
        },
        upload: {
            dropzoneTitle: "Subir Archivo",
            dragOrBrowse: "Arrastra o explora",
            supportedFiles: "Soporta MP3, WAV, PDF, TXT, JPG",
            maxSize: "Máximo 50MB por archivo",
            uploadFilesBtn: "Subir Archivos",
            dropHere: "¡Suelta tu archivo aquí!",
            selectButton: "Seleccionar Archivo",
            readyText: "Archivo listo para ser analizado por Gemini 2.5.",
            manualPasteTitle: "Pegar Texto Manualmente",
            manualPastePlaceholder: "Pega aquí la transcripción cruda de tu reunión de ventas, notas o contexto del cliente...",
            chars: "caracteres",
            continueBtn: "Continuar a Ajustes",
            errorEmpty: "Por favor, sube un archivo o pega el texto antes de continuar.",
            recordMeetingBtn: "Grabar Reunión",
            startRecordingBtn: "Comenzar a Grabar",
            stopRecordingBtn: "Detener y Usar",
            cancelRecordingBtn: "Cancelar",
            recordingTitle: "Grabando Reunión...",
            recordingSubtitle: "El audio se guardará y analizará automáticamente.",
            micError: "Permiso denegado o micrófono no encontrado."
        },
        settings: {
            title: "Configuración de Presentación",
            clientNameLabel: "Nombre del Cliente",
            clientNamePlaceholder: "Ej. Acme Corp",
            meetingDateLabel: "Fecha de la Reunión",
            orientationLabel: "Orientación del Informe",
            orientationLandscape: "Horizontal (16:9)",
            orientationPortrait: "Vertical (A4)",
            toneLabel: "Tono del Mensaje",
            toneCorporate: "Corporativo (Formal, estructurado)",
            toneDirect: "Directo (Al grano, orientado a ROI)",
            tonePersuasive: "Persuasivo (Storytelling, emocional)",
            densityLabel: "Densidad Visual",
            densityText: "+ Texto",
            densityBalanced: "Equilibrado",
            densityImages: "+ Imágenes",
            brandLabel: "Color de Marca (Énfasis)",
            generateBtn: "Generar Presentación Ejecutiva",
            generatingBtn: "Generando...",
            languageReport: "Idioma del Informe",
            sameAsInterface: "Mismo que la interfaz",
            logoLabel: "Logo de la Empresa",
            uploadLogo: "Subir Logo",
            changeLogo: "Cambiar",
            removeLogo: "Quitar"
        },
        appSettings: {
            title: "Ajustes",
            subtitle: "Personaliza la aplicación.",
            theme: "Tema",
            themeLight: "Claro",
            themeDark: "Oscuro",
            language: "Idioma de la Interfaz",
            langEs: "Español",
            langEn: "English",
            closeBtn: "Cerrar"
        },
        loading: {
            titleDefault: "Simulando el Cerebro IA",
            titleVisual: "Extrayendo información visual con Multimodal AI...",
            titleAudio: "Analizando grabación de voz... extrayendo insights de la reunión",
            subtitleDefault: "Aplicando modelo de StorySelling al texto... esto tomará unos segundos.",
            subtitleVisual: "Procesando documento o imagen adjunta...",
            subtitleAudio: "Escuchando y procesando la conversación...",
            msgs: [
                "Extrayendo insights de la reunión...",
                "Aplicando principio MECE...",
                "Diseñando slides...",
                "Afinando detalles visuales..."
            ],
            errorTitle: "Error de Conexión",
            retryBtn: "Reintentar Integración"
        },
        completed: {
            confidence: "Nivel de confianza de la IA: 95%",
            toneAnalyzed: "Tono Analizado:",
            placeholderText: "Escribe el contenido de la slide...",
            chartPlaceholder: "Marcador para Gráfico",
            exportPpt: "Exportar a PowerPoint",
            exportSlides: "Exportar a Google Slides",
            exportPdf: "Descargar PDF",
            generatingPdf: "Generando PDF...",
            generatingPpt: "Generando PPTX...",
            newAnalysisBtn: "Hacer un nuevo análisis",
            initialSlides: [
                { id: 1, title: "Contexto y objetivo", content: "Resumen ejecutivo del estado actual y los objetivos principales alineados en la reunión." },
                { id: 2, title: "Necesidades y oportunidades", content: "Puntos de dolor identificados: cuellos de botella operativos y oportunidades de optimización." },
                { id: 3, title: "Propuesta de solución", content: "Implementación de plataforma integral para automatizar el ciclo de ventas y reducir tiempos de cierre." },
                { id: 4, title: "Riesgos mitigados", content: "Plan de transición estructurado con soporte 24/7 y arquitectura de alta disponibilidad." },
                { id: 5, title: "Próximos pasos", content: "1. Aceptación técnica.\n2. Firma de contrato.\n3. Kickoff de implementación (Responsable: Equipo de Éxito)." }
            ]
        },
        sidebar: {
            title: "Actividad Reciente",
            statusProcessing: "En Proceso",
            statusDone: "Procesado",
            statusCompleted: "Completado",
            timeAgoHours: "Hace {n} horas",
            timeYesterday: "Ayer"
        }
    },
    en: {
        header: {
            title: "Sales-to-Slide"
        },
        dashboard: {
            titlePart1: "Transform your meetings into",
            titlePart2: "presentations",
            subtitle: "Upload documents, photos of notes, or record your meeting live. Our AI will instantly generate strategic slides."
        },
        upload: {
            dropzoneTitle: "Upload File",
            dragOrBrowse: "Drag and drop or browse",
            supportedFiles: "Supports MP3, WAV, PDF, TXT, JPG",
            maxSize: "Maximum 50MB per file",
            uploadFilesBtn: "Upload Files",
            dropHere: "Drop your file here!",
            selectButton: "Select File",
            readyText: "File ready to be analyzed by Gemini 2.5.",
            manualPasteTitle: "Paste Text Manually",
            manualPastePlaceholder: "Paste the raw transcript of your sales meeting, notes, or client context here...",
            chars: "characters",
            continueBtn: "Continue to Settings",
            errorEmpty: "Please upload a file or paste text before continuing.",
            recordMeetingBtn: "Record Meeting",
            startRecordingBtn: "Start Recording",
            stopRecordingBtn: "Stop and Use",
            cancelRecordingBtn: "Cancel",
            recordingTitle: "Recording Meeting...",
            recordingSubtitle: "Audio will be saved and analyzed automatically.",
            micError: "Permission denied or microphone not found."
        },
        settings: {
            title: "Presentation Settings",
            clientNameLabel: "Client Name",
            clientNamePlaceholder: "e.g. Acme Corp",
            meetingDateLabel: "Meeting Date",
            orientationLabel: "Report Orientation",
            orientationLandscape: "Landscape (16:9)",
            orientationPortrait: "Portrait (A4)",
            toneLabel: "Message Tone",
            toneCorporate: "Corporate (Formal, structured)",
            toneDirect: "Direct (To the point, ROI-oriented)",
            tonePersuasive: "Persuasive (Storytelling, emotional)",
            densityLabel: "Visual Density",
            densityText: "+ Text",
            densityBalanced: "Balanced",
            densityImages: "+ Images",
            brandLabel: "Brand Color (Accent)",
            generateBtn: "Generate Executive Presentation",
            generatingBtn: "Generating...",
            languageReport: "Report Language",
            sameAsInterface: "Same as interface",
            logoLabel: "Company Logo",
            uploadLogo: "Upload Logo",
            changeLogo: "Change",
            removeLogo: "Remove"
        },
        appSettings: {
            title: "Settings",
            subtitle: "Customize the application.",
            theme: "Theme",
            themeLight: "Light",
            themeDark: "Dark",
            language: "Interface Language",
            langEs: "Español",
            langEn: "English",
            closeBtn: "Close"
        },
        loading: {
            titleDefault: "Simulating AI Brain",
            titleVisual: "Extracting visual information with Multimodal AI...",
            titleAudio: "Analyzing voice recording... extracting meeting insights",
            subtitleDefault: "Applying StorySelling model to text... this will take a few seconds.",
            subtitleVisual: "Processing attached document or image...",
            subtitleAudio: "Listening to and processing the conversation...",
            msgs: [
                "Extracting meeting insights...",
                "Applying MECE principle...",
                "Designing slides...",
                "Refining visual details..."
            ],
            errorTitle: "Connection Error",
            retryBtn: "Retry Integration"
        },
        completed: {
            confidence: "AI Confidence Level: 95%",
            toneAnalyzed: "Analyzed Tone:",
            placeholderText: "Write slide content here...",
            chartPlaceholder: "Chart Placeholder",
            exportPpt: "Export to PowerPoint",
            exportSlides: "Export to Google Slides",
            exportPdf: "Download PDF",
            generatingPdf: "Generating PDF...",
            generatingPpt: "Generating PPTX...",
            newAnalysisBtn: "Start new analysis",
            initialSlides: [
                { id: 1, title: "Context and Objective", content: "Executive summary of the current state and main objectives aligned in the meeting." },
                { id: 2, title: "Needs and Opportunities", content: "Identified pain points: operational bottlenecks and optimization opportunities." },
                { id: 3, title: "Solution Proposal", content: "Implementation of an integrated platform to automate the sales cycle and reduce closing times." },
                { id: 4, title: "Mitigated Risks", content: "Structured transition plan with 24/7 support and high-availability architecture." },
                { id: 5, title: "Next Steps", content: "1. Technical acceptance.\n2. Contract signing.\n3. Implementation Kickoff (Owner: Success Team)." }
            ]
        },
        sidebar: {
            title: "Recent Activity",
            statusProcessing: "Processing",
            statusDone: "Processed",
            statusCompleted: "Completed",
            timeAgoHours: "{n} hours ago",
            timeYesterday: "Yesterday"
        }
    }
};
