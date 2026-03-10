import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const presentations = await prisma.presentation.findMany({
            select: {
                id: true,
                title: true,
                status: true,
                isViewed: true,
                createdAt: true,
            },
            orderBy: {
                createdAt: 'desc',
            },
            take: 20 // Mostrar últimos 20
        });

        return NextResponse.json(presentations, { status: 200 });
    } catch (error) {
        console.error('Error fetching presentations:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
