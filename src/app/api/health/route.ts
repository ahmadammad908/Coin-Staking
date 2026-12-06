import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    architecture: 'centralized-ledger',
    timestamp: new Date().toISOString(),
  });
}
