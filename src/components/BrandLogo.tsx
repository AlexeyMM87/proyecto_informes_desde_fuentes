import React from 'react';

interface BrandLogoProps {
    theme: 'light' | 'dark';
}

export default function BrandLogo({ theme }: BrandLogoProps) {
    return (
        <div className="flex items-center justify-center shrink-0 transition-opacity duration-300">
            {theme === 'dark' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src="/logo-optima-blanco-naranja.png"
                    alt="Optima Soluciones Conectadas"
                    className="h-8 w-auto object-contain drop-shadow-sm"
                />
            ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src="/logo-optima-azul.png"
                    alt="Optima Soluciones Conectadas"
                    className="h-8 w-auto object-contain drop-shadow-sm"
                />
            )}
        </div>
    );
}
