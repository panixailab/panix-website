// Send the bare domain (and the pages.dev address) to the main www address with a 301.
const MAIN_HOST = 'www.panixailab.com';

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (url.hostname === 'panixailab.com' || url.hostname === 'panix-website.pages.dev') {
    url.hostname = MAIN_HOST;
    url.protocol = 'https:';
    url.port = '';
    return Response.redirect(url.toString(), 301);
  }
  return next();
}
