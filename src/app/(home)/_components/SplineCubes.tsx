'use client';

import { useEffect, useState } from 'react';

const DESKTOP_QUERY = '(min-width: 768px)';

/**
 * 3D cubes from Spline, shown only from md up.
 * A `hidden` wrapper does not stop an iframe from loading: on phones it still
 * downloaded the Spline runtime and ran WebGL in the background, so we only
 * mount it when the desktop media query matches.
 */
export default function SplineCubes() {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia(DESKTOP_QUERY);
    const update = () => setIsDesktop(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, []);

  if (!isDesktop) return null;

  return (
    <div className="pointer-events-none absolute top-1/2 right-[-14rem] z-0 mt-[1rem] flex -translate-y-1/2">
      <div
        style={{
          width: '600px',
          height: '450px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <iframe
          src="https://my.spline.design/cubic-b604e5d1abc60b01e8ef13aa8b67f44b"
          frameBorder="0"
          style={{
            width: '600px',
            height: '520px',
            position: 'absolute',
            top: 0,
            left: 0,
            overflow: 'hidden',
            background: 'transparent',
            pointerEvents: 'auto',
          }}
          title="PMDS Cubes 3D"
        ></iframe>
      </div>
    </div>
  );
}
