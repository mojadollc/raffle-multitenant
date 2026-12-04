import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED = ['/dashboard', '/admin', '/organizer'];
const AUTH_PAGES = ['/auth/login', '/auth/register'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const accessToken  = request.cookies.get('bys_access')?.value;
  const refreshToken = request.cookies.get('bys_refresh')?.value;
  const hasSession   = !!(accessToken || refreshToken);

  const isProtected = PROTECTED.some((p) => pathname.startsWith(p));
  const isAuthPage  = AUTH_PAGES.some((p) => pathname.startsWith(p));

  if (isProtected && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth/login';
    url.searchParams.set('from', pathname);
    return NextResponse.redirect(url);
  }

  if (isAuthPage && hasSession) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*', '/organizer/:path*', '/auth/:path*'],
};
