import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        {/* Viewport and theme-color are set via next/head in _app.jsx
            instead of a literal <meta> tag here — Next.js specifically
            warns when a viewport meta tag is placed in _document.js's
            <Head>, since _document.js only renders once at build/SSR
            setup time and isn't meant to carry per-request document
            metadata; next/head in _app.jsx is the correct Pages Router
            place for it. This removes the "viewport meta tags should
            not be used in _document.js" warning that was firing on
            every single request. */}
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/brand/logo-icon.png" type="image/png" />
        <link rel="apple-touch-icon" href="/brand/logo-icon.png" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
