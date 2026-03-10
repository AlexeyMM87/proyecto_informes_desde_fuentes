import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request, { params }: { params: { id: string } }) {
    try {
        const { id } = params;

        if (!id) {
            return NextResponse.json({ error: 'Missing ID' }, { status: 400 });
        }

        const presentation = await prisma.presentation.findUnique({
            where: { id }
        });

        if (!presentation) {
            return NextResponse.json({ error: 'Presentation not found' }, { status: 404 });
        }

        return NextResponse.json(presentation, { status: 200 });
    } catch (error) {
        console.error('Error fetching presentation:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
    try {
        const { id } = params;

        if (!id) {
            return NextResponse.json({ error: 'Missing ID' }, { status: 400 });
        }

        const presentation = await prisma.presentation.update({
            where: { id },
            data: { isViewed: true }
        });

        return NextResponse.json(presentation, { status: 200 });
    } catch (error) {
        console.error('Error marking presentation as viewed:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
