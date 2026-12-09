import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/offline'];

/** Route protection: no refresh cookie → /login (the access token may be renewed client-side). */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }
  if (!req.cookies.has('treino_rt')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|exercises|icons|sw.js|swe-worker|manifest.webmanifest|favicon.ico|robots.txt).*)',
  ],
};
