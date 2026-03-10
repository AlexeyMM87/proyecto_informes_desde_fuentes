"use client";

import { useState, useEffect, useRef } from "react";
import Header from "@/components/Header";
import { toJpeg } from 'html-to-image';
import jsPDF from "jspdf";
import pptxgen from "pptxgenjs";
import { translations, Language } from "@/lib/i18n";

type ViewState = 'upload' | 'settings' | 'loading' | 'completed';
type LayoutType = 'EXECUTIVE_SUMMARY' | 'PROCESS_FLOW' | 'GRID_MATRIZ' | 'FUNNEL_VENTAS' | 'STANDARD';
type PresentationStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface SavedPresentation {
  id: string;
  title: string | null;
  status: PresentationStatus;
  isViewed: boolean;
  createdAt: string;
}

export interface Slide {
  id: number;
  title: string;
  content: string;
  layoutType?: LayoutType;
  imagePrompt?: string;
  imageBase64?: string; // Nuevo campo para guardar la imagen real
}

export default function Dashboard() {
  const [uiLanguage, setUiLanguage] = useState<Language>('es');
  const t = translations[uiLanguage];

  // Theme support + LocalStorage
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Load theme on mount
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
      setTheme(savedTheme);
    } else if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setTheme('dark');
    }
  }, []);

  // Sync theme
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [theme]);

  const [currentView, setCurrentView] = useState<ViewState>('upload');
  const [transcriptText, setTranscriptText] = useState("");
  const [fileDataUri, setFileDataUri] = useState<{ mimeType: string; data: string } | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [currentPresentationId, setCurrentPresentationId] = useState<string | null>(null);

  // Recording State
  const [isRecordingMode, setIsRecordingMode] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Dashboard / Realtime Polling State
  const [presentations, setPresentations] = useState<SavedPresentation[]>([]);

  // Fetch lists
  const fetchPresentations = async () => {
    try {
      const res = await fetch('/api/presentations');
      if (res.ok) {
        const data = await res.json();
        setPresentations(data);
      }
    } catch (e) {
      console.error('Failed to fetch presentations', e);
    }
  };

  useEffect(() => {
    // Initial fetch
    fetchPresentations();

    // Setup polling every 8 seconds
    const interval = setInterval(() => {
      fetchPresentations();
    }, 8000);

    return () => clearInterval(interval);
  }, []);

  // Poll specific presentation when in loading view
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const checkCurrentPresentation = async () => {
      if (currentView === 'loading' && currentPresentationId) {
        try {
          const res = await fetch(`/api/presentations/${currentPresentationId}`);
          if (res.ok) {
            const data = await res.json();
            if (data.status === 'COMPLETED') {
              // It's finished! Automatically load it.
              handleLoadSavedPresentation(currentPresentationId);
              setCurrentPresentationId(null);
              return; // Stop polling
            } else if (data.status === 'FAILED') {
              setError("Hubo un error al generar la presentación. Por favor, inténtalo de nuevo.");
              setCurrentView('upload');
              setCurrentPresentationId(null);
              return; // Stop polling
            }
          }
        } catch (e) {
          console.error("Error polling current presentation:", e);
        }

        // Still processing or pending, queue next check in 3 seconds
        timeoutId = setTimeout(checkCurrentPresentation, 3000);
      }
    };

    if (currentView === 'loading' && currentPresentationId) {
      // Start polling loop
      timeoutId = setTimeout(checkCurrentPresentation, 3000);
    }

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentView, currentPresentationId]);

  const handleLoadSavedPresentation = async (id: string) => {
    try {
      // 1. Fetch full data
      const res = await fetch(`/api/presentations/${id}`);
      if (!res.ok) throw new Error("Could not load presentation");
      const data = await res.json();

      // 2. Mark as viewed
      await fetch(`/api/presentations/${id}`, { method: 'PATCH' });
      fetchPresentations(); // refresh list to remove the unread dot

      // 3. Populate state
      setPresentationTitle(data.title || "Presentación Generada");
      setSpeakerTone(data.speakerTone || "Tono general");
      setClientName(data.clientName || "");
      if (data.meetingDate) {
        setMeetingDate(data.meetingDate.split('T')[0]);
      }

      const stripMarkdown = (text: string) => {
        if (!text) return text;
        return text
          .replace(/#{1,6}\s?/g, '')
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .replace(/__ /g, '')
          .replace(/^- /gm, '')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      };

      if (data.slidesData && Array.isArray(data.slidesData)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rawSlides = data.slidesData.map((s: any, idx: number) => ({
          id: idx + 1,
          title: stripMarkdown(s.title) || `Slide ${idx + 1}`,
          content: stripMarkdown(s.content) || '',
          layoutType: s.layoutType || 'STANDARD',
          imagePrompt: s.imagePrompt || undefined,
          imageBase64: s.imageBase64 || undefined
        }));
        setSlides(rawSlides);
      }

      setCurrentView('completed');
    } catch (error) {
      console.error(error);
      alert("Error al cargar la presentación");
    }
  };

  // Settings state
  const [tone, setTone] = useState("Corporativo");
  const [density, setDensity] = useState(3);
  const [brandColor, setBrandColor] = useState("#2563eb"); // Primary color default
  const [reportLanguage, setReportLanguage] = useState("same");
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [orientation, setOrientation] = useState<"landscape" | "portrait">("landscape");

  // Real Data State (View 4)
  const [presentationTitle, setPresentationTitle] = useState("Resultados del Análisis");
  const [speakerTone, setSpeakerTone] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_error, setError] = useState<string | null>(null);

  // Slides state (View 4)
  const initialSlides = t.completed.initialSlides;
  const [slides, setSlides] = useState<Slide[]>(initialSlides);

  // Sync slides translation when changing language IF the user is still in the setup phase
  useEffect(() => {
    if (currentView === 'upload' || currentView === 'settings') {
      setSlides(t.completed.initialSlides);
    }
  }, [uiLanguage, t.completed.initialSlides, currentView]);

  const handleSlideChange = (id: number, newContent: string) => {
    setSlides(slides.map(s => s.id === id ? { ...s, content: newContent } : s));
  };

  // PDF Export state
  const pdfRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isGeneratingPPT, setIsGeneratingPPT] = useState(false);

  const handleGeneratePresentation = async () => {
    if (!transcriptText.trim() && !fileDataUri) {
      setUploadError("Por favor, ingresa el texto de la transcripción antes de continuar o sube un archivo (TXT, PDF, JPG, PNG).");
      setCurrentView('upload');
      return;
    }

    setCurrentView('loading');
    setError(null);
    setUploadError(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: transcriptText,
          fileData: fileDataUri,
          tone: tone,
          density: density,
          language: reportLanguage === 'same' ? uiLanguage : reportLanguage,
          clientName: clientName,
          meetingDate: meetingDate
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "No se pudo generar la presentación");
      }

      // El server nos va a responder 202 Accepted. Significa que entró a la cola.
      if (response.status === 202) {
        const acceptData = await response.json();
        if (acceptData.id) {
          setCurrentPresentationId(acceptData.id);
        }
        // Simplemente dejamos la vista "loading". 
        // El nuevo useEffect se encargará de hacer polling de este ID en específico
        // y saltará a la vista completeness de forma automática.
        return;
      }

      // Fallback por si la API aún funciona en modo síncrono antiguo (aunque ya lo refactorizamos)
      const data = await response.json();
      setPresentationTitle(data.title || "Presentación Generada");
      setSpeakerTone(data.speakerTone || "Tono general");

      const stripMarkdown = (text: string) => {
        if (!text) return text;
        return text
          .replace(/#{1,6}\s?/g, '') // Remove headers
          .replace(/\*\*/g, '') // Remove bold
          .replace(/\*/g, '') // Remove italics
          .replace(/__ /g, '') // Remove bold/italics
          .replace(/^- /gm, '') // Remove list bullets
          .replace(/\n{3,}/g, '\n\n') // Remove excessive line breaks
          .trim();
      };

      if (data.slidesData && Array.isArray(data.slidesData)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rawSlides = data.slidesData.map((s: any, idx: number) => ({
          id: idx + 1,
          title: stripMarkdown(s.title) || `Slide ${idx + 1}`,
          content: stripMarkdown(s.content) || '',
          layoutType: s.layoutType || 'STANDARD',
          imagePrompt: s.imagePrompt || undefined,
          imageBase64: s.imageBase64 || undefined
        }));

        setSlides(rawSlides);
      }

      setCurrentView('completed');
    } catch (err) {
      console.error(err);
      if (err instanceof Error) {
        setError(err.message || 'Error al conectar con la IA');
      } else {
        setError('Error desconocido al conectar con la IA');
      }
    }
  };

  const handleDownloadPDF = async () => {
    if (!pdfRef.current) return;

    try {
      setIsGeneratingPDF(true);

      // Force a brief style update if needed (often necessary for accurate html-to-image captures)
      await new Promise(resolve => setTimeout(resolve, 500)); // little longer to ensure imgs are loaded

      const slideElements = pdfRef.current.querySelectorAll('.export-slide');
      if (slideElements.length === 0) throw new Error("No se encontraron slides para exportar.");

      const pdf = new jsPDF({
        orientation: orientation,
        unit: 'px',
        format: orientation === 'landscape' ? [1920, 1080] : [1080, 1920]
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < slideElements.length; i++) {
        const el = slideElements[i] as HTMLElement;
        const imgData = await toJpeg(el, {
          quality: 1.0,
          pixelRatio: 2,
          backgroundColor: theme === 'dark' ? (i === 0 ? brandColor : '#101622') : (i === 0 ? brandColor : '#ffffff')
        });

        if (i > 0) {
          pdf.addPage([pdfWidth, pdfHeight], orientation);
        }

        const imgProps = pdf.getImageProperties(imgData);

        // Calculate responsive scaling to fit the page without distortion and strict safe margins
        const imgRatio = imgProps.width / imgProps.height;

        const margin = 40; // Strict Safe margins for zero overlap (Logo, Pagination)
        const innerPdfWidth = pdfWidth - margin * 2;
        const innerPdfHeight = pdfHeight - margin * 2;
        const innerPdfRatio = innerPdfWidth / innerPdfHeight;

        let finalWidth = innerPdfWidth;
        let finalHeight = innerPdfHeight;

        if (imgRatio > innerPdfRatio) {
          finalHeight = innerPdfWidth / imgRatio;
        } else {
          finalWidth = innerPdfHeight * imgRatio;
        }

        const xOffset = margin + (innerPdfWidth - finalWidth) / 2;
        const yOffset = margin + (innerPdfHeight - finalHeight) / 2;

        pdf.addImage(imgData, 'JPEG', xOffset, yOffset, finalWidth, finalHeight);
      }

      const cleanClient = clientName ? clientName.replace(/[^a-zA-Z0-9 ]/g, "").replace(/\s+/g, "_") : "Cliente";
      const cleanDate = meetingDate ? meetingDate.replace(/[^a-zA-Z0-9 ]/g, "").replace(/\s+/g, "_") : "Fecha";
      pdf.save(`Presentacion_${cleanClient}_${cleanDate}.pdf`);

    } catch (error) {
      console.error("Error al generar PDF:", error);
      setError(t.dashboard?.titlePart1 ? "Error al exportar PDF." : "Failed to export PDF.");
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleDownloadPPT = async () => {
    try {
      setIsGeneratingPPT(true);
      const pres = new pptxgen();

      // Configure layout based on user selection
      pres.layout = orientation === "landscape" ? "LAYOUT_16x9" : "LAYOUT_4x3";

      const stripMarkdown = (text: string) => {
        if (!text) return text;
        return text
          .replace(/#{1,6}\s?/g, '')
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .replace(/__ /g, '')
          .replace(/^- /gm, '')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      };

      const cleanColor = brandColor.replace('#', '');
      const validClient = clientName.trim();
      const validDate = meetingDate.trim();
      const safeFileNameClient = validClient ? validClient.replace(/[^a-zA-Z0-9 ]/g, "").replace(/\s+/g, "_") : "SinCliente";

      /* eslint-disable @typescript-eslint/no-explicit-any */
      // Define Master Slide: HERO
      pres.defineSlideMaster({
        title: "HERO_SLIDE",
        background: { color: cleanColor },
        objects: [
          ...(companyLogo ? [
            {
              image: {
                data: companyLogo, x: "85%", y: "5%", w: "10%", h: "10%", sizing: { type: "contain" }
              }
            } as any
          ] : []),
        ]
      });

      // Define Master Slide: STANDARD
      pres.defineSlideMaster({
        title: "STANDARD_SLIDE",
        background: { color: "FFFFFF" },
        objects: [
          // 15% Header
          { rect: { x: 0, y: 0, w: "100%", h: "15%", fill: { color: "F6F6F8" } } as any },
          { rect: { x: "5%", y: "15%", w: "90%", h: "0.5%", fill: { color: cleanColor } } as any },
          ...(companyLogo ? [
            {
              image: {
                data: companyLogo, x: "88%", y: "2%", w: "8%", h: "10%", sizing: { type: "contain" }
              }
            } as any
          ] : []),
          // 15% Footer
          { rect: { x: 0, y: "85%", w: "100%", h: "15%", fill: { color: "FFFFFF" } } as any },
          { rect: { x: "5%", y: "85%", w: "90%", h: "0.5%", fill: { color: "DDDDDD" } } as any },
          { text: { text: "Sales-to-Slide AI OptImA", options: { x: "5%", y: "88%", w: "30%", h: "5%", fontSize: 10, color: "888888", fontFace: "Arial" } } },
          { text: { text: "Página", options: { x: "85%", y: "88%", w: "10%", h: "5%", fontSize: 10, color: "888888", fontFace: "Arial", align: "right" } } }
        ],
        slideNumber: { x: "95%", y: "88%", color: "888888", fontSize: 10, fontFace: "Arial" }
      });
      /* eslint-enable @typescript-eslint/no-explicit-any */

      // Generate Slides
      slides.forEach((slide, idx) => {
        if (idx === 0) {
          // Slide 1 - Cover
          const pptSlide = pres.addSlide({ masterName: "HERO_SLIDE" });

          const coverSubtitles = [];
          if (validClient) coverSubtitles.push(validClient);
          if (validDate) coverSubtitles.push(validDate);

          if (coverSubtitles.length > 0) {
            pptSlide.addText(coverSubtitles.join('\n'), {
              x: "10%", y: "25%", w: "80%", h: "20%",
              fontSize: 22, fontFace: "Arial", color: "FFFFFF", align: "center", bold: true, shrinkText: true
            });
          }

          pptSlide.addText(presentationTitle, {
            x: "5%", y: "50%", w: "90%", h: "30%",
            fontSize: 38, fontFace: "Arial", color: "FFFFFF", bold: true, align: "center", breakLine: true, shrinkText: true
          });
        } else {
          // Standard Slides
          const pptSlide = pres.addSlide({ masterName: "STANDARD_SLIDE" });
          const cleanTitle = stripMarkdown(slide.title);
          const cleanContent = stripMarkdown(slide.content);

          pptSlide.addText(cleanTitle, {
            x: "4%", y: "4%", w: "80%", h: "10%",
            fontSize: 24, fontFace: "Arial", color: cleanColor, bold: true, valign: "middle", shrinkText: true, autoFit: true
          });

          // Render dynamic layout based on API Response
          if (slide.layoutType === 'EXECUTIVE_SUMMARY') {
            pptSlide.addText("RESUMEN EJECUTIVO", {
              x: "5%", y: "20%", w: "90%", h: "5%",
              fontSize: 12, fontFace: "Arial", color: cleanColor, bold: true, shrinkText: true, autoFit: true
            });
            pptSlide.addText(cleanContent, {
              x: "5%", y: "28%", w: "90%", h: "60%",
              fontSize: 18, fontFace: "Arial", color: "333333", valign: "top", align: "left", breakLine: true, shrinkText: true, autoFit: true
            });
          }
          else if (slide.layoutType === 'PROCESS_FLOW') {
            const shadowOpts = { type: 'outer' as const, color: "000000", opacity: 0.15, blur: 5, offset: 3, angle: 45 };
            const boxY = "40%"; const boxW = 2.5; const boxH = 1.2;

            // Box 1
            pptSlide.addShape(pres.ShapeType.roundRect, { x: "10%", y: boxY, w: boxW, h: boxH, fill: { color: cleanColor }, shadow: shadowOpts, rectRadius: 0.1 });
            pptSlide.addText("Fase 1", { x: "10%", y: boxY, w: boxW, h: boxH, color: "FFFFFF", fontSize: 16, bold: true, align: "center", valign: "middle", shrinkText: true, autoFit: true });
            pptSlide.addShape(pres.ShapeType.rightArrow, { x: "36%", y: "45%", w: 0.8, h: 0.4, fill: { color: "DDDDDD" } });

            // Box 2
            pptSlide.addShape(pres.ShapeType.roundRect, { x: "45%", y: boxY, w: boxW, h: boxH, fill: { color: cleanColor }, shadow: shadowOpts, rectRadius: 0.1 });
            pptSlide.addText("Fase 2", { x: "45%", y: boxY, w: boxW, h: boxH, color: "FFFFFF", fontSize: 16, bold: true, align: "center", valign: "middle", shrinkText: true, autoFit: true });
            pptSlide.addShape(pres.ShapeType.rightArrow, { x: "71%", y: "45%", w: 0.8, h: 0.4, fill: { color: "DDDDDD" } });

            // Box 3
            pptSlide.addShape(pres.ShapeType.roundRect, { x: "80%", y: boxY, w: boxW, h: boxH, fill: { color: cleanColor }, shadow: shadowOpts, rectRadius: 0.1 });
            pptSlide.addText("Fase 3", { x: "80%", y: boxY, w: boxW, h: boxH, color: "FFFFFF", fontSize: 16, bold: true, align: "center", valign: "middle", shrinkText: true, autoFit: true });

            pptSlide.addText(cleanContent, {
              x: "5%", y: "70%", w: "90%", h: "20%",
              fontSize: 14, fontFace: "Arial", color: "666666", valign: "top", align: "center", breakLine: true, shrinkText: true, autoFit: true
            });
          }
          else if (slide.layoutType === 'GRID_MATRIZ') {
            const gridW = 3.5; const gridH = 1.8;
            const shadowOpts = { type: 'outer' as const, color: "000000", opacity: 0.1, blur: 4, offset: 2, angle: 45 };

            pptSlide.addShape(pres.ShapeType.roundRect, { x: "20%", y: "25%", w: gridW, h: gridH, fill: { color: "F8F9FA" }, line: { color: cleanColor, width: 2 }, shadow: shadowOpts, rectRadius: 0.1 });
            pptSlide.addShape(pres.ShapeType.roundRect, { x: "55%", y: "25%", w: gridW, h: gridH, fill: { color: "F8F9FA" }, line: { color: cleanColor, width: 2 }, shadow: shadowOpts, rectRadius: 0.1 });
            pptSlide.addShape(pres.ShapeType.roundRect, { x: "20%", y: "55%", w: gridW, h: gridH, fill: { color: "F8F9FA" }, line: { color: cleanColor, width: 2 }, shadow: shadowOpts, rectRadius: 0.1 });
            pptSlide.addShape(pres.ShapeType.roundRect, { x: "55%", y: "55%", w: gridW, h: gridH, fill: { color: "F8F9FA" }, line: { color: cleanColor, width: 2 }, shadow: shadowOpts, rectRadius: 0.1 });

            pptSlide.addText(cleanContent, {
              x: "5%", y: "85%", w: "90%", h: "10%",
              fontSize: 14, fontFace: "Arial", color: "333333", valign: "top", align: "center", shrinkText: true, autoFit: true
            });
          }
          else if (slide.layoutType === 'FUNNEL_VENTAS') {
            const shadowOpts = { type: 'outer' as const, color: "000000", opacity: 0.2, blur: 6, offset: 4, angle: 45 };
            pptSlide.addShape(pres.ShapeType.actionButtonForwardNext, {
              x: "35%", y: "25%", w: "30%", h: "45%",
              fill: { color: cleanColor }, rotate: 90, shadow: shadowOpts
            });

            pptSlide.addText(cleanContent, {
              x: "5%", y: "75%", w: "90%", h: "10%",
              fontSize: 16, fontFace: "Arial", color: "333333", valign: "top", align: "center", breakLine: true, shrinkText: true, autoFit: true
            });
          }
          else {
            // STANDARD Fallback with Rigid 2-Column Grid
            if (slide.imagePrompt && slide.imageBase64) {
              // 50/50 Layout (Column A Text, Column B Real Image)
              // Column A - Text (Strict width boundaries to force resize)
              pptSlide.addText(cleanContent, {
                x: "5%", y: "20%", w: "43%", h: "60%",
                fontSize: 16, fontFace: "Arial", color: "333333", valign: "top", align: "left", breakLine: true, shrinkText: true, autoFit: true
              });

              // Column B - Image 
              pptSlide.addImage({
                data: slide.imageBase64,
                x: "52%", y: "20%", w: "43%", h: "60%",
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                sizing: { type: "contain", w: "43%", h: "60%" } as any
              });
            } else if (slide.imagePrompt) {
              // Fallback just in case image failed to load, render empty placeholder box
              pptSlide.addText(cleanContent, {
                x: "5%", y: "20%", w: "43%", h: "60%",
                fontSize: 16, fontFace: "Arial", color: "333333", valign: "top", align: "left", breakLine: true, shrinkText: true, autoFit: true
              });
              pptSlide.addShape(pres.ShapeType.roundRect, { x: "53%", y: "20%", w: "42%", h: "60%", fill: { color: "F0F0F0" }, rectRadius: 0.1 });
              pptSlide.addText(`Imagen Reservada`, {
                x: "55%", y: "25%", w: "38%", h: "50%",
                fontSize: 12, fontFace: "Arial", color: "888888", align: "center", valign: "middle", breakLine: true, shrinkText: true, autoFit: true
              });
            } else {
              // Full Width Layout
              pptSlide.addText(cleanContent, {
                x: "5%", y: "20%", w: "90%", h: "60%",
                fontSize: 16, fontFace: "Arial", color: "333333", valign: "top", align: "left", breakLine: true, shrinkText: true, autoFit: true
              });
            }
          }
        }
      });

      await pres.writeFile({ fileName: `Presentacion_${safeFileNameClient}.pptx` });

    } catch (error) {
      console.error("Error al generar PPT:", error);
      setError(t.dashboard?.titlePart1 ? "Error construyendo el archivo PPTX." : "Error building PPTX.");
    } finally {
      setIsGeneratingPPT(false);
    }
  };

  const processFile = (file: File) => {
    const isSupported = file.type.startsWith('image/') || file.type.startsWith('audio/') || file.type === 'application/pdf' || file.type === 'text/plain';

    if (!isSupported) {
      setUploadError("Formato no soportado. Usa .TXT, PDF, JPG, PNG o formatos de audio.");
      return;
    }

    const reader = new FileReader();

    reader.onload = (e) => {
      const result = e.target?.result;
      if (typeof result === 'string') {
        const [, base64Data] = result.split(',');
        if (base64Data) {
          setFileDataUri({ mimeType: file.type, data: base64Data });
          setSelectedFileName(file.name);
        }
        setUploadError(null);
      }
    };
    reader.onerror = () => {
      setUploadError("Error al leer el archivo. Intenta de nuevo.");
    };

    reader.readAsDataURL(file);
  };

  // Recording Logic
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        if (audioChunksRef.current.length > 0) {
          const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
          const file = new File([audioBlob], `grabacion_reunion_${new Date().toISOString().replace(/[:.]/g, '-')}.webm`, { type: mimeType });
          processFile(file);
        }

        // Cleanup tracks
        stream.getTracks().forEach(track => track.stop());
        setIsRecording(false);
        setIsRecordingMode(false);
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      setUploadError(null);

      timerIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => {
          if (prev >= 3599) { // 60 minutes auto-stop
            stopRecording();
            return 3600;
          }
          return prev + 1;
        });
      }, 1000);

    } catch (err) {
      console.error("Mic access error", err);
      setUploadError(t.upload.micError);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      audioChunksRef.current = []; // Clear so it doesn't process on stop
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setIsRecordingMode(false);
    setRecordingTime(0);
    setUploadError(null);
  };

  const formatRecordingTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const clearFile = () => {
    setFileDataUri(null);
    setSelectedFileName(null);
  };

  const handleReset = () => {
    setTranscriptText("");
    setFileDataUri(null);
    setSelectedFileName(null);
    setUploadError(null);
    setPresentationTitle("Resultados del Análisis");
    setSpeakerTone("Corporativo");
    setError(null);
    setSlides(initialSlides);
    setReportLanguage("same");
    setCompanyLogo(null);
    setClientName("");
    setMeetingDate("");
    setOrientation("landscape");

    // Clear the physical input file
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    setCurrentView('upload');
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark font-display text-slate-900 dark:text-slate-100 flex flex-col antialiased selection:bg-primary selection:text-white">
      {/* Global Header */}
      <Header
        uiLanguage={uiLanguage}
        setUiLanguage={setUiLanguage}
        theme={theme}
        setTheme={setTheme}
      />

      <main className="flex-1 overflow-y-auto w-full max-w-lg mx-auto pb-24 md:max-w-4xl md:px-8">

        {/* View 1: Dashboard Ingesta */}
        {(currentView === 'upload' || currentView === 'settings') && (
          <div className="flex flex-col w-full animate-in fade-in duration-300">
            {/* Hero Section */}
            <section className="px-6 pt-8 pb-6 text-center md:pt-12">
              <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white mb-2 leading-tight">
                {t.dashboard.titlePart1} <span className="text-primary">{t.dashboard.titlePart2}</span>.
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed max-w-[320px] mx-auto md:max-w-md">
                {t.dashboard.subtitle}
              </p>
            </section>

            {/* Upload Validation Error */}
            {uploadError && (
              <div className="mx-4 mb-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 px-4 py-3 rounded-xl flex items-center justify-between animate-in fade-in">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <span className="material-symbols-outlined text-[20px]">error</span>
                  {uploadError}
                </div>
                <button onClick={() => setUploadError(null)} className="opacity-50 hover:opacity-100 transition-opacity">
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
            )}

            {/* Drag & Drop Zone */}
            <section className="px-4 mb-6 relative">
              <div
                className={`w-full bg-white dark:bg-slate-900 border-2 border-dashed rounded-3xl p-8 flex flex-col items-center justify-center gap-6 transition-all duration-300 
                  ${isDragging ? 'border-primary shadow-lg shadow-primary/10 bg-primary/5 scale-[1.02]' : 'border-primary/30 dark:border-primary/40 hover:border-primary hover:shadow-lg hover:shadow-primary/5 dark:hover:shadow-primary/10 hover:-translate-y-1'}
                  ${!isRecordingMode && !selectedFileName ? 'cursor-pointer' : ''}`}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onClick={() => {
                  if (!isRecordingMode && !selectedFileName && fileInputRef.current) {
                    fileInputRef.current.click();
                  }
                }}
              >
                {isRecordingMode ? (
                  <div className="flex flex-col items-center justify-center w-full animate-in zoom-in-95 duration-300 py-4">
                    {/* Visualizer */}
                    <div className="relative flex items-center justify-center w-24 h-24 mb-6">
                      {isRecording && (
                        <>
                          <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-20"></div>
                          <div className="absolute inset-2 bg-red-500 rounded-full animate-pulse opacity-40"></div>
                        </>
                      )}
                      <button
                        onClick={!isRecording ? startRecording : undefined}
                        className={`relative text-white w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-transform ${isRecording ? 'bg-red-500 shadow-red-500/40 cursor-default' : 'bg-primary shadow-primary/40 hover:scale-105 active:scale-95 cursor-pointer'}`}
                      >
                        <span className="material-symbols-outlined text-[32px]">mic</span>
                      </button>
                    </div>

                    {/* Timer & Text */}
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-1">
                      {t.upload.recordingTitle}
                    </h3>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-2 text-center">
                      {t.upload.recordingSubtitle}
                    </p>

                    {isRecording ? (
                      <div className="text-3xl font-black text-red-500 tabular-nums tracking-tight mb-8">
                        {formatRecordingTime(recordingTime)} <span className="text-slate-300 dark:text-slate-600 font-medium text-xl">/ 60:00</span>
                      </div>
                    ) : (
                      <div className="h-10 mb-8 w-full"></div>
                    )}

                    {/* Controls */}
                    <div className="flex items-center gap-3 w-full max-w-xs">
                      <button
                        onClick={cancelRecording}
                        className="flex-shrink-0 w-12 h-12 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all border border-slate-200 dark:border-slate-700"
                        title={t.upload.cancelRecordingBtn}
                      >
                        <span className="material-symbols-outlined text-[24px]">delete</span>
                      </button>

                      {isRecording ? (
                        <button
                          onClick={stopRecording}
                          className="flex-1 h-12 flex items-center justify-center gap-2 rounded-xl bg-red-500 hover:bg-red-600 text-white font-bold text-sm shadow-md shadow-red-500/20 transition-all active:scale-95"
                        >
                          <span className="material-symbols-outlined text-[20px]">stop_circle</span>
                          {t.upload.stopRecordingBtn}
                        </button>
                      ) : (
                        <button
                          onClick={startRecording}
                          className="flex-1 h-12 flex items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-sm shadow-md shadow-primary/20 transition-all active:scale-95"
                        >
                          <span className="material-symbols-outlined text-[20px]">play_circle</span>
                          {t.upload.startRecordingBtn}
                        </button>
                      )}
                    </div>
                  </div>
                ) : selectedFileName ? (
                  <div className="flex flex-col items-center justify-center w-full animate-in zoom-in-95 duration-200">
                    <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex items-center gap-4 w-full cursor-default shadow-sm hover:border-primary/30 transition-colors">
                      <div className="bg-primary/10 p-3 rounded-lg text-primary flex items-center justify-center">
                        <span className="material-symbols-outlined text-[24px]">
                          {fileDataUri?.mimeType.startsWith('audio/') ? 'mic' : fileDataUri?.mimeType.startsWith('image/') ? 'image' : fileDataUri?.mimeType === 'application/pdf' ? 'picture_as_pdf' : 'description'}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0 text-left">
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{selectedFileName}</p>
                        <p className="text-xs text-slate-500 font-medium">{(fileDataUri?.mimeType.split('/')[1] || '').toUpperCase()}</p>
                      </div>
                      <button
                        onClick={(e) => { e.preventDefault(); clearFile(); }}
                        className="bg-red-50 dark:bg-red-900/20 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/40 p-2 rounded-lg transition-colors"
                        title="Eliminar archivo"
                      >
                        <span className="material-symbols-outlined text-[20px]">close</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-3 mb-2 pointer-events-none">
                      <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 flex items-center justify-center shadow-sm">
                        <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
                      </div>
                      <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center shadow-md z-10 scale-110">
                        <span className="material-symbols-outlined text-[28px]">description</span>
                      </div>
                      <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-sm">
                        <span className="material-symbols-outlined text-[20px]">headphones</span>
                      </div>
                    </div>

                    <div className="text-center space-y-1 pointer-events-none">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t.upload.dragOrBrowse}</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">{t.upload.supportedFiles}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">{t.upload.maxSize}</p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-3 mt-4 w-full justify-center">
                      <label
                        onClick={(e) => e.stopPropagation()}
                        className="cursor-pointer bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 px-6 py-3 rounded-xl font-bold text-sm shadow-sm flex items-center gap-2 transition-colors active:scale-95 w-full sm:w-auto justify-center"
                      >
                        <span className="material-symbols-outlined text-[18px]">add_circle</span>
                        {t.upload.uploadFilesBtn}
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".txt,image/jpeg,image/png,application/pdf,audio/mpeg,audio/wav,audio/aac,audio/x-m4a,audio/mp4"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>

                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIsRecordingMode(true); }}
                        className="bg-primary text-white hover:bg-primary-dark px-6 py-3 rounded-xl font-bold text-sm shadow-lg shadow-primary/30 flex items-center gap-2 transition-colors active:scale-95 w-full sm:w-auto justify-center"
                      >
                        <span className="material-symbols-outlined text-[18px]">mic</span>
                        {t.upload.recordMeetingBtn}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Text Paste Section */}
            <section className="px-4 flex justify-center mb-10">
              <div className="w-full">
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 flex flex-col min-h-[120px] focus-within:border-primary/50 transition-colors shadow-sm overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex justify-between items-center">
                    <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 uppercase tracking-wide">
                      <span className="material-symbols-outlined text-[16px]">content_paste</span>
                      {t.upload.manualPasteTitle}
                    </h3>
                    <span className="text-[10px] text-slate-400 font-bold">{transcriptText.length} {t.upload.chars}</span>
                  </div>
                  <textarea
                    value={transcriptText}
                    onChange={(e) => {
                      setTranscriptText(e.target.value);
                      if (e.target.value.trim()) setUploadError(null);
                    }}
                    className="flex-1 w-full bg-transparent resize-none outline-none p-4 text-slate-700 dark:text-slate-300 text-sm leading-relaxed"
                    placeholder={t.upload.manualPastePlaceholder}
                  />
                </div>
              </div>
            </section>

            {/* Continue Action */}
            {(transcriptText.trim().length > 0 || fileDataUri !== null) && currentView === 'upload' && (
              <section className="px-4 flex justify-center mb-10 overflow-hidden">
                <div className="w-full flex justify-center animate-in slide-in-from-bottom-4 fade-in duration-300">
                  <button
                    onClick={() => setCurrentView('settings')}
                    className="w-full md:w-auto px-8 py-4 bg-primary hover:bg-primary-dark active:scale-[0.98] transition-all text-white rounded-2xl font-bold text-lg shadow-xl shadow-primary/30 flex items-center justify-center gap-3"
                  >
                    {t.upload.continueBtn}
                    <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
                  </button>
                </div>
              </section>
            )}

            {/* Recent Activity Header */}
            <section className="px-6 mb-4 flex items-center justify-between mt-12 border-t border-slate-100 dark:border-slate-800 pt-8">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">folder_open</span>
                Mis Informes
              </h3>
              <button
                onClick={fetchPresentations}
                className="text-xs font-bold text-primary hover:underline hover:bg-primary/5 px-2 py-1 rounded-md transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[14px]">refresh</span>
                Actualizar
              </button>
            </section>

            {/* Recent Activity Vertical Feed */}
            <section className="px-4 pb-4 md:pb-10 space-y-3">
              {presentations.length === 0 ? (
                <div className="w-full p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-center gap-2">
                  <span className="material-symbols-outlined text-4xl text-slate-300 dark:text-slate-700">inventory_2</span>
                  <p className="text-sm font-medium text-slate-500">Aún no tienes informes generados.</p>
                </div>
              ) : (
                presentations.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.status === 'COMPLETED') {
                        handleLoadSavedPresentation(item.id);
                      }
                    }}
                    disabled={item.status !== 'COMPLETED'}
                    className={`w-full text-left p-4 bg-white dark:bg-slate-900 rounded-2xl border ${!item.isViewed && item.status === 'COMPLETED' ? 'border-primary shadow-sm shadow-primary/10' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm hover:shadow-md'} flex items-center justify-between gap-4 transition-all group ${item.status !== 'COMPLETED' ? 'opacity-80 cursor-default' : 'cursor-pointer'}`}
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${item.status === 'COMPLETED' ? 'bg-primary/10 text-primary' :
                        item.status === 'FAILED' ? 'bg-red-50 dark:bg-red-900/20 text-red-500' :
                          'bg-blue-50 dark:bg-blue-900/20 text-blue-500'
                        }`}>
                        {item.status === 'PENDING' || item.status === 'PROCESSING' ? (
                          <span className="material-symbols-outlined animate-spin text-[24px]">progress_activity</span>
                        ) : item.status === 'FAILED' ? (
                          <span className="material-symbols-outlined text-[24px]">error</span>
                        ) : (
                          <span className="material-symbols-outlined text-[24px]">description</span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className={`text-sm font-bold truncate ${!item.isViewed && item.status === 'COMPLETED' ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white'}`}>
                            {item.title || "Procesando Informe..."}
                          </h4>
                          {!item.isViewed && item.status === 'COMPLETED' && (
                            <span className="w-2 h-2 rounded-full bg-primary shrink-0 animate-pulse"></span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                          <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700"></span>
                          <span className={`${item.status === 'COMPLETED' ? 'text-emerald-600 dark:text-emerald-400' :
                            item.status === 'FAILED' ? 'text-red-500' :
                              'text-primary font-bold animate-pulse'
                            }`}>
                            {item.status === 'COMPLETED' ? 'Completado' :
                              item.status === 'FAILED' ? 'Fallido' :
                                'Generando...'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {item.status === 'COMPLETED' && (
                      <div className="w-8 h-8 rounded-full bg-slate-50 dark:bg-slate-800 text-slate-400 group-hover:bg-primary group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                        <span className="material-symbols-outlined text-[18px]">remove_red_eye</span>
                      </div>
                    )}
                  </button>
                ))
              )}
            </section>

          </div>
        )}

        {/* View 3: Processing (Async Modal) */}
        {currentView === 'loading' && (
          <div className="flex flex-col flex-1 items-center px-6 pt-12 pb-6 relative w-full max-w-md mx-auto animate-in fade-in zoom-in-95 duration-500">
            {/* Elegant Check / Progress Icon */}
            <div className="relative flex items-center justify-center w-32 h-32 mb-8">
              <div className="absolute inset-0 rounded-full border border-primary/10 animate-[ping_3s_ease-in-out_infinite]"></div>
              <div className="absolute inset-4 rounded-full border border-primary/30 animate-[ping_3s_ease-in-out_infinite_delay-1000]"></div>
              <div className="w-20 h-20 bg-primary/10 rounded-full flex flex-col items-center justify-center relative z-10 text-primary">
                <span className="material-symbols-outlined text-[40px] animate-pulse">cloud_sync</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200 dark:border-slate-800 shadow-xl shadow-primary/5 text-center relative overflow-hidden">
              {/* Accent Line */}
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary to-blue-400"></div>

              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">
                Estamos trabajando en tu informe estratégico.
              </h3>

              <p className="text-slate-500 dark:text-slate-400 font-medium mb-8 leading-relaxed">
                El proceso de IA puede tomar <strong>entre 15 y 30 segundos</strong>, dependiendo del nivel de detalle del archivo original brindado.<br /><br />
                No cierres esta pestaña y serás redirigido automáticamente cuando esté listo.
                Alternativamente, puedes volver al Dashboard y consultar la sección &quot;Mis Informes&quot; más tarde.
              </p>

              <button
                onClick={() => {
                  setCurrentView('upload');
                  setTranscriptText('');
                  clearFile();
                  setCurrentPresentationId(null);
                }}
                className="w-full py-4 px-6 bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 font-bold rounded-2xl shadow-lg transition-all active:scale-95"
              >
                Volver al Dashboard
              </button>
            </div>
          </div>
        )}
      </main>

      {/* View 4 & 5: Presentation Canvas & Export Panel (Stitch UI) */}
      {currentView === 'completed' && (
        <div className="flex flex-col gap-8 animate-in fade-in duration-500 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-32">

          {/* Header Area */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase tracking-wide">
                <span className="material-symbols-outlined text-[16px]">verified</span>
                {t.completed.confidence}
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {presentationTitle}
              </h1>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5 opacity-80 uppercase tracking-widest mt-1">
                <span className="material-symbols-outlined text-[18px]">record_voice_over</span>
                {t.completed.toneAnalyzed} <strong className="text-primary">{speakerTone}</strong>
              </p>
            </div>

            <button
              onClick={handleReset}
              className="flex items-center justify-center gap-2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-bold text-sm px-4 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]">refresh</span>
              {t.completed.newAnalysisBtn}
            </button>
          </div>

          {/* Printable Area Wrapper */}
          <div ref={pdfRef} className="flex flex-col gap-6 bg-background-light dark:bg-background-dark -mx-4 px-4 py-4 md:mx-0 md:px-0">

            {/* Slides Grid */}
            <div className={`grid gap-6 md:gap-8 ${orientation === 'landscape' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
              {slides.map((slide, idx) => {
                const isCover = idx === 0;

                return (
                  <div
                    key={slide.id}
                    className={`export-slide group relative flex flex-col rounded-[24px] p-8 lg:p-12 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden border border-slate-200/60 dark:border-slate-800
                            ${orientation === 'landscape' ? 'aspect-[16/9]' : 'aspect-[1/1.414]'}
                            ${isCover ? 'justify-start items-center text-center' : 'bg-white dark:bg-slate-900'}
                            ${orientation === 'landscape' && idx === 4 ? 'md:col-span-2' : ''}
                          `}
                    style={isCover ? { backgroundColor: brandColor || '#135bec' } : {}}
                  >

                    {/* Dark/Light mode base overlay for non-cover slides */}
                    {!isCover && (
                      <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-primary to-primary-dark opacity-100 z-50"></div>
                    )}

                    {/* Company Logo / Branding */}
                    <div className={`absolute pointer-events-none flex items-center
                            ${isCover ? 'top-12 left-0 right-0 justify-center h-20 px-6 z-20' : 'top-6 right-6 h-6 justify-end z-20'}
                          `}>
                      {companyLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={companyLogo || undefined} alt="Company Logo" className={`max-h-full object-contain ${isCover ? 'max-w-[240px] drop-shadow-[0_8px_16px_rgba(0,0,0,0.25)] invert brightness-0' : 'max-w-[120px] opacity-70 grayscale'}`} />
                      ) : (
                        <span className={`font-black tracking-widest uppercase flex items-center gap-1 opacity-90 ${isCover ? 'text-lg md:text-xl text-white drop-shadow-md' : 'text-[10px] text-slate-300 dark:text-slate-600'}`}>
                          <span className="material-symbols-outlined text-[18px] md:text-[24px]">auto_awesome_motion</span>
                          Sales-to-Slide
                        </span>
                      )}
                    </div>

                    {isCover ? (
                      // COVER DESIGN
                      <>
                        <div className="absolute inset-0 bg-gradient-to-b from-black/0 via-black/10 to-black/40 z-0"></div>
                        <span className="material-symbols-outlined absolute -bottom-20 -right-10 text-[350px] text-white/5 rotate-[-15deg] pointer-events-none select-none z-0">trending_up</span>

                        <div className="flex flex-col items-center justify-center w-full h-full max-w-[85%] mx-auto z-10 pt-20">
                          <h3 className="text-3xl md:text-5xl lg:text-[50px] font-black text-white leading-[1.15] drop-shadow-lg mb-10">{presentationTitle}</h3>

                          {(clientName.trim() || meetingDate.trim()) && (
                            <div className="flex flex-col md:flex-row items-center justify-center gap-5 text-sm md:text-base font-semibold text-white/95 bg-white/10 backdrop-blur-md px-8 py-4 rounded-2xl border border-white/20 shadow-xl">
                              {clientName.trim() && <span className="flex items-center gap-2"><span className="material-symbols-outlined text-[20px] opacity-80">business</span>{clientName.trim()}</span>}
                              {meetingDate.trim() && <span className="flex items-center gap-2"><span className="material-symbols-outlined text-[20px] opacity-80">event</span>{meetingDate.trim()}</span>}
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      // DYNAMIC SLIDE DESIGNS
                      <div className="flex flex-col h-full w-full max-w-[90%] md:max-w-none mx-auto md:mx-0 z-10 flex-1">
                        <div className="mb-4 shrink-0 flex items-start justify-between gap-4">
                          <h3 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white leading-tight pr-8">{slide.title}</h3>
                          <span className="text-3xl font-black text-slate-100 dark:text-slate-800 -mt-2 group-hover:text-primary transition-colors">0{idx}</span>
                        </div>

                        {/* Slide Internal Layout Switch */}
                        <div className="flex-1 w-full relative flex flex-col gap-4">

                          {slide.layoutType === 'EXECUTIVE_SUMMARY' && (
                            <div className="flex flex-col h-full w-full bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl p-6 border-l-4 border-l-primary group/input relative">
                              <h4 className="text-sm font-black uppercase text-primary tracking-widest mb-4">Resumen Ejecutivo</h4>
                              <textarea
                                value={slide.content}
                                onChange={(e) => handleSlideChange(slide.id, e.target.value)}
                                className="flex-1 w-full bg-transparent resize-none outline-none text-slate-600 dark:text-slate-300 font-medium text-[16px] leading-relaxed relative z-10"
                                placeholder={t.completed.placeholderText}
                              />
                            </div>
                          )}

                          {slide.layoutType === 'PROCESS_FLOW' && (
                            <div className="flex flex-col h-full justify-between gap-4">
                              <div className="flex items-center justify-between gap-2 overflow-x-auto pb-4 no-scrollbar">
                                {[1, 2, 3].map((step) => (
                                  <div key={step} className="flex items-center gap-2 group/step shrink-0">
                                    <div className="flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border-2 border-slate-200 dark:border-slate-700 min-w-[120px]">
                                      <span className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-bold text-sm mb-2">{step}</span>
                                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Fase {step}</span>
                                    </div>
                                    {step < 3 && <span className="material-symbols-outlined text-slate-300 dark:text-slate-600">arrow_forward</span>}
                                  </div>
                                ))}
                              </div>
                              <div className="relative group/input flex-1 min-h-[100px] bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl p-4">
                                <textarea
                                  value={slide.content}
                                  onChange={(e) => handleSlideChange(slide.id, e.target.value)}
                                  className="w-full h-full bg-transparent resize-none outline-none text-slate-600 dark:text-slate-300 font-medium text-sm leading-relaxed relative z-10"
                                  placeholder={t.completed.placeholderText}
                                />
                              </div>
                            </div>
                          )}

                          {slide.layoutType === 'GRID_MATRIZ' && (
                            <div className="flex flex-col h-full gap-4">
                              <div className="grid grid-cols-2 grid-rows-2 gap-3 flex-1 min-h-[140px]">
                                {[1, 2, 3, 4].map(quad => (
                                  <div key={quad} className="bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center p-4 opacity-70">
                                    <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 text-[24px]">dataset</span>
                                  </div>
                                ))}
                              </div>
                              <div className="relative group/input h-1/3 min-h-[80px] bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl p-4 shrink-0">
                                <textarea
                                  value={slide.content}
                                  onChange={(e) => handleSlideChange(slide.id, e.target.value)}
                                  className="w-full h-full bg-transparent resize-none outline-none text-slate-600 dark:text-slate-300 font-medium text-sm leading-relaxed relative z-10"
                                  placeholder={t.completed.placeholderText}
                                />
                              </div>
                            </div>
                          )}

                          {slide.layoutType === 'FUNNEL_VENTAS' && (
                            <div className="flex flex-col h-full gap-4 items-center">
                              <div className="flex flex-col items-center justify-start w-full gap-1 mb-2 pt-2">
                                <div className="w-[80%] h-10 bg-primary/20 rounded-t-xl"></div>
                                <div className="w-[60%] h-10 bg-primary/40"></div>
                                <div className="w-[40%] h-10 bg-primary/60"></div>
                                <div className="w-[20%] h-10 bg-primary/80 rounded-b-xl border-b-4 border-primary"></div>
                              </div>
                              <div className="relative group/input w-full flex-1 bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl p-4">
                                <textarea
                                  value={slide.content}
                                  onChange={(e) => handleSlideChange(slide.id, e.target.value)}
                                  className="w-full h-full bg-transparent resize-none outline-none text-slate-600 dark:text-slate-300 font-medium text-sm leading-relaxed relative z-10 text-center"
                                  placeholder={t.completed.placeholderText}
                                />
                              </div>
                            </div>
                          )}

                          {(!slide.layoutType || slide.layoutType === 'STANDARD') && (
                            <div className="w-full h-full relative group/input flex-1 flex gap-4">
                              <div className={`${slide.imagePrompt ? 'w-1/2 border-r border-slate-200 dark:border-slate-800 pr-4' : 'w-full h-full'}`}>
                                <textarea
                                  value={slide.content}
                                  onChange={(e) => handleSlideChange(slide.id, e.target.value)}
                                  className="w-full h-full bg-transparent resize-none outline-none text-slate-600 dark:text-slate-300 font-medium text-[15px] leading-relaxed relative z-10"
                                  placeholder={t.completed.placeholderText}
                                />
                              </div>
                              {slide.imageBase64 ? (
                                <div className="w-1/2 h-full rounded-xl overflow-hidden shadow-inner border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center shrink-0">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={slide.imageBase64} alt={slide.imagePrompt || "Slide Graphic"} className="w-full h-full object-contain" />
                                </div>
                              ) : slide.imagePrompt ? (
                                <div className="w-1/2 h-full bg-slate-50 dark:bg-slate-800 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 flex flex-col items-center justify-center p-4 text-center opacity-80 shrink-0">
                                  <span className="material-symbols-outlined text-[32px] text-primary/50 mb-2 animate-bounce">image</span>
                                  <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide mb-1">Generando Visual...</span>
                                </div>
                              ) : null}
                            </div>
                          )}

                          {/* Visual Focus Indicator overlay for the whole container */}
                          <div className="absolute inset-0 bg-slate-50 dark:bg-slate-800/30 rounded-[16px] pointer-events-none opacity-0 group-focus-within/input:opacity-100 transition-opacity z-0"></div>
                        </div>

                        {/* Slide Page Number */}
                        <div className="absolute bottom-6 right-8 opacity-40 font-black text-sm tracking-wider z-20 pointer-events-none">
                          {String(idx + 1).padStart(2, '0')}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* View 5: Export Panel - Floating Action Bar */}
          <div className="fixed sm:sticky bottom-0 sm:bottom-6 left-0 right-0 sm:mx-6 md:mx-auto max-w-4xl z-30 pointer-events-none">
            <div className="bg-white/95 dark:bg-[#141414]/95 backdrop-blur-xl rounded-t-3xl sm:rounded-full shadow-[0_-10px_40px_rgba(0,0,0,0.1)] dark:shadow-none border-t sm:border border-slate-200 dark:border-slate-800 p-4 sm:p-2.5 flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2 pointer-events-auto transition-transform">

              {/* Branding/Info section inside FAB (Desktop only) */}
              <div className="hidden md:flex items-center gap-3 pl-4">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[18px]">publish</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Exportar</span>
                  <span className="text-[10px] text-slate-500 font-medium">{presentationTitle.split(' ')[0]}...</span>
                </div>
              </div>

              <div className="flex w-full sm:w-auto flex-row items-center justify-center gap-2 sm:gap-2">
                <button
                  onClick={handleDownloadPPT}
                  disabled={isGeneratingPPT}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#ea4335] hover:bg-[#d93025] active:scale-95 text-white px-5 sm:px-6 py-3 min-h-[48px] rounded-2xl sm:rounded-full font-bold text-sm transition-all shadow-lg shadow-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed group"
                >
                  {isGeneratingPPT ? (
                    <>
                      <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
                      <span className="truncate">{t.completed.generatingPpt}</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[20px] group-hover:-translate-y-0.5 transition-transform">present_to_all</span>
                      <span className="truncate">{t.completed.exportPpt}</span>
                    </>
                  )}
                </button>

                <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#fbbc04] hover:bg-[#f2a600] active:scale-95 text-slate-900 px-5 sm:px-6 py-3 min-h-[48px] rounded-2xl sm:rounded-full font-bold text-sm transition-all shadow-lg shadow-yellow-500/20 group hidden sm:flex">
                  <span className="material-symbols-outlined fill-current text-[20px] group-hover:scale-110 transition-transform font-variation-settings-'FILL'1">slideshow</span>
                  <span className="truncate">{t.completed.exportSlides}</span>
                </button>

                <button
                  onClick={handleDownloadPDF}
                  disabled={isGeneratingPDF}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 px-5 sm:px-6 py-3 min-h-[48px] rounded-2xl sm:rounded-full font-bold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed group border border-slate-200 dark:border-slate-700"
                >
                  {isGeneratingPDF ? (
                    <>
                      <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
                      <span className="truncate">{t.completed.generatingPdf}</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[20px] group-hover:translate-y-0.5 transition-transform">download</span>
                      <span className="truncate">{t.completed.exportPdf}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View 2: Pre-settings Modal (Stitch UI) */}
      {currentView === 'settings' && (
        <>
          {/* Overlay / Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 transition-opacity cursor-pointer animate-in fade-in"
            onClick={() => setCurrentView('upload')}
          ></div>

          {/* Centered Modal */}
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-none">
            <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[24px] shadow-2xl flex flex-col max-h-[90vh] pointer-events-auto animate-in zoom-in-95 fade-in duration-300">

              {/* Header */}
              <div className="px-6 pb-2 pt-2 md:pt-6 flex justify-between items-start">
                <div>
                  <h2 className="text-slate-900 dark:text-white text-2xl font-bold tracking-tight">{t.settings.title}</h2>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mt-1 font-medium">Personaliza el resultado final.</p>
                </div>
                <button
                  onClick={() => setCurrentView('upload')}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="material-symbols-outlined text-[24px]">close</span>
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-8 no-scrollbar">

                {/* Metadata: Client & Date */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-primary text-[18px] leading-none">person</span>
                      <span className="translate-y-[1px]">{t.settings.clientNameLabel}</span>
                    </label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder={t.settings.clientNamePlaceholder}
                      className="w-full h-11 bg-slate-100 dark:bg-slate-800 border-none text-slate-900 dark:text-slate-100 rounded-lg px-4 focus:ring-2 focus:ring-primary/50 focus:bg-white dark:focus:bg-slate-900 outline-none transition-all placeholder:text-slate-400 font-medium text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-primary text-[18px] leading-none">calendar_today</span>
                      <span className="translate-y-[1px]">{t.settings.meetingDateLabel}</span>
                    </label>
                    <input
                      type="date"
                      value={meetingDate}
                      onChange={(e) => setMeetingDate(e.target.value)}
                      className="w-full h-11 bg-slate-100 dark:bg-slate-800 border-none text-slate-900 dark:text-slate-100 rounded-lg px-4 focus:ring-2 focus:ring-primary/50 focus:bg-white dark:focus:bg-slate-900 outline-none transition-all font-medium text-sm"
                    />
                  </div>
                </div>

                {/* Orientation */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[20px]">crop_rotate</span>
                    <label className="text-slate-900 dark:text-white text-sm font-bold uppercase tracking-wide">{t.settings.orientationLabel}</label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setOrientation("landscape")}
                      className={`flex flex-col items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 transition-all w-full
                              ${orientation === "landscape"
                          ? 'border-primary bg-primary/5 text-primary'
                          : 'border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500 hover:border-slate-200 dark:hover:border-slate-700'
                        }`}
                    >
                      <span className="material-symbols-outlined text-[20px]">stay_current_landscape</span>
                      <span className="text-xs font-bold">{t.settings.orientationLandscape}</span>
                    </button>
                    <button
                      onClick={() => setOrientation("portrait")}
                      className={`flex flex-col items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 transition-all w-full
                              ${orientation === "portrait"
                          ? 'border-primary bg-primary/5 text-primary'
                          : 'border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500 hover:border-slate-200 dark:hover:border-slate-700'
                        }`}
                    >
                      <span className="material-symbols-outlined text-[20px]">stay_current_portrait</span>
                      <span className="text-xs font-bold">{t.settings.orientationPortrait}</span>
                    </button>
                  </div>
                </div>

                {/* Tone Selector */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[20px]">record_voice_over</span>
                    <label className="text-slate-900 dark:text-white text-sm font-bold uppercase tracking-wide">{t.settings.toneLabel}</label>
                  </div>
                  <div className="bg-slate-100 dark:bg-slate-800 p-1.5 rounded-xl flex gap-1">
                    {["Corporativo", "Directo", "Persuasivo"].map((tOption) => (
                      <label key={tOption} className="flex-1 cursor-pointer">
                        <input
                          type="radio"
                          name="tone"
                          value={tOption}
                          checked={tone === tOption}
                          onChange={(e) => setTone(e.target.value)}
                          className="peer sr-only"
                        />
                        <div className="h-10 flex items-center justify-center rounded-lg text-sm font-bold text-slate-600 dark:text-slate-400 transition-all peer-checked:bg-white dark:peer-checked:bg-slate-700 peer-checked:text-primary peer-checked:shadow-sm">
                          {tOption}
                        </div>
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 px-1 font-medium leading-relaxed">
                    {uiLanguage === 'es' ? (
                      tone === "Corporativo" ? "El tono Corporativo ajustará el vocabulario y la estructura de los slides de manera formal." :
                        tone === "Directo" ? "El tono Directo irá al grano con información concisa y enfocada en métricas." :
                          "El tono Persuasivo destacará los beneficios y el llamado a la acción enfáticamente."
                    ) : (
                      tone === "Corporativo" ? "Corporate tone will adjust the vocabulary and structure of the slides formally." :
                        tone === "Directo" ? "Direct tone will get straight to the point with concise info focused on metrics." :
                          "Persuasive tone will emphasize benefits and call to action."
                    )}
                  </p>
                </div>

                {/* Visual Density Slider */}
                <div className="space-y-4">
                  <div className="flex justify-between items-end">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-[20px]">density_medium</span>
                      <label className="text-slate-900 dark:text-white text-sm font-bold uppercase tracking-wide">{t.settings.densityLabel}</label>
                    </div>
                    <span className="text-primary font-bold bg-primary/10 px-2 py-0.5 rounded text-sm">Nivel {density}</span>
                  </div>
                  <div className="relative h-10 flex items-center">
                    <div className="absolute w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden pointer-events-none">
                      <div className="h-full bg-primary transition-all duration-300 pointer-events-none" style={{ width: `${((density - 1) / 4) * 100}%` }}></div>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="5"
                      step="1"
                      value={density}
                      onChange={(e) => setDensity(parseInt(e.target.value))}
                      className="absolute w-full h-full opacity-0 cursor-pointer z-10 peer"
                    />
                    <div
                      className="absolute h-6 w-6 bg-white border-2 border-primary rounded-full shadow-md z-0 pointer-events-none flex items-center justify-center peer-active:scale-110 transition-transform"
                      style={{ left: `calc(${((density - 1) / 4) * 100}% - 12px)` }}
                    >
                      <div className="w-1.5 h-1.5 bg-primary rounded-full"></div>
                    </div>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-slate-400 dark:text-slate-500 pt-1 uppercase tracking-wide">
                    <span>{t.settings.densityText}</span>
                    <span>{t.settings.densityBalanced}</span>
                    <span>{t.settings.densityImages}</span>
                  </div>
                </div>

                {/* Brand Color & Logo */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-3 border-r border-slate-100 dark:border-slate-800 pr-4">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-[20px]">palette</span>
                      <label className="text-slate-900 dark:text-white text-sm font-bold uppercase tracking-wide">{t.settings.brandLabel}</label>
                    </div>
                    <div className="flex items-center gap-3 overflow-x-auto pb-2 no-scrollbar p-1">
                      <div className="relative flex shrink-0">
                        <input
                          type="color"
                          value={brandColor}
                          onChange={(e) => setBrandColor(e.target.value)}
                          className="w-10 h-10 rounded-full cursor-pointer border-0 p-0 shadow-sm overflow-hidden color-input-custom"
                        />
                        <div className="absolute inset-0 rounded-full ring-2 ring-primary ring-offset-2 dark:ring-offset-slate-900 pointer-events-none"></div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pl-2">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-[20px]">image</span>
                      <label className="text-slate-900 dark:text-white text-sm font-bold uppercase tracking-wide">{t.settings.logoLabel}</label>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="relative flex items-center justify-center w-10 h-10 rounded-full border-2 border-dashed border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-slate-400 cursor-pointer overflow-hidden group shrink-0">
                        {companyLogo ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={companyLogo || undefined} alt="Logo" className="w-full h-full object-contain p-1" />
                            <div className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center text-white">
                              <span className="material-symbols-outlined text-[16px]">edit</span>
                            </div>
                          </>
                        ) : (
                          <span className="material-symbols-outlined text-[20px]">add</span>
                        )}
                        <input
                          type="file"
                          accept="image/png, image/jpeg"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = (e) => setCompanyLogo(e.target?.result as string);
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                      {companyLogo && (
                        <button
                          onClick={() => setCompanyLogo(null)}
                          className="text-red-500 p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full transition-colors shrink-0"
                          title={t.settings.removeLogo}
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Report Language */}
                <div className="space-y-3 pb-6">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[20px]">translate</span>
                    <label className="text-slate-900 dark:text-white text-sm font-bold uppercase tracking-wide">{t.settings.languageReport}</label>
                  </div>
                  <div className="relative">
                    <select
                      value={reportLanguage}
                      onChange={(e) => setReportLanguage(e.target.value)}
                      className="w-full h-11 bg-slate-100 dark:bg-slate-800 border-none text-slate-900 dark:text-slate-100 rounded-xl px-4 appearance-none focus:ring-2 focus:ring-primary/50 outline-none transition-all font-bold text-sm"
                    >
                      <option value="same">{t.settings.sameAsInterface}</option>
                      <option value="es">Español</option>
                      <option value="en">English</option>
                    </select>
                    <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none">
                      <span className="material-symbols-outlined text-slate-400">expand_more</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* Sticky Footer Action */}
              <div className="p-6 pt-4 pb-8 md:pb-6 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 mt-auto shrink-0 z-10">
                <button
                  onClick={handleGeneratePresentation}
                  className="w-full h-14 bg-primary hover:bg-primary-dark active:scale-[0.98] transition-all text-white rounded-xl font-bold text-lg shadow-lg shadow-primary/30 flex items-center justify-center gap-3 group"
                >
                  <span className="material-symbols-outlined group-hover:rotate-12 transition-transform">auto_awesome</span>
                  {t.settings.generateBtn}
                </button>
              </div>

            </div>
          </div>
        </>
      )
      }
    </div >
  );
}
