import { NextResponse } from 'next/server';

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { prompt } = body;

        if (!prompt) {
            return NextResponse.json({ error: 'Missing prompt' }, { status: 400 });
        }

        // Using Pollinations AI as a reliable, free text-to-image service for the "Nano Banana" mock
        // We request a 800x600 image, without logo to maintain professional look.
        const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=800&height=600&nologo=true`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Failed to fetch image: ${response.statusText}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const base64 = `data:image/jpeg;base64,${buffer.toString('base64')}`;

        return NextResponse.json({ base64 });
    } catch (error) {
        console.error('Error generating image:', error);
        return NextResponse.json({ error: 'Internal server error while generating image' }, { status: 500 });
    }
}
